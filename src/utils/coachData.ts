// src/utils/coachData.ts
// Shared coach constants and utilities used by both Settings and Onboarding screens.

export const COACH_SPECIALTIES = [
  'Strength Training', 'Weight Loss', 'Cardio & Endurance', 'HIIT',
  'Yoga & Flexibility', 'Nutrition Coaching', 'Sports Performance',
  'Bodybuilding', 'Rehabilitation', 'Senior Fitness',
  'Youth & Teen Fitness', 'Online Coaching', 'Pilates', 'CrossFit',
  'Marathon Training', 'Powerlifting',
];

/**
 * Deterministically derives an 8-character invite code from a Firebase UID.
 * Format: "FC" + 6 alphanumeric chars (no ambiguous chars 0/O/1/I).
 */
export function generateInviteCode(uid: string): string {
  if (!uid) return '';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const positions = [0, 4, 8, 12, 16, 20];
  let code = 'FC';
  for (const pos of positions) {
    code += chars[uid.charCodeAt(pos % uid.length) % chars.length];
  }
  return code;
}
