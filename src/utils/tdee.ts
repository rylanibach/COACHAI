// ─── TDEE & Goal Calculation Utilities ──────────────────────────────────────
// All weights stored in kg, heights in cm internally.

import type { User } from '../models';

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type GoalType = 'lose_weight' | 'maintain' | 'gain_muscle';

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary:   1.2,
  light:       1.375,
  moderate:    1.55,
  active:      1.725,
  very_active: 1.9,
};

/** Mifflin-St Jeor BMR */
export function calculateBMR(
  weight_kg: number,
  height_cm: number,
  age: number,
  sex: 'male' | 'female',
): number {
  const base = 10 * weight_kg + 6.25 * height_cm - 5 * age;
  return sex === 'male' ? base + 5 : base - 161;
}

export function calculateTDEE(bmr: number, activityLevel: ActivityLevel): number {
  return Math.round(bmr * ACTIVITY_MULTIPLIERS[activityLevel]);
}

/**
 * weeklyGoalKg: negative for weight loss, positive for gain, 0 for maintain.
 * 7700 kcal ≈ 1 kg of body fat.
 * Min 1200 kcal/day safety floor.
 */
export function calculateCalorieGoal(
  tdee: number,
  goalType: GoalType,
  weeklyGoalKg: number,
): number {
  if (goalType === 'maintain') return tdee;
  const dailyDelta = (weeklyGoalKg * 7700) / 7;
  return Math.max(1200, Math.round(tdee + dailyDelta));
}

/**
 * High-protein macro split:
 *   Protein: 2 g/kg body weight
 *   Fat:     25% of total calories
 *   Carbs:   remainder
 */
export function calculateMacros(
  calorieGoal: number,
  weight_kg: number,
): { protein: number; carbs: number; fat: number } {
  const protein = Math.round(weight_kg * 2);
  const fat = Math.round((calorieGoal * 0.25) / 9);
  const carbsCal = calorieGoal - protein * 4 - fat * 9;
  const carbs = Math.max(0, Math.round(carbsCal / 4));
  return { protein, carbs, fat };
}

/** Returns Infinity if weeklyGoalKg is 0 */
export function estimateWeeksToGoal(
  currentWeight_kg: number,
  targetWeight_kg: number,
  weeklyGoalKg: number,
): number {
  if (!weeklyGoalKg) return Infinity;
  return Math.abs((targetWeight_kg - currentWeight_kg) / weeklyGoalKg);
}

// ─── Unit conversions ────────────────────────────────────────────────────────

export const kgToLbs = (kg: number) => Math.round(kg * 2.20462 * 10) / 10;
export const lbsToKg = (lbs: number) => Math.round((lbs / 2.20462) * 10) / 10;

export function cmToFtIn(cm: number): { ft: number; inches: number } {
  const totalInches = cm / 2.54;
  const ft = Math.floor(totalInches / 12);
  const inches = Math.round(totalInches % 12);
  return { ft, inches };
}

export function ftInToCm(ft: number, inches: number): number {
  return Math.round((ft * 12 + inches) * 2.54);
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

export const GOAL_LABELS: Record<GoalType, string> = {
  lose_weight:  'Lose Weight',
  maintain:     'Maintain Weight',
  gain_muscle:  'Gain Muscle',
};

export const ACTIVITY_LABELS: Record<ActivityLevel, { label: string; description: string }> = {
  sedentary:   { label: 'Sedentary',    description: 'Desk job, little to no exercise' },
  light:       { label: 'Lightly Active', description: 'Light exercise 1–3 days/week' },
  moderate:    { label: 'Moderately Active', description: 'Moderate exercise 3–5 days/week' },
  active:      { label: 'Active',       description: 'Hard exercise 6–7 days/week' },
  very_active: { label: 'Very Active',  description: 'Athlete / physical job / 2× training' },
};

/** Returns a full calculated goal profile from user stats */
export function buildGoalProfile(params: {
  weight_kg: number;
  height_cm: number;
  age: number;
  sex: 'male' | 'female';
  activityLevel: ActivityLevel;
  goalType: GoalType;
  weeklyGoalKg: number;
}): {
  bmr: number;
  tdee: number;
  calorieGoal: number;
  protein: number;
  carbs: number;
  fat: number;
} {
  const bmr = calculateBMR(params.weight_kg, params.height_cm, params.age, params.sex);
  const tdee = calculateTDEE(bmr, params.activityLevel);
  const calorieGoal = calculateCalorieGoal(tdee, params.goalType, params.weeklyGoalKg);
  const { protein, carbs, fat } = calculateMacros(calorieGoal, params.weight_kg);
  return { bmr, tdee, calorieGoal, protein, carbs, fat };
}
