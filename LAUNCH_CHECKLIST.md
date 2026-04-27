# Pre-Launch Checklist

## Payments (Stripe Connect)

- [ ] Replace Stripe publishable key placeholder in `app.json` → `extra.stripePublishableKey`
- [ ] Set Cloud Function secrets:
  ```
  firebase functions:secrets:set STRIPE_SECRET_KEY
  firebase functions:secrets:set STRIPE_WEBHOOK_SECRET
  ```
- [ ] Update `return_url` + `refresh_url` placeholders in `functions/src/index.ts` → `createConnectOnboarding` (use your app's deep link scheme)
- [ ] Deploy functions + rules: `cd functions && npm install && firebase deploy --only functions,firestore:rules`
- [ ] Register `stripeWebhook` URL in Stripe Dashboard → Developers → Webhooks

## Push Notifications

- [ ] Run `npx eas init` → copy EAS project ID into `usePushNotifications.ts`
- [ ] Upgrade Firebase project to Blaze plan (required for Cloud Functions)
- [ ] Deploy notification Cloud Functions: `firebase deploy --only functions`

## Food Database

- [ ] Replace `usdaApiKey: "DEMO_KEY"` in `app.json` with a real key from https://fdc.nal.usda.gov/api-guide.html — the demo key is rate-limited to 30 requests/hour/IP

## General

- [ ] Test end-to-end on a **physical device** (PaymentSheet + push notifications don't work on simulator)
- [ ] Verify Stripe Connect onboarding flow with a test Express account
- [ ] Confirm push token is saved to Firestore after first sign-in on device
