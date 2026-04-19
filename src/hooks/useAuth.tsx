import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { getFirebaseAuth, getDb } from '../services/firebase';
import type { User, UserRole } from '../models';

// ─── Types ────────────────────────────────────────────────────────────────────

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, displayName: string, role: UserRole, inviteCode?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  patchUser: (patch: Partial<User>) => void;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signIn: async () => {},
  signUp: async () => {},
  signOut: async () => {},
  refreshUser: async () => {},
  patchUser: () => {},
});

// ─── Helper: build User from Firestore snapshot ───────────────────────────────

function buildUser(firebaseUser: FirebaseUser, data: Record<string, any>): User {
  return {
    id: firebaseUser.uid,
    email: firebaseUser.email || '',
    displayName: firebaseUser.displayName || data.displayName || '',
    photoURL: firebaseUser.photoURL,
    role: data.role || 'coach',
    subscriptionTier: data.subscriptionTier || 'free',
    bio: data.bio,
    specialties: data.specialties,
    hourlyRate: data.hourlyRate,
    location: data.location,
    locationCoords: data.locationCoords,
    isDiscoverable: data.isDiscoverable,
    coachId: data.coachId,
    inviteCode: data.inviteCode,
    height: data.height,
    weight: data.weight,
    fitnessGoals: data.fitnessGoals,
    pushToken: data.pushToken,
    notificationPrefs: data.notificationPrefs,
    sex: data.sex,
    age: data.age,
    activityLevel: data.activityLevel,
    goalType: data.goalType,
    weeklyGoalKg: data.weeklyGoalKg,
    targetWeight: data.targetWeight,
    calorieGoal: data.calorieGoal,
    proteinGoal: data.proteinGoal,
    carbsGoal: data.carbsGoal,
    fatGoal: data.fatGoal,
    onboardingComplete: data.onboardingComplete,
    createdAt: data.createdAt?.toDate?.() || new Date(),
  };
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      if (firebaseUser) {
        try {
          const db = getDb();
          const snap = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (snap.exists()) {
            setUser(buildUser(firebaseUser, snap.data()));
          } else {
            // Fallback for users without a Firestore doc yet
            setUser({
              id: firebaseUser.uid,
              email: firebaseUser.email || '',
              displayName: firebaseUser.displayName || '',
              photoURL: firebaseUser.photoURL,
              role: 'coach',
              subscriptionTier: 'free',
              createdAt: new Date(),
            });
          }
        } catch {
          setUser({
            id: firebaseUser.uid,
            email: firebaseUser.email || '',
            displayName: firebaseUser.displayName || '',
            photoURL: firebaseUser.photoURL,
            role: 'coach',
            subscriptionTier: 'free',
            onboardingComplete: undefined,
            createdAt: new Date(),
          });
        }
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

  const signUp = useCallback(async (
    email: string,
    password: string,
    displayName: string,
    role: UserRole,
    inviteCode?: string,
  ) => {
    const auth = getFirebaseAuth();
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(credential.user, { displayName });

    const db = getDb();

    let coachId: string | undefined;
    if (role === 'athlete' && inviteCode) {
      const codeSnap = await getDoc(doc(db, 'inviteCodes', inviteCode.toUpperCase()));
      if (codeSnap.exists()) {
        coachId = codeSnap.data().coachId;
      }
    }

    await setDoc(doc(db, 'users', credential.user.uid), {
      email,
      displayName,
      photoURL: null,
      role,
      subscriptionTier: 'free',
      coachId: coachId || null,
      inviteCode: inviteCode?.toUpperCase() || null,
      createdAt: new Date(),
    });

    // onAuthStateChanged fires before setDoc completes, so the doc doesn't
    // exist yet and role defaults to 'coach'. Set correct state immediately.
    setUser({
      id: credential.user.uid,
      email,
      displayName,
      photoURL: null,
      role,
      subscriptionTier: 'free',
      coachId: coachId || undefined,
      inviteCode: inviteCode?.toUpperCase() || undefined,
      onboardingComplete: undefined,
      createdAt: new Date(),
    });
  }, []);

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    await firebaseSignOut(auth);
  }, []);

  // Re-fetch the Firestore user doc and update shared state.
  const refreshUser = useCallback(async () => {
    const auth = getFirebaseAuth();
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) return;
    const db = getDb();
    const snap = await getDoc(doc(db, 'users', firebaseUser.uid));
    if (!snap.exists()) return;
    setUser(buildUser(firebaseUser, snap.data()));
  }, []);

  // Merge a partial patch into shared user state immediately (no Firestore
  // round-trip). Use after writing fields the routing gate reads.
  const patchUser = useCallback((patch: Partial<User>) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, refreshUser, patchUser }}>
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useAuth() {
  return useContext(AuthContext);
}
