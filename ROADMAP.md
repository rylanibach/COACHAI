# Product Roadmap

## 1. App Name / Rebrand

**Current names in use:** FitCoach, FitConnect

The app has grown into a two-sided platform where athletes and coaches both have meaningful roles. The name should reflect that relationship rather than focusing on one side.

**Candidate names:**

| Name | Feel |
|---|---|
| **TrainLink** | Emphasizes the coach↔athlete connection; clean, memorable |
| **ConnectFit** | Familiar pattern, highlights the social/matching angle |
| **AthleteIQ** | Positions the platform as intelligent, athlete-first |
| **PaceUp** | Action-oriented, works for all sport types |

> **Decision required before App Store submission.** The final name drives ASO keywords, bundle ID, and all store assets. Choose the name before any submission prep begins.

**Effort:** S (naming decision) · M (code + asset rebrand once name is chosen)

---

## 2. Nutrition Database

Build a searchable food database so athletes can log meals by searching food names rather than entering macros manually.

**Scope:**
- Integrate USDA FoodData Central API (free, ~1M foods) as the baseline
- Layer in popular chain restaurant items (e.g., Chipotle, McDonald's, Starbucks) via a curated supplemental dataset or Nutritionix API
- Full-text search with autocomplete
- Support custom foods (user-defined entries)
- Cache recent/frequent searches locally

**Effort:** L

---

## 3. Calorie & Goal Program

Allow athletes to set a weight or fitness goal, then receive a personalized calorie target and a structured program to reach it.

**Scope:**
- Onboarding inputs: height, weight, age, sex, activity level
- TDEE calculation using Mifflin-St Jeor + activity multiplier
- Goal types: lose weight, maintain, gain muscle
- Auto-calculated daily calorie target with macro split suggestions (protein/carbs/fat)
- Visual program timeline (e.g., "reach goal in ~10 weeks at current deficit")
- Progress tracking: weight check-ins vs. projected curve
- Recalculates targets as weight changes

**Effort:** M

---

## 4. Coach Nutrition Review

Give coaches visibility into their connected athletes' nutrition logs directly inside the Clients tab, so they can provide informed feedback without leaving the app.

**Scope:**
- Clients tab: tap an athlete → Nutrition sub-tab
- View daily log summary (calories in vs. target, macro breakdown)
- Scroll historical days
- Coach can leave a comment/note on a given day's log
- Athlete privacy setting to opt in/out of coach nutrition access

**Effort:** M

---

## 5. Push Notifications

Replace in-app-only alerts with real device push notifications via FCM (Android) and APNs (iOS).

**Scope:**
- FCM + APNs setup with Expo Notifications or bare React Native push libraries
- Notification types:
  - New message received
  - Appointment/session reminder (configurable lead time)
  - Coach request accepted/declined
  - Athlete connection request received
- Backend: Cloud Functions trigger on Firestore writes → send push via FCM/APNs
- User-level notification preferences (per type, on/off)
- Handle foreground vs. background notification display

**Effort:** L
