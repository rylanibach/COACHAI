# CoachAI Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a cross-platform mobile app (iOS + Android) that helps coaches and consultants manage clients, track sessions, and leverage AI to auto-generate session notes, follow-up emails, client insights, and coaching content.

**Architecture:** React Native + Expo Router app with Firebase backend (Firestore for data, Auth for authentication, Cloud Functions for server-side logic). Claude API powers all AI features via a shared service layer. RevenueCat manages subscription tiers (Free/Pro/Premium). The app follows a hooks-based architecture where each data domain (clients, sessions, invoices) has a dedicated custom hook wrapping Firestore operations.

**Tech Stack:** React Native, Expo (SDK 52+), Expo Router, TypeScript, Firebase (Firestore, Auth, Cloud Functions), Claude API (Anthropic), RevenueCat, Jest, React Native Testing Library, Detox

**Spec:** `docs/superpowers/specs/2026-04-15-coachai-design.md`

---

## File Structure

```
appstore/
├── app.json                          # Expo config
├── babel.config.js
├── tsconfig.json
├── firestore.rules                   # Firestore security rules
├── firebase.json                     # Firebase project config
├── src/
│   ├── app/                          # Expo Router file-based routing
│   │   ├── _layout.tsx               # Root layout (auth gate + providers)
│   │   ├── (auth)/
│   │   │   ├── _layout.tsx           # Auth stack layout
│   │   │   ├── sign-in.tsx
│   │   │   └── sign-up.tsx
│   │   └── (tabs)/
│   │       ├── _layout.tsx           # Bottom tab layout
│   │       ├── index.tsx             # Home dashboard
│   │       ├── clients/
│   │       │   ├── _layout.tsx       # Client stack navigator
│   │       │   ├── index.tsx         # Client list
│   │       │   ├── [id].tsx          # Client detail
│   │       │   └── new.tsx           # New client form
│   │       ├── calendar.tsx          # Calendar/schedule view
│   │       ├── ai-tools/
│   │       │   ├── _layout.tsx       # AI tools stack
│   │       │   ├── index.tsx         # AI tools menu
│   │       │   ├── notes.tsx         # AI session notes generator
│   │       │   ├── follow-up.tsx     # AI follow-up email generator
│   │       │   ├── insights.tsx      # AI client insights
│   │       │   └── content.tsx       # AI content generator
│   │       └── settings.tsx          # Settings screen
│   ├── components/
│   │   ├── ui/                       # Generic UI primitives
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Badge.tsx
│   │   │   └── LoadingSpinner.tsx
│   │   ├── ClientCard.tsx            # Client list item
│   │   ├── SessionCard.tsx           # Session list item
│   │   ├── InvoiceCard.tsx           # Invoice list item
│   │   ├── AIOutputCard.tsx          # Shared AI-generated content display
│   │   └── PaywallGate.tsx           # Subscription tier gate
│   ├── services/
│   │   ├── firebase.ts              # Firebase init + Firestore helpers
│   │   ├── claude.ts                # Claude API service layer
│   │   └── revenueCat.ts            # RevenueCat init + entitlements
│   ├── hooks/
│   │   ├── useAuth.ts               # Auth state + sign-in/sign-up/sign-out
│   │   ├── useClients.ts            # Client CRUD operations
│   │   ├── useSessions.ts           # Session CRUD operations
│   │   ├── useInvoices.ts           # Invoice CRUD operations
│   │   ├── useSubscription.ts       # Subscription tier + entitlement checks
│   │   └── useAI.ts                 # AI generation hooks (notes, follow-up, insights, content)
│   ├── models/
│   │   └── index.ts                 # TypeScript types for all Firestore documents
│   └── utils/
│       ├── constants.ts             # App-wide constants (colors, tier names, etc.)
│       ├── formatters.ts            # Date, currency, text formatters
│       └── prompts.ts               # Claude API prompt templates
├── __tests__/
│   ├── services/
│   │   ├── claude.test.ts
│   │   └── firebase.test.ts
│   ├── hooks/
│   │   ├── useClients.test.ts
│   │   ├── useSessions.test.ts
│   │   ├── useInvoices.test.ts
│   │   └── useAI.test.ts
│   ├── components/
│   │   ├── ClientCard.test.tsx
│   │   ├── SessionCard.test.tsx
│   │   └── PaywallGate.test.tsx
│   └── utils/
│       ├── formatters.test.ts
│       └── prompts.test.ts
└── e2e/
    ├── onboarding.test.ts
    ├── client-flow.test.ts
    └── ai-notes.test.ts
```

---

## Phase 1: Foundation

### Task 1: Expo Project Scaffolding

**Files:**
- Create: `app.json`, `tsconfig.json`, `babel.config.js`, `package.json` (via Expo CLI)
- Create: `src/app/_layout.tsx`
- Create: `src/utils/constants.ts`

- [ ] **Step 1: Create Expo project with TypeScript template**

```bash
cd /Users/rylanibach/appstore
npx create-expo-app@latest . --template tabs
```

Select TypeScript when prompted. This scaffolds the project with Expo Router tab navigation already configured.

- [ ] **Step 2: Clean up default template files**

Remove the default example screens and components that come with the template. We'll replace them with our own structure.

```bash
rm -rf app/(tabs)/explore.tsx app/(tabs)/index.tsx app/+not-found.tsx
rm -rf components/ui components/navigation components/__tests__ components/*.tsx
rm -rf constants/ hooks/ scripts/
```

- [ ] **Step 3: Install core dependencies**

```bash
npx expo install firebase @anthropic-ai/sdk react-native-purchases expo-notifications expo-secure-store
npm install --save-dev @testing-library/react-native @testing-library/jest-native jest-expo
```

- [ ] **Step 4: Create the source directory structure**

```bash
mkdir -p src/{app,components/ui,services,hooks,models,utils}
mkdir -p src/app/{\"(auth)\",\"(tabs)\"/clients,\"(tabs)\"/ai-tools}
mkdir -p __tests__/{services,hooks,components,utils}
mkdir -p e2e
```

- [ ] **Step 5: Create constants file**

Create `src/utils/constants.ts`:

```typescript
export const COLORS = {
  primary: '#4F46E5',
  primaryLight: '#818CF8',
  secondary: '#0EA5E9',
  background: '#FFFFFF',
  surface: '#F8FAFC',
  text: '#0F172A',
  textSecondary: '#64748B',
  border: '#E2E8F0',
  success: '#22C55E',
  warning: '#F59E0B',
  error: '#EF4444',
} as const;

export const SUBSCRIPTION_TIERS = {
  FREE: 'free',
  PRO: 'pro',
  PREMIUM: 'premium',
} as const;

export type SubscriptionTier = typeof SUBSCRIPTION_TIERS[keyof typeof SUBSCRIPTION_TIERS];

export const TIER_LIMITS = {
  [SUBSCRIPTION_TIERS.FREE]: {
    maxClients: 3,
    maxInvoicesPerMonth: 1,
    aiCallsPerMonth: 0,
  },
  [SUBSCRIPTION_TIERS.PRO]: {
    maxClients: Infinity,
    maxInvoicesPerMonth: Infinity,
    aiCallsPerMonth: 50,
  },
  [SUBSCRIPTION_TIERS.PREMIUM]: {
    maxClients: Infinity,
    maxInvoicesPerMonth: Infinity,
    aiCallsPerMonth: Infinity,
  },
} as const;
```

- [ ] **Step 6: Update app.json with CoachAI config**

Update `app.json`:

```json
{
  "expo": {
    "name": "CoachAI",
    "slug": "coachai",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon.png",
    "scheme": "coachai",
    "userInterfaceStyle": "automatic",
    "newArchEnabled": true,
    "ios": {
      "supportsTablet": true,
      "bundleIdentifier": "com.coachai.app"
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/images/adaptive-icon.png",
        "backgroundColor": "#4F46E5"
      },
      "package": "com.coachai.app"
    },
    "plugins": [
      "expo-router",
      "expo-secure-store",
      [
        "expo-notifications",
        {
          "icon": "./assets/images/notification-icon.png",
          "color": "#4F46E5"
        }
      ]
    ]
  }
}
```

- [ ] **Step 7: Commit**

```bash
git init
echo "node_modules/\n.expo/\ndist/\n.env" > .gitignore
git add -A
git commit -m "feat: scaffold CoachAI Expo project with dependencies"
```

---

### Task 2: TypeScript Models

**Files:**
- Create: `src/models/index.ts`
- Test: `__tests__/models.test.ts`

- [ ] **Step 1: Write type validation test**

Create `__tests__/models.test.ts`:

```typescript
import type {
  User,
  Client,
  Session,
  Invoice,
  Insight,
  GeneratedContent,
  ClientStatus,
  InvoiceStatus,
  CoachingFramework,
} from '../src/models';

// Type-level tests — these verify the types compile correctly.
// If any type is missing or has the wrong shape, this file won't compile.

describe('Models', () => {
  it('should define a valid User type', () => {
    const user: User = {
      id: '1',
      email: 'coach@example.com',
      displayName: 'Jane Coach',
      photoURL: null,
      subscriptionTier: 'free',
      createdAt: new Date(),
    };
    expect(user.email).toBe('coach@example.com');
  });

  it('should define a valid Client type', () => {
    const client: Client = {
      id: '1',
      name: 'John Doe',
      email: 'john@example.com',
      phone: '555-0100',
      photo: null,
      goals: 'Improve leadership skills',
      tags: ['executive', 'active'],
      coachingType: 'Executive Coaching',
      status: 'active',
      startDate: new Date(),
      notes: '',
      createdAt: new Date(),
    };
    expect(client.name).toBe('John Doe');
  });

  it('should define a valid Session type', () => {
    const session: Session = {
      id: '1',
      clientId: 'c1',
      date: new Date(),
      duration: 60,
      location: 'Zoom',
      rawNotes: 'Discussed goals',
      aiNotes: null,
      actionItems: ['Review chapter 3'],
      followUpEmail: null,
      mood: 'positive',
      createdAt: new Date(),
    };
    expect(session.duration).toBe(60);
  });

  it('should define a valid Invoice type', () => {
    const invoice: Invoice = {
      id: '1',
      clientId: 'c1',
      amount: 150,
      description: 'Coaching session - 1hr',
      status: 'sent',
      dueDate: new Date(),
      pdfURL: null,
      createdAt: new Date(),
    };
    expect(invoice.amount).toBe(150);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest __tests__/models.test.ts
```

Expected: FAIL — cannot resolve `../src/models`

- [ ] **Step 3: Create models file**

Create `src/models/index.ts`:

```typescript
export type ClientStatus = 'active' | 'paused' | 'completed' | 'archived';
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue';
export type SessionMood = 'positive' | 'neutral' | 'challenging' | null;
export type CoachingFramework = 'grow' | 'wheel-of-life' | 'smart-goals' | 'values-clarification';
export type ContentType = 'homework' | 'action-plan' | 'worksheet';

export interface User {
  id: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  subscriptionTier: 'free' | 'pro' | 'premium';
  createdAt: Date;
}

export interface Client {
  id: string;
  name: string;
  email: string;
  phone: string;
  photo: string | null;
  goals: string;
  tags: string[];
  coachingType: string;
  status: ClientStatus;
  startDate: Date;
  notes: string;
  createdAt: Date;
}

export interface Session {
  id: string;
  clientId: string;
  date: Date;
  duration: number; // minutes
  location: string;
  rawNotes: string;
  aiNotes: string | null;
  actionItems: string[];
  followUpEmail: string | null;
  mood: SessionMood;
  createdAt: Date;
}

export interface Invoice {
  id: string;
  clientId: string;
  amount: number;
  description: string;
  status: InvoiceStatus;
  dueDate: Date;
  pdfURL: string | null;
  createdAt: Date;
}

export interface Insight {
  id: string;
  clientId: string;
  generatedAt: Date;
  themes: string[];
  progressSummary: string;
  concerns: string[];
  suggestedTopics: string[];
  reportPDF: string | null;
}

export interface GeneratedContent {
  id: string;
  clientId: string;
  type: ContentType;
  framework: CoachingFramework | null;
  content: string;
  createdAt: Date;
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx jest __tests__/models.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/models/index.ts __tests__/models.test.ts
git commit -m "feat: add TypeScript models for all Firestore collections"
```

---

### Task 3: Firebase Service Layer

**Files:**
- Create: `src/services/firebase.ts`
- Create: `firestore.rules`
- Test: `__tests__/services/firebase.test.ts`

- [ ] **Step 1: Write failing test for Firebase initialization and Firestore helpers**

Create `__tests__/services/firebase.test.ts`:

```typescript
jest.mock('firebase/app', () => ({
  initializeApp: jest.fn(() => ({})),
  getApps: jest.fn(() => []),
  getApp: jest.fn(() => ({})),
}));
jest.mock('firebase/auth', () => ({
  initializeAuth: jest.fn(() => ({})),
  getReactNativePersistence: jest.fn(() => ({})),
}));
jest.mock('firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
  collection: jest.fn(),
  doc: jest.fn(),
  addDoc: jest.fn(),
  updateDoc: jest.fn(),
  deleteDoc: jest.fn(),
  getDocs: jest.fn(),
  getDoc: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  orderBy: jest.fn(),
  Timestamp: {
    fromDate: jest.fn((d: Date) => ({ toDate: () => d })),
    now: jest.fn(() => ({ toDate: () => new Date() })),
  },
}));
jest.mock('expo-secure-store');

import { getFirebaseApp, getDb, getFirebaseAuth } from '../src/services/firebase';

describe('Firebase Service', () => {
  it('should export getFirebaseApp function', () => {
    expect(typeof getFirebaseApp).toBe('function');
  });

  it('should export getDb function', () => {
    expect(typeof getDb).toBe('function');
  });

  it('should export getFirebaseAuth function', () => {
    expect(typeof getFirebaseAuth).toBe('function');
  });

  it('should return an app instance', () => {
    const app = getFirebaseApp();
    expect(app).toBeDefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest __tests__/services/firebase.test.ts
```

Expected: FAIL — cannot resolve `../src/services/firebase`

- [ ] **Step 3: Create Firebase service**

Create `src/services/firebase.ts`:

```typescript
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence, Auth } from 'firebase/auth';
import { getFirestore, Firestore } from 'firebase/firestore';
import * as SecureStore from 'expo-secure-store';

// TODO: Replace with your actual Firebase config from Firebase Console
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
};

let app: FirebaseApp;
let db: Firestore;
let auth: Auth;

export function getFirebaseApp(): FirebaseApp {
  if (!app) {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
  }
  return app;
}

export function getFirebaseAuth(): Auth {
  if (!auth) {
    auth = initializeAuth(getFirebaseApp(), {
      persistence: getReactNativePersistence(SecureStore),
    });
  }
  return auth;
}

export function getDb(): Firestore {
  if (!db) {
    db = getFirestore(getFirebaseApp());
  }
  return db;
}
```

- [ ] **Step 4: Create Firestore security rules**

Create `firestore.rules`:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Users can only read/write their own data
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;

      // Subcollections under a user's document
      match /clients/{clientId} {
        allow read, write: if request.auth != null && request.auth.uid == userId;

        match /sessions/{sessionId} {
          allow read, write: if request.auth != null && request.auth.uid == userId;
        }

        match /insights/{insightId} {
          allow read, write: if request.auth != null && request.auth.uid == userId;
        }

        match /content/{contentId} {
          allow read, write: if request.auth != null && request.auth.uid == userId;
        }

        match /invoices/{invoiceId} {
          allow read, write: if request.auth != null && request.auth.uid == userId;
        }
      }
    }

    // Deny all other access
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

```bash
npx jest __tests__/services/firebase.test.ts
```

Expected: PASS

- [ ] **Step 6: Create .env.example for Firebase config**

Create `.env.example`:

```
EXPO_PUBLIC_FIREBASE_API_KEY=your-api-key
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
EXPO_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-sender-id
EXPO_PUBLIC_FIREBASE_APP_ID=your-app-id
EXPO_PUBLIC_CLAUDE_API_KEY=your-claude-api-key
```

Add `.env` to `.gitignore` if not already there.

- [ ] **Step 7: Commit**

```bash
git add src/services/firebase.ts firestore.rules __tests__/services/firebase.test.ts .env.example
git commit -m "feat: add Firebase service layer and Firestore security rules"
```

---

### Task 4: Auth Hook and Auth Screens

**Files:**
- Create: `src/hooks/useAuth.ts`
- Create: `src/app/(auth)/_layout.tsx`
- Create: `src/app/(auth)/sign-in.tsx`
- Create: `src/app/(auth)/sign-up.tsx`
- Create: `src/app/_layout.tsx`
- Test: `__tests__/hooks/useAuth.test.ts`

- [ ] **Step 1: Write failing test for useAuth hook**

Create `__tests__/hooks/useAuth.test.ts`:

```typescript
import { renderHook, act } from '@testing-library/react-native';

jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn((auth, callback) => {
    // Simulate no user initially
    callback(null);
    return jest.fn(); // unsubscribe
  }),
  signInWithEmailAndPassword: jest.fn(() =>
    Promise.resolve({ user: { uid: '123', email: 'test@test.com' } })
  ),
  createUserWithEmailAndPassword: jest.fn(() =>
    Promise.resolve({ user: { uid: '123', email: 'test@test.com' } })
  ),
  signOut: jest.fn(() => Promise.resolve()),
  updateProfile: jest.fn(() => Promise.resolve()),
}));
jest.mock('../../src/services/firebase', () => ({
  getFirebaseAuth: jest.fn(() => ({})),
  getDb: jest.fn(() => ({})),
}));
jest.mock('firebase/firestore', () => ({
  doc: jest.fn(),
  setDoc: jest.fn(() => Promise.resolve()),
}));

import { useAuth } from '../../src/hooks/useAuth';

describe('useAuth', () => {
  it('should start with user as null and loading as true then resolve', async () => {
    const { result } = renderHook(() => useAuth());
    // After onAuthStateChanged fires with null, loading should be false
    expect(result.current.user).toBeNull();
  });

  it('should expose signIn, signUp, and signOut functions', () => {
    const { result } = renderHook(() => useAuth());
    expect(typeof result.current.signIn).toBe('function');
    expect(typeof result.current.signUp).toBe('function');
    expect(typeof result.current.signOut).toBe('function');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest __tests__/hooks/useAuth.test.ts
```

Expected: FAIL — cannot resolve `../../src/hooks/useAuth`

- [ ] **Step 3: Implement useAuth hook**

Create `src/hooks/useAuth.ts`:

```typescript
import { useState, useEffect, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { getFirebaseAuth, getDb } from '../services/firebase';
import type { User } from '../models';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser: FirebaseUser | null) => {
      if (firebaseUser) {
        setUser({
          id: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || '',
          photoURL: firebaseUser.photoURL,
          subscriptionTier: 'free',
          createdAt: new Date(),
        });
      } else {
        setUser(null);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    await signInWithEmailAndPassword(auth, email, password);
  }, []);

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    const auth = getFirebaseAuth();
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName });
    const db = getDb();
    await setDoc(doc(db, 'users', credential.user.uid), {
      email,
      displayName,
      photoURL: null,
      subscriptionTier: 'free',
      createdAt: new Date(),
    });
  }, []);

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    await firebaseSignOut(auth);
  }, []);

  return { user, loading, signIn, signUp, signOut };
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx jest __tests__/hooks/useAuth.test.ts
```

Expected: PASS

- [ ] **Step 5: Create root layout with auth gate**

Create `src/app/_layout.tsx`:

```typescript
import { useEffect } from 'react';
import { Slot, useRouter, useSegments } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../hooks/useAuth';
import { COLORS } from '../utils/constants';

export default function RootLayout() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!user && !inAuthGroup) {
      router.replace('/(auth)/sign-in');
    } else if (user && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [user, loading, segments]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return <Slot />;
}
```

- [ ] **Step 6: Create auth layout and sign-in screen**

Create `src/app/(auth)/_layout.tsx`:

```typescript
import { Stack } from 'expo-router';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }} />
  );
}
```

Create `src/app/(auth)/sign-in.tsx`:

```typescript
import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Link } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { COLORS } from '../../utils/constants';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { signIn } = useAuth();

  const handleSignIn = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    setLoading(true);
    try {
      await signIn(email, password);
    } catch (error: any) {
      Alert.alert('Sign In Failed', error.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.inner}>
        <Text style={styles.title}>CoachAI</Text>
        <Text style={styles.subtitle}>Sign in to your account</Text>

        <TextInput
          style={styles.input}
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholderTextColor={COLORS.textSecondary}
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholderTextColor={COLORS.textSecondary}
        />

        <TouchableOpacity style={styles.button} onPress={handleSignIn} disabled={loading}>
          <Text style={styles.buttonText}>{loading ? 'Signing in...' : 'Sign In'}</Text>
        </TouchableOpacity>

        <Link href="/(auth)/sign-up" asChild>
          <TouchableOpacity style={styles.linkButton}>
            <Text style={styles.linkText}>Don't have an account? Sign Up</Text>
          </TouchableOpacity>
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  inner: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  title: { fontSize: 36, fontWeight: '700', color: COLORS.primary, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 16, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 32 },
  input: {
    height: 50, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    paddingHorizontal: 16, fontSize: 16, color: COLORS.text, marginBottom: 16,
    backgroundColor: COLORS.surface,
  },
  button: {
    height: 50, backgroundColor: COLORS.primary, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', marginTop: 8,
  },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  linkButton: { marginTop: 16, alignItems: 'center' },
  linkText: { color: COLORS.primary, fontSize: 14 },
});
```

- [ ] **Step 7: Create sign-up screen**

Create `src/app/(auth)/sign-up.tsx`:

```typescript
import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Link } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { COLORS } from '../../utils/constants';

export default function SignUpScreen() {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { signUp } = useAuth();

  const handleSignUp = async () => {
    if (!displayName || !email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      await signUp(email, password, displayName);
    } catch (error: any) {
      Alert.alert('Sign Up Failed', error.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.inner}>
        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>Start managing your coaching practice</Text>

        <TextInput
          style={styles.input}
          placeholder="Full Name"
          value={displayName}
          onChangeText={setDisplayName}
          placeholderTextColor={COLORS.textSecondary}
        />
        <TextInput
          style={styles.input}
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholderTextColor={COLORS.textSecondary}
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          placeholderTextColor={COLORS.textSecondary}
        />

        <TouchableOpacity style={styles.button} onPress={handleSignUp} disabled={loading}>
          <Text style={styles.buttonText}>{loading ? 'Creating Account...' : 'Sign Up'}</Text>
        </TouchableOpacity>

        <Link href="/(auth)/sign-in" asChild>
          <TouchableOpacity style={styles.linkButton}>
            <Text style={styles.linkText}>Already have an account? Sign In</Text>
          </TouchableOpacity>
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  inner: { flex: 1, justifyContent: 'center', paddingHorizontal: 24 },
  title: { fontSize: 36, fontWeight: '700', color: COLORS.primary, textAlign: 'center', marginBottom: 8 },
  subtitle: { fontSize: 16, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 32 },
  input: {
    height: 50, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    paddingHorizontal: 16, fontSize: 16, color: COLORS.text, marginBottom: 16,
    backgroundColor: COLORS.surface,
  },
  button: {
    height: 50, backgroundColor: COLORS.primary, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', marginTop: 8,
  },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  linkButton: { marginTop: 16, alignItems: 'center' },
  linkText: { color: COLORS.primary, fontSize: 14 },
});
```

- [ ] **Step 8: Commit**

```bash
git add src/hooks/useAuth.ts src/app/_layout.tsx src/app/(auth)/ __tests__/hooks/useAuth.test.ts
git commit -m "feat: add auth hook, auth gate, sign-in and sign-up screens"
```

---

### Task 5: Tab Navigation Shell

**Files:**
- Create: `src/app/(tabs)/_layout.tsx`
- Create: `src/app/(tabs)/index.tsx`
- Create: `src/app/(tabs)/calendar.tsx`
- Create: `src/app/(tabs)/settings.tsx`
- Create: `src/app/(tabs)/clients/_layout.tsx`
- Create: `src/app/(tabs)/clients/index.tsx`
- Create: `src/app/(tabs)/ai-tools/_layout.tsx`
- Create: `src/app/(tabs)/ai-tools/index.tsx`

- [ ] **Step 1: Create bottom tab layout**

Create `src/app/(tabs)/_layout.tsx`:

```typescript
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../utils/constants';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textSecondary,
        tabBarStyle: {
          backgroundColor: COLORS.background,
          borderTopColor: COLORS.border,
        },
        headerStyle: { backgroundColor: COLORS.background },
        headerTintColor: COLORS.text,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="clients"
        options={{
          title: 'Clients',
          headerShown: false,
          tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendar',
          tabBarIcon: ({ color, size }) => <Ionicons name="calendar-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="ai-tools"
        options={{
          title: 'AI Tools',
          headerShown: false,
          tabBarIcon: ({ color, size }) => <Ionicons name="sparkles-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => <Ionicons name="settings-outline" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
```

- [ ] **Step 2: Create placeholder screens for each tab**

Create `src/app/(tabs)/index.tsx` (Home Dashboard):

```typescript
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../../utils/constants';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome to CoachAI</Text>
      <Text style={styles.subtitle}>Your coaching dashboard</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background },
  title: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  subtitle: { fontSize: 16, color: COLORS.textSecondary },
});
```

Create `src/app/(tabs)/calendar.tsx`:

```typescript
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../../utils/constants';

export default function CalendarScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Calendar</Text>
      <Text style={styles.subtitle}>Your upcoming sessions</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background },
  title: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  subtitle: { fontSize: 16, color: COLORS.textSecondary },
});
```

Create `src/app/(tabs)/settings.tsx`:

```typescript
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useAuth } from '../../hooks/useAuth';
import { COLORS } from '../../utils/constants';

export default function SettingsScreen() {
  const { user, signOut } = useAuth();

  return (
    <View style={styles.container}>
      <Text style={styles.name}>{user?.displayName || 'Coach'}</Text>
      <Text style={styles.email}>{user?.email}</Text>
      <Text style={styles.tier}>Plan: {user?.subscriptionTier || 'Free'}</Text>

      <TouchableOpacity style={styles.signOutButton} onPress={signOut}>
        <Text style={styles.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, backgroundColor: COLORS.background },
  name: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  email: { fontSize: 16, color: COLORS.textSecondary, marginBottom: 8 },
  tier: { fontSize: 14, color: COLORS.primary, marginBottom: 32, textTransform: 'capitalize' },
  signOutButton: {
    height: 50, borderWidth: 1, borderColor: COLORS.error, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center',
  },
  signOutText: { color: COLORS.error, fontSize: 16, fontWeight: '600' },
});
```

Create `src/app/(tabs)/clients/_layout.tsx`:

```typescript
import { Stack } from 'expo-router';

export default function ClientsLayout() {
  return <Stack />;
}
```

Create `src/app/(tabs)/clients/index.tsx`:

```typescript
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../../../utils/constants';

export default function ClientListScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Clients</Text>
      <Text style={styles.subtitle}>Your client list will appear here</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background },
  title: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  subtitle: { fontSize: 16, color: COLORS.textSecondary },
});
```

Create `src/app/(tabs)/ai-tools/_layout.tsx`:

```typescript
import { Stack } from 'expo-router';

export default function AIToolsLayout() {
  return <Stack />;
}
```

Create `src/app/(tabs)/ai-tools/index.tsx`:

```typescript
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../../../utils/constants';

export default function AIToolsScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>AI Tools</Text>
      <Text style={styles.subtitle}>AI-powered coaching tools</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background },
  title: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 8 },
  subtitle: { fontSize: 16, color: COLORS.textSecondary },
});
```

- [ ] **Step 3: Verify the app compiles**

```bash
npx expo start --clear
```

Open in Expo Go on a device or simulator. Verify all 5 tabs render and navigation works. Press Ctrl+C to stop.

- [ ] **Step 4: Commit**

```bash
git add src/app/(tabs)/
git commit -m "feat: add bottom tab navigation with placeholder screens"
```

---

## Phase 2: Core Data Features

### Task 6: Utility Functions

**Files:**
- Create: `src/utils/formatters.ts`
- Test: `__tests__/utils/formatters.test.ts`

- [ ] **Step 1: Write failing tests for formatters**

Create `__tests__/utils/formatters.test.ts`:

```typescript
import { formatDate, formatTime, formatCurrency, formatDuration, truncateText } from '../src/utils/formatters';

describe('formatters', () => {
  describe('formatDate', () => {
    it('should format a date as "Jan 15, 2026"', () => {
      const date = new Date(2026, 0, 15);
      expect(formatDate(date)).toBe('Jan 15, 2026');
    });
  });

  describe('formatTime', () => {
    it('should format time as "2:30 PM"', () => {
      const date = new Date(2026, 0, 15, 14, 30);
      expect(formatTime(date)).toBe('2:30 PM');
    });
  });

  describe('formatCurrency', () => {
    it('should format a number as USD currency', () => {
      expect(formatCurrency(150)).toBe('$150.00');
    });

    it('should handle zero', () => {
      expect(formatCurrency(0)).toBe('$0.00');
    });
  });

  describe('formatDuration', () => {
    it('should format 60 minutes as "1h"', () => {
      expect(formatDuration(60)).toBe('1h');
    });

    it('should format 90 minutes as "1h 30m"', () => {
      expect(formatDuration(90)).toBe('1h 30m');
    });

    it('should format 30 minutes as "30m"', () => {
      expect(formatDuration(30)).toBe('30m');
    });
  });

  describe('truncateText', () => {
    it('should truncate text longer than maxLength', () => {
      expect(truncateText('Hello World', 5)).toBe('Hello...');
    });

    it('should not truncate text shorter than maxLength', () => {
      expect(truncateText('Hello', 10)).toBe('Hello');
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest __tests__/utils/formatters.test.ts
```

Expected: FAIL

- [ ] **Step 3: Implement formatters**

Create `src/utils/formatters.ts`:

```typescript
export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + '...';
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx jest __tests__/utils/formatters.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/utils/formatters.ts __tests__/utils/formatters.test.ts
git commit -m "feat: add date, currency, duration, and text formatters"
```

---

### Task 7: useClients Hook (Client CRUD)

**Files:**
- Create: `src/hooks/useClients.ts`
- Test: `__tests__/hooks/useClients.test.ts`

- [ ] **Step 1: Write failing test**

Create `__tests__/hooks/useClients.test.ts`:

```typescript
import { renderHook, act } from '@testing-library/react-native';

const mockClients = [
  { id: '1', name: 'Alice', email: 'alice@test.com', phone: '555-0001', photo: null, goals: 'Leadership', tags: ['active'], coachingType: 'Executive', status: 'active', startDate: new Date(), notes: '', createdAt: new Date() },
];

const mockAddDoc = jest.fn(() => Promise.resolve({ id: 'new-id' }));
const mockUpdateDoc = jest.fn(() => Promise.resolve());
const mockDeleteDoc = jest.fn(() => Promise.resolve());
const mockOnSnapshot = jest.fn((query, callback) => {
  callback({
    docs: mockClients.map(c => ({ id: c.id, data: () => ({ ...c, startDate: { toDate: () => c.startDate }, createdAt: { toDate: () => c.createdAt } }) })),
  });
  return jest.fn(); // unsubscribe
});

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  addDoc: (...args: any[]) => mockAddDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  deleteDoc: (...args: any[]) => mockDeleteDoc(...args),
  onSnapshot: (...args: any[]) => mockOnSnapshot(...args),
  query: jest.fn(),
  orderBy: jest.fn(),
  Timestamp: { fromDate: jest.fn((d: Date) => ({ toDate: () => d })) },
}));
jest.mock('../../src/services/firebase', () => ({
  getDb: jest.fn(() => ({})),
}));
jest.mock('../../src/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

import { useClients } from '../../src/hooks/useClients';

describe('useClients', () => {
  it('should load clients from Firestore', () => {
    const { result } = renderHook(() => useClients());
    expect(result.current.clients).toHaveLength(1);
    expect(result.current.clients[0].name).toBe('Alice');
  });

  it('should expose addClient function', () => {
    const { result } = renderHook(() => useClients());
    expect(typeof result.current.addClient).toBe('function');
  });

  it('should expose updateClient function', () => {
    const { result } = renderHook(() => useClients());
    expect(typeof result.current.updateClient).toBe('function');
  });

  it('should expose deleteClient function', () => {
    const { result } = renderHook(() => useClients());
    expect(typeof result.current.deleteClient).toBe('function');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest __tests__/hooks/useClients.test.ts
```

Expected: FAIL

- [ ] **Step 3: Implement useClients hook**

Create `src/hooks/useClients.ts`:

```typescript
import { useState, useEffect, useCallback } from 'react';
import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, Timestamp,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import { useAuth } from './useAuth';
import type { Client } from '../models';

export function useClients() {
  const { user } = useAuth();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setClients([]);
      setLoading(false);
      return;
    }

    const db = getDb();
    const clientsRef = collection(db, 'users', user.id, 'clients');
    const q = query(clientsRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const clientList: Client[] = snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          name: data.name,
          email: data.email,
          phone: data.phone,
          photo: data.photo,
          goals: data.goals,
          tags: data.tags || [],
          coachingType: data.coachingType,
          status: data.status,
          startDate: data.startDate?.toDate() || new Date(),
          notes: data.notes,
          createdAt: data.createdAt?.toDate() || new Date(),
        };
      });
      setClients(clientList);
      setLoading(false);
    });

    return unsubscribe;
  }, [user]);

  const addClient = useCallback(async (clientData: Omit<Client, 'id' | 'createdAt'>) => {
    if (!user) throw new Error('Not authenticated');
    const db = getDb();
    const clientsRef = collection(db, 'users', user.id, 'clients');
    const docRef = await addDoc(clientsRef, {
      ...clientData,
      startDate: Timestamp.fromDate(clientData.startDate),
      createdAt: Timestamp.fromDate(new Date()),
    });
    return docRef.id;
  }, [user]);

  const updateClient = useCallback(async (clientId: string, updates: Partial<Client>) => {
    if (!user) throw new Error('Not authenticated');
    const db = getDb();
    const clientRef = doc(db, 'users', user.id, 'clients', clientId);
    const firestoreUpdates: Record<string, any> = { ...updates };
    if (updates.startDate) {
      firestoreUpdates.startDate = Timestamp.fromDate(updates.startDate);
    }
    delete firestoreUpdates.id;
    delete firestoreUpdates.createdAt;
    await updateDoc(clientRef, firestoreUpdates);
  }, [user]);

  const deleteClient = useCallback(async (clientId: string) => {
    if (!user) throw new Error('Not authenticated');
    const db = getDb();
    const clientRef = doc(db, 'users', user.id, 'clients', clientId);
    await deleteDoc(clientRef);
  }, [user]);

  return { clients, loading, addClient, updateClient, deleteClient };
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx jest __tests__/hooks/useClients.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useClients.ts __tests__/hooks/useClients.test.ts
git commit -m "feat: add useClients hook with CRUD operations"
```

---

### Task 8: Client List and Detail Screens

**Files:**
- Create: `src/components/ClientCard.tsx`
- Modify: `src/app/(tabs)/clients/index.tsx`
- Create: `src/app/(tabs)/clients/[id].tsx`
- Create: `src/app/(tabs)/clients/new.tsx`
- Test: `__tests__/components/ClientCard.test.tsx`

- [ ] **Step 1: Write failing test for ClientCard component**

Create `__tests__/components/ClientCard.test.tsx`:

```typescript
import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { ClientCard } from '../../src/components/ClientCard';
import type { Client } from '../../src/models';

const mockClient: Client = {
  id: '1',
  name: 'Alice Smith',
  email: 'alice@test.com',
  phone: '555-0001',
  photo: null,
  goals: 'Improve leadership',
  tags: ['executive', 'active'],
  coachingType: 'Executive Coaching',
  status: 'active',
  startDate: new Date(2026, 0, 1),
  notes: '',
  createdAt: new Date(),
};

describe('ClientCard', () => {
  it('should render client name', () => {
    const { getByText } = render(<ClientCard client={mockClient} onPress={() => {}} />);
    expect(getByText('Alice Smith')).toBeTruthy();
  });

  it('should render coaching type', () => {
    const { getByText } = render(<ClientCard client={mockClient} onPress={() => {}} />);
    expect(getByText('Executive Coaching')).toBeTruthy();
  });

  it('should render tags', () => {
    const { getByText } = render(<ClientCard client={mockClient} onPress={() => {}} />);
    expect(getByText('executive')).toBeTruthy();
  });

  it('should call onPress when tapped', () => {
    const onPress = jest.fn();
    const { getByText } = render(<ClientCard client={mockClient} onPress={onPress} />);
    fireEvent.press(getByText('Alice Smith'));
    expect(onPress).toHaveBeenCalledWith('1');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest __tests__/components/ClientCard.test.tsx
```

Expected: FAIL

- [ ] **Step 3: Implement ClientCard component**

Create `src/components/ClientCard.tsx`:

```typescript
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS } from '../utils/constants';
import type { Client } from '../models';

interface ClientCardProps {
  client: Client;
  onPress: (clientId: string) => void;
}

export function ClientCard({ client, onPress }: ClientCardProps) {
  return (
    <TouchableOpacity style={styles.card} onPress={() => onPress(client.id)}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{client.name.charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.name}>{client.name}</Text>
        <Text style={styles.type}>{client.coachingType}</Text>
        <View style={styles.tags}>
          {client.tags.map((tag) => (
            <View key={tag} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={[styles.statusDot, { backgroundColor: client.status === 'active' ? COLORS.success : COLORS.textSecondary }]} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', padding: 16,
    backgroundColor: COLORS.background, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.primaryLight,
    justifyContent: 'center', alignItems: 'center', marginRight: 12,
  },
  avatarText: { color: '#FFFFFF', fontSize: 18, fontWeight: '600' },
  info: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  type: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  tags: { flexDirection: 'row', marginTop: 4, gap: 4 },
  tag: { backgroundColor: COLORS.surface, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 },
  tagText: { fontSize: 11, color: COLORS.textSecondary },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
});
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx jest __tests__/components/ClientCard.test.tsx
```

Expected: PASS

- [ ] **Step 5: Build client list screen**

Replace `src/app/(tabs)/clients/index.tsx`:

```typescript
import { View, FlatList, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useClients } from '../../../hooks/useClients';
import { ClientCard } from '../../../components/ClientCard';
import { COLORS } from '../../../utils/constants';

export default function ClientListScreen() {
  const { clients, loading } = useClients();
  const router = useRouter();

  return (
    <View style={styles.container}>
      <FlatList
        data={clients}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <ClientCard client={item} onPress={(id) => router.push(`/(tabs)/clients/${id}`)} />
        )}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No clients yet</Text>
              <Text style={styles.emptySubtitle}>Tap + to add your first client</Text>
            </View>
          ) : null
        }
      />
      <TouchableOpacity style={styles.fab} onPress={() => router.push('/(tabs)/clients/new')}>
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  empty: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 100 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: COLORS.text, marginBottom: 4 },
  emptySubtitle: { fontSize: 14, color: COLORS.textSecondary },
  fab: {
    position: 'absolute', bottom: 24, right: 24, width: 56, height: 56, borderRadius: 28,
    backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4, elevation: 5,
  },
});
```

- [ ] **Step 6: Build new client form screen**

Create `src/app/(tabs)/clients/new.tsx`:

```typescript
import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useClients } from '../../../hooks/useClients';
import { COLORS } from '../../../utils/constants';
import type { ClientStatus } from '../../../models';

export default function NewClientScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [goals, setGoals] = useState('');
  const [coachingType, setCoachingType] = useState('');
  const [loading, setLoading] = useState(false);
  const { addClient } = useClients();
  const router = useRouter();

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Error', 'Client name is required');
      return;
    }
    setLoading(true);
    try {
      await addClient({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        photo: null,
        goals: goals.trim(),
        tags: [],
        coachingType: coachingType.trim() || 'General',
        status: 'active' as ClientStatus,
        startDate: new Date(),
        notes: '',
      });
      router.back();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to add client');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.label}>Name *</Text>
      <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Client name" placeholderTextColor={COLORS.textSecondary} />

      <Text style={styles.label}>Email</Text>
      <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="client@email.com" keyboardType="email-address" autoCapitalize="none" placeholderTextColor={COLORS.textSecondary} />

      <Text style={styles.label}>Phone</Text>
      <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="555-0100" keyboardType="phone-pad" placeholderTextColor={COLORS.textSecondary} />

      <Text style={styles.label}>Coaching Type</Text>
      <TextInput style={styles.input} value={coachingType} onChangeText={setCoachingType} placeholder="e.g. Executive, Life, Career" placeholderTextColor={COLORS.textSecondary} />

      <Text style={styles.label}>Goals</Text>
      <TextInput style={[styles.input, styles.textArea]} value={goals} onChangeText={setGoals} placeholder="What does this client want to achieve?" multiline numberOfLines={4} placeholderTextColor={COLORS.textSecondary} />

      <TouchableOpacity style={styles.saveButton} onPress={handleSave} disabled={loading}>
        <Text style={styles.saveButtonText}>{loading ? 'Saving...' : 'Add Client'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 6, marginTop: 16 },
  input: {
    height: 50, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    paddingHorizontal: 16, fontSize: 16, color: COLORS.text, backgroundColor: COLORS.surface,
  },
  textArea: { height: 100, paddingTop: 12, textAlignVertical: 'top' },
  saveButton: {
    height: 50, backgroundColor: COLORS.primary, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', marginTop: 32,
  },
  saveButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
```

- [ ] **Step 7: Build client detail screen**

Create `src/app/(tabs)/clients/[id].tsx`:

```typescript
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useClients } from '../../../hooks/useClients';
import { COLORS } from '../../../utils/constants';
import { formatDate } from '../../../utils/formatters';

export default function ClientDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { clients, deleteClient } = useClients();
  const router = useRouter();

  const client = clients.find((c) => c.id === id);

  if (!client) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Client not found</Text>
      </View>
    );
  }

  const handleDelete = () => {
    Alert.alert('Delete Client', `Are you sure you want to delete ${client.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteClient(client.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{client.name.charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={styles.name}>{client.name}</Text>
        <Text style={styles.type}>{client.coachingType}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Contact</Text>
        {client.email ? <Text style={styles.detail}>{client.email}</Text> : null}
        {client.phone ? <Text style={styles.detail}>{client.phone}</Text> : null}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Goals</Text>
        <Text style={styles.detail}>{client.goals || 'No goals set'}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Details</Text>
        <Text style={styles.detail}>Status: {client.status}</Text>
        <Text style={styles.detail}>Started: {formatDate(client.startDate)}</Text>
        {client.tags.length > 0 && <Text style={styles.detail}>Tags: {client.tags.join(', ')}</Text>}
      </View>

      {/* Session list and AI insights will be added in later tasks */}

      <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
        <Ionicons name="trash-outline" size={18} color={COLORS.error} />
        <Text style={styles.deleteText}>Delete Client</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24 },
  errorText: { fontSize: 16, color: COLORS.error, textAlign: 'center', marginTop: 40 },
  header: { alignItems: 'center', marginBottom: 32 },
  avatar: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.primaryLight,
    justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
  avatarText: { color: '#FFFFFF', fontSize: 28, fontWeight: '600' },
  name: { fontSize: 24, fontWeight: '700', color: COLORS.text },
  type: { fontSize: 14, color: COLORS.textSecondary, marginTop: 4 },
  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  detail: { fontSize: 16, color: COLORS.text, marginBottom: 4 },
  deleteButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    height: 50, borderWidth: 1, borderColor: COLORS.error, borderRadius: 12, marginTop: 16, gap: 8,
  },
  deleteText: { color: COLORS.error, fontSize: 16, fontWeight: '600' },
});
```

- [ ] **Step 8: Commit**

```bash
git add src/components/ClientCard.tsx src/app/(tabs)/clients/ __tests__/components/ClientCard.test.tsx
git commit -m "feat: add client list, detail, and new client screens"
```

---

### Task 9: useSessions Hook

**Files:**
- Create: `src/hooks/useSessions.ts`
- Test: `__tests__/hooks/useSessions.test.ts`

- [ ] **Step 1: Write failing test**

Create `__tests__/hooks/useSessions.test.ts`:

```typescript
import { renderHook } from '@testing-library/react-native';

const mockSessions = [
  { id: 's1', clientId: 'c1', date: new Date(), duration: 60, location: 'Zoom', rawNotes: 'Notes', aiNotes: null, actionItems: [], followUpEmail: null, mood: 'positive', createdAt: new Date() },
];

const mockAddDoc = jest.fn(() => Promise.resolve({ id: 'new-session-id' }));
const mockUpdateDoc = jest.fn(() => Promise.resolve());
const mockDeleteDoc = jest.fn(() => Promise.resolve());
const mockOnSnapshot = jest.fn((query, callback) => {
  callback({
    docs: mockSessions.map(s => ({
      id: s.id,
      data: () => ({
        ...s,
        date: { toDate: () => s.date },
        createdAt: { toDate: () => s.createdAt },
      }),
    })),
  });
  return jest.fn();
});

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  doc: jest.fn(),
  addDoc: (...args: any[]) => mockAddDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  deleteDoc: (...args: any[]) => mockDeleteDoc(...args),
  onSnapshot: (...args: any[]) => mockOnSnapshot(...args),
  query: jest.fn(),
  orderBy: jest.fn(),
  where: jest.fn(),
  Timestamp: { fromDate: jest.fn((d: Date) => ({ toDate: () => d })) },
}));
jest.mock('../../src/services/firebase', () => ({
  getDb: jest.fn(() => ({})),
}));
jest.mock('../../src/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

import { useSessions } from '../../src/hooks/useSessions';

describe('useSessions', () => {
  it('should load sessions for a client', () => {
    const { result } = renderHook(() => useSessions('c1'));
    expect(result.current.sessions).toHaveLength(1);
    expect(result.current.sessions[0].id).toBe('s1');
  });

  it('should expose addSession function', () => {
    const { result } = renderHook(() => useSessions('c1'));
    expect(typeof result.current.addSession).toBe('function');
  });

  it('should expose updateSession function', () => {
    const { result } = renderHook(() => useSessions('c1'));
    expect(typeof result.current.updateSession).toBe('function');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest __tests__/hooks/useSessions.test.ts
```

Expected: FAIL

- [ ] **Step 3: Implement useSessions hook**

Create `src/hooks/useSessions.ts`:

```typescript
import { useState, useEffect, useCallback } from 'react';
import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, Timestamp,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import { useAuth } from './useAuth';
import type { Session } from '../models';

export function useSessions(clientId: string) {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !clientId) {
      setSessions([]);
      setLoading(false);
      return;
    }

    const db = getDb();
    const sessionsRef = collection(db, 'users', user.id, 'clients', clientId, 'sessions');
    const q = query(sessionsRef, orderBy('date', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const sessionList: Session[] = snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          clientId,
          date: data.date?.toDate() || new Date(),
          duration: data.duration,
          location: data.location,
          rawNotes: data.rawNotes || '',
          aiNotes: data.aiNotes || null,
          actionItems: data.actionItems || [],
          followUpEmail: data.followUpEmail || null,
          mood: data.mood || null,
          createdAt: data.createdAt?.toDate() || new Date(),
        };
      });
      setSessions(sessionList);
      setLoading(false);
    });

    return unsubscribe;
  }, [user, clientId]);

  const addSession = useCallback(async (sessionData: Omit<Session, 'id' | 'clientId' | 'createdAt'>) => {
    if (!user) throw new Error('Not authenticated');
    const db = getDb();
    const sessionsRef = collection(db, 'users', user.id, 'clients', clientId, 'sessions');
    const docRef = await addDoc(sessionsRef, {
      ...sessionData,
      clientId,
      date: Timestamp.fromDate(sessionData.date),
      createdAt: Timestamp.fromDate(new Date()),
    });
    return docRef.id;
  }, [user, clientId]);

  const updateSession = useCallback(async (sessionId: string, updates: Partial<Session>) => {
    if (!user) throw new Error('Not authenticated');
    const db = getDb();
    const sessionRef = doc(db, 'users', user.id, 'clients', clientId, 'sessions', sessionId);
    const firestoreUpdates: Record<string, any> = { ...updates };
    if (updates.date) {
      firestoreUpdates.date = Timestamp.fromDate(updates.date);
    }
    delete firestoreUpdates.id;
    delete firestoreUpdates.clientId;
    delete firestoreUpdates.createdAt;
    await updateDoc(sessionRef, firestoreUpdates);
  }, [user, clientId]);

  const deleteSession = useCallback(async (sessionId: string) => {
    if (!user) throw new Error('Not authenticated');
    const db = getDb();
    const sessionRef = doc(db, 'users', user.id, 'clients', clientId, 'sessions', sessionId);
    await deleteDoc(sessionRef);
  }, [user, clientId]);

  return { sessions, loading, addSession, updateSession, deleteSession };
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx jest __tests__/hooks/useSessions.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useSessions.ts __tests__/hooks/useSessions.test.ts
git commit -m "feat: add useSessions hook for session CRUD"
```

---

### Task 10: Session Screens (New Session + Session List on Client Detail)

**Files:**
- Create: `src/components/SessionCard.tsx`
- Create: `src/app/(tabs)/clients/[id]/new-session.tsx`
- Modify: `src/app/(tabs)/clients/[id].tsx` (add session list)

- [ ] **Step 1: Create SessionCard component**

Create `src/components/SessionCard.tsx`:

```typescript
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../utils/constants';
import { formatDate, formatTime, formatDuration } from '../utils/formatters';
import type { Session } from '../models';

interface SessionCardProps {
  session: Session;
  onPress: (sessionId: string) => void;
}

export function SessionCard({ session, onPress }: SessionCardProps) {
  const hasAINotes = !!session.aiNotes;

  return (
    <TouchableOpacity style={styles.card} onPress={() => onPress(session.id)}>
      <View style={styles.dateColumn}>
        <Text style={styles.dateText}>{formatDate(session.date)}</Text>
        <Text style={styles.timeText}>{formatTime(session.date)}</Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.duration}>{formatDuration(session.duration)}</Text>
        <Text style={styles.location} numberOfLines={1}>{session.location || 'No location'}</Text>
        {session.rawNotes ? (
          <Text style={styles.notes} numberOfLines={1}>{session.rawNotes}</Text>
        ) : null}
      </View>
      {hasAINotes && <Ionicons name="sparkles" size={16} color={COLORS.primary} />}
      {session.actionItems.length > 0 && (
        <View style={styles.actionBadge}>
          <Text style={styles.actionBadgeText}>{session.actionItems.length}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', padding: 16,
    backgroundColor: COLORS.background, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  dateColumn: { marginRight: 12, width: 90 },
  dateText: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  timeText: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  info: { flex: 1 },
  duration: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  location: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  notes: { fontSize: 12, color: COLORS.textSecondary, marginTop: 4, fontStyle: 'italic' },
  actionBadge: {
    backgroundColor: COLORS.primary, borderRadius: 10, width: 20, height: 20,
    justifyContent: 'center', alignItems: 'center', marginLeft: 8,
  },
  actionBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
});
```

- [ ] **Step 2: Add session list to client detail screen**

Update `src/app/(tabs)/clients/[id].tsx` — add the session list section. After the "Details" section and before the delete button, add:

```typescript
// Add these imports at the top:
import { useSessions } from '../../../hooks/useSessions';
import { SessionCard } from '../../../components/SessionCard';

// Inside the component, after getting the client:
const { sessions } = useSessions(id!);

// Add this JSX section after the Details section:
<View style={styles.section}>
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
    <Text style={styles.sectionTitle}>Sessions ({sessions.length})</Text>
    <TouchableOpacity onPress={() => router.push(`/(tabs)/clients/${id}/new-session`)}>
      <Ionicons name="add-circle-outline" size={24} color={COLORS.primary} />
    </TouchableOpacity>
  </View>
  {sessions.map((session) => (
    <SessionCard key={session.id} session={session} onPress={() => {}} />
  ))}
  {sessions.length === 0 && <Text style={styles.detail}>No sessions yet</Text>}
</View>
```

- [ ] **Step 3: Create new session screen**

This will require updating the clients layout to support nested routes. Update `src/app/(tabs)/clients/_layout.tsx`:

```typescript
import { Stack } from 'expo-router';

export default function ClientsLayout() {
  return (
    <Stack>
      <Stack.Screen name="index" options={{ title: 'Clients' }} />
      <Stack.Screen name="new" options={{ title: 'New Client', presentation: 'modal' }} />
      <Stack.Screen name="[id]" options={{ title: 'Client' }} />
    </Stack>
  );
}
```

Create a new session screen as a modal. For Expo Router, create `src/app/(tabs)/clients/new-session.tsx`:

```typescript
import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSessions } from '../../../hooks/useSessions';
import { COLORS } from '../../../utils/constants';
import type { SessionMood } from '../../../models';

export default function NewSessionScreen() {
  const { clientId } = useLocalSearchParams<{ clientId: string }>();
  const [duration, setDuration] = useState('60');
  const [location, setLocation] = useState('');
  const [rawNotes, setRawNotes] = useState('');
  const [mood, setMood] = useState<SessionMood>('positive');
  const [loading, setLoading] = useState(false);
  const { addSession } = useSessions(clientId!);
  const router = useRouter();

  const moods: { value: SessionMood; label: string }[] = [
    { value: 'positive', label: 'Positive' },
    { value: 'neutral', label: 'Neutral' },
    { value: 'challenging', label: 'Challenging' },
  ];

  const handleSave = async () => {
    if (!duration || isNaN(Number(duration))) {
      Alert.alert('Error', 'Please enter a valid duration');
      return;
    }
    setLoading(true);
    try {
      await addSession({
        date: new Date(),
        duration: Number(duration),
        location: location.trim(),
        rawNotes: rawNotes.trim(),
        aiNotes: null,
        actionItems: [],
        followUpEmail: null,
        mood,
      });
      router.back();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to add session');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.label}>Duration (minutes) *</Text>
      <TextInput style={styles.input} value={duration} onChangeText={setDuration} keyboardType="numeric" placeholderTextColor={COLORS.textSecondary} />

      <Text style={styles.label}>Location</Text>
      <TextInput style={styles.input} value={location} onChangeText={setLocation} placeholder="e.g. Zoom, Office, Phone" placeholderTextColor={COLORS.textSecondary} />

      <Text style={styles.label}>Session Notes</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        value={rawNotes}
        onChangeText={setRawNotes}
        placeholder="Quick notes from the session..."
        multiline
        numberOfLines={6}
        placeholderTextColor={COLORS.textSecondary}
      />

      <Text style={styles.label}>Mood</Text>
      <View style={styles.moodRow}>
        {moods.map((m) => (
          <TouchableOpacity
            key={m.value}
            style={[styles.moodButton, mood === m.value && styles.moodButtonActive]}
            onPress={() => setMood(m.value)}
          >
            <Text style={[styles.moodText, mood === m.value && styles.moodTextActive]}>{m.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.saveButton} onPress={handleSave} disabled={loading}>
        <Text style={styles.saveButtonText}>{loading ? 'Saving...' : 'Log Session'}</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 6, marginTop: 16 },
  input: {
    height: 50, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    paddingHorizontal: 16, fontSize: 16, color: COLORS.text, backgroundColor: COLORS.surface,
  },
  textArea: { height: 150, paddingTop: 12, textAlignVertical: 'top' },
  moodRow: { flexDirection: 'row', gap: 8 },
  moodButton: {
    flex: 1, height: 44, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.surface,
  },
  moodButtonActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  moodText: { fontSize: 14, color: COLORS.textSecondary },
  moodTextActive: { color: '#FFFFFF', fontWeight: '600' },
  saveButton: {
    height: 50, backgroundColor: COLORS.primary, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', marginTop: 32,
  },
  saveButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
```

- [ ] **Step 4: Commit**

```bash
git add src/components/SessionCard.tsx src/app/(tabs)/clients/
git commit -m "feat: add session tracking - list, create, and display on client detail"
```

---

### Task 11: useInvoices Hook and Invoice Screen

**Files:**
- Create: `src/hooks/useInvoices.ts`
- Create: `src/components/InvoiceCard.tsx`
- Test: `__tests__/hooks/useInvoices.test.ts`

- [ ] **Step 1: Write failing test**

Create `__tests__/hooks/useInvoices.test.ts`:

```typescript
import { renderHook } from '@testing-library/react-native';

const mockInvoices = [
  { id: 'inv1', clientId: 'c1', amount: 150, description: 'Session', status: 'sent', dueDate: new Date(), pdfURL: null, createdAt: new Date() },
];

const mockAddDoc = jest.fn(() => Promise.resolve({ id: 'new-inv-id' }));
const mockUpdateDoc = jest.fn(() => Promise.resolve());
const mockOnSnapshot = jest.fn((query, callback) => {
  callback({
    docs: mockInvoices.map(i => ({
      id: i.id,
      data: () => ({
        ...i,
        dueDate: { toDate: () => i.dueDate },
        createdAt: { toDate: () => i.createdAt },
      }),
    })),
  });
  return jest.fn();
});

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(), doc: jest.fn(),
  addDoc: (...args: any[]) => mockAddDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  onSnapshot: (...args: any[]) => mockOnSnapshot(...args),
  query: jest.fn(), orderBy: jest.fn(),
  Timestamp: { fromDate: jest.fn((d: Date) => ({ toDate: () => d })) },
}));
jest.mock('../../src/services/firebase', () => ({ getDb: jest.fn(() => ({})) }));
jest.mock('../../src/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));

import { useInvoices } from '../../src/hooks/useInvoices';

describe('useInvoices', () => {
  it('should load invoices for a client', () => {
    const { result } = renderHook(() => useInvoices('c1'));
    expect(result.current.invoices).toHaveLength(1);
    expect(result.current.invoices[0].amount).toBe(150);
  });

  it('should expose addInvoice and updateInvoice', () => {
    const { result } = renderHook(() => useInvoices('c1'));
    expect(typeof result.current.addInvoice).toBe('function');
    expect(typeof result.current.updateInvoice).toBe('function');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest __tests__/hooks/useInvoices.test.ts
```

Expected: FAIL

- [ ] **Step 3: Implement useInvoices hook**

Create `src/hooks/useInvoices.ts`:

```typescript
import { useState, useEffect, useCallback } from 'react';
import {
  collection, doc, addDoc, updateDoc,
  onSnapshot, query, orderBy, Timestamp,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import { useAuth } from './useAuth';
import type { Invoice } from '../models';

export function useInvoices(clientId: string) {
  const { user } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !clientId) {
      setInvoices([]);
      setLoading(false);
      return;
    }

    const db = getDb();
    const invoicesRef = collection(db, 'users', user.id, 'clients', clientId, 'invoices');
    const q = query(invoicesRef, orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const invoiceList: Invoice[] = snapshot.docs.map((doc) => {
        const data = doc.data();
        return {
          id: doc.id,
          clientId,
          amount: data.amount,
          description: data.description,
          status: data.status,
          dueDate: data.dueDate?.toDate() || new Date(),
          pdfURL: data.pdfURL || null,
          createdAt: data.createdAt?.toDate() || new Date(),
        };
      });
      setInvoices(invoiceList);
      setLoading(false);
    });

    return unsubscribe;
  }, [user, clientId]);

  const addInvoice = useCallback(async (invoiceData: Omit<Invoice, 'id' | 'clientId' | 'createdAt'>) => {
    if (!user) throw new Error('Not authenticated');
    const db = getDb();
    const invoicesRef = collection(db, 'users', user.id, 'clients', clientId, 'invoices');
    const docRef = await addDoc(invoicesRef, {
      ...invoiceData,
      clientId,
      dueDate: Timestamp.fromDate(invoiceData.dueDate),
      createdAt: Timestamp.fromDate(new Date()),
    });
    return docRef.id;
  }, [user, clientId]);

  const updateInvoice = useCallback(async (invoiceId: string, updates: Partial<Invoice>) => {
    if (!user) throw new Error('Not authenticated');
    const db = getDb();
    const invoiceRef = doc(db, 'users', user.id, 'clients', clientId, 'invoices', invoiceId);
    const firestoreUpdates: Record<string, any> = { ...updates };
    if (updates.dueDate) {
      firestoreUpdates.dueDate = Timestamp.fromDate(updates.dueDate);
    }
    delete firestoreUpdates.id;
    delete firestoreUpdates.clientId;
    delete firestoreUpdates.createdAt;
    await updateDoc(invoiceRef, firestoreUpdates);
  }, [user, clientId]);

  return { invoices, loading, addInvoice, updateInvoice };
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx jest __tests__/hooks/useInvoices.test.ts
```

Expected: PASS

- [ ] **Step 5: Create InvoiceCard component**

Create `src/components/InvoiceCard.tsx`:

```typescript
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS } from '../utils/constants';
import { formatCurrency, formatDate } from '../utils/formatters';
import type { Invoice } from '../models';

const STATUS_COLORS: Record<string, string> = {
  draft: COLORS.textSecondary,
  sent: COLORS.warning,
  paid: COLORS.success,
  overdue: COLORS.error,
};

interface InvoiceCardProps {
  invoice: Invoice;
  onPress: (invoiceId: string) => void;
}

export function InvoiceCard({ invoice, onPress }: InvoiceCardProps) {
  return (
    <TouchableOpacity style={styles.card} onPress={() => onPress(invoice.id)}>
      <View style={styles.info}>
        <Text style={styles.description}>{invoice.description}</Text>
        <Text style={styles.date}>Due: {formatDate(invoice.dueDate)}</Text>
      </View>
      <View style={styles.right}>
        <Text style={styles.amount}>{formatCurrency(invoice.amount)}</Text>
        <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[invoice.status] || COLORS.textSecondary }]}>
          <Text style={styles.statusText}>{invoice.status}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', padding: 16,
    backgroundColor: COLORS.background, borderBottomWidth: 1, borderBottomColor: COLORS.border,
  },
  info: { flex: 1 },
  description: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  date: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  right: { alignItems: 'flex-end' },
  amount: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  statusBadge: { borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4 },
  statusText: { color: '#FFFFFF', fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
});
```

- [ ] **Step 6: Commit**

```bash
git add src/hooks/useInvoices.ts src/components/InvoiceCard.tsx __tests__/hooks/useInvoices.test.ts
git commit -m "feat: add useInvoices hook and InvoiceCard component"
```

---

## Phase 3: AI Features

### Task 12: Claude API Service Layer

**Files:**
- Create: `src/services/claude.ts`
- Create: `src/utils/prompts.ts`
- Test: `__tests__/services/claude.test.ts`
- Test: `__tests__/utils/prompts.test.ts`

- [ ] **Step 1: Write failing test for prompt construction**

Create `__tests__/utils/prompts.test.ts`:

```typescript
import {
  buildSessionNotesPrompt,
  buildFollowUpEmailPrompt,
  buildClientInsightsPrompt,
  buildContentGeneratorPrompt,
} from '../src/utils/prompts';

describe('prompts', () => {
  describe('buildSessionNotesPrompt', () => {
    it('should include the raw notes in the user message', () => {
      const result = buildSessionNotesPrompt({
        rawNotes: 'Discussed career change',
        clientName: 'Alice',
        clientGoals: 'Career transition',
        sessionDuration: 60,
        mood: 'positive',
      });
      expect(result.userMessage).toContain('Discussed career change');
      expect(result.systemPrompt).toContain('coaching session notes');
    });
  });

  describe('buildFollowUpEmailPrompt', () => {
    it('should include session notes and client name', () => {
      const result = buildFollowUpEmailPrompt({
        sessionNotes: 'Key points discussed',
        actionItems: ['Review chapter 3'],
        clientName: 'Alice',
        tone: 'warm',
      });
      expect(result.userMessage).toContain('Alice');
      expect(result.userMessage).toContain('Key points discussed');
    });
  });

  describe('buildClientInsightsPrompt', () => {
    it('should include session history', () => {
      const result = buildClientInsightsPrompt({
        clientName: 'Alice',
        clientGoals: 'Leadership',
        sessions: [
          { date: '2026-01-01', notes: 'First session', actionItems: ['task 1'], mood: 'positive' },
          { date: '2026-01-15', notes: 'Follow up', actionItems: ['task 2'], mood: 'neutral' },
        ],
      });
      expect(result.userMessage).toContain('First session');
      expect(result.userMessage).toContain('Follow up');
    });
  });

  describe('buildContentGeneratorPrompt', () => {
    it('should include framework and client context', () => {
      const result = buildContentGeneratorPrompt({
        contentType: 'worksheet',
        framework: 'grow',
        clientName: 'Alice',
        clientGoals: 'Leadership growth',
        recentSessionNotes: 'Discussed delegation challenges',
      });
      expect(result.userMessage).toContain('GROW');
      expect(result.userMessage).toContain('Alice');
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest __tests__/utils/prompts.test.ts
```

Expected: FAIL

- [ ] **Step 3: Implement prompt templates**

Create `src/utils/prompts.ts`:

```typescript
interface SessionNotesInput {
  rawNotes: string;
  clientName: string;
  clientGoals: string;
  sessionDuration: number;
  mood: string | null;
}

interface FollowUpEmailInput {
  sessionNotes: string;
  actionItems: string[];
  clientName: string;
  tone: 'professional' | 'warm' | 'casual';
}

interface ClientInsightsInput {
  clientName: string;
  clientGoals: string;
  sessions: Array<{
    date: string;
    notes: string;
    actionItems: string[];
    mood: string | null;
  }>;
}

interface ContentGeneratorInput {
  contentType: 'homework' | 'action-plan' | 'worksheet';
  framework: string | null;
  clientName: string;
  clientGoals: string;
  recentSessionNotes: string;
}

interface PromptResult {
  systemPrompt: string;
  userMessage: string;
}

const FRAMEWORK_NAMES: Record<string, string> = {
  'grow': 'GROW (Goal, Reality, Options, Will)',
  'wheel-of-life': 'Wheel of Life',
  'smart-goals': 'SMART Goals',
  'values-clarification': 'Values Clarification',
};

export function buildSessionNotesPrompt(input: SessionNotesInput): PromptResult {
  return {
    systemPrompt: `You are an expert coaching assistant that transforms raw coaching session notes into structured, professional documentation. Output clean, actionable coaching session notes in the following format:

## Session Summary
(2-3 sentence overview)

## Key Discussion Points
(Bulleted list of main topics)

## Client Goals & Blockers
(What the client wants to achieve and what's in their way)

## Action Items
(Numbered list with suggested deadlines)

## Follow-Up Topics
(Topics to revisit next session)

## Session Energy
(Brief assessment based on mood and notes)

Be concise, professional, and focused on actionable insights.`,
    userMessage: `Client: ${input.clientName}
Goals: ${input.clientGoals}
Duration: ${input.sessionDuration} minutes
Mood: ${input.mood || 'not recorded'}

Raw session notes:
${input.rawNotes}`,
  };
}

export function buildFollowUpEmailPrompt(input: FollowUpEmailInput): PromptResult {
  const toneGuide = {
    professional: 'Professional and polished tone. Use formal language.',
    warm: 'Warm and encouraging tone. Be personable but professional.',
    casual: 'Casual and friendly tone. Be conversational and approachable.',
  };

  return {
    systemPrompt: `You are a coaching assistant that drafts follow-up emails after coaching sessions. ${toneGuide[input.tone]}

Structure the email as:
1. Warm greeting referencing the session
2. Brief summary of what was discussed
3. Action items with clear next steps
4. Encouragement and accountability nudge
5. Next session reminder placeholder

Keep the email concise (150-250 words). Do not include a subject line.`,
    userMessage: `Client name: ${input.clientName}

Session notes:
${input.sessionNotes}

Action items:
${input.actionItems.map((item, i) => `${i + 1}. ${item}`).join('\n')}`,
  };
}

export function buildClientInsightsPrompt(input: ClientInsightsInput): PromptResult {
  const sessionHistory = input.sessions
    .map((s) => `Date: ${s.date}\nNotes: ${s.notes}\nAction Items: ${s.actionItems.join(', ')}\nMood: ${s.mood || 'N/A'}`)
    .join('\n---\n');

  return {
    systemPrompt: `You are an expert coaching analyst. Analyze the session history for a coaching client and provide structured insights. Output in this format:

## Recurring Themes
(Patterns that appear across multiple sessions)

## Progress Assessment
(Where the client is improving, plateauing, or regressing)

## Areas of Concern
(Issues to monitor or address proactively)

## Suggested Topics for Next Session
(Based on patterns and progress)

## Overall Summary
(2-3 sentence assessment)

Be analytical and evidence-based. Reference specific sessions where relevant.`,
    userMessage: `Client: ${input.clientName}
Goals: ${input.clientGoals}

Session History (${input.sessions.length} sessions):
${sessionHistory}`,
  };
}

export function buildContentGeneratorPrompt(input: ContentGeneratorInput): PromptResult {
  const frameworkName = input.framework ? (FRAMEWORK_NAMES[input.framework] || input.framework) : 'general coaching';
  const typeInstructions: Record<string, string> = {
    'homework': 'Create a personalized homework assignment with 3-5 specific tasks.',
    'action-plan': 'Create a step-by-step action plan with timelines and milestones.',
    'worksheet': `Create an interactive worksheet based on the ${frameworkName} framework with prompts and spaces for reflection.`,
  };

  return {
    systemPrompt: `You are a coaching content creator. ${typeInstructions[input.contentType]}

The content should be:
- Personalized to the client's goals and recent session context
- Actionable and specific (not generic)
- Appropriately challenging but achievable
- Formatted cleanly with headers, bullets, and numbered lists

Output the content ready to share with the client.`,
    userMessage: `Client: ${input.clientName}
Goals: ${input.clientGoals}
Framework: ${frameworkName}
Content type: ${input.contentType}

Recent session context:
${input.recentSessionNotes}`,
  };
}
```

- [ ] **Step 4: Run prompt tests to verify they pass**

```bash
npx jest __tests__/utils/prompts.test.ts
```

Expected: PASS

- [ ] **Step 5: Write failing test for Claude service**

Create `__tests__/services/claude.test.ts`:

```typescript
const mockCreate = jest.fn(() =>
  Promise.resolve({
    content: [{ type: 'text', text: '## Session Summary\nGreat session.' }],
  })
);

jest.mock('@anthropic-ai/sdk', () => {
  return jest.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  }));
});

import { generateAIContent } from '../src/services/claude';

describe('Claude Service', () => {
  beforeEach(() => {
    mockCreate.mockClear();
  });

  it('should call the Claude API with system prompt and user message', async () => {
    const result = await generateAIContent({
      systemPrompt: 'You are a coach assistant.',
      userMessage: 'Session notes here.',
    });

    expect(mockCreate).toHaveBeenCalledWith({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 2048,
      system: 'You are a coach assistant.',
      messages: [{ role: 'user', content: 'Session notes here.' }],
    });
    expect(result).toBe('## Session Summary\nGreat session.');
  });

  it('should throw on API error', async () => {
    mockCreate.mockRejectedValueOnce(new Error('API Error'));
    await expect(
      generateAIContent({ systemPrompt: 'test', userMessage: 'test' })
    ).rejects.toThrow('API Error');
  });
});
```

- [ ] **Step 6: Run test to verify it fails**

```bash
npx jest __tests__/services/claude.test.ts
```

Expected: FAIL

- [ ] **Step 7: Implement Claude service**

Create `src/services/claude.ts`:

```typescript
import Anthropic from '@anthropic-ai/sdk';

const getClient = (() => {
  let client: Anthropic | null = null;
  return () => {
    if (!client) {
      client = new Anthropic({
        apiKey: process.env.EXPO_PUBLIC_CLAUDE_API_KEY || '',
      });
    }
    return client;
  };
})();

interface GenerateAIContentInput {
  systemPrompt: string;
  userMessage: string;
  maxTokens?: number;
}

export async function generateAIContent(input: GenerateAIContentInput): Promise<string> {
  const client = getClient();
  const response = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: input.maxTokens || 2048,
    system: input.systemPrompt,
    messages: [{ role: 'user', content: input.userMessage }],
  });

  const textBlock = response.content.find((block) => block.type === 'text');
  if (!textBlock || textBlock.type !== 'text') {
    throw new Error('No text content in AI response');
  }
  return textBlock.text;
}
```

- [ ] **Step 8: Run test to verify it passes**

```bash
npx jest __tests__/services/claude.test.ts
```

Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add src/services/claude.ts src/utils/prompts.ts __tests__/services/claude.test.ts __tests__/utils/prompts.test.ts
git commit -m "feat: add Claude API service layer and prompt templates"
```

---

### Task 13: useAI Hook

**Files:**
- Create: `src/hooks/useAI.ts`
- Test: `__tests__/hooks/useAI.test.ts`

- [ ] **Step 1: Write failing test**

Create `__tests__/hooks/useAI.test.ts`:

```typescript
import { renderHook, act } from '@testing-library/react-native';

jest.mock('../../src/services/claude', () => ({
  generateAIContent: jest.fn(() => Promise.resolve('## AI Generated Content\nTest output')),
}));
jest.mock('../../src/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1', subscriptionTier: 'pro' } }),
}));

import { useAI } from '../../src/hooks/useAI';
import { generateAIContent } from '../../src/services/claude';

describe('useAI', () => {
  it('should expose generateSessionNotes function', () => {
    const { result } = renderHook(() => useAI());
    expect(typeof result.current.generateSessionNotes).toBe('function');
  });

  it('should expose generateFollowUpEmail function', () => {
    const { result } = renderHook(() => useAI());
    expect(typeof result.current.generateFollowUpEmail).toBe('function');
  });

  it('should expose generateClientInsights function', () => {
    const { result } = renderHook(() => useAI());
    expect(typeof result.current.generateClientInsights).toBe('function');
  });

  it('should expose generateContent function', () => {
    const { result } = renderHook(() => useAI());
    expect(typeof result.current.generateContent).toBe('function');
  });

  it('should track loading state during generation', async () => {
    const { result } = renderHook(() => useAI());
    expect(result.current.loading).toBe(false);

    await act(async () => {
      await result.current.generateSessionNotes({
        rawNotes: 'test',
        clientName: 'Alice',
        clientGoals: 'Goals',
        sessionDuration: 60,
        mood: 'positive',
      });
    });

    expect(generateAIContent).toHaveBeenCalled();
    expect(result.current.loading).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
npx jest __tests__/hooks/useAI.test.ts
```

Expected: FAIL

- [ ] **Step 3: Implement useAI hook**

Create `src/hooks/useAI.ts`:

```typescript
import { useState, useCallback } from 'react';
import { generateAIContent } from '../services/claude';
import {
  buildSessionNotesPrompt,
  buildFollowUpEmailPrompt,
  buildClientInsightsPrompt,
  buildContentGeneratorPrompt,
} from '../utils/prompts';

export function useAI() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const generate = useCallback(async (promptFn: () => { systemPrompt: string; userMessage: string }) => {
    setLoading(true);
    setError(null);
    try {
      const { systemPrompt, userMessage } = promptFn();
      const result = await generateAIContent({ systemPrompt, userMessage });
      return result;
    } catch (err: any) {
      setError(err.message || 'AI generation failed');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const generateSessionNotes = useCallback(
    (input: Parameters<typeof buildSessionNotesPrompt>[0]) =>
      generate(() => buildSessionNotesPrompt(input)),
    [generate]
  );

  const generateFollowUpEmail = useCallback(
    (input: Parameters<typeof buildFollowUpEmailPrompt>[0]) =>
      generate(() => buildFollowUpEmailPrompt(input)),
    [generate]
  );

  const generateClientInsights = useCallback(
    (input: Parameters<typeof buildClientInsightsPrompt>[0]) =>
      generate(() => buildClientInsightsPrompt(input)),
    [generate]
  );

  const generateContent = useCallback(
    (input: Parameters<typeof buildContentGeneratorPrompt>[0]) =>
      generate(() => buildContentGeneratorPrompt(input)),
    [generate]
  );

  return {
    loading,
    error,
    generateSessionNotes,
    generateFollowUpEmail,
    generateClientInsights,
    generateContent,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

```bash
npx jest __tests__/hooks/useAI.test.ts
```

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/hooks/useAI.ts __tests__/hooks/useAI.test.ts
git commit -m "feat: add useAI hook wrapping all AI generation functions"
```

---

### Task 14: AI Session Notes Screen

**Files:**
- Create: `src/components/AIOutputCard.tsx`
- Modify: `src/app/(tabs)/ai-tools/notes.tsx`

- [ ] **Step 1: Create AIOutputCard component**

Create `src/components/AIOutputCard.tsx`:

```typescript
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../utils/constants';

interface AIOutputCardProps {
  content: string;
  title: string;
  onSave?: () => void;
  onShare?: () => void;
}

export function AIOutputCard({ content, title, onSave, onShare }: AIOutputCardProps) {
  const handleCopy = async () => {
    await Clipboard.setStringAsync(content);
  };

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="sparkles" size={18} color={COLORS.primary} />
        <Text style={styles.title}>{title}</Text>
      </View>
      <ScrollView style={styles.contentScroll}>
        <Text style={styles.content}>{content}</Text>
      </ScrollView>
      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionButton} onPress={handleCopy}>
          <Ionicons name="copy-outline" size={18} color={COLORS.primary} />
          <Text style={styles.actionText}>Copy</Text>
        </TouchableOpacity>
        {onSave && (
          <TouchableOpacity style={styles.actionButton} onPress={onSave}>
            <Ionicons name="save-outline" size={18} color={COLORS.primary} />
            <Text style={styles.actionText}>Save</Text>
          </TouchableOpacity>
        )}
        {onShare && (
          <TouchableOpacity style={styles.actionButton} onPress={onShare}>
            <Ionicons name="share-outline" size={18} color={COLORS.primary} />
            <Text style={styles.actionText}>Share</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: COLORS.border, marginTop: 16,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  title: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  contentScroll: { maxHeight: 400 },
  content: { fontSize: 14, color: COLORS.text, lineHeight: 22 },
  actions: { flexDirection: 'row', gap: 16, marginTop: 16, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 12 },
  actionButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actionText: { fontSize: 13, color: COLORS.primary, fontWeight: '500' },
});
```

- [ ] **Step 2: Build AI Session Notes screen**

Create `src/app/(tabs)/ai-tools/notes.tsx`:

```typescript
import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { useAI } from '../../../hooks/useAI';
import { useClients } from '../../../hooks/useClients';
import { AIOutputCard } from '../../../components/AIOutputCard';
import { COLORS } from '../../../utils/constants';

export default function AINotesScreen() {
  const { clients } = useClients();
  const { generateSessionNotes, loading } = useAI();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [rawNotes, setRawNotes] = useState('');
  const [duration, setDuration] = useState('60');
  const [mood, setMood] = useState<string>('positive');
  const [generatedNotes, setGeneratedNotes] = useState<string | null>(null);

  const selectedClient = clients.find((c) => c.id === selectedClientId);

  const handleGenerate = async () => {
    if (!selectedClient) {
      Alert.alert('Error', 'Please select a client');
      return;
    }
    if (!rawNotes.trim()) {
      Alert.alert('Error', 'Please enter session notes');
      return;
    }
    try {
      const result = await generateSessionNotes({
        rawNotes: rawNotes.trim(),
        clientName: selectedClient.name,
        clientGoals: selectedClient.goals,
        sessionDuration: Number(duration) || 60,
        mood,
      });
      setGeneratedNotes(result);
    } catch (error: any) {
      Alert.alert('AI Error', error.message || 'Failed to generate notes');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>AI Session Notes</Text>
      <Text style={styles.description}>Enter your raw notes and let AI create structured, professional session documentation.</Text>

      <Text style={styles.label}>Client</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.clientPicker}>
        {clients.map((client) => (
          <TouchableOpacity
            key={client.id}
            style={[styles.clientChip, selectedClientId === client.id && styles.clientChipActive]}
            onPress={() => setSelectedClientId(client.id)}
          >
            <Text style={[styles.clientChipText, selectedClientId === client.id && styles.clientChipTextActive]}>
              {client.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Text style={styles.label}>Session Notes *</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        value={rawNotes}
        onChangeText={setRawNotes}
        placeholder="Type your raw session notes, bullet points, or key observations..."
        multiline
        numberOfLines={8}
        placeholderTextColor={COLORS.textSecondary}
      />

      <View style={styles.row}>
        <View style={styles.halfField}>
          <Text style={styles.label}>Duration (min)</Text>
          <TextInput style={styles.input} value={duration} onChangeText={setDuration} keyboardType="numeric" placeholderTextColor={COLORS.textSecondary} />
        </View>
      </View>

      <TouchableOpacity style={styles.generateButton} onPress={handleGenerate} disabled={loading}>
        <Text style={styles.generateButtonText}>{loading ? 'Generating...' : 'Generate Notes'}</Text>
      </TouchableOpacity>

      {generatedNotes && (
        <AIOutputCard title="Generated Session Notes" content={generatedNotes} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24, paddingBottom: 80 },
  heading: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  description: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 6, marginTop: 16 },
  input: {
    height: 50, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    paddingHorizontal: 16, fontSize: 16, color: COLORS.text, backgroundColor: COLORS.surface,
  },
  textArea: { height: 180, paddingTop: 12, textAlignVertical: 'top' },
  clientPicker: { flexDirection: 'row', marginBottom: 8 },
  clientChip: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, marginRight: 8,
  },
  clientChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  clientChipText: { fontSize: 14, color: COLORS.text },
  clientChipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  row: { flexDirection: 'row', gap: 12 },
  halfField: { flex: 1 },
  generateButton: {
    height: 54, backgroundColor: COLORS.primary, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', marginTop: 24,
  },
  generateButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
```

- [ ] **Step 3: Commit**

```bash
git add src/components/AIOutputCard.tsx src/app/(tabs)/ai-tools/notes.tsx
git commit -m "feat: add AI session notes generation screen"
```

---

### Task 15: AI Follow-Up Email Screen

**Files:**
- Modify: `src/app/(tabs)/ai-tools/follow-up.tsx`

- [ ] **Step 1: Build AI follow-up email screen**

Create `src/app/(tabs)/ai-tools/follow-up.tsx`:

```typescript
import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { useAI } from '../../../hooks/useAI';
import { useClients } from '../../../hooks/useClients';
import { AIOutputCard } from '../../../components/AIOutputCard';
import { COLORS } from '../../../utils/constants';

type Tone = 'professional' | 'warm' | 'casual';

export default function AIFollowUpScreen() {
  const { clients } = useClients();
  const { generateFollowUpEmail, loading } = useAI();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [sessionNotes, setSessionNotes] = useState('');
  const [actionItems, setActionItems] = useState('');
  const [tone, setTone] = useState<Tone>('warm');
  const [generatedEmail, setGeneratedEmail] = useState<string | null>(null);

  const selectedClient = clients.find((c) => c.id === selectedClientId);
  const tones: { value: Tone; label: string }[] = [
    { value: 'professional', label: 'Professional' },
    { value: 'warm', label: 'Warm' },
    { value: 'casual', label: 'Casual' },
  ];

  const handleGenerate = async () => {
    if (!selectedClient) {
      Alert.alert('Error', 'Please select a client');
      return;
    }
    if (!sessionNotes.trim()) {
      Alert.alert('Error', 'Please enter session notes');
      return;
    }
    try {
      const items = actionItems.split('\n').map(s => s.trim()).filter(Boolean);
      const result = await generateFollowUpEmail({
        sessionNotes: sessionNotes.trim(),
        actionItems: items.length > 0 ? items : ['No specific action items'],
        clientName: selectedClient.name,
        tone,
      });
      setGeneratedEmail(result);
    } catch (error: any) {
      Alert.alert('AI Error', error.message || 'Failed to generate email');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>AI Follow-Up Email</Text>
      <Text style={styles.description}>Generate a personalized follow-up email after a coaching session.</Text>

      <Text style={styles.label}>Client</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.clientPicker}>
        {clients.map((client) => (
          <TouchableOpacity
            key={client.id}
            style={[styles.clientChip, selectedClientId === client.id && styles.clientChipActive]}
            onPress={() => setSelectedClientId(client.id)}
          >
            <Text style={[styles.clientChipText, selectedClientId === client.id && styles.clientChipTextActive]}>
              {client.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Text style={styles.label}>Session Notes / Summary *</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        value={sessionNotes}
        onChangeText={setSessionNotes}
        placeholder="Paste your session notes or write a summary..."
        multiline numberOfLines={5}
        placeholderTextColor={COLORS.textSecondary}
      />

      <Text style={styles.label}>Action Items (one per line)</Text>
      <TextInput
        style={[styles.input, styles.textAreaSmall]}
        value={actionItems}
        onChangeText={setActionItems}
        placeholder="Complete worksheet\nPractice delegation\nRead chapter 5"
        multiline numberOfLines={3}
        placeholderTextColor={COLORS.textSecondary}
      />

      <Text style={styles.label}>Tone</Text>
      <View style={styles.toneRow}>
        {tones.map((t) => (
          <TouchableOpacity
            key={t.value}
            style={[styles.toneButton, tone === t.value && styles.toneButtonActive]}
            onPress={() => setTone(t.value)}
          >
            <Text style={[styles.toneText, tone === t.value && styles.toneTextActive]}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.generateButton} onPress={handleGenerate} disabled={loading}>
        <Text style={styles.generateButtonText}>{loading ? 'Generating...' : 'Generate Email'}</Text>
      </TouchableOpacity>

      {generatedEmail && (
        <AIOutputCard title="Follow-Up Email Draft" content={generatedEmail} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24, paddingBottom: 80 },
  heading: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  description: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 6, marginTop: 16 },
  input: {
    height: 50, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    paddingHorizontal: 16, fontSize: 16, color: COLORS.text, backgroundColor: COLORS.surface,
  },
  textArea: { height: 140, paddingTop: 12, textAlignVertical: 'top' },
  textAreaSmall: { height: 90, paddingTop: 12, textAlignVertical: 'top' },
  clientPicker: { flexDirection: 'row', marginBottom: 8 },
  clientChip: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, marginRight: 8,
  },
  clientChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  clientChipText: { fontSize: 14, color: COLORS.text },
  clientChipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  toneRow: { flexDirection: 'row', gap: 8 },
  toneButton: {
    flex: 1, height: 44, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.surface,
  },
  toneButtonActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  toneText: { fontSize: 14, color: COLORS.textSecondary },
  toneTextActive: { color: '#FFFFFF', fontWeight: '600' },
  generateButton: {
    height: 54, backgroundColor: COLORS.primary, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', marginTop: 24,
  },
  generateButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/app/(tabs)/ai-tools/follow-up.tsx
git commit -m "feat: add AI follow-up email generation screen"
```

---

### Task 16: AI Client Insights Screen

**Files:**
- Modify: `src/app/(tabs)/ai-tools/insights.tsx`

- [ ] **Step 1: Build AI client insights screen**

Create `src/app/(tabs)/ai-tools/insights.tsx`:

```typescript
import { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { useAI } from '../../../hooks/useAI';
import { useClients } from '../../../hooks/useClients';
import { useSessions } from '../../../hooks/useSessions';
import { AIOutputCard } from '../../../components/AIOutputCard';
import { COLORS } from '../../../utils/constants';
import { formatDate } from '../../../utils/formatters';

export default function AIInsightsScreen() {
  const { clients } = useClients();
  const { generateClientInsights, loading } = useAI();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [generatedInsights, setGeneratedInsights] = useState<string | null>(null);

  const selectedClient = clients.find((c) => c.id === selectedClientId);
  const { sessions } = useSessions(selectedClientId || '');

  const handleGenerate = async () => {
    if (!selectedClient) {
      Alert.alert('Error', 'Please select a client');
      return;
    }
    if (sessions.length < 2) {
      Alert.alert('Not Enough Data', 'At least 2 sessions are needed to generate insights.');
      return;
    }
    try {
      const result = await generateClientInsights({
        clientName: selectedClient.name,
        clientGoals: selectedClient.goals,
        sessions: sessions.map((s) => ({
          date: formatDate(s.date),
          notes: s.aiNotes || s.rawNotes,
          actionItems: s.actionItems,
          mood: s.mood,
        })),
      });
      setGeneratedInsights(result);
    } catch (error: any) {
      Alert.alert('AI Error', error.message || 'Failed to generate insights');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>AI Client Insights</Text>
      <Text style={styles.description}>Analyze session history to uncover patterns, progress, and areas of focus.</Text>

      <Text style={styles.label}>Select Client</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.clientPicker}>
        {clients.map((client) => (
          <TouchableOpacity
            key={client.id}
            style={[styles.clientChip, selectedClientId === client.id && styles.clientChipActive]}
            onPress={() => setSelectedClientId(client.id)}
          >
            <Text style={[styles.clientChipText, selectedClientId === client.id && styles.clientChipTextActive]}>
              {client.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {selectedClient && (
        <View style={styles.clientInfo}>
          <Text style={styles.clientInfoText}>Sessions: {sessions.length}</Text>
          <Text style={styles.clientInfoText}>Goals: {selectedClient.goals || 'Not set'}</Text>
        </View>
      )}

      <TouchableOpacity style={styles.generateButton} onPress={handleGenerate} disabled={loading || !selectedClient}>
        <Text style={styles.generateButtonText}>{loading ? 'Analyzing...' : 'Generate Insights'}</Text>
      </TouchableOpacity>

      {generatedInsights && (
        <AIOutputCard title="Client Insights Report" content={generatedInsights} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24, paddingBottom: 80 },
  heading: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  description: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 6, marginTop: 16 },
  clientPicker: { flexDirection: 'row', marginBottom: 8 },
  clientChip: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, marginRight: 8,
  },
  clientChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  clientChipText: { fontSize: 14, color: COLORS.text },
  clientChipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  clientInfo: {
    backgroundColor: COLORS.surface, borderRadius: 12, padding: 16, marginTop: 12,
    borderWidth: 1, borderColor: COLORS.border,
  },
  clientInfoText: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 4 },
  generateButton: {
    height: 54, backgroundColor: COLORS.primary, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', marginTop: 24,
  },
  generateButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/app/(tabs)/ai-tools/insights.tsx
git commit -m "feat: add AI client insights generation screen"
```

---

### Task 17: AI Content Generator Screen

**Files:**
- Modify: `src/app/(tabs)/ai-tools/content.tsx`

- [ ] **Step 1: Build AI content generator screen**

Create `src/app/(tabs)/ai-tools/content.tsx`:

```typescript
import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { useAI } from '../../../hooks/useAI';
import { useClients } from '../../../hooks/useClients';
import { AIOutputCard } from '../../../components/AIOutputCard';
import { COLORS } from '../../../utils/constants';
import type { ContentType, CoachingFramework } from '../../../models';

export default function AIContentScreen() {
  const { clients } = useClients();
  const { generateContent, loading } = useAI();
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [contentType, setContentType] = useState<ContentType>('worksheet');
  const [framework, setFramework] = useState<CoachingFramework>('grow');
  const [context, setContext] = useState('');
  const [generatedContent, setGeneratedContent] = useState<string | null>(null);

  const selectedClient = clients.find((c) => c.id === selectedClientId);

  const contentTypes: { value: ContentType; label: string }[] = [
    { value: 'homework', label: 'Homework' },
    { value: 'action-plan', label: 'Action Plan' },
    { value: 'worksheet', label: 'Worksheet' },
  ];

  const frameworks: { value: CoachingFramework; label: string }[] = [
    { value: 'grow', label: 'GROW' },
    { value: 'wheel-of-life', label: 'Wheel of Life' },
    { value: 'smart-goals', label: 'SMART Goals' },
    { value: 'values-clarification', label: 'Values' },
  ];

  const handleGenerate = async () => {
    if (!selectedClient) {
      Alert.alert('Error', 'Please select a client');
      return;
    }
    try {
      const result = await generateContent({
        contentType,
        framework: contentType === 'worksheet' ? framework : null,
        clientName: selectedClient.name,
        clientGoals: selectedClient.goals,
        recentSessionNotes: context.trim() || 'No additional context provided',
      });
      setGeneratedContent(result);
    } catch (error: any) {
      Alert.alert('AI Error', error.message || 'Failed to generate content');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>AI Content Generator</Text>
      <Text style={styles.description}>Create personalized homework, action plans, and worksheets for your clients.</Text>

      <Text style={styles.label}>Client</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.picker}>
        {clients.map((client) => (
          <TouchableOpacity
            key={client.id}
            style={[styles.chip, selectedClientId === client.id && styles.chipActive]}
            onPress={() => setSelectedClientId(client.id)}
          >
            <Text style={[styles.chipText, selectedClientId === client.id && styles.chipTextActive]}>{client.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Text style={styles.label}>Content Type</Text>
      <View style={styles.row}>
        {contentTypes.map((ct) => (
          <TouchableOpacity
            key={ct.value}
            style={[styles.typeButton, contentType === ct.value && styles.typeButtonActive]}
            onPress={() => setContentType(ct.value)}
          >
            <Text style={[styles.typeText, contentType === ct.value && styles.typeTextActive]}>{ct.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {contentType === 'worksheet' && (
        <>
          <Text style={styles.label}>Framework</Text>
          <View style={styles.row}>
            {frameworks.map((f) => (
              <TouchableOpacity
                key={f.value}
                style={[styles.typeButton, framework === f.value && styles.typeButtonActive]}
                onPress={() => setFramework(f.value)}
              >
                <Text style={[styles.typeText, framework === f.value && styles.typeTextActive]}>{f.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      )}

      <Text style={styles.label}>Additional Context (optional)</Text>
      <TextInput
        style={[styles.input, styles.textArea]}
        value={context}
        onChangeText={setContext}
        placeholder="Recent session notes or specific focus areas..."
        multiline numberOfLines={4}
        placeholderTextColor={COLORS.textSecondary}
      />

      <TouchableOpacity style={styles.generateButton} onPress={handleGenerate} disabled={loading || !selectedClient}>
        <Text style={styles.generateButtonText}>{loading ? 'Generating...' : 'Generate Content'}</Text>
      </TouchableOpacity>

      {generatedContent && (
        <AIOutputCard title={`Generated ${contentType === 'action-plan' ? 'Action Plan' : contentType === 'homework' ? 'Homework' : 'Worksheet'}`} content={generatedContent} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24, paddingBottom: 80 },
  heading: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  description: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 24 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 6, marginTop: 16 },
  input: {
    height: 50, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
    paddingHorizontal: 16, fontSize: 16, color: COLORS.text, backgroundColor: COLORS.surface,
  },
  textArea: { height: 120, paddingTop: 12, textAlignVertical: 'top' },
  picker: { flexDirection: 'row', marginBottom: 8 },
  chip: {
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20,
    backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border, marginRight: 8,
  },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 14, color: COLORS.text },
  chipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeButton: {
    paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 12, backgroundColor: COLORS.surface,
  },
  typeButtonActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary },
  typeText: { fontSize: 14, color: COLORS.textSecondary },
  typeTextActive: { color: '#FFFFFF', fontWeight: '600' },
  generateButton: {
    height: 54, backgroundColor: COLORS.primary, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', marginTop: 24,
  },
  generateButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
```

- [ ] **Step 2: Update AI Tools index to link to all AI screens**

Update `src/app/(tabs)/ai-tools/index.tsx`:

```typescript
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../../utils/constants';

const tools = [
  { route: '/(tabs)/ai-tools/notes', icon: 'document-text-outline' as const, title: 'Session Notes', description: 'Transform raw notes into structured documentation', tier: 'Pro' },
  { route: '/(tabs)/ai-tools/follow-up', icon: 'mail-outline' as const, title: 'Follow-Up Email', description: 'Generate personalized post-session emails', tier: 'Pro' },
  { route: '/(tabs)/ai-tools/insights', icon: 'analytics-outline' as const, title: 'Client Insights', description: 'Analyze session history for patterns and progress', tier: 'Premium' },
  { route: '/(tabs)/ai-tools/content', icon: 'create-outline' as const, title: 'Content Generator', description: 'Create worksheets, homework, and action plans', tier: 'Premium' },
];

export default function AIToolsScreen() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>AI Tools</Text>
      <Text style={styles.description}>AI-powered tools to supercharge your coaching practice</Text>

      {tools.map((tool) => (
        <TouchableOpacity key={tool.route} style={styles.toolCard} onPress={() => router.push(tool.route)}>
          <Ionicons name={tool.icon} size={28} color={COLORS.primary} />
          <View style={styles.toolInfo}>
            <View style={styles.toolHeader}>
              <Text style={styles.toolTitle}>{tool.title}</Text>
              <View style={styles.tierBadge}>
                <Text style={styles.tierText}>{tool.tier}</Text>
              </View>
            </View>
            <Text style={styles.toolDescription}>{tool.description}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, padding: 24 },
  heading: { fontSize: 24, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  description: { fontSize: 14, color: COLORS.textSecondary, marginBottom: 24 },
  toolCard: {
    flexDirection: 'row', alignItems: 'center', padding: 16,
    backgroundColor: COLORS.surface, borderRadius: 16, marginBottom: 12,
    borderWidth: 1, borderColor: COLORS.border,
  },
  toolInfo: { flex: 1, marginLeft: 16 },
  toolHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toolTitle: { fontSize: 16, fontWeight: '600', color: COLORS.text },
  tierBadge: { backgroundColor: COLORS.primaryLight, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 },
  tierText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  toolDescription: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
});
```

- [ ] **Step 3: Commit**

```bash
git add src/app/(tabs)/ai-tools/
git commit -m "feat: add AI content generator and update AI tools hub screen"
```

---

## Phase 4: Subscription & Polish

### Task 18: RevenueCat Subscription Management

**Files:**
- Create: `src/services/revenueCat.ts`
- Create: `src/hooks/useSubscription.ts`
- Create: `src/components/PaywallGate.tsx`

- [ ] **Step 1: Implement RevenueCat service**

Create `src/services/revenueCat.ts`:

```typescript
import Purchases, { PurchasesPackage, CustomerInfo } from 'react-native-purchases';
import { Platform } from 'react-native';

const REVENUECAT_API_KEY_IOS = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || '';
const REVENUECAT_API_KEY_ANDROID = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || '';

export async function initRevenueCat(userId: string) {
  const apiKey = Platform.OS === 'ios' ? REVENUECAT_API_KEY_IOS : REVENUECAT_API_KEY_ANDROID;
  if (!apiKey) return;

  Purchases.configure({ apiKey });
  await Purchases.logIn(userId);
}

export async function getOfferings(): Promise<PurchasesPackage[]> {
  const offerings = await Purchases.getOfferings();
  return offerings.current?.availablePackages || [];
}

export async function purchasePackage(pkg: PurchasesPackage): Promise<CustomerInfo> {
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return customerInfo;
}

export async function restorePurchases(): Promise<CustomerInfo> {
  return await Purchases.restorePurchases();
}

export async function getCustomerInfo(): Promise<CustomerInfo> {
  return await Purchases.getCustomerInfo();
}
```

- [ ] **Step 2: Implement useSubscription hook**

Create `src/hooks/useSubscription.ts`:

```typescript
import { useState, useEffect, useCallback } from 'react';
import { PurchasesPackage } from 'react-native-purchases';
import { getCustomerInfo, getOfferings, purchasePackage, restorePurchases } from '../services/revenueCat';
import type { SubscriptionTier } from '../utils/constants';
import { SUBSCRIPTION_TIERS } from '../utils/constants';

export function useSubscription() {
  const [tier, setTier] = useState<SubscriptionTier>(SUBSCRIPTION_TIERS.FREE);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshTier = useCallback(async () => {
    try {
      const info = await getCustomerInfo();
      if (info.entitlements.active['premium']) {
        setTier(SUBSCRIPTION_TIERS.PREMIUM);
      } else if (info.entitlements.active['pro']) {
        setTier(SUBSCRIPTION_TIERS.PRO);
      } else {
        setTier(SUBSCRIPTION_TIERS.FREE);
      }
    } catch {
      setTier(SUBSCRIPTION_TIERS.FREE);
    }
  }, []);

  useEffect(() => {
    async function init() {
      await refreshTier();
      try {
        const pkgs = await getOfferings();
        setPackages(pkgs);
      } catch {}
      setLoading(false);
    }
    init();
  }, [refreshTier]);

  const purchase = useCallback(async (pkg: PurchasesPackage) => {
    await purchasePackage(pkg);
    await refreshTier();
  }, [refreshTier]);

  const restore = useCallback(async () => {
    await restorePurchases();
    await refreshTier();
  }, [refreshTier]);

  const isPro = tier === SUBSCRIPTION_TIERS.PRO || tier === SUBSCRIPTION_TIERS.PREMIUM;
  const isPremium = tier === SUBSCRIPTION_TIERS.PREMIUM;

  return { tier, packages, loading, purchase, restore, isPro, isPremium };
}
```

- [ ] **Step 3: Implement PaywallGate component**

Create `src/components/PaywallGate.tsx`:

```typescript
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSubscription } from '../hooks/useSubscription';
import { COLORS } from '../utils/constants';
import type { SubscriptionTier } from '../utils/constants';

interface PaywallGateProps {
  requiredTier: 'pro' | 'premium';
  children: React.ReactNode;
}

export function PaywallGate({ requiredTier, children }: PaywallGateProps) {
  const { tier, packages, purchase, restore } = useSubscription();

  const hasAccess =
    requiredTier === 'pro'
      ? tier === 'pro' || tier === 'premium'
      : tier === 'premium';

  if (hasAccess) {
    return <>{children}</>;
  }

  return (
    <View style={styles.container}>
      <Ionicons name="lock-closed-outline" size={48} color={COLORS.primary} />
      <Text style={styles.title}>Upgrade to {requiredTier === 'pro' ? 'Pro' : 'Premium'}</Text>
      <Text style={styles.description}>
        {requiredTier === 'pro'
          ? 'Unlock AI session notes, follow-up emails, and unlimited clients.'
          : 'Unlock AI client insights, content generator, and progress reports.'}
      </Text>
      {packages.map((pkg) => (
        <TouchableOpacity key={pkg.identifier} style={styles.packageButton} onPress={() => purchase(pkg)}>
          <Text style={styles.packageText}>{pkg.product.title} — {pkg.product.priceString}</Text>
        </TouchableOpacity>
      ))}
      <TouchableOpacity style={styles.restoreButton} onPress={restore}>
        <Text style={styles.restoreText}>Restore Purchases</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  title: { fontSize: 22, fontWeight: '700', color: COLORS.text, marginTop: 16, marginBottom: 8 },
  description: { fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 24, lineHeight: 22 },
  packageButton: {
    width: '100%', height: 54, backgroundColor: COLORS.primary, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
  packageText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  restoreButton: { marginTop: 8 },
  restoreText: { color: COLORS.primary, fontSize: 14 },
});
```

- [ ] **Step 4: Commit**

```bash
git add src/services/revenueCat.ts src/hooks/useSubscription.ts src/components/PaywallGate.tsx
git commit -m "feat: add RevenueCat subscription management and paywall gate"
```

---

### Task 19: Home Dashboard

**Files:**
- Modify: `src/app/(tabs)/index.tsx`

- [ ] **Step 1: Build the home dashboard with real data**

Replace `src/app/(tabs)/index.tsx`:

```typescript
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../hooks/useAuth';
import { useClients } from '../../hooks/useClients';
import { COLORS } from '../../utils/constants';

export default function HomeScreen() {
  const { user } = useAuth();
  const { clients } = useClients();
  const router = useRouter();

  const activeClients = clients.filter((c) => c.status === 'active');

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.greeting}>Welcome back, {user?.displayName?.split(' ')[0] || 'Coach'}</Text>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{activeClients.length}</Text>
          <Text style={styles.statLabel}>Active Clients</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{clients.length}</Text>
          <Text style={styles.statLabel}>Total Clients</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Quick Actions</Text>
      <View style={styles.actionsGrid}>
        <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/(tabs)/clients/new')}>
          <Ionicons name="person-add-outline" size={24} color={COLORS.primary} />
          <Text style={styles.actionText}>Add Client</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/(tabs)/ai-tools/notes')}>
          <Ionicons name="sparkles-outline" size={24} color={COLORS.primary} />
          <Text style={styles.actionText}>AI Notes</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/(tabs)/ai-tools/follow-up')}>
          <Ionicons name="mail-outline" size={24} color={COLORS.primary} />
          <Text style={styles.actionText}>Follow-Up</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionCard} onPress={() => router.push('/(tabs)/clients')}>
          <Ionicons name="people-outline" size={24} color={COLORS.primary} />
          <Text style={styles.actionText}>View Clients</Text>
        </TouchableOpacity>
      </View>

      {activeClients.length > 0 && (
        <>
          <Text style={styles.sectionTitle}>Recent Clients</Text>
          {activeClients.slice(0, 3).map((client) => (
            <TouchableOpacity key={client.id} style={styles.recentClient} onPress={() => router.push(`/(tabs)/clients/${client.id}`)}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{client.name.charAt(0)}</Text>
              </View>
              <View>
                <Text style={styles.recentName}>{client.name}</Text>
                <Text style={styles.recentType}>{client.coachingType}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 24 },
  greeting: { fontSize: 28, fontWeight: '700', color: COLORS.text, marginBottom: 24 },
  statsRow: { flexDirection: 'row', gap: 12, marginBottom: 32 },
  statCard: {
    flex: 1, backgroundColor: COLORS.surface, borderRadius: 16, padding: 20,
    alignItems: 'center', borderWidth: 1, borderColor: COLORS.border,
  },
  statNumber: { fontSize: 32, fontWeight: '700', color: COLORS.primary },
  statLabel: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 12 },
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 32 },
  actionCard: {
    width: '47%', backgroundColor: COLORS.surface, borderRadius: 16, padding: 20,
    alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, gap: 8,
  },
  actionText: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  recentClient: {
    flexDirection: 'row', alignItems: 'center', padding: 12,
    borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: 12,
  },
  avatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.primaryLight,
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  recentName: { fontSize: 15, fontWeight: '600', color: COLORS.text },
  recentType: { fontSize: 13, color: COLORS.textSecondary },
});
```

- [ ] **Step 2: Commit**

```bash
git add src/app/(tabs)/index.tsx
git commit -m "feat: build home dashboard with stats, quick actions, and recent clients"
```

---

### Task 20: Final Integration Test and Verification

- [ ] **Step 1: Run all unit tests**

```bash
npx jest --verbose
```

Expected: All tests pass.

- [ ] **Step 2: Run TypeScript type check**

```bash
npx tsc --noEmit
```

Expected: No type errors.

- [ ] **Step 3: Start the app and manually verify**

```bash
npx expo start --clear
```

Open in Expo Go on a device or simulator. Verify:
1. Auth flow: sign up, sign in, sign out
2. Tab navigation: all 5 tabs render
3. Client management: add, view, delete a client
4. Session tracking: log a session on a client
5. AI tools: navigate to each AI tool screen (generation will only work with a valid Claude API key)
6. Settings: displays user info and sign out works

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "feat: complete CoachAI MVP - client management, sessions, AI tools, subscriptions"
```

---

## Verification Summary

| What to verify | How to verify |
|----------------|---------------|
| Tests pass | `npx jest --verbose` |
| Types compile | `npx tsc --noEmit` |
| App launches | `npx expo start --clear` + open in Expo Go |
| Auth flow works | Sign up, sign in, sign out manually |
| Client CRUD works | Add, view, edit, delete a client |
| Session tracking works | Log a session, view session history |
| AI features work | Generate session notes with Claude API key set |
| Subscriptions work | Test with RevenueCat sandbox (requires Apple/Google dev account setup) |
| Both platforms | Test on iOS simulator + Android emulator |
