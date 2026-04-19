# Payments Feature Design

**Date:** 2026-04-19  
**Status:** Approved  

---

## Overview

Add in-app payments to the two-sided coaching platform. Coaches send invoices to connected athletes; athletes pay directly in the app. The platform takes a 5% service fee on every transaction. Coaches manually trigger payouts to their bank account. Built on **Stripe Connect Express** so Stripe handles KYC, compliance, and 1099 tax forms — the platform never holds funds directly.

---

## Architecture

### Payment Processor: Stripe Connect Express

- Coaches onboard via a Stripe-hosted link (~2 min — bank account + ID verification)
- Stripe manages KYC compliance and annual 1099 tax documents for coaches
- Platform takes **5%** via `application_fee_amount` on every PaymentIntent
- Stripe also charges ~2.9% + $0.30 per transaction (paid by the platform/coach, not passed to client separately)
- Money flows: client card → Stripe → coach's connected Stripe account (minus fees)
- Coaches hold a Stripe balance and manually withdraw to their bank

### Example: $300 invoice
| | Amount |
|---|---|
| Client pays | $300.00 |
| Stripe processing fee | ~$9.00 |
| Platform fee (5%) | $15.00 |
| Coach receives in balance | ~$276.00 |

### Refunds
No in-app refund mechanism in v1. Coaches handle refunds directly with clients. Platform can issue refunds manually via the Stripe dashboard if needed.

### New Dependencies
- `@stripe/stripe-react-native` — PaymentSheet for client checkout (app)
- `stripe` — server-side Stripe API (Cloud Functions)

---

## Screen Structure

### Coach: Payments Tab (replaces existing Invoices tab)

Three sub-tabs:

**Invoices sub-tab**
- List of all invoices sent, sorted by date descending
- Status badges: Sent, Paid, Overdue
- "+ New Invoice" button → `new-invoice.tsx`
- Tapping an invoice → `invoice/[id].tsx` (coach read-only view)

**Payouts sub-tab**
- Available balance (sum of paid invoices not yet withdrawn)
- Pending balance (payments in transit)
- "Withdraw to Bank" button → calls `createPayout` Cloud Function
- List of past payouts with date, amount, status

**History sub-tab**
- All completed payments with client name, amount, date
- Lifetime earnings summary at top

### Coach: Connect Bank Account (Settings)
- New row in Settings → "Payments & Payouts"
- Shows connection status (Not connected / Connected ✓)
- Tapping "Connect Bank Account" → calls `createConnectOnboarding` → opens Stripe-hosted URL in `expo-web-browser`
- Coach must be connected before the app allows sending payable invoices
- After onboarding completes, Stripe webhook updates `users/{coachId}.stripeOnboardingComplete: true`

### Coach: Create Invoice
- Screen: `new-invoice.tsx`
- Fields:
  - **Client** — picker from coach's connected clients
  - **Description** — free text (e.g. "Monthly coaching package")
  - **Amount** — numeric, in dollars (stored as cents in Firestore)
  - **Due date** — optional date picker
- On send: creates Firestore doc in `invoices/` + push notification fires to athlete

### Athlete: Payments Tab

Two sub-tabs:

**Invoices sub-tab**
- Unpaid invoices at top with "Pay" button
- Paid invoices below with date and amount

**History sub-tab**
- All completed payments with coach name, description, amount, date

### Athlete: Pay Invoice Flow

Two entry points:
1. Push notification ("💳 New invoice from Coach Ryan — $300") → taps → `invoice/[id].tsx`
2. Payments tab → taps unpaid invoice → `invoice/[id].tsx`

**Invoice detail screen (`invoice/[id].tsx`):**
- Coach name and avatar
- Description and amount
- Itemized breakdown: Amount / Platform fee note / Total
- "Pay $300.00" button → calls `createPaymentIntent` Cloud Function → opens Stripe PaymentSheet
- PaymentSheet supports: credit/debit card, Apple Pay, Google Pay
- On success: invoice updates to `paid`, coach sees balance update

---

## Data Model

### Updated `Invoice` (top-level collection: `invoices/{id}`)

Invoices move from `users/{coachId}/clients/{clientId}/invoices/{id}` to a top-level `invoices/` collection so both coaches and athletes can query them.

```typescript
interface Invoice {
  id: string;
  coachId: string;
  clientId: string;                    // athlete's user ID
  coachName: string;                   // denormalized for display
  clientName: string;                  // denormalized for display
  amount: number;                      // in cents (e.g. 30000 = $300)
  description: string;
  status: 'sent' | 'paid' | 'overdue';
  stripePaymentIntentId?: string;      // set when client initiates payment
  paidAt?: Date;
  dueDate?: Date;
  createdAt: Date;
}
```

### New `Payout` (collection: `payouts/{id}`)

```typescript
interface Payout {
  id: string;
  coachId: string;
  amount: number;           // in cents
  stripePayoutId: string;
  status: 'pending' | 'paid' | 'failed';
  createdAt: Date;
}
```

### Updated `User` model (2 new coach fields)

```typescript
stripeAccountId?: string;             // Stripe Connect account ID
stripeOnboardingComplete?: boolean;   // true after coach completes bank onboarding
```

---

## Cloud Functions

### `createPaymentIntent` (HTTPS callable)
**Input:** `{ invoiceId: string }`  
**Steps:**
1. Fetch invoice from Firestore — verify status is `sent`, verify caller is the `clientId`
2. Fetch coach user doc — get `stripeAccountId`
3. Create Stripe PaymentIntent:
   - `amount`: invoice amount in cents
   - `currency`: 'usd'
   - `application_fee_amount`: `Math.round(amount * 0.05)`
   - `transfer_data.destination`: coach's `stripeAccountId`
4. Update invoice doc: set `stripePaymentIntentId`
5. Return `{ clientSecret }` to app

### `createConnectOnboarding` (HTTPS callable)
**Input:** none (uses `request.auth.uid`)  
**Steps:**
1. Check if coach already has a Stripe account (`stripeAccountId` on user doc)
2. If not: create Stripe Express account → save `stripeAccountId` to Firestore
3. Create Stripe Account Link with `type: 'account_onboarding'`, `return_url`, `refresh_url`
4. Return `{ url }` to app → app opens in `expo-web-browser`

### `createPayout` (HTTPS callable)
**Input:** `{ amount: number }` (in cents)  
**Steps:**
1. Verify caller is a coach with `stripeOnboardingComplete: true`
2. Call Stripe `payouts.create` on the coach's connected account
3. Create `payouts/` Firestore doc with status `pending`
4. Return `{ payoutId }`

### `stripeWebhook` (HTTPS trigger — public endpoint)
Verifies Stripe webhook signature, handles:
- `payment_intent.succeeded` → update invoice `status: 'paid'`, set `paidAt`
- `account.updated` → if `charges_enabled: true`, set `stripeOnboardingComplete: true` on user doc
- `payout.paid` → update payout doc `status: 'paid'`

### `onNewInvoice` (Firestore trigger: `invoices/{invoiceId}` onCreate)
- Fetch athlete's `pushToken` and `notificationPrefs`
- If `notificationPrefs.payment !== false`, send push:
  - Title: "💳 New Invoice"
  - Body: `"${coachName} sent you an invoice for $${amount} — ${description}"`
  - Data: `{ type: 'invoice', invoiceId }`

---

## Navigation

**Push notification tap** (`type: 'invoice'`):  
Add handler in `usePushNotifications.ts`:
```typescript
router.push(`/(tabs)/payments/invoice/${data.invoiceId}`);
```

**Tab bar:**  
Replace existing "Invoices" tab in `app/(tabs)/_layout.tsx` with "Payments" tab pointing to `/(tabs)/payments`.

---

## Firestore Security Rules

Add to `firestore.rules`:
```
match /invoices/{invoiceId} {
  allow read: if request.auth.uid == resource.data.coachId
               || request.auth.uid == resource.data.clientId;
  allow create: if request.auth.uid == request.resource.data.coachId;
  allow update: if request.auth.uid == resource.data.coachId
               || request.auth.uid == resource.data.clientId;
}

match /payouts/{payoutId} {
  allow read: if request.auth.uid == resource.data.coachId;
}
```

---

## Implementation Order

1. `src/models/index.ts` — update Invoice, add Payout, add Stripe fields to User
2. `firestore.rules` — add invoices + payouts rules
3. `functions/` — install `stripe` package, add 4 Cloud Functions, update `firebase.json` with webhook endpoint
4. `src/services/stripe.ts` — init Stripe React Native with publishable key
5. `src/hooks/usePayments.ts` — Firestore queries for invoices (coach + athlete views) and payouts
6. `app/(tabs)/payments/_layout.tsx` — sub-tab navigator
7. `app/(tabs)/payments/invoices.tsx` — invoice list (role-aware)
8. `app/(tabs)/payments/payouts.tsx` — coach wallet + withdraw
9. `app/(tabs)/payments/history.tsx` — payment history (role-aware)
10. `app/(tabs)/payments/new-invoice.tsx` — create invoice form
11. `app/(tabs)/payments/invoice/[id].tsx` — invoice detail + PaymentSheet
12. `app/(tabs)/settings/index.tsx` — add "Connect Bank Account" row
13. `app/(tabs)/_layout.tsx` — replace Invoices tab with Payments tab
14. `src/hooks/usePushNotifications.ts` — add invoice notification tap handler

---

## Pre-Launch Checklist (Manual Steps)

- [ ] Create Stripe account at stripe.com and enable Connect
- [ ] Add Stripe publishable key to `app.json` extra config
- [ ] Add Stripe secret key + webhook signing secret to Firebase environment config
- [ ] Register webhook endpoint in Stripe dashboard pointing to `stripeWebhook` Cloud Function URL
- [ ] Set `return_url` and `refresh_url` for Connect onboarding (can use a deep link or simple web page)
- [ ] Deploy updated Cloud Functions: `firebase deploy --only functions`
- [ ] Test end-to-end on physical device (Stripe PaymentSheet requires real device)
