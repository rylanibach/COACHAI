jest.mock('firebase/app', () => ({
  initializeApp: jest.fn(() => ({})),
  getApps: jest.fn(() => []),
  getApp: jest.fn(() => ({})),
}));
jest.mock('firebase/auth', () => ({
  getAuth: jest.fn(() => ({})),
}));
jest.mock('firebase/firestore', () => ({
  getFirestore: jest.fn(() => ({})),
}));
jest.mock('firebase/storage', () => ({
  getStorage: jest.fn(() => ({})),
}));
jest.mock('expo-secure-store');

import { getFirebaseApp, getDb, getFirebaseAuth } from '../../src/services/firebase';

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

  it('should return a Firestore instance', () => {
    const db = getDb();
    expect(db).toBeDefined();
  });

  it('should return an Auth instance', () => {
    const auth = getFirebaseAuth();
    expect(auth).toBeDefined();
  });
});
