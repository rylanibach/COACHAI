# CoachAI Roadmap

**Goal:** Full-time income from a two-sided coach + client fitness platform ($5K–$15K+/mo)

---

## ✅ Shipped

| Feature | Notes |
|---------|-------|
| Coach + client accounts | Firebase Auth, role-based onboarding |
| Workout logging | Exercises, sets, reps, weight, notes |
| Calorie / nutrition logging | Food database search (USDA), daily totals |
| Coach ↔ client messaging | Real-time Firestore chat |
| Client management | Coaches see connected clients, invite flow |
| Appointments / calendar | Scheduling between coach and client |
| Payments (Stripe) | Coach subscription billing via RevenueCat/Stripe |
| Apple Health / Health Connect | Import workouts from HealthKit (iOS) and Health Connect (Android) |
| Push notifications (code) | Cloud Functions triggers + client hook — needs Firebase Blaze + EAS setup to activate |

---

## 🔜 Up Next

### 1. Push notifications — activate
*Code is written. Needs one-time manual setup.*
- [ ] Upgrade Firebase to Blaze plan
- [ ] Run `npx eas init` to register EAS project ID
- [ ] Deploy Cloud Functions: `cd functions && npm install && firebase deploy --only functions`
- [ ] Test on physical device — verify `users/{uid}.pushToken` in Firestore

---

## 📋 Backlog

Features are ordered by revenue + retention impact. Each item links to a brainstorm → spec → plan → build workflow when started.

---

### 2. In-app client payments
Coaches set a monthly rate; clients pay inside the app via Stripe. CoachAI takes a platform cut (5–10%). Turns every coach signup into recurring revenue for the platform.

**Key flows:**
- Coach sets pricing on their profile
- Client browses coach profile, taps "Work with [Coach]" → Stripe checkout
- Coach receives payout via Stripe Connect
- Platform fee deducted automatically
- Coach billing dashboard (revenue, active clients, payout status)

**Dependencies:** Stripe already installed (`@stripe/stripe-react-native`)

---

### 3. Workout program builder
Coaches create multi-week structured programs and assign them to clients. Clients follow day-by-day. The core coaching workflow — without it coaches recreate workouts manually every week.

**Key flows:**
- Coach creates program: name, weeks, days, exercises per day
- Assigns program to one or more clients with a start date
- Client sees "Today's Workout" card on home screen
- Client logs each session; coach sees completion status
- Program library (coach's saved templates)

---

### 4. Check-in system
Weekly coach-defined check-in form (weight, sleep, energy, stress, photos, notes). Clients fill it out; coaches see a rolling dashboard. Creates a weekly ritual that keeps both sides engaged.

**Key flows:**
- Coach creates check-in template (selects fields)
- Client receives push reminder every week
- Client submits check-in with optional progress photo
- Coach sees check-in history per client in a timeline view
- Coach can reply / leave feedback on a check-in

---

### 5. Progress photos
Clients upload weekly check-in photos stored in Firebase Storage, visible to their coach in a before/after timeline. The #1 thing fitness coaches request from clients.

**Key flows:**
- Client uploads photo from camera or gallery
- Photos tagged with date and body weight
- Coach views photo timeline per client
- Side-by-side comparison view (before vs. current)

*Note: Can ship as part of the check-in system (item 4) or standalone.*

---

### 6. Progress charts
Line charts for bodyweight, workout volume, and calories over time. Takes data already stored in Firestore and makes trends visible.

**Key charts:**
- Bodyweight over time (from check-ins)
- Daily calorie intake vs. target
- Weekly workout volume (total sets × reps × weight)
- Steps / active calories (from health integration)

**Dependencies:** Needs a charting library (Victory Native or react-native-gifted-charts)

---

### 7. AI workout generation
Coach types a prompt ("3-day beginner strength program, no equipment") → Claude generates a full program the coach can edit and assign. Claude API is already integrated.

**Key flows:**
- Coach opens program builder → taps "Generate with AI"
- Types free-form description
- AI returns structured program (days, exercises, sets/reps)
- Coach reviews, edits, saves, assigns to clients

**Dependencies:** Claude API already installed (`@anthropic-ai/sdk`)

---

### 8. Nutrition targets + macro tracking
Coaches set daily calorie/protein/carb/fat targets per client. Clients see progress toward targets on the nutrition screen. Deepens the existing calorie logging feature.

**Key flows:**
- Coach sets macro targets per client (or uses AI suggestions based on goal)
- Client's nutrition log shows progress rings (calories, protein, carbs, fat)
- Coach sees client's daily nutrition compliance in dashboard

---

### 9. Coach marketplace / discovery
Public coach profiles with specialty, price, and rating. Athletes browse and request a coach without a prior connection. Grows platform supply and demand organically.

**Key flows:**
- Coach fills out public profile (bio, specialty, price, certifications, photo)
- Client browses marketplace (filter by specialty, price range)
- Client taps "Request Coach" → coach accepts/declines
- Rating + review after first month

---

### 10. Video exercise demos
Coaches attach short video clips to exercises to show proper form. Stored in Firebase Storage, played inline in the workout log.

**Key flows:**
- Coach records or uploads a video for an exercise
- Video thumbnail shown on exercise card in client's log
- Client taps to play inline
- Global exercise library with coach-uploaded demos

---

## 🗓 Suggested Build Order

| # | Feature | Why now |
|---|---------|---------|
| 1 | Push notifications (activate) | Already built — just needs setup |
| 2 | In-app client payments | Platform revenue engine |
| 3 | Workout program builder | Core coach workflow, biggest retention driver |
| 4 | Check-in system + progress photos | Weekly habit loop, coach accountability |
| 5 | Progress charts | High perceived value, fast to build |
| 6 | AI workout generation | Differentiator, coach time-saver |
| 7 | Nutrition targets + macros | Deepens existing feature |
| 8 | Coach marketplace | Growth lever once supply exists |
| 9 | Video exercise demos | Polish, increases perceived quality |
