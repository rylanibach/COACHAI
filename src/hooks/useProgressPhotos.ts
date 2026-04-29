import { useState, useEffect, useCallback } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from 'firebase/storage';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { getDb, getFirebaseStorage } from '../services/firebase';
import type { ProgressPhoto } from '../models';

export function fromProgressPhotoDoc(snap: {
  id: string;
  data: () => Record<string, unknown>;
}): ProgressPhoto {
  const data = snap.data();
  const capturedAt = data.capturedAt instanceof Timestamp
    ? data.capturedAt.toDate()
    : new Date(data.capturedAt as string);
  return {
    id: snap.id,
    athleteId: data.athleteId as string,
    downloadUrl: data.downloadUrl as string,
    storageRef: data.storageRef as string,
    isSharedWithCoach: data.isSharedWithCoach as boolean,
    capturedAt,
  };
}

export function useProgressPhotos(athleteId: string | undefined) {
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!athleteId) {
      setLoading(false);
      return;
    }
    const db = getDb();
    const q = query(
      collection(db, 'progressPhotos'),
      where('athleteId', '==', athleteId),
      orderBy('capturedAt', 'desc'),
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        setPhotos(snap.docs.map(fromProgressPhotoDoc));
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    return unsubscribe;
  }, [athleteId]);

  const uploadPhoto = useCallback(async (uri: string): Promise<void> => {
    if (!athleteId) return;
    setUploading(true);
    setError(null);
    try {
      const compressed = await manipulateAsync(
        uri,
        [{ resize: { width: 1080 } }],
        { compress: 0.8, format: SaveFormat.JPEG },
      );
      const response = await fetch(compressed.uri);
      const blob = await response.blob();

      const storage = getFirebaseStorage();
      const timestamp = Date.now();
      const storagePath = `progressPhotos/${athleteId}/${timestamp}.jpg`;
      const storageRef = ref(storage, storagePath);

      const uploadTask = uploadBytesResumable(storageRef, blob);
      await new Promise<void>((resolve, reject) => {
        uploadTask.on('state_changed', null, reject, resolve);
      });

      const downloadUrl = await getDownloadURL(storageRef);

      const db = getDb();
      await addDoc(collection(db, 'progressPhotos'), {
        athleteId,
        downloadUrl,
        storageRef: storagePath,
        isSharedWithCoach: true,
        capturedAt: serverTimestamp(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
      throw err;
    } finally {
      setUploading(false);
    }
  }, [athleteId]);

  const togglePrivacy = useCallback(async (photoId: string, current: boolean): Promise<void> => {
    const db = getDb();
    await updateDoc(doc(db, 'progressPhotos', photoId), {
      isSharedWithCoach: !current,
    });
  }, []);

  const deletePhoto = useCallback(async (photoId: string, storagePath: string): Promise<void> => {
    const storage = getFirebaseStorage();
    const storageRef = ref(storage, storagePath);
    await deleteObject(storageRef);
    const db = getDb();
    await deleteDoc(doc(db, 'progressPhotos', photoId));
  }, []);

  return { photos, loading, uploading, error, uploadPhoto, togglePrivacy, deletePhoto };
}
