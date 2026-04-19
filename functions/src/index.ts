import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { Expo, ExpoPushMessage } from 'expo-server-sdk';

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
