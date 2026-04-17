import { useState, useEffect, useCallback } from 'react';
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

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
      if (firebaseUser) {
        // Fetch full profile from Firestore to get role + extra fields
        try {
          const db = getDb();
          const snap = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (snap.exists()) {
            const data = snap.data();
            setUser({
              id: firebaseUser.uid,
              email: firebaseUser.email || '',
              displayName: firebaseUser.displayName || data.displayName || '',
              photoURL: firebaseUser.photoURL,
              role: data.role || 'coach',
              subscriptionTier: data.subscriptionTier || 'free',
              coachId: data.coachId,
              bio: data.bio,
              specialties: data.specialties,
              hourlyRate: data.hourlyRate,
              location: data.location,
              isDiscoverable: data.isDiscoverable,
              fitnessGoals: data.fitnessGoals,
              createdAt: data.createdAt?.toDate?.() || new Date(),
            });
          } else {
            // Fallback for users created before role system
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

    // If athlete with invite code, look up the coach
    let coachId: string | undefined;
    if (role === 'athlete' && inviteCode) {
      // Invite codes are stored as docs in /inviteCodes/{code}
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
  }, []);

  const signOut = useCallback(async () => {
    const auth = getFirebaseAuth();
    await firebaseSignOut(auth);
  }, []);

  return { user, loading, signIn, signUp, signOut };
}
