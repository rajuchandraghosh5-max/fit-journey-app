export type UserRole = 'trainer' | 'coaching_client' | 'general_user';

export type FitnessGoal =
  | 'fat_loss'
  | 'muscle_gain'
  | 'strength'
  | 'general_fitness'
  | 'endurance';

export type FitnessLevel = 'beginner' | 'intermediate' | 'advanced';

export type EquipmentSetup = 'full_gym' | 'home_dumbbells' | 'bodyweight' | 'hybrid';

export type MuscleGroup =
  | 'Chest'
  | 'Back'
  | 'Legs'
  | 'Shoulders'
  | 'Arms'
  | 'Core'
  | 'Full Body'
  | 'Cardio';

export type ExerciseDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';

export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export type SubscriptionStatus = 'free' | 'active' | 'paused' | 'expired';
export type ClientSubscriptionStatus = 'active' | 'paused' | 'expired' | 'trial';
export type CoachingPackageId =
  | 'personal_training'
  | 'foundation_1on1'
  | 'transformation_pro'
  | 'elite_hybrid';

/**
 * Validation constants synced verbatim with firebase-blueprint.json & firestore.rules.
 */
export const SCHEMA_LIMITS = {
  DISPLAY_NAME_MAX: 100,
  EMAIL_MAX: 150,
  WHATSAPP_MAX: 30,
  SUBSCRIPTION_PLAN_MAX: 80,
  EXERCISE_NAME_MAX: 100,
  EQUIPMENT_MAX: 60,
  INSTRUCTIONS_MAX: 1500,
  SETS_REPS_MAX: 60,
  TEMPO_MAX: 30,
  VIDEO_URL_MAX: 300,
  ALTERNATIVES_MAX: 6,
  TITLE_MAX: 120,
  PHASE_MAX: 80,
  NOTES_MAX: 1000,
  SHORT_NOTES_MAX: 500,
  PROGRESS_NOTES_MAX: 400,
  FAVORITES_MAX: 50,
  SELF_WORKOUT_EXERCISES_MAX: 20,
  PROGRAM_DAYS_MAX: 7,
  MEALS_MAX: 10,
} as const;

export const DAYS_OF_WEEK: DayOfWeek[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export const PREFERRED_TIME_SLOTS = [
  'Early Morning (5 AM – 8 AM)',
  'Morning (8 AM – 11 AM)',
  'Afternoon (12 PM – 3 PM)',
  'Evening (4 PM – 7 PM)',
  'Night (7 PM – 9 PM)',
] as const;

export type PreferredTimeSlot = (typeof PREFERRED_TIME_SLOTS)[number];

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Arms',
  'Core',
  'Full Body',
  'Cardio',
];

export const GOAL_LABELS: Record<FitnessGoal, string> = {
  fat_loss: 'Fat Loss & Conditioning',
  muscle_gain: 'Lean Muscle Gain',
  strength: 'Maximal Strength',
  general_fitness: 'General Fitness & Mobility',
  endurance: 'Athletic Endurance',
};

export const LEVEL_LABELS: Record<FitnessLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export const EQUIPMENT_LABELS: Record<EquipmentSetup, string> = {
  full_gym: 'Full Commercial Gym',
  home_dumbbells: 'Home Dumbbells & Bench',
  bodyweight: 'Bodyweight / Minimal',
  hybrid: 'Hybrid Gym + Home',
};

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  goal: FitnessGoal;
  level: FitnessLevel;
  trainingDaysPerWeek: number;
  equipmentSetup: EquipmentSetup;
  favoriteExerciseIds: string[];
  subscriptionStatus: SubscriptionStatus;
  subscriptionPlan: string;
  whatsappNumber: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Exercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  equipment: string;
  difficulty: ExerciseDifficulty;
  instructions: string;
  suggestedSetsReps: string;
  defaultRestSeconds: number;
  tempo: string;
  videoUrl: string;
  alternatives: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PlannedExerciseItem {
  exerciseId: string;
  name: string;
  muscleGroup: MuscleGroup;
  sets: number;
  reps: string;
  restSeconds: number;
  tempo: string;
  videoUrl: string;
  notes?: string;
}

export interface ProgramDay {
  dayName: DayOfWeek;
  focus: string;
  exercises: PlannedExerciseItem[];
}

export interface ManagedClient {
  id: string;
  trainerId: string;
  linkedUserId: string;
  fullName: string;
  email: string;
  whatsapp: string;
  goal: string;
  level: FitnessLevel;
  subscriptionStatus: ClientSubscriptionStatus;
  subscriptionPlan: string;
  renewalDate: string;
  currentWeightKg: number;
  targetWeightKg: number;
  adherencePct: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CoachingProgram {
  id: string;
  clientId: string;
  clientName: string;
  trainerId: string;
  title: string;
  cadence: 'weekly' | 'monthly';
  phase: string;
  notes: string;
  status: 'active' | 'completed' | 'archived';
  days: ProgramDay[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DietMeal {
  mealName: string;
  timing: string;
  foods: string;
  calories: number;
  proteinGrams: number;
}

export interface DietPlan {
  id: string;
  clientId: string;
  trainerId: string;
  title: string;
  dailyCalories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  hydrationLiters: number;
  meals: DietMeal[];
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SelfWorkout {
  id: string;
  userId: string;
  title: string;
  dayOfWeek: DayOfWeek;
  focus: string;
  exercises: PlannedExerciseItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkoutLog {
  id: string;
  userId: string;
  workoutTitle: string;
  source: 'coaching' | 'self';
  date: string;
  durationMinutes: number;
  completedSets: number;
  totalVolumeKg: number;
  status: 'completed';
  notes: string;
  createdAt?: unknown;
}

export interface ProgressLog {
  id: string;
  userId: string;
  date: string;
  weightKg: number;
  bodyFatPct: number;
  chestCm: number;
  waistCm: number;
  armsCm: number;
  thighsCm: number;
  notes: string;
  createdAt?: unknown;
}

export interface PersonalGoal {
  id: string;
  userId: string;
  title: string;
  targetValue: string;
  currentValue: string;
  targetDate: string;
  status: 'active' | 'achieved';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CoachingInquiry {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  whatsapp: string;
  selectedPackage: CoachingPackageId;
  primaryGoal: string;
  message: string;
  preferredDays?: DayOfWeek[];
  preferredTimeSlots?: PreferredTimeSlot[];
  preferredStartDate?: string;
  availabilityNotes?: string;
  status: 'pending' | 'contacted' | 'converted' | 'declined';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ActiveWorkoutSession {
  title: string;
  source: 'coaching' | 'self';
  focus: string;
  exercises: PlannedExerciseItem[];
}
