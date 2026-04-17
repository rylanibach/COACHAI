import { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  getDocs,
  limit,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { getDb } from '../services/firebase';
import type { User } from '../models';

function fromFirestore(snap: { id: string; data: () => Record<string, unknown> }): User {
  const data = snap.data();
  const converted: Record<string, unknown> = { id: snap.id };
  for (const [key, val] of Object.entries(data)) {
    if (val instanceof Timestamp) {
      converted[key] = val.toDate();
    } else {
      converted[key] = val;
    }
  }
  return converted as unknown as User;
}

export function useDiscoverCoaches(searchQuery?: string) {
  const [coaches, setCoaches] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchCoaches() {
      setLoading(true);
      try {
        const db = getDb();
        const q = query(
          collection(db, 'users'),
          where('role', '==', 'coach'),
          where('isDiscoverable', '==', true),
          limit(50),
        );
        const snap = await getDocs(q);
        let results = snap.docs.map(fromFirestore);

        // Client-side filter by name/specialty if search query provided
        if (searchQuery?.trim()) {
          const lower = searchQuery.toLowerCase();
          results = results.filter(
            (c) =>
              c.displayName.toLowerCase().includes(lower) ||
              c.location?.toLowerCase().includes(lower) ||
              c.specialties?.some((s) => s.toLowerCase().includes(lower)) ||
              c.bio?.toLowerCase().includes(lower)
          );
        }

        setCoaches(results);
      } catch (err) {
        console.error('Failed to fetch coaches:', err);
        setCoaches([]);
      } finally {
        setLoading(false);
      }
    }

    fetchCoaches();
  }, [searchQuery]);

  return { coaches, loading };
}
