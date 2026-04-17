import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  onSnapshot,
  addDoc,
  updateDoc,
  doc,
  getDocs,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import type { Review } from '../models';

function fromFirestore(snap: { id: string; data: () => Record<string, unknown> }): Review {
  const data = snap.data();
  const converted: Record<string, unknown> = { id: snap.id };
  for (const [key, val] of Object.entries(data)) {
    converted[key] = val instanceof Timestamp ? val.toDate() : val;
  }
  return converted as unknown as Review;
}

export function useCoachReviews(coachId: string) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!coachId) return;
    const db = getDb();
    const q = query(
      collection(db, 'reviews'),
      where('coachId', '==', coachId),
    );
    const unsub = onSnapshot(q, (snap) => {
      setReviews(snap.docs.map(fromFirestore));
      setLoading(false);
    }, () => setLoading(false));
    return unsub;
  }, [coachId]);

  const avgRating = reviews.length > 0
    ? reviews.reduce((acc, r) => acc + r.rating, 0) / reviews.length
    : 0;

  return { reviews, avgRating, loading };
}

export function useSubmitReview() {
  const submitReview = useCallback(async (params: {
    coachId: string;
    athleteId: string;
    athleteName: string;
    rating: number;
    comment: string;
  }) => {
    const db = getDb();
    // Check if athlete already reviewed this coach
    const q = query(
      collection(db, 'reviews'),
      where('coachId', '==', params.coachId),
      where('athleteId', '==', params.athleteId),
    );
    const existing = await getDocs(q);
    if (!existing.empty) {
      // Update existing review
      await updateDoc(doc(db, 'reviews', existing.docs[0].id), {
        rating: params.rating,
        comment: params.comment,
        createdAt: serverTimestamp(),
      });
    } else {
      await addDoc(collection(db, 'reviews'), {
        ...params,
        createdAt: serverTimestamp(),
      });
    }
  }, []);

  return { submitReview };
}
