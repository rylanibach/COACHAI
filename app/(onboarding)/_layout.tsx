// app/(onboarding)/_layout.tsx
import React, { createContext, useContext, useState } from 'react';
import { View, ViewStyle } from 'react-native';
import { Stack } from 'expo-router';
import type { ActivityLevel, GoalType } from '@/src/utils/tdee';

// ─── Onboarding Data Context ──────────────────────────────────────────────────

export interface OnboardingData {
  // Athlete fields (collected across screens 2–4, saved in bulk on screen 5)
  sex?: 'male' | 'female';
  age?: number;
  height_cm?: number;
  weight_kg?: number;
  unit?: 'imperial' | 'metric';   // unit preference from athlete-stats
  activityLevel?: ActivityLevel;
  goalType?: GoalType;
  weeklyGoalKg?: number;
  targetWeight_kg?: number;
  // Coach fields (collected on coach-profile, saved on coach-discover)
  bio?: string;
  specialties?: string[];
  hourlyRate?: number;
}

interface OnboardingCtx {
  data: OnboardingData;
  setData: (patch: Partial<OnboardingData>) => void;
}

const OnboardingContext = createContext<OnboardingCtx>({
  data: {},
  setData: () => {},
});

export function useOnboarding() {
  return useContext(OnboardingContext);
}

// ─── Progress Dots ────────────────────────────────────────────────────────────
// current: 0-indexed. Dots before current = done (filled). Current = wide pill.
// Dots after current = dim.

interface ProgressDotsProps {
  total: number;
  current: number;
  style?: ViewStyle;
}

export function ProgressDots({ total, current, style }: ProgressDotsProps) {
  return (
    <View style={[{ flexDirection: 'row', gap: 6, justifyContent: 'center' }, style]}>
      {Array.from({ length: total }).map((_, i) => {
        const isDone = i < current;
        const isActive = i === current;
        return (
          <View
            key={i}
            style={{
              height: 6,
              width: isActive ? 18 : 6,
              borderRadius: 3,
              backgroundColor: isActive
                ? '#fff'
                : isDone
                ? 'rgba(255,255,255,0.70)'
                : 'rgba(255,255,255,0.30)',
            }}
          />
        );
      })}
    </View>
  );
}

// ─── Layout ───────────────────────────────────────────────────────────────────

export default function OnboardingLayout() {
  const [data, setDataRaw] = useState<OnboardingData>({});

  function setData(patch: Partial<OnboardingData>) {
    setDataRaw((prev) => ({ ...prev, ...patch }));
  }

  return (
    <OnboardingContext.Provider value={{ data, setData }}>
      <Stack screenOptions={{ headerShown: false, gestureEnabled: false }} />
    </OnboardingContext.Provider>
  );
}
