# CoachAI — AI-Powered Practice Management for Coaches & Consultants

**Date:** 2026-04-15
**Status:** Draft

## Context

Coaches, consultants, and tutors spend 30-40% of their working time on admin tasks: writing session notes, tracking client progress, creating homework/worksheets, and drafting follow-up communications. Most use a fragmented toolset (Calendly + Google Docs + spreadsheets + email). No mobile-first app exists that combines practice management with AI-powered content generation for this audience.

This app targets a growing market (coaching industry $20B+) with strong willingness-to-pay for business tools, and differentiates through AI features that save hours per week.

**Goal:** Build a cross-platform mobile app generating $5K-$15K+/month in subscription revenue within 12-18 months of launch.

## Target Users

- Life coaches, executive coaches, career coaches
- Business consultants
- Tutors and educators
- Fitness coaches and wellness practitioners
- Therapists (non-clinical use)

**Common traits:** Run 1-on-1 or small-group service businesses, manage 5-50+ active clients, need to track sessions and client progress, currently using 3-5 disconnected tools.

## Tech Stack

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Frontend | React Native + Expo | Cross-platform (iOS + Android) from one codebase. Leverages existing web/JS skills. Expo simplifies build/deploy. |
| Backend/DB | Firebase (Firestore + Auth + Cloud Functions) | Free tier sufficient for MVP. Scales naturally. Real-time sync. No server management. |
| AI | Claude API (Anthropic) | Powers all AI features. Pay-per-use pricing keeps upfront costs near zero. High-quality text generation. |
| Subscriptions | RevenueCat | Manages App Store + Play Store subscriptions. Free under $2.5K MRR. Handles receipt validation, webhooks, analytics. |
| Notifications | Expo Push Notifications | Free, built into Expo. Handles session reminders. |

## Monetization

| Tier | Price | Limits & Features |
|------|-------|-------------------|
| **Free** | $0/month | 3 active clients, basic session logging, manual notes, 1 invoice/month |
| **Pro** | $9.99/month | Unlimited clients, AI session notes, AI follow-up emails, session analytics, unlimited invoicing |
| **Premium** | $19.99/month | Everything in Pro + AI client insights & progress reports, AI content generator (worksheets, action plans, homework), exportable PDF reports |

**Annual pricing:** 20% discount ($95.88/yr Pro, $191.88/yr Premium) to reduce churn and improve LTV.

**Revenue projections (conservative):**
- Month 6: ~200 paid subscribers, ~$2K MRR
- Month 12: ~800 paid subscribers, ~$8K MRR
- Month 18: ~1,500 paid subscribers, ~$15K MRR

## Core Features

### 1. Client Management

- **Client profiles:** Name, email, phone, photo, coaching type, goals, start date, custom notes
- **Client dashboard:** Upcoming sessions, recent notes, quick-glance progress summary
- **Organization:** Tags and categories (e.g., "executive coaching", "active", "high-priority")
- **Search and filter:** Find clients by name, tag, or status

### 2. Session Tracking

- **Scheduling:** Create sessions with date, time, duration, location/link
- **Reminders:** Push notifications before sessions (configurable: 15min, 1hr, 1 day)
- **Quick-capture notes:** Text input during or after sessions; leverages device's built-in dictation (not custom transcription — that's post-MVP)
- **Session history:** Full chronological log per client, searchable across all sessions
- **Session templates:** Pre-defined structures for different session types (initial consultation, follow-up, review)

### 3. AI Session Notes (Pro+)

- **Input:** User enters rough bullet points, voice recording, or freeform text from a session
- **AI output:** Structured, professional session notes containing:
  - Key discussion points
  - Client's stated goals and blockers
  - Action items for the client (with suggested deadlines)
  - Follow-up topics for next session
  - Mood/energy assessment (based on user's input)
- **Editing:** Notes are fully editable after generation
- **Sharing:** One-tap copy, email, or export as PDF

### 4. AI Follow-Up Generator (Pro+)

- **Trigger:** After completing a session and generating notes
- **AI output:** Personalized follow-up email draft including:
  - Warm greeting referencing session context
  - Summary of what was discussed
  - Action items with clear next steps
  - Encouragement and accountability nudge
  - Next session reminder
- **Customization:** Tone control (professional, warm, casual), length preference
- **Delivery:** Copy to clipboard, open in email client, or share directly

### 5. AI Client Insights (Premium)

- **Analysis scope:** AI reviews full session history for a given client
- **Outputs:**
  - Recurring themes and patterns across sessions
  - Progress trajectory (improving, plateauing, regressing areas)
  - Areas of concern to address
  - Suggested talking points for next session
  - Client progress report (shareable PDF)
- **Refresh:** Re-generates after each new session

### 6. AI Content Generator (Premium)

- **Personalized homework:** AI creates assignments tailored to client's goals and recent session content
- **Action plans:** Step-by-step plans with timelines based on client objectives
- **Worksheets:** Based on common coaching frameworks:
  - GROW model (Goal, Reality, Options, Will)
  - Wheel of Life assessment
  - SMART goal worksheets
  - Values clarification exercises
- **Customization:** User can specify framework, focus area, difficulty level
- **Output:** Formatted for sharing via email or PDF export

### 7. Simple Invoicing

- **Create invoices:** Per session or package pricing
- **Client-linked:** Auto-populate client details
- **Status tracking:** Sent, viewed, paid, overdue
- **Reminders:** Automatic payment reminder notifications
- **Export:** PDF generation for records/accounting
- *Note: Payment processing (Stripe integration) is a post-MVP enhancement*

## Screens & Navigation

### Tab Navigation (Bottom Bar)
1. **Home** — Today's dashboard
2. **Clients** — Client list and management
3. **Calendar** — Session schedule view
4. **AI Tools** — Content generator and reports
5. **Settings** — Profile, subscription, preferences

### Key Screens

| Screen | Purpose |
|--------|---------|
| Home Dashboard | Today's sessions, quick actions (add client, log session), stats (active clients, sessions this week) |
| Client List | Searchable, filterable directory of all clients with status indicators |
| Client Detail | Tabbed view: Profile, Sessions, AI Insights, Invoices |
| New/Edit Client | Form for client profile creation and editing |
| Session View | Session details, notes input area, AI generation buttons |
| AI Notes Generator | Input area + generated output with edit/save/share actions |
| AI Follow-Up | Generated email draft with tone/length controls |
| AI Insights | Client analysis dashboard with patterns, progress, suggestions |
| AI Content Generator | Framework selector, customization options, generated content |
| Invoice Creator | Line items, totals, client selection, send/export |
| Settings | Account, subscription management (via RevenueCat), notification preferences, data export |

## Data Model (Firestore)

### Collections

```
users/{userId}
  - email, displayName, photoURL, subscriptionTier, createdAt

users/{userId}/clients/{clientId}
  - name, email, phone, photo, goals, tags[], coachingType, status, startDate, notes, createdAt

users/{userId}/clients/{clientId}/sessions/{sessionId}
  - date, duration, location, rawNotes, aiNotes, actionItems[], followUpEmail, mood, createdAt

users/{userId}/clients/{clientId}/insights/{insightId}
  - generatedAt, themes[], progressSummary, concerns[], suggestedTopics[], reportPDF

users/{userId}/clients/{clientId}/content/{contentId}
  - type (homework|actionPlan|worksheet), framework, content, createdAt

users/{userId}/clients/{clientId}/invoices/{invoiceId}
  - amount, description, status (draft|sent|paid|overdue), dueDate, pdfURL, createdAt
```

## AI Prompt Strategy

All AI features use the Claude API with structured system prompts:

- **Session Notes:** System prompt defines the coach's context and output format. User message contains raw session input. Temperature: 0.3 (factual, structured).
- **Follow-Up Emails:** System prompt sets tone and format. Includes session notes as context. Temperature: 0.5 (warm but professional).
- **Client Insights:** System prompt defines analysis framework. Full session history provided as context. Temperature: 0.2 (analytical).
- **Content Generator:** System prompt defines coaching framework templates. Client goals and recent sessions as context. Temperature: 0.6 (creative but structured).

**Cost management:** Token usage is tracked per user. Free tier gets 0 AI calls. Pro gets ~50 AI calls/month. Premium gets unlimited. Estimated API cost per AI call: $0.01-0.05 depending on context length.

## Security & Privacy

- Firebase Auth for authentication (email/password + social login)
- Firestore security rules: users can only access their own data
- Client data is encrypted at rest (Firebase default)
- No client data is stored by the AI provider (Claude API stateless)
- Privacy policy and terms of service required for App Store approval
- GDPR considerations: data export and deletion features included

## App Store Strategy

- **App Store Optimization (ASO):** Keyword research targeting "coaching app", "session notes", "client management coach", "AI coaching assistant"
- **Screenshots:** Show AI features prominently (before/after of raw notes vs. AI-generated notes)
- **Free tier as funnel:** Generous enough to be useful (3 clients), limited enough to drive upgrades
- **Ratings prompt:** After 5th session logged (engaged users), prompt for App Store review
- **Categories:** Business (primary), Productivity (secondary)

## Post-MVP Roadmap

1. **Stripe payment integration** — Accept payments directly through invoices
2. **Calendar sync** — Google Calendar and Apple Calendar integration
3. **Voice recording + transcription** — Record sessions and auto-transcribe
4. **Group session support** — Manage workshops and group coaching
5. **Client portal** — Web link where clients can view their notes, homework, and progress
6. **Templates marketplace** — Share/sell coaching templates
7. **Team features** — Multi-coach practice management

## Verification Plan

1. **Unit tests:** Jest + React Native Testing Library for components and business logic
2. **AI integration tests:** Mock Claude API responses, verify prompt construction and output parsing
3. **E2E tests:** Detox for critical flows (onboarding, add client, log session, generate AI notes)
4. **Manual testing:** Test on physical iOS and Android devices via Expo Go
5. **Subscription testing:** Use RevenueCat sandbox for purchase flow verification
6. **App Store review:** Submit to TestFlight (iOS) and Internal Testing (Android) before public launch
