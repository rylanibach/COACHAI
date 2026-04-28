import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { Expo, ExpoPushMessage } from 'expo-server-sdk';
import Stripe from 'stripe';
import { onCall, HttpsError, onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';

const stripeSecretKey = defineSecret('STRIPE_SECRET_KEY');
const stripeWebhookSecret = defineSecret('STRIPE_WEBHOOK_SECRET');

// ─── Init ─────────────────────────────────────────────────────────────────────

initializeApp();
const db = getFirestore();
const expo = new Expo();

// ─── Shared push helper ───────────────────────────────────────────────────────

async function sendExpoPush(
  token: string,
  title: string,
  body: string,
  data: Record<string, string>,
): Promise<void> {
  if (!Expo.isExpoPushToken(token)) {
    console.warn(`Invalid Expo push token: ${token}`);
    return;
  }

  const message: ExpoPushMessage = {
    to: token,
    title,
    body,
    data,
    sound: 'default',
    badge: 1,
  };

  try {
    const tickets = await expo.sendPushNotificationsAsync([message]);
    for (const ticket of tickets) {
      if (ticket.status === 'error') {
        console.error('Push ticket error:', ticket.message, ticket.details);
      }
    }
  } catch (err) {
    // Never throw — a failed push should not break the triggering write
    console.error('sendExpoPush failed:', err);
  }
}

// ─── Stripe helper ────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getStripe(): any {
  return new Stripe(stripeSecretKey.value(), { apiVersion: '2026-03-25.dahlia' });
}

// ─── Trigger 1: New message ───────────────────────────────────────────────────
// conversations/{convId}/messages/{msgId}

export const onNewMessage = onDocumentCreated(
  'conversations/{convId}/messages/{msgId}',
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const { senderId, text, senderName } = data as {
      senderId: string;
      text: string;
      senderName: string;
    };

    const convId = event.params.convId;

    // Get the conversation to find the other participant
    const convSnap = await db.doc(`conversations/${convId}`).get();
    if (!convSnap.exists) return;
    const conv = convSnap.data() as { coachId: string; athleteId: string };

    const recipientId =
      senderId === conv.coachId ? conv.athleteId : conv.coachId;
    if (!recipientId) return;

    // Get recipient's push token and preferences
    const recipientSnap = await db.doc(`users/${recipientId}`).get();
    if (!recipientSnap.exists) return;
    const recipient = recipientSnap.data() as {
      pushToken?: string;
      notificationPrefs?: { new_message?: boolean };
    };

    if (!recipient.pushToken) return;
    if (recipient.notificationPrefs?.new_message === false) return;

    const preview = (text ?? '').slice(0, 100);
    await sendExpoPush(
      recipient.pushToken,
      senderName ?? 'New message',
      preview || '📨 Sent you a message',
      { type: 'message', conversationId: convId },
    );
  },
);

// ─── Trigger 2: New coach request ─────────────────────────────────────────────
// coachRequests/{requestId}

export const onNewCoachRequest = onDocumentCreated(
  'coachRequests/{requestId}',
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const { coachId, athleteName } = data as {
      coachId: string;
      athleteName: string;
    };

    if (!coachId) return;

    const coachSnap = await db.doc(`users/${coachId}`).get();
    if (!coachSnap.exists) return;
    const coach = coachSnap.data() as {
      pushToken?: string;
      notificationPrefs?: { request?: boolean };
    };

    if (!coach.pushToken) return;
    if (coach.notificationPrefs?.request === false) return;

    await sendExpoPush(
      coach.pushToken,
      '🤝 New Connection Request',
      `${athleteName} wants to work with you`,
      { type: 'coach_request' },
    );
  },
);

// ─── Trigger 3: New appointment ───────────────────────────────────────────────
// appointments/{apptId}

export const onNewAppointment = onDocumentCreated(
  'appointments/{apptId}',
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const { athleteId, title, date } = data as {
      athleteId?: string;
      title: string;
      coachName: string;
      date: FirebaseFirestore.Timestamp;
    };

    // Skip manually-added clients who have no app account
    if (!athleteId) return;

    const athleteSnap = await db.doc(`users/${athleteId}`).get();
    if (!athleteSnap.exists) return;
    const athlete = athleteSnap.data() as {
      pushToken?: string;
      notificationPrefs?: { appointment?: boolean };
    };

    if (!athlete.pushToken) return;
    if (athlete.notificationPrefs?.appointment === false) return;

    const formattedDate = date
      ? date.toDate().toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        })
      : '';

    const bodyText = formattedDate
      ? `${title} — ${formattedDate}`
      : title;

    await sendExpoPush(
      athlete.pushToken,
      '📅 New Appointment',
      bodyText,
      { type: 'appointment' },
    );
  },
);

// ─── Function 1: createPaymentIntent ─────────────────────────────────────────

export const createPaymentIntent = onCall(
  { secrets: [stripeSecretKey] },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Must be signed in');

    const { invoiceId } = request.data as { invoiceId: string };
    if (!invoiceId) throw new HttpsError('invalid-argument', 'invoiceId required');

    const invoiceSnap = await db.doc(`invoices/${invoiceId}`).get();
    if (!invoiceSnap.exists) throw new HttpsError('not-found', 'Invoice not found');
    const invoice = invoiceSnap.data() as {
      clientId: string;
      coachId: string;
      amount: number;
      status: string;
    };

    if (invoice.status !== 'sent') {
      throw new HttpsError('failed-precondition', 'Invoice is not in sent status');
    }
    if (invoice.clientId !== request.auth.uid) {
      throw new HttpsError('permission-denied', 'Only the invoice recipient can pay');
    }

    const coachSnap = await db.doc(`users/${invoice.coachId}`).get();
    if (!coachSnap.exists) throw new HttpsError('not-found', 'Coach not found');
    const coach = coachSnap.data() as {
      stripeAccountId?: string;
      stripeOnboardingComplete?: boolean;
    };

    if (!coach.stripeAccountId || !coach.stripeOnboardingComplete) {
      throw new HttpsError('failed-precondition', 'Coach has not completed Stripe onboarding');
    }

    const stripe = getStripe();
    const paymentIntent = await stripe.paymentIntents.create({
      amount: invoice.amount,
      currency: 'usd',
      application_fee_amount: Math.round(invoice.amount * 0.05),
      transfer_data: { destination: coach.stripeAccountId },
    });

    await db.doc(`invoices/${invoiceId}`).update({
      stripePaymentIntentId: paymentIntent.id,
    });

    return { clientSecret: paymentIntent.client_secret };
  },
);

// ─── Function 2: createConnectOnboarding ─────────────────────────────────────

export const createConnectOnboarding = onCall(
  { secrets: [stripeSecretKey] },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Must be signed in');

    const coachId = request.auth.uid;
    const coachSnap = await db.doc(`users/${coachId}`).get();
    if (!coachSnap.exists) throw new HttpsError('not-found', 'User not found');
    const coachData = coachSnap.data() as { stripeAccountId?: string; email?: string };

    const stripe = getStripe();
    let accountId = coachData.stripeAccountId;

    if (!accountId) {
      const account = await stripe.accounts.create({
        type: 'express',
        email: coachData.email,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
      });
      accountId = account.id;
      await db.doc(`users/${coachId}`).update({ stripeAccountId: accountId });
    }

    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: 'https://yourapp.com/stripe-refresh',
      return_url: 'https://yourapp.com/stripe-return',
      type: 'account_onboarding',
    });

    return { url: accountLink.url };
  },
);

// ─── Function 3: createPayout ─────────────────────────────────────────────────

export const createPayout = onCall(
  { secrets: [stripeSecretKey] },
  async (request) => {
    if (!request.auth) throw new HttpsError('unauthenticated', 'Must be signed in');

    const { amount } = request.data as { amount: number };
    if (!amount || amount <= 0) throw new HttpsError('invalid-argument', 'amount must be positive cents');

    const coachId = request.auth.uid;
    const coachSnap = await db.doc(`users/${coachId}`).get();
    if (!coachSnap.exists) throw new HttpsError('not-found', 'User not found');
    const coach = coachSnap.data() as {
      stripeAccountId?: string;
      stripeOnboardingComplete?: boolean;
    };

    if (!coach.stripeAccountId || !coach.stripeOnboardingComplete) {
      throw new HttpsError('failed-precondition', 'Stripe onboarding not complete');
    }

    const stripe = getStripe();
    const payout = await stripe.payouts.create(
      { amount, currency: 'usd' },
      { stripeAccount: coach.stripeAccountId },
    );

    const payoutRef = await db.collection('payouts').add({
      coachId,
      amount,
      stripePayoutId: payout.id,
      status: 'pending',
      createdAt: new Date(),
    });

    return { payoutId: payoutRef.id };
  },
);

// ─── Function 4: stripeWebhook ────────────────────────────────────────────────

export const stripeWebhook = onRequest(
  { secrets: [stripeSecretKey, stripeWebhookSecret] },
  async (req, res) => {
    const sig = req.headers['stripe-signature'] as string | undefined;
    if (!sig) { res.status(400).send('Missing stripe-signature'); return; }

    const stripe = getStripe();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let event: any;
    try {
      event = stripe.webhooks.constructEvent(
        req.rawBody,
        sig,
        stripeWebhookSecret.value(),
      );
    } catch (err) {
      console.error('Webhook signature verification failed:', err);
      res.status(400).send('Webhook signature error');
      return;
    }

    switch (event.type) {
      case 'payment_intent.succeeded': {
        const pi = event.data.object as { id: string };
        const q = await db.collection('invoices')
          .where('stripePaymentIntentId', '==', pi.id)
          .limit(1)
          .get();
        if (!q.empty) {
          await q.docs[0].ref.update({ status: 'paid', paidAt: new Date() });
        }
        break;
      }
      case 'account.updated': {
        const acct = event.data.object as { id: string; charges_enabled?: boolean };
        if (acct.charges_enabled) {
          const q = await db.collection('users')
            .where('stripeAccountId', '==', acct.id)
            .limit(1)
            .get();
          if (!q.empty) {
            await q.docs[0].ref.update({ stripeOnboardingComplete: true });
          }
        }
        break;
      }
      case 'payout.paid': {
        const p = event.data.object as { id: string };
        const q = await db.collection('payouts')
          .where('stripePayoutId', '==', p.id)
          .limit(1)
          .get();
        if (!q.empty) {
          await q.docs[0].ref.update({ status: 'paid' });
        }
        break;
      }
      default:
        break;
    }

    res.json({ received: true });
  },
);

// ─── Function 5: onNewInvoice ─────────────────────────────────────────────────

export const onNewInvoice = onDocumentCreated(
  'invoices/{invoiceId}',
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const { clientId, coachName, amount, description } = data as {
      clientId: string;
      coachName: string;
      amount: number;
      description: string;
    };

    if (!clientId) return;

    const athleteSnap = await db.doc(`users/${clientId}`).get();
    if (!athleteSnap.exists) return;
    const athlete = athleteSnap.data() as {
      pushToken?: string;
      notificationPrefs?: { payment?: boolean };
    };

    if (!athlete.pushToken) return;
    if (athlete.notificationPrefs?.payment === false) return;

    const dollarAmount = (amount / 100).toFixed(2);
    await sendExpoPush(
      athlete.pushToken,
      '💳 New Invoice',
      `${coachName} sent you an invoice for $${dollarAmount} — ${description}`,
      { type: 'invoice', invoiceId: event.params.invoiceId },
    );
  },
);

// ─── onNewCheckIn ─────────────────────────────────────────────────────────────

export const onNewCheckIn = onDocumentCreated('checkIns/{checkInId}', async (event) => {
  const data = event.data?.data();
  if (!data) return;

  const coachId = data.coachId as string;
  const athleteId = data.athleteId as string;

  const [coachSnap, athleteSnap] = await Promise.all([
    db.collection('users').doc(coachId).get(),
    db.collection('users').doc(athleteId).get(),
  ]);

  const coach = coachSnap.data();
  if (!coach?.pushToken || coach.notificationPrefs?.check_in === false) return;

  const athleteName = (athleteSnap.data()?.displayName as string | undefined) ?? 'Your athlete';
  const checkInId = event.params.checkInId;

  await sendExpoPush(
    coach.pushToken as string,
    '📋 New Check-in',
    `${athleteName} submitted their weekly check-in`,
    { type: 'check_in', checkInId },
  );
});

// ─── onWeeklyCheckInReminder ──────────────────────────────────────────────────

export const onWeeklyCheckInReminder = onSchedule('every monday 09:00', async () => {
  const now = new Date();
  const dayOfWeek = now.getUTCDay();
  const daysToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + daysToMonday));

  const athletesSnap = await db
    .collection('users')
    .where('coachId', '!=', null)
    .get();

  const tasks = athletesSnap.docs.map(async (athleteDoc) => {
    const athlete = athleteDoc.data();
    if (!athlete.pushToken) return;
    if (athlete.notificationPrefs?.check_in === false) return;

    const existing = await db
      .collection('checkIns')
      .where('athleteId', '==', athleteDoc.id)
      .where('weekStart', '==', monday)
      .limit(1)
      .get();

    if (!existing.empty) return;

    await sendExpoPush(
      athlete.pushToken as string,
      '📋 Weekly Check-in',
      'Tap to fill out your check-in for this week',
      { type: 'check_in' },
    );
  });

  await Promise.allSettled(tasks);
});
