export type ClientStatus = 'active' | 'paused' | 'completed' | 'archived';
export type SessionMood = 'positive' | 'neutral' | 'challenging' | null;
export type CoachingFramework = 'grow' | 'wheel-of-life' | 'smart-goals' | 'values-clarification';
export type ContentType = 'homework' | 'action-plan' | 'worksheet';
export type UserRole = 'coach' | 'athlete';

export interface User {
  id: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  role: UserRole;
  subscriptionTier: 'free' | 'pro' | 'premium';
  // Coach fields
  bio?: string;
  specialties?: string[];
  hourlyRate?: number;
  location?: string;
  locationCoords?: { lat: number; lng: number };
  isDiscoverable?: boolean;
  // Athlete fields
  coachId?: string;       // connected coach's userId
  inviteCode?: string;    // the code they used to join
  height?: number;        // cm
  weight?: number;        // kg
  fitnessGoals?: string[];
  // Push notifications
  pushToken?: string;     // Expo push token (ExponentPushToken[...])
  notificationPrefs?: {
    new_message?: boolean;
    appointment?: boolean;
    request?: boolean;
    workout_remind?: boolean;
    photo_remind?: boolean;
    nutrition?: boolean;
    weekly_summary?: boolean;
    check_in?: boolean;
    marketing?: boolean;
  };
  // Stripe Connect (coach)
  stripeAccountId?: string;            // Stripe Connect account ID
  stripeOnboardingComplete?: boolean;  // true after bank onboarding completes
  // Goal program fields (athlete)
  sex?: 'male' | 'female';
  age?: number;
  activityLevel?: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
  goalType?: 'lose_weight' | 'maintain' | 'gain_muscle';
  weeklyGoalKg?: number;   // negative for loss, positive for gain, 0 for maintain
  targetWeight?: number;   // kg
  calorieGoal?: number;    // kcal/day
  proteinGoal?: number;    // grams/day
  carbsGoal?: number;      // grams/day
  fatGoal?: number;        // grams/day
  onboardingComplete?: boolean; // undefined/false = not yet complete
  createdAt: Date;
}

export type CheckInStatus = 'submitted' | 'reviewed';

export interface CheckIn {
  id: string;
  athleteId: string;
  coachId: string;
  weekStart: Date;        // Monday midnight UTC
  submittedAt: Date;
  status: CheckInStatus;
  weightKg: number | null;
  sleepHours: number | null;
  energyLevel: number | null;  // 1–10
  stressLevel: number | null;  // 1–10
  notes: string;
  coachReply: string | null;
  coachRepliedAt: Date | null;
  createdAt: Date;
}

export interface WeightLog {
  id: string;
  athleteId: string;
  date: Date;
  weight: number;  // always stored in kg
  createdAt: Date;
}

export interface Client {
  id: string;
  userId?: string;  // athlete's Firebase Auth UID, set when the client has an app account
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
  coachId: string;
  clientId: string;                   // athlete's user ID
  coachName: string;                  // denormalized for display
  clientName: string;                 // denormalized for display
  amount: number;                     // in cents (e.g. 30000 = $300)
  description: string;
  status: 'sent' | 'paid' | 'overdue';
  stripePaymentIntentId?: string;     // set when client initiates payment
  paidAt?: Date;
  dueDate?: Date;
  createdAt: Date;
}

export interface Payout {
  id: string;
  coachId: string;
  amount: number;           // in cents
  stripePayoutId: string;
  status: 'pending' | 'paid' | 'failed';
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

export type AppointmentStatus = 'scheduled' | 'completed' | 'cancelled';

export interface Appointment {
  id: string;
  coachId: string;
  coachName: string;
  athleteId: string | null;   // null = manually-added client (no app account)
  clientId: string | null;    // non-null = manually-added client
  clientName: string;         // display name regardless of type
  title: string;
  date: Date;
  durationMinutes: number;
  location: string;
  notes: string;
  status: AppointmentStatus;
  createdAt: Date;
}

// Two-sided platform models

export interface CoachRequest {
  id: string;
  coachId: string;
  athleteId: string;
  athleteName: string;
  athleteEmail: string;
  message: string;        // optional intro message from athlete
  status: 'pending' | 'accepted' | 'declined';
  createdAt: Date;
}

export interface Review {
  id: string;
  coachId: string;
  athleteId: string;
  athleteName: string;
  rating: number;         // 1–5
  comment: string;
  createdAt: Date;
}

export interface Conversation {
  id: string;               // coachId_athleteId
  coachId: string;
  athleteId: string;
  coachName: string;
  athleteName: string;
  lastMessage: string;
  lastMessageAt: Date;
  lastSenderId: string;
  unreadCount: number;      // unread for the current viewer
}

export interface Message {
  id: string;
  conversationId: string;   // coachId_athleteId
  senderId: string;
  senderName: string;
  text: string;
  read: boolean;
  createdAt: Date;
}

export interface WorkoutLog {
  id: string;
  athleteId: string;
  date: Date;
  title: string;
  exercises: Exercise[];
  notes: string;
  durationMinutes: number;
  createdAt: Date;
  // Health import — undefined for manually-logged workouts
  healthSource?: 'healthkit' | 'healthconnect';
  caloriesBurned?: number;
  avgHeartRate?: number;
  programDayRef?: string;  // e.g. "w3d1" — set when logged from a program session
}

export interface Exercise {
  name: string;
  sets: ExerciseSet[];
}

export interface ExerciseSet {
  reps?: number;
  weight?: number;   // kg
  duration?: number; // seconds for timed exercises
  completed: boolean;
}

export interface HealthWorkout {
  id: string;
  type: string;            // e.g. 'Running', 'Cycling', 'Strength Training'
  startDate: Date;
  endDate: Date;
  durationMinutes: number;
  caloriesBurned?: number;
  avgHeartRate?: number;
  steps?: number;          // populated for step-based activities only
  source: 'healthkit' | 'healthconnect';
}

// ─── Workout Programs ─────────────────────────────────────────────────────────

export interface ProgramExercise {
  name: string;
  sets: number;
  reps: number;
  weightKg: number;
}

export interface ProgramDay {
  dayNumber: number;   // 1-based within the week (1 = Mon, 2 = Tue, etc.)
  label: string;       // e.g. "Push Day", "Leg Day", "Full Body A"
  exercises: ProgramExercise[];
}

export interface ProgramWeek {
  weekNumber: number;  // 1-based
  days: ProgramDay[];
}

export interface Program {
  id: string;
  coachId: string;
  name: string;        // e.g. "8-Week Beginner Strength"
  durationWeeks: number;
  weeks: ProgramWeek[];
  createdAt: Date;
  updatedAt: Date;
}

export type AssignmentStatus = 'active' | 'completed' | 'cancelled';

export interface ProgramAssignment {
  id: string;
  programId: string;
  coachId: string;
  clientId: string;        // athlete's user ID
  startDate: Date;
  status: AssignmentStatus;
  completedDays: string[]; // day keys e.g. ["w1d1", "w1d2", "w2d1"]
  createdAt: Date;
}

export interface NutritionLog {
  id: string;
  athleteId: string;
  date: Date;
  meals: Meal[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  waterGlasses: number;
  createdAt: Date;
}

export interface Meal {
  name: string;
  calories: number;
  protein: number;  // grams
  carbs: number;    // grams
  fat: number;      // grams
  time: string;     // HH:MM
}

export interface FoodItem {
  id: string;            // "usda-{fdcId}" or "off-{slug}" or "recent-{name}"
  name: string;          // e.g. "Chicken Breast, cooked"
  brand?: string;        // e.g. "Tyson" — packaged foods only
  source: 'usda' | 'off' | 'recent';
  servingSize: number;   // default serving in grams (e.g. 174)
  servingLabel: string;  // human label e.g. "174g" or "1 breast"
  per100g: {
    calories: number;
    protein: number;     // grams
    carbs: number;       // grams
    fat: number;         // grams
  };
}

export interface StepLog {
  id: string;
  athleteId: string;
  date: string;       // ISO "YYYY-MM-DD"
  steps: number;
  createdAt: Date;
}

export interface ProgressPhoto {
  id: string;
  athleteId: string;
  downloadUrl: string;
  storageRef: string;          // Storage path, used for deletion
  isSharedWithCoach: boolean;
  capturedAt: Date;
}
