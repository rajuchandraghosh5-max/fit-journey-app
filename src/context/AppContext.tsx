import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { App as CapApp } from '@capacitor/app';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signInWithGoogleTokens,
  signOutUser,
  TRAINER_ADMIN_EMAIL,
} from '../firebase';
import {
  consumeNativeAuthCallbackUrl,
  isNativePlatform,
  startNativeGoogleAuth,
} from '../utils/nativeBridge';
import {
  ActiveWorkoutSession,
  CoachingInquiry,
  CoachingProgram,
  DietPlan,
  Exercise,
  ManagedClient,
  PersonalGoal,
  ProgressLog,
  SCHEMA_LIMITS,
  SelfWorkout,
  UserProfile,
  UserRole,
  WorkoutLog,
} from '../types';
import {
  SEED_CLIENTS,
  SEED_COACHING_INQUIRIES,
  SEED_COACHING_PROGRAMS,
  SEED_DIET_PLANS,
  SEED_EXERCISES,
  SEED_PERSONAL_GOALS,
  SEED_PROGRESS_LOGS,
  SEED_SELF_WORKOUTS,
  SEED_WORKOUT_LOGS,
} from '../data/seedData';

function cleanStr(value: string, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function buildDemoProfile(role: UserRole): UserProfile {
  if (role === 'trainer') {
    return {
      uid: 'trainer_raj',
      displayName: 'Coach Raj Ghosh',
      email: TRAINER_ADMIN_EMAIL,
      role: 'trainer',
      goal: 'strength',
      level: 'advanced',
      trainingDaysPerWeek: 5,
      equipmentSetup: 'full_gym',
      favoriteExerciseIds: ['ex_incline_db_press', 'ex_weighted_pullup', 'ex_back_squat'],
      subscriptionStatus: 'active',
      subscriptionPlan: 'Head Trainer Admin',
      whatsappNumber: '+91 63606 51033',
    };
  }
  if (role === 'coaching_client') {
    return {
      uid: 'demo_coaching_client',
      displayName: 'Arjun Mehta',
      email: 'arjun.mehta@example.com',
      role: 'coaching_client',
      goal: 'muscle_gain',
      level: 'intermediate',
      trainingDaysPerWeek: 4,
      equipmentSetup: 'full_gym',
      favoriteExerciseIds: ['ex_incline_db_press', 'ex_romanian_deadlift'],
      subscriptionStatus: 'active',
      subscriptionPlan: 'Transformation Pro',
      whatsappNumber: '+91 98201 44512',
    };
  }
  return {
    uid: 'demo_general_user',
    displayName: 'Kabir Verma',
    email: 'kabir.verma@example.com',
    role: 'general_user',
    goal: 'fat_loss',
    level: 'intermediate',
    trainingDaysPerWeek: 3,
    equipmentSetup: 'home_dumbbells',
    favoriteExerciseIds: ['ex_incline_db_press', 'ex_chest_supported_row', 'ex_kettlebell_swing'],
    subscriptionStatus: 'free',
    subscriptionPlan: 'Free Self-Service',
    whatsappNumber: '+91 98100 55412',
  };
}

interface AppContextValue {
  authReady: boolean;
  loadingData: boolean;
  firebaseUser: User | null;
  isDemoMode: boolean;
  profile: UserProfile | null;
  activeRole: UserRole | null;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  activeSession: ActiveWorkoutSession | null;
  setActiveSession: (session: ActiveWorkoutSession | null) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  authError: string | null;
  clearAuthError: () => void;

  // Collections
  exercises: Exercise[];
  clients: ManagedClient[];
  registeredUsers: UserProfile[];
  coachingPrograms: CoachingProgram[];
  dietPlans: DietPlan[];
  selfWorkouts: SelfWorkout[];
  workoutLogs: WorkoutLog[];
  progressLogs: ProgressLog[];
  personalGoals: PersonalGoal[];
  coachingInquiries: CoachingInquiry[];

  // Auth & mode actions
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  enterDemoRole: (role: UserRole) => void;
  exitToLanding: () => void;

  // Data mutations
  updateMyProfile: (updates: Partial<Pick<UserProfile, 'displayName' | 'goal' | 'level' | 'trainingDaysPerWeek' | 'equipmentSetup' | 'whatsappNumber'>>) => Promise<void>;
  toggleFavoriteExercise: (exerciseId: string) => Promise<void>;
  saveExercise: (exercise: Omit<Exercise, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deleteExercise: (exerciseId: string) => Promise<void>;
  saveManagedClient: (client: Omit<ManagedClient, 'id' | 'trainerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deleteManagedClient: (clientId: string) => Promise<void>;
  promoteUserToCoachingClient: (user: UserProfile, planName: string) => Promise<void>;
  saveCoachingProgram: (program: Omit<CoachingProgram, 'id' | 'trainerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deleteCoachingProgram: (programId: string) => Promise<void>;
  saveDietPlan: (plan: Omit<DietPlan, 'id' | 'trainerId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  saveSelfWorkout: (workout: Omit<SelfWorkout, 'id' | 'userId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deleteSelfWorkout: (workoutId: string) => Promise<void>;
  logCompletedWorkout: (log: Omit<WorkoutLog, 'id' | 'userId' | 'status' | 'createdAt'>) => Promise<void>;
  addProgressLog: (entry: Omit<ProgressLog, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  deleteProgressLog: (entryId: string) => Promise<void>;
  savePersonalGoal: (goal: Omit<PersonalGoal, 'id' | 'userId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deletePersonalGoal: (goalId: string) => Promise<void>;
  submitCoachingInquiry: (inquiry: Omit<CoachingInquiry, 'id' | 'userId' | 'status' | 'createdAt' | 'updatedAt'>) => Promise<CoachingInquiry>;
  updateInquiryStatus: (inquiryId: string, status: CoachingInquiry['status']) => Promise<void>;
  seedFirestoreStarterData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [demoRole, setDemoRole] = useState<UserRole | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [activeSession, setActiveSession] = useState<ActiveWorkoutSession | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const clearAuthError = useCallback(() => setAuthError(null), []);

  // Domain state (initialized with realistic seed data for instant demo/preview)
  const [exercises, setExercises] = useState<Exercise[]>(SEED_EXERCISES);
  const [clients, setClients] = useState<ManagedClient[]>(SEED_CLIENTS);
  const [registeredUsers, setRegisteredUsers] = useState<UserProfile[]>([]);
  const [coachingPrograms, setCoachingPrograms] = useState<CoachingProgram[]>(SEED_COACHING_PROGRAMS);
  const [dietPlans, setDietPlans] = useState<DietPlan[]>(SEED_DIET_PLANS);
  const [selfWorkouts, setSelfWorkouts] = useState<SelfWorkout[]>(SEED_SELF_WORKOUTS);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>(SEED_WORKOUT_LOGS);
  const [progressLogs, setProgressLogs] = useState<ProgressLog[]>(SEED_PROGRESS_LOGS);
  const [personalGoals, setPersonalGoals] = useState<PersonalGoal[]>(SEED_PERSONAL_GOALS);
  const [coachingInquiries, setCoachingInquiries] = useState<CoachingInquiry[]>(SEED_COACHING_INQUIRIES);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3400);
  }, []);

  const isDemoMode = !firebaseUser && demoRole !== null;
  const activeRole: UserRole | null = profile?.role ?? demoRole;

  const loadLiveFirestoreData = useCallback(async (user: User, loadedProfile: UserProfile) => {
    setLoadingData(true);
    try {
      const uid = user.uid;
      const isTrainer = loadedProfile.role === 'trainer';

      // 1. Shared Exercise Library (bounded with limit)
      let loadedExercises: Exercise[] = [];
      try {
        const exSnap = await getDocs(query(collection(db, 'exercises'), limit(100)));
        loadedExercises = exSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Exercise, 'id'>) }));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'exercises');
      }
      setExercises(loadedExercises.length > 0 ? loadedExercises : SEED_EXERCISES);

      // 2. Role-specific data fetching
      if (isTrainer) {
        try {
          const [clientsSnap, usersSnap, progSnap, dietSnap, inqSnap, logsSnap, progressSnap] =
            await Promise.all([
              getDocs(query(collection(db, 'clients'), limit(100))),
              getDocs(query(collection(db, 'users'), limit(100))),
              getDocs(query(collection(db, 'coachingPrograms'), limit(100))),
              getDocs(query(collection(db, 'dietPlans'), limit(100))),
              getDocs(query(collection(db, 'coachingInquiries'), limit(100))),
              getDocs(query(collection(db, 'workoutLogs'), limit(100))),
              getDocs(query(collection(db, 'progressLogs'), limit(100))),
            ]);

          setClients(clientsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ManagedClient, 'id'>) })));
          setRegisteredUsers(usersSnap.docs.map((d) => d.data() as UserProfile));
          setCoachingPrograms(progSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoachingProgram, 'id'>) })));
          setDietPlans(dietSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DietPlan, 'id'>) })));
          setCoachingInquiries(inqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoachingInquiry, 'id'>) })));
          setWorkoutLogs(logsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkoutLog, 'id'>) })));
          setProgressLogs(progressSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProgressLog, 'id'>) })));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'trainer_admin_collections');
        }
      } else {
        // Scoped queries for Coaching Client or General User (strictly matches firestore.rules)
        try {
          const [selfSnap, logsSnap, progressSnap, goalsSnap, inqSnap] = await Promise.all([
            getDocs(query(collection(db, 'selfWorkouts'), where('userId', '==', uid), limit(50))),
            getDocs(query(collection(db, 'workoutLogs'), where('userId', '==', uid), limit(100))),
            getDocs(query(collection(db, 'progressLogs'), where('userId', '==', uid), limit(100))),
            getDocs(query(collection(db, 'personalGoals'), where('userId', '==', uid), limit(50))),
            getDocs(query(collection(db, 'coachingInquiries'), where('userId', '==', uid), limit(20))),
          ]);

          setSelfWorkouts(selfSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SelfWorkout, 'id'>) })));
          setWorkoutLogs(logsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WorkoutLog, 'id'>) })));
          setProgressLogs(progressSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProgressLog, 'id'>) })));
          setPersonalGoals(goalsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PersonalGoal, 'id'>) })));
          setCoachingInquiries(inqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoachingInquiry, 'id'>) })));

          if (loadedProfile.role === 'coaching_client') {
            const [progSnap, dietSnap] = await Promise.all([
              getDocs(query(collection(db, 'coachingPrograms'), where('clientId', '==', uid), limit(20))),
              getDocs(query(collection(db, 'dietPlans'), where('clientId', '==', uid), limit(20))),
            ]);
            setCoachingPrograms(progSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CoachingProgram, 'id'>) })));
            setDietPlans(dietSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DietPlan, 'id'>) })));
          } else {
            setCoachingPrograms([]);
            setDietPlans([]);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, 'user_scoped_collections');
        }
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      setAuthError(null);
      setDemoRole(null);
      setLoadingData(true);

      const isBootstrappedTrainer =
        user.email?.toLowerCase() === TRAINER_ADMIN_EMAIL.toLowerCase() && user.emailVerified;

      let pendingGoal: UserProfile['goal'] = 'muscle_gain';
      let pendingLevel: UserProfile['level'] = 'intermediate';
      let pendingEquipment: UserProfile['equipmentSetup'] = 'full_gym';
      try {
        const rawPrefs = window.sessionStorage.getItem('fitjourney_signup_prefs');
        if (rawPrefs) {
          const parsed = JSON.parse(rawPrefs) as Partial<UserProfile>;
          if (parsed.goal) pendingGoal = parsed.goal;
          if (parsed.level) pendingLevel = parsed.level;
          if (parsed.equipmentSetup) pendingEquipment = parsed.equipmentSetup;
          window.sessionStorage.removeItem('fitjourney_signup_prefs');
        }
      } catch {
        // Use defaults if storage unavailable
      }

      const resolvedEmail =
        user.email ||
        user.providerData?.find((p) => p?.email)?.email ||
        'user@fitjourney.app';

      const defaultProfile: UserProfile = {
        uid: user.uid,
        displayName:
          cleanStr(user.displayName || 'Fitness Athlete', SCHEMA_LIMITS.DISPLAY_NAME_MAX) ||
          'Fitness Athlete',
        email: cleanStr(resolvedEmail, SCHEMA_LIMITS.EMAIL_MAX),
        role: isBootstrappedTrainer ? 'trainer' : 'general_user',
        goal: pendingGoal,
        level: pendingLevel,
        trainingDaysPerWeek: 4,
        equipmentSetup: pendingEquipment,
        favoriteExerciseIds: [],
        subscriptionStatus: isBootstrappedTrainer ? 'active' : 'free',
        subscriptionPlan: isBootstrappedTrainer ? 'Head Trainer Admin' : 'Free Self-Service',
        whatsappNumber: isBootstrappedTrainer ? '+91 63606 51033' : '',
      };

      let resolvedProfile: UserProfile = defaultProfile;

      try {
        const userRef = doc(db, 'users', user.uid);
        const snap = await getDoc(userRef);

        if (snap.exists()) {
          resolvedProfile = snap.data() as UserProfile;
          if (isBootstrappedTrainer && resolvedProfile.role !== 'trainer') {
            await updateDoc(userRef, {
              role: 'trainer',
              subscriptionStatus: 'active',
              subscriptionPlan: 'Head Trainer Admin',
              updatedAt: serverTimestamp(),
            });
            resolvedProfile = {
              ...resolvedProfile,
              role: 'trainer',
              subscriptionStatus: 'active',
              subscriptionPlan: 'Head Trainer Admin',
            };
          }
        } else {
          await setDoc(userRef, {
            ...defaultProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          resolvedProfile = defaultProfile;
        }

        setProfile(resolvedProfile);
        await loadLiveFirestoreData(user, resolvedProfile);
      } catch (err) {
        // Always allow authenticated users into their workspace while surfacing any DB sync error
        console.error('Auth profile sync error:', err);
        setProfile(resolvedProfile);
        showToast('Signed in! Some cloud data is still syncing.');
      } finally {
        setAuthReady(true);
        setLoadingData(false);
      }
    });

    return () => unsubscribe();
  }, [loadLiveFirestoreData, showToast]);

  // Handle native Android deep-link callback from Chrome Custom Tabs Google Sign-In
  useEffect(() => {
    if (!isNativePlatform()) return;

    let cancelled = false;
    const processCallbackUrl = async (url: string) => {
      const result = await consumeNativeAuthCallbackUrl(url);
      if (!result.handled || cancelled) return;

      if (result.error) {
        setAuthError(result.error);
        setAuthModalOpen(true);
        return;
      }

      try {
        setAuthError(null);
        await signInWithGoogleTokens(result.idToken, result.accessToken);
        if (!cancelled) {
          setAuthModalOpen(false);
          showToast('Signed in securely with Google.');
        }
      } catch (err) {
        if (!cancelled) {
          const rawMsg = err instanceof Error ? err.message : 'Unable to finish Google sign-in.';
          setAuthError(`Sign-in error: ${rawMsg}`);
          setAuthModalOpen(true);
        }
      }
    };

    let removeListener: (() => void) | null = null;
    void (async () => {
      try {
        const launch = await CapApp.getLaunchUrl();
        if (launch?.url) {
          await processCallbackUrl(launch.url);
        }
        const handle = await CapApp.addListener('appUrlOpen', ({ url }) => {
          void processCallbackUrl(url);
        });
        removeListener = () => {
          void handle.remove();
        };
      } catch {
        // Ignore outside Capacitor native shell
      }
    })();

    return () => {
      cancelled = true;
      if (removeListener) removeListener();
    };
  }, [showToast]);

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      if (isNativePlatform()) {
        await startNativeGoogleAuth();
        return;
      }
      await signInWithGoogle();
      setAuthModalOpen(false);
      showToast('Signed in securely with Google.');
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const rawMsg = err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      if (code === 'auth/unauthorized-domain') {
        const host = window.location.hostname;
        setAuthError(
          `Domain "${host}" is not yet authorized in Firebase Authentication. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/popup-blocked') {
        setAuthError(
          'Your browser blocked the Google sign-in popup. Please allow popups for this site or open the link directly in Safari / Chrome.'
        );
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthError('Sign-in popup was closed before completing. Tap the button again to log in.');
      } else if (code === 'auth/cancelled-popup-request') {
        setAuthError('Another sign-in popup was already open. Please tap once and wait for Google to load.');
      } else {
        setAuthError(`Sign-in error (${code || 'auth'}): ${rawMsg}`);
      }
    }
  }, [showToast]);

  const logout = useCallback(async () => {
    if (firebaseUser) {
      await signOutUser();
    }
    setDemoRole(null);
    setProfile(null);
    setActiveSession(null);
    showToast('Signed out.');
  }, [firebaseUser, showToast]);

  const enterDemoRole = useCallback(
    (role: UserRole) => {
      setDemoRole(role);
      setProfile(buildDemoProfile(role));
      setExercises(SEED_EXERCISES);
      setClients(SEED_CLIENTS);
      setCoachingPrograms(SEED_COACHING_PROGRAMS);
      setDietPlans(SEED_DIET_PLANS);
      setSelfWorkouts(SEED_SELF_WORKOUTS);
      setWorkoutLogs(SEED_WORKOUT_LOGS);
      setProgressLogs(SEED_PROGRESS_LOGS);
      setPersonalGoals(SEED_PERSONAL_GOALS);
      setCoachingInquiries(SEED_COACHING_INQUIRIES);
      setAuthModalOpen(false);
      const label =
        role === 'trainer'
          ? 'Trainer Admin Preview'
          : role === 'coaching_client'
          ? 'Personal Coaching Client Preview'
          : 'Free Self-Service Preview';
      showToast(`Entered ${label}`);
    },
    [showToast]
  );

  const exitToLanding = useCallback(() => {
    if (!firebaseUser) {
      setDemoRole(null);
      setProfile(null);
    }
  }, [firebaseUser]);

  // =========================================================================
  // MUTATIONS (Dual-mode: Firestore when authenticated, local state in preview)
  // =========================================================================

  const updateMyProfile = useCallback(
    async (
      updates: Partial<
        Pick<
          UserProfile,
          'displayName' | 'goal' | 'level' | 'trainingDaysPerWeek' | 'equipmentSetup' | 'whatsappNumber'
        >
      >
    ) => {
      if (!profile) return;
      const sanitized: Partial<UserProfile> = {
        ...(updates.displayName !== undefined
          ? { displayName: cleanStr(updates.displayName, SCHEMA_LIMITS.DISPLAY_NAME_MAX) || profile.displayName }
          : {}),
        ...(updates.goal !== undefined ? { goal: updates.goal } : {}),
        ...(updates.level !== undefined ? { level: updates.level } : {}),
        ...(updates.trainingDaysPerWeek !== undefined
          ? { trainingDaysPerWeek: Math.min(7, Math.max(1, Math.round(updates.trainingDaysPerWeek))) }
          : {}),
        ...(updates.equipmentSetup !== undefined ? { equipmentSetup: updates.equipmentSetup } : {}),
        ...(updates.whatsappNumber !== undefined
          ? { whatsappNumber: cleanStr(updates.whatsappNumber, SCHEMA_LIMITS.WHATSAPP_MAX) }
          : {}),
      };

      const updated = { ...profile, ...sanitized };
      setProfile(updated);

      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            ...sanitized,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      }
      showToast('Fitness profile updated.');
    },
    [firebaseUser, profile, showToast]
  );

  const toggleFavoriteExercise = useCallback(
    async (exerciseId: string) => {
      if (!profile) return;
      const exists = profile.favoriteExerciseIds.includes(exerciseId);
      const next = exists
        ? profile.favoriteExerciseIds.filter((id) => id !== exerciseId)
        : [...profile.favoriteExerciseIds, exerciseId].slice(0, SCHEMA_LIMITS.FAVORITES_MAX);

      setProfile({ ...profile, favoriteExerciseIds: next });
      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            favoriteExerciseIds: next,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
        }
      }
    },
    [firebaseUser, profile]
  );

  const saveExercise = useCallback(
    async (
      input: Omit<Exercise, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      if (!profile || profile.role !== 'trainer') return;
      const id = existingId || makeDocId('ex');
      const payload = {
        name: cleanStr(input.name, SCHEMA_LIMITS.EXERCISE_NAME_MAX),
        muscleGroup: input.muscleGroup,
        equipment: cleanStr(input.equipment, SCHEMA_LIMITS.EQUIPMENT_MAX),
        difficulty: input.difficulty,
        instructions: cleanStr(input.instructions, SCHEMA_LIMITS.INSTRUCTIONS_MAX),
        suggestedSetsReps: cleanStr(input.suggestedSetsReps, SCHEMA_LIMITS.SETS_REPS_MAX),
        defaultRestSeconds: Math.min(300, Math.max(15, Number(input.defaultRestSeconds) || 60)),
        tempo: cleanStr(input.tempo, SCHEMA_LIMITS.TEMPO_MAX),
        videoUrl: cleanStr(input.videoUrl, SCHEMA_LIMITS.VIDEO_URL_MAX),
        alternatives: input.alternatives
          .map((a) => cleanStr(a, 60))
          .filter(Boolean)
          .slice(0, SCHEMA_LIMITS.ALTERNATIVES_MAX),
        createdBy: firebaseUser?.uid || profile.uid,
      };

      if (firebaseUser) {
        try {
          const ref = doc(db, 'exercises', id);
          if (existingId) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          }
        } catch (err) {
          handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `exercises/${id}`);
        }
      }

      setExercises((prev) =>
        existingId
          ? prev.map((ex) => (ex.id === id ? { ...ex, ...payload } : ex))
          : [{ id, ...payload }, ...prev]
      );
      showToast(existingId ? 'Exercise updated in library.' : 'Exercise added to library.');
    },
    [firebaseUser, profile, showToast]
  );

  const deleteExercise = useCallback(
    async (exerciseId: string) => {
      if (!profile || profile.role !== 'trainer') return;
      if (firebaseUser) {
        try {
          await deleteDoc(doc(db, 'exercises', exerciseId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `exercises/${exerciseId}`);
        }
      }
      setExercises((prev) => prev.filter((ex) => ex.id !== exerciseId));
      showToast('Exercise removed from library.');
    },
    [firebaseUser, profile, showToast]
  );

  const saveManagedClient = useCallback(
    async (
      input: Omit<ManagedClient, 'id' | 'trainerId' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      if (!profile || profile.role !== 'trainer') return;
      const id = existingId || makeDocId('client');
      const payload = {
        trainerId: firebaseUser?.uid || profile.uid,
        linkedUserId: cleanStr(input.linkedUserId, 128),
        fullName: cleanStr(input.fullName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
        email: cleanStr(input.email, SCHEMA_LIMITS.EMAIL_MAX),
        whatsapp: cleanStr(input.whatsapp, SCHEMA_LIMITS.WHATSAPP_MAX),
        goal: cleanStr(input.goal, 80),
        level: input.level,
        subscriptionStatus: input.subscriptionStatus,
        subscriptionPlan: cleanStr(input.subscriptionPlan, SCHEMA_LIMITS.SUBSCRIPTION_PLAN_MAX),
        renewalDate: cleanStr(input.renewalDate, 20),
        currentWeightKg: Math.min(300, Math.max(25, Number(input.currentWeightKg) || 70)),
        targetWeightKg: Math.min(300, Math.max(25, Number(input.targetWeightKg) || 70)),
        adherencePct: Math.min(100, Math.max(0, Number(input.adherencePct) || 0)),
        notes: cleanStr(input.notes, SCHEMA_LIMITS.NOTES_MAX),
      };

      if (firebaseUser) {
        try {
          const ref = doc(db, 'clients', id);
          if (existingId) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          }
        } catch (err) {
          handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `clients/${id}`);
        }
      }

      setClients((prev) =>
        existingId
          ? prev.map((c) => (c.id === id ? { ...c, ...payload } : c))
          : [{ id, ...payload }, ...prev]
      );
      showToast(existingId ? 'Client profile updated.' : 'New coaching client created.');
    },
    [firebaseUser, profile, showToast]
  );

  const deleteManagedClient = useCallback(
    async (clientId: string) => {
      if (!profile || profile.role !== 'trainer') return;
      if (firebaseUser) {
        try {
          await deleteDoc(doc(db, 'clients', clientId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `clients/${clientId}`);
        }
      }
      setClients((prev) => prev.filter((c) => c.id !== clientId));
      showToast('Client profile deleted.');
    },
    [firebaseUser, profile, showToast]
  );

  const promoteUserToCoachingClient = useCallback(
    async (targetUser: UserProfile, planName: string) => {
      if (!profile || profile.role !== 'trainer') return;
      const cleanPlan = cleanStr(planName, SCHEMA_LIMITS.SUBSCRIPTION_PLAN_MAX) || 'Transformation Pro';

      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'users', targetUser.uid), {
            role: 'coaching_client',
            subscriptionStatus: 'active',
            subscriptionPlan: cleanPlan,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
        }
      }

      setRegisteredUsers((prev) =>
        prev.map((u) =>
          u.uid === targetUser.uid
            ? { ...u, role: 'coaching_client', subscriptionStatus: 'active', subscriptionPlan: cleanPlan }
            : u
        )
      );

      // Also add to clients roster if not already linked
      const existingClient = clients.find((c) => c.linkedUserId === targetUser.uid);
      if (!existingClient) {
        await saveManagedClient({
          linkedUserId: targetUser.uid,
          fullName: targetUser.displayName,
          email: targetUser.email,
          whatsapp: targetUser.whatsappNumber || '',
          goal: targetUser.goal,
          level: targetUser.level,
          subscriptionStatus: 'active',
          subscriptionPlan: cleanPlan,
          renewalDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
          currentWeightKg: 75,
          targetWeightKg: 72,
          adherencePct: 100,
          notes: 'Upgraded from Free Self-Service user account.',
        });
      }
      showToast(`${targetUser.displayName} promoted to Personal Coaching Client.`);
    },
    [clients, firebaseUser, profile, saveManagedClient, showToast]
  );

  const saveCoachingProgram = useCallback(
    async (
      input: Omit<CoachingProgram, 'id' | 'trainerId' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      if (!profile || profile.role !== 'trainer') return;
      const id = existingId || makeDocId('prog');
      const payload = {
        clientId: cleanStr(input.clientId, 128),
        clientName: cleanStr(input.clientName, SCHEMA_LIMITS.DISPLAY_NAME_MAX),
        trainerId: firebaseUser?.uid || profile.uid,
        title: cleanStr(input.title, SCHEMA_LIMITS.TITLE_MAX),
        cadence: input.cadence,
        phase: cleanStr(input.phase, SCHEMA_LIMITS.PHASE_MAX),
        notes: cleanStr(input.notes, SCHEMA_LIMITS.NOTES_MAX),
        status: input.status,
        days: input.days.slice(0, SCHEMA_LIMITS.PROGRAM_DAYS_MAX),
      };

      if (firebaseUser) {
        try {
          const ref = doc(db, 'coachingPrograms', id);
          if (existingId) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          }
        } catch (err) {
          handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `coachingPrograms/${id}`);
        }
      }

      setCoachingPrograms((prev) =>
        existingId
          ? prev.map((p) => (p.id === id ? { ...p, ...payload } : p))
          : [{ id, ...payload }, ...prev]
      );
      showToast(existingId ? 'Coaching program updated.' : 'Coaching program assigned.');
    },
    [firebaseUser, profile, showToast]
  );

  const deleteCoachingProgram = useCallback(
    async (programId: string) => {
      if (!profile || profile.role !== 'trainer') return;
      if (firebaseUser) {
        try {
          await deleteDoc(doc(db, 'coachingPrograms', programId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `coachingPrograms/${programId}`);
        }
      }
      setCoachingPrograms((prev) => prev.filter((p) => p.id !== programId));
      showToast('Coaching program deleted.');
    },
    [firebaseUser, profile, showToast]
  );

  const saveDietPlan = useCallback(
    async (
      input: Omit<DietPlan, 'id' | 'trainerId' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      if (!profile || profile.role !== 'trainer') return;
      const id = existingId || makeDocId('diet');
      const payload = {
        clientId: cleanStr(input.clientId, 128),
        trainerId: firebaseUser?.uid || profile.uid,
        title: cleanStr(input.title, SCHEMA_LIMITS.TITLE_MAX),
        dailyCalories: Math.min(8000, Math.max(800, Number(input.dailyCalories) || 2000)),
        proteinGrams: Math.min(500, Math.max(20, Number(input.proteinGrams) || 150)),
        carbsGrams: Math.min(1000, Math.max(0, Number(input.carbsGrams) || 200)),
        fatsGrams: Math.min(300, Math.max(10, Number(input.fatsGrams) || 60)),
        hydrationLiters: Math.min(12, Math.max(1, Number(input.hydrationLiters) || 3)),
        meals: input.meals.slice(0, SCHEMA_LIMITS.MEALS_MAX),
        notes: cleanStr(input.notes, SCHEMA_LIMITS.NOTES_MAX),
      };

      if (firebaseUser) {
        try {
          const ref = doc(db, 'dietPlans', id);
          if (existingId) {
            await updateDoc(ref, { ...payload, updatedAt: serverTimestamp() });
          } else {
            await setDoc(ref, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          }
        } catch (err) {
          handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `dietPlans/${id}`);
        }
      }

      setDietPlans((prev) =>
        existingId
          ? prev.map((d) => (d.id === id ? { ...d, ...payload } : d))
          : [{ id, ...payload }, ...prev]
      );
      showToast(existingId ? 'Diet plan updated.' : 'Diet plan assigned.');
    },
    [firebaseUser, profile, showToast]
  );

  const saveSelfWorkout = useCallback(
    async (
      input: Omit<SelfWorkout, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      if (!profile) return;
      const id = existingId || makeDocId('selfw');
      const payload = {
        userId: firebaseUser?.uid || profile.uid,
        title: cleanStr(input.title, SCHEMA_LIMITS.TITLE_MAX),
        dayOfWeek: input.dayOfWeek,
        focus: cleanStr(input.focus, 80),
        exercises: input.exercises.slice(0, SCHEMA_LIMITS.SELF_WORKOUT_EXERCISES_MAX),
      };

      if (firebaseUser) {
        try {
          const ref = doc(db, 'selfWorkouts', id);
          if (existingId) {
            await updateDoc(ref, {
              title: payload.title,
              dayOfWeek: payload.dayOfWeek,
              focus: payload.focus,
              exercises: payload.exercises,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          }
        } catch (err) {
          handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `selfWorkouts/${id}`);
        }
      }

      setSelfWorkouts((prev) =>
        existingId
          ? prev.map((w) => (w.id === id ? { ...w, ...payload } : w))
          : [{ id, ...payload }, ...prev]
      );
      showToast(existingId ? 'Routine updated.' : 'Custom workout saved.');
    },
    [firebaseUser, profile, showToast]
  );

  const deleteSelfWorkout = useCallback(
    async (workoutId: string) => {
      if (!profile) return;
      if (firebaseUser) {
        try {
          await deleteDoc(doc(db, 'selfWorkouts', workoutId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `selfWorkouts/${workoutId}`);
        }
      }
      setSelfWorkouts((prev) => prev.filter((w) => w.id !== workoutId));
      showToast('Workout routine deleted.');
    },
    [firebaseUser, profile, showToast]
  );

  const logCompletedWorkout = useCallback(
    async (input: Omit<WorkoutLog, 'id' | 'userId' | 'status' | 'createdAt'>) => {
      if (!profile) return;
      const id = makeDocId('wlog');
      const payload: Omit<WorkoutLog, 'id' | 'createdAt'> = {
        userId: firebaseUser?.uid || profile.uid,
        workoutTitle: cleanStr(input.workoutTitle, SCHEMA_LIMITS.TITLE_MAX),
        source: input.source,
        date: cleanStr(input.date, 20),
        durationMinutes: Math.min(300, Math.max(1, Math.round(input.durationMinutes) || 1)),
        completedSets: Math.min(200, Math.max(0, Math.round(input.completedSets) || 0)),
        totalVolumeKg: Math.min(100000, Math.max(0, Math.round(input.totalVolumeKg) || 0)),
        status: 'completed',
        notes: cleanStr(input.notes, SCHEMA_LIMITS.SHORT_NOTES_MAX),
      };

      if (firebaseUser) {
        try {
          await setDoc(doc(db, 'workoutLogs', id), {
            ...payload,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `workoutLogs/${id}`);
        }
      }

      setWorkoutLogs((prev) => [{ id, ...payload }, ...prev]);
      showToast('Workout completed and saved to history.');
    },
    [firebaseUser, profile, showToast]
  );

  const addProgressLog = useCallback(
    async (input: Omit<ProgressLog, 'id' | 'userId' | 'createdAt'>) => {
      if (!profile) return;
      const id = makeDocId('plog');
      const payload: Omit<ProgressLog, 'id' | 'createdAt'> = {
        userId: firebaseUser?.uid || profile.uid,
        date: cleanStr(input.date, 20),
        weightKg: Math.min(300, Math.max(25, Number(input.weightKg) || 70)),
        bodyFatPct: Math.min(65, Math.max(0, Number(input.bodyFatPct) || 0)),
        chestCm: Math.min(200, Math.max(0, Number(input.chestCm) || 0)),
        waistCm: Math.min(200, Math.max(0, Number(input.waistCm) || 0)),
        armsCm: Math.min(80, Math.max(0, Number(input.armsCm) || 0)),
        thighsCm: Math.min(120, Math.max(0, Number(input.thighsCm) || 0)),
        notes: cleanStr(input.notes, SCHEMA_LIMITS.PROGRESS_NOTES_MAX),
      };

      if (firebaseUser) {
        try {
          await setDoc(doc(db, 'progressLogs', id), {
            ...payload,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `progressLogs/${id}`);
        }
      }

      setProgressLogs((prev) => [...prev, { id, ...payload }].sort((a, b) => a.date.localeCompare(b.date)));
      showToast('Body check-in recorded.');
    },
    [firebaseUser, profile, showToast]
  );

  const deleteProgressLog = useCallback(
    async (entryId: string) => {
      if (!profile) return;
      if (firebaseUser) {
        try {
          await deleteDoc(doc(db, 'progressLogs', entryId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `progressLogs/${entryId}`);
        }
      }
      setProgressLogs((prev) => prev.filter((p) => p.id !== entryId));
      showToast('Check-in removed.');
    },
    [firebaseUser, profile, showToast]
  );

  const savePersonalGoal = useCallback(
    async (
      input: Omit<PersonalGoal, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      if (!profile) return;
      const id = existingId || makeDocId('goal');
      const payload = {
        userId: firebaseUser?.uid || profile.uid,
        title: cleanStr(input.title, SCHEMA_LIMITS.TITLE_MAX),
        targetValue: cleanStr(input.targetValue, 60),
        currentValue: cleanStr(input.currentValue, 60),
        targetDate: cleanStr(input.targetDate, 20),
        status: input.status,
      };

      if (firebaseUser) {
        try {
          const ref = doc(db, 'personalGoals', id);
          if (existingId) {
            await updateDoc(ref, {
              title: payload.title,
              targetValue: payload.targetValue,
              currentValue: payload.currentValue,
              targetDate: payload.targetDate,
              status: payload.status,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(ref, { ...payload, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
          }
        } catch (err) {
          handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, `personalGoals/${id}`);
        }
      }

      setPersonalGoals((prev) =>
        existingId
          ? prev.map((g) => (g.id === id ? { ...g, ...payload } : g))
          : [{ id, ...payload }, ...prev]
      );
      showToast(existingId ? 'Goal updated.' : 'Personal goal created.');
    },
    [firebaseUser, profile, showToast]
  );

  const deletePersonalGoal = useCallback(
    async (goalId: string) => {
      if (!profile) return;
      if (firebaseUser) {
        try {
          await deleteDoc(doc(db, 'personalGoals', goalId));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `personalGoals/${goalId}`);
        }
      }
      setPersonalGoals((prev) => prev.filter((g) => g.id !== goalId));
      showToast('Goal deleted.');
    },
    [firebaseUser, profile, showToast]
  );

  const submitCoachingInquiry = useCallback(
    async (
      input: Omit<CoachingInquiry, 'id' | 'userId' | 'status' | 'createdAt' | 'updatedAt'>
    ) => {
      const id = makeDocId('inq');
      const uid = firebaseUser?.uid || profile?.uid || 'guest_applicant';
      const cleanedName = cleanStr(input.fullName, SCHEMA_LIMITS.DISPLAY_NAME_MAX);
      const cleanedEmail = cleanStr(input.email, SCHEMA_LIMITS.EMAIL_MAX);
      const cleanedGoal = cleanStr(input.primaryGoal, 100);

      if (cleanedName.length < 2) {
        throw new Error('Please enter your full name (at least 2 characters).');
      }
      if (cleanedEmail.length < 3 || !cleanedEmail.includes('@')) {
        throw new Error('Please enter a valid email address.');
      }

      const preferredDays = Array.isArray(input.preferredDays)
        ? Array.from(new Set(input.preferredDays)).slice(0, 7)
        : [];
      const preferredTimeSlots = Array.isArray(input.preferredTimeSlots)
        ? Array.from(new Set(input.preferredTimeSlots)).slice(0, 5)
        : [];
      const preferredStartDate = cleanStr(input.preferredStartDate || '', 20);
      const availabilityNotes = cleanStr(input.availabilityNotes || '', SCHEMA_LIMITS.SHORT_NOTES_MAX);

      const payload: Omit<CoachingInquiry, 'id' | 'createdAt' | 'updatedAt'> = {
        userId: uid,
        fullName: cleanedName,
        email: cleanedEmail,
        whatsapp: cleanStr(input.whatsapp, SCHEMA_LIMITS.WHATSAPP_MAX),
        selectedPackage: input.selectedPackage || 'personal_training',
        primaryGoal: cleanedGoal.length >= 2 ? cleanedGoal : 'Personal Training',
        message: cleanStr(input.message, SCHEMA_LIMITS.NOTES_MAX),
        preferredDays,
        preferredTimeSlots,
        preferredStartDate,
        availabilityNotes,
        status: 'pending',
      };

      if (firebaseUser) {
        try {
          await setDoc(doc(db, 'coachingInquiries', id), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `coachingInquiries/${id}`);
        }
      }

      const createdInquiry: CoachingInquiry = { id, ...payload };
      setCoachingInquiries((prev) => [createdInquiry, ...prev]);
      showToast('Personal training enquiry sent to Coach Raj.');
      return createdInquiry;
    },
    [firebaseUser, profile, showToast]
  );

  const updateInquiryStatus = useCallback(
    async (inquiryId: string, status: CoachingInquiry['status']) => {
      if (!profile || profile.role !== 'trainer') return;
      if (firebaseUser) {
        try {
          await updateDoc(doc(db, 'coachingInquiries', inquiryId), {
            status,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `coachingInquiries/${inquiryId}`);
        }
      }
      setCoachingInquiries((prev) =>
        prev.map((inq) => (inq.id === inquiryId ? { ...inq, status } : inq))
      );
      showToast(`Inquiry marked as ${status}.`);
    },
    [firebaseUser, profile, showToast]
  );

  // Guarded explicit user-triggered seeding for Trainer to initialize Cloud Firestore with starter library & clients
  const seedFirestoreStarterData = useCallback(async () => {
    if (!firebaseUser || profile?.role !== 'trainer') return;
    try {
      const batch = writeBatch(db);
      // Seed first 8 flagship exercises + 2 sample coaching clients + 1 program + 1 diet plan (compact & quota-friendly)
      SEED_EXERCISES.slice(0, 8).forEach((ex) => {
        const { id, ...rest } = ex;
        batch.set(doc(db, 'exercises', id), {
          ...rest,
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      SEED_CLIENTS.slice(0, 2).forEach((cl) => {
        const { id, ...rest } = cl;
        batch.set(doc(db, 'clients', id), {
          ...rest,
          trainerId: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      const firstProg = SEED_COACHING_PROGRAMS[0];
      batch.set(doc(db, 'coachingPrograms', firstProg.id), {
        clientId: firstProg.clientId,
        clientName: firstProg.clientName,
        trainerId: firebaseUser.uid,
        title: firstProg.title,
        cadence: firstProg.cadence,
        phase: firstProg.phase,
        notes: firstProg.notes,
        status: firstProg.status,
        days: firstProg.days,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const firstDiet = SEED_DIET_PLANS[0];
      batch.set(doc(db, 'dietPlans', firstDiet.id), {
        clientId: firstDiet.clientId,
        trainerId: firebaseUser.uid,
        title: firstDiet.title,
        dailyCalories: firstDiet.dailyCalories,
        proteinGrams: firstDiet.proteinGrams,
        carbsGrams: firstDiet.carbsGrams,
        fatsGrams: firstDiet.fatsGrams,
        hydrationLiters: firstDiet.hydrationLiters,
        meals: firstDiet.meals,
        notes: firstDiet.notes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      await loadLiveFirestoreData(firebaseUser, profile);
      showToast('Starter exercises, clients, and plans seeded to Cloud Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'batch_seed');
    }
  }, [firebaseUser, loadLiveFirestoreData, profile, showToast]);

  const value = useMemo<AppContextValue>(
    () => ({
      authReady,
      loadingData,
      firebaseUser,
      isDemoMode,
      profile,
      activeRole,
      authModalOpen,
      setAuthModalOpen,
      activeSession,
      setActiveSession,
      toastMessage,
      showToast,
      authError,
      clearAuthError,
      exercises,
      clients,
      registeredUsers,
      coachingPrograms,
      dietPlans,
      selfWorkouts,
      workoutLogs,
      progressLogs,
      personalGoals,
      coachingInquiries,
      loginWithGoogle,
      logout,
      enterDemoRole,
      exitToLanding,
      updateMyProfile,
      toggleFavoriteExercise,
      saveExercise,
      deleteExercise,
      saveManagedClient,
      deleteManagedClient,
      promoteUserToCoachingClient,
      saveCoachingProgram,
      deleteCoachingProgram,
      saveDietPlan,
      saveSelfWorkout,
      deleteSelfWorkout,
      logCompletedWorkout,
      addProgressLog,
      deleteProgressLog,
      savePersonalGoal,
      deletePersonalGoal,
      submitCoachingInquiry,
      updateInquiryStatus,
      seedFirestoreStarterData,
    }),
    [
      authReady,
      loadingData,
      firebaseUser,
      isDemoMode,
      profile,
      activeRole,
      authModalOpen,
      activeSession,
      toastMessage,
      showToast,
      authError,
      clearAuthError,
      exercises,
      clients,
      registeredUsers,
      coachingPrograms,
      dietPlans,
      selfWorkouts,
      workoutLogs,
      progressLogs,
      personalGoals,
      coachingInquiries,
      loginWithGoogle,
      logout,
      enterDemoRole,
      exitToLanding,
      updateMyProfile,
      toggleFavoriteExercise,
      saveExercise,
      deleteExercise,
      saveManagedClient,
      deleteManagedClient,
      promoteUserToCoachingClient,
      saveCoachingProgram,
      deleteCoachingProgram,
      saveDietPlan,
      saveSelfWorkout,
      deleteSelfWorkout,
      logCompletedWorkout,
      addProgressLog,
      deleteProgressLog,
      savePersonalGoal,
      deletePersonalGoal,
      submitCoachingInquiry,
      updateInquiryStatus,
      seedFirestoreStarterData,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
