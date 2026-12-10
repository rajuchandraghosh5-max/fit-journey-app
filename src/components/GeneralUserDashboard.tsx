import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Dumbbell,
  Pencil,
  Play,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  DAYS_OF_WEEK,
  DayOfWeek,
  EQUIPMENT_LABELS,
  EquipmentSetup,
  FitnessGoal,
  FitnessLevel,
  GOAL_LABELS,
  LEVEL_LABELS,
  PlannedExerciseItem,
  SelfWorkout,
} from '../types';

export function GeneralUserDashboard({
  onNavigateUpgrade,
  onNavigateLibrary,
}: {
  onNavigateUpgrade: () => void;
  onNavigateLibrary: () => void;
}) {
  const {
    profile,
    selfWorkouts,
    exercises,
    workoutLogs,
    updateMyProfile,
    saveSelfWorkout,
    deleteSelfWorkout,
    setActiveSession,
    showToast,
  } = useApp();

  const myUid = profile?.uid || '';
  const myWorkouts = useMemo(
    () =>
      selfWorkouts
        .filter((w) => w.userId === myUid)
        .sort((a, b) => DAYS_OF_WEEK.indexOf(a.dayOfWeek) - DAYS_OF_WEEK.indexOf(b.dayOfWeek)),
    [selfWorkouts, myUid]
  );

  const myLogs = useMemo(
    () => workoutLogs.filter((l) => l.userId === myUid),
    [workoutLogs, myUid]
  );

  // Profile editor modal
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    displayName: profile?.displayName || '',
    goal: (profile?.goal || 'fat_loss') as FitnessGoal,
    level: (profile?.level || 'intermediate') as FitnessLevel,
    trainingDaysPerWeek: profile?.trainingDaysPerWeek || 4,
    equipmentSetup: (profile?.equipmentSetup || 'full_gym') as EquipmentSetup,
    whatsappNumber: profile?.whatsappNumber || '',
  });

  // Custom Workout Builder modal
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingWorkoutId, setEditingWorkoutId] = useState<string | undefined>(undefined);
  const [workoutForm, setWorkoutForm] = useState<{
    title: string;
    dayOfWeek: DayOfWeek;
    focus: string;
    exercises: PlannedExerciseItem[];
  }>({
    title: '',
    dayOfWeek: 'Monday',
    focus: '',
    exercises: [],
  });
  const [pickerExerciseId, setPickerExerciseId] = useState(exercises[0]?.id || '');

  const openProfileEditor = () => {
    setProfileForm({
      displayName: profile?.displayName || '',
      goal: (profile?.goal || 'fat_loss') as FitnessGoal,
      level: (profile?.level || 'intermediate') as FitnessLevel,
      trainingDaysPerWeek: profile?.trainingDaysPerWeek || 4,
      equipmentSetup: (profile?.equipmentSetup || 'full_gym') as EquipmentSetup,
      whatsappNumber: profile?.whatsappNumber || '',
    });
    setProfileEditorOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateMyProfile(profileForm);
    setProfileEditorOpen(false);
  };

  const openNewWorkoutModal = () => {
    const usedDays = new Set(myWorkouts.map((w) => w.dayOfWeek));
    const nextDay = DAYS_OF_WEEK.find((d) => !usedDays.has(d)) || 'Monday';
    setEditingWorkoutId(undefined);
    setWorkoutForm({
      title: `${nextDay} Custom Training`,
      dayOfWeek: nextDay,
      focus: 'Strength & Conditioning',
      exercises: [],
    });
    setPickerExerciseId(exercises[0]?.id || '');
    setBuilderOpen(true);
  };

  const openEditWorkoutModal = (w: SelfWorkout) => {
    setEditingWorkoutId(w.id);
    setWorkoutForm({
      title: w.title,
      dayOfWeek: w.dayOfWeek,
      focus: w.focus,
      exercises: w.exercises,
    });
    setPickerExerciseId(exercises[0]?.id || '');
    setBuilderOpen(true);
  };

  const addExerciseToRoutine = () => {
    const found = exercises.find((e) => e.id === pickerExerciseId);
    if (!found) return;
    setWorkoutForm((prev) => ({
      ...prev,
      exercises: [
        ...prev.exercises,
        {
          exerciseId: found.id,
          name: found.name,
          muscleGroup: found.muscleGroup,
          sets: 3,
          reps: '10-12',
          restSeconds: found.defaultRestSeconds,
          tempo: found.tempo,
          videoUrl: found.videoUrl,
        },
      ],
    }));
  };

  const handleSaveWorkout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workoutForm.title.trim()) return;
    await saveSelfWorkout(workoutForm, editingWorkoutId);
    setBuilderOpen(false);
  };

  const generateRecommendedSplit = async () => {
    if (!profile) return;
    const eq = profile.equipmentSetup;
    const isHome = eq === 'home_dumbbells' || eq === 'bodyweight';
    const pick = (ids: string[]): PlannedExerciseItem[] =>
      ids
        .map((id) => exercises.find((e) => e.id === id))
        .filter((e): e is NonNullable<typeof e> => Boolean(e))
        .map((ex) => ({
          exerciseId: ex.id,
          name: ex.name,
          muscleGroup: ex.muscleGroup,
          sets: profile.level === 'beginner' ? 3 : 4,
          reps: profile.goal === 'strength' ? '5-6' : profile.goal === 'endurance' ? '12-15' : '8-12',
          restSeconds: profile.goal === 'strength' ? 120 : 75,
          tempo: ex.tempo,
          videoUrl: ex.videoUrl,
        }));

    const templateDays: { dayOfWeek: DayOfWeek; title: string; focus: string; ids: string[] }[] = [
      {
        dayOfWeek: 'Monday',
        title: isHome ? 'Home Upper Push & Pull' : 'Upper Body Strength A',
        focus: 'Chest, Back & Shoulders',
        ids: isHome
          ? ['ex_weighted_pushup', 'ex_chest_supported_row', 'ex_seated_ohp']
          : ['ex_incline_db_press', 'ex_weighted_pullup', 'ex_seated_ohp', 'ex_face_pull'],
      },
      {
        dayOfWeek: 'Wednesday',
        title: isHome ? 'Home Lower Body & Core' : 'Lower Body Power',
        focus: 'Quads, Hamstrings & Core',
        ids: isHome
          ? ['ex_bulgarian_split_squat', 'ex_kettlebell_swing', 'ex_hanging_leg_raise']
          : ['ex_back_squat', 'ex_romanian_deadlift', 'ex_bulgarian_split_squat', 'ex_hanging_leg_raise'],
      },
      {
        dayOfWeek: 'Friday',
        title: 'Full Body Conditioning & Arms',
        focus: 'Hypertrophy & Metabolic Finish',
        ids: isHome
          ? ['ex_incline_db_curl', 'ex_weighted_pushup', 'ex_kettlebell_swing']
          : ['ex_chest_supported_row', 'ex_cable_lateral_raise', 'ex_incline_db_curl', 'ex_overhead_triceps_ext'],
      },
    ];

    for (const day of templateDays.slice(0, Math.min(3, Math.max(1, profile.trainingDaysPerWeek)))) {
      await saveSelfWorkout({
        title: day.title,
        dayOfWeek: day.dayOfWeek,
        focus: day.focus,
        exercises: pick(day.ids),
      });
    }
    showToast('Starter weekly split generated from your fitness profile.');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-[#C9A45C]">
            Free Self-Service Training Mode
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
            {profile?.displayName}&apos;s Training Hub
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Customize your fitness profile, build your own weekly split, and track every workout session.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openProfileEditor}
            className="min-h-[44px] px-4 rounded-xl bg-[#141418] border border-white/10 text-sm font-medium text-white hover:border-[#C9A45C]/50 flex items-center gap-2 whitespace-nowrap"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#C9A45C]" />
            Edit Profile
          </button>
          <button
            type="button"
            onClick={openNewWorkoutModal}
            className="min-h-[44px] px-4 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold hover:bg-[#D8B774] flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            New Workout
          </button>
        </div>
      </div>

      {/* Fitness Profile Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Primary Goal</div>
          <div className="text-sm font-semibold text-white mt-1">
            {profile ? GOAL_LABELS[profile.goal] : '—'}
          </div>
        </div>
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Experience &amp; Cadence</div>
          <div className="text-sm font-semibold text-white mt-1">
            {profile ? `${LEVEL_LABELS[profile.level]} · ${profile.trainingDaysPerWeek} days/wk` : '—'}
          </div>
        </div>
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Equipment Setup</div>
          <div className="text-sm font-semibold text-white mt-1">
            {profile ? EQUIPMENT_LABELS[profile.equipmentSetup] : '—'}
          </div>
        </div>
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Completed Workouts</div>
          <div className="font-mono text-xl font-semibold tabular-nums text-[#C9A45C] mt-1">
            {myLogs.length}
          </div>
        </div>
      </section>

      {/* Weekly Split Builder Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">Your Weekly Workout Split</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Start any scheduled day to open the live workout tracker and rest interval timer.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNavigateLibrary}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#141418] border border-white/10 text-xs font-medium text-zinc-200 hover:text-white whitespace-nowrap"
            >
              Browse Exercise Library
            </button>
            <button
              type="button"
              onClick={() => void generateRecommendedSplit()}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#1B1B21] text-xs font-medium text-[#C9A45C] hover:bg-[#25252E] flex items-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Auto-Build Starter Split
            </button>
          </div>
        </div>

        {myWorkouts.length === 0 ? (
          <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-10 text-center space-y-4">
            <Calendar className="w-8 h-8 text-[#C9A45C] mx-auto" />
            <div>
              <p className="text-base font-medium text-white">Your weekly split is empty.</p>
              <p className="text-sm text-zinc-400 mt-1">
                Build your own custom training days or auto-generate a starter split based on your profile.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={openNewWorkoutModal}
                className="min-h-[44px] px-5 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold"
              >
                Create Custom Workout
              </button>
              <button
                type="button"
                onClick={() => void generateRecommendedSplit()}
                className="min-h-[44px] px-5 rounded-xl bg-[#1B1B21] text-white text-sm font-medium"
              >
                Generate Starter Split
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {myWorkouts.map((workout) => (
              <article
                key={workout.id}
                className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-medium text-[#C9A45C]">{workout.dayOfWeek}</div>
                      <h3 className="font-display text-lg font-semibold text-white mt-0.5">
                        {workout.title}
                      </h3>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        {workout.focus} · {workout.exercises.length} exercises
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditWorkoutModal(workout)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white"
                        aria-label={`Edit ${workout.title}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteSelfWorkout(workout.id)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-rose-400"
                        aria-label={`Delete ${workout.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                    {workout.exercises.slice(0, 4).map((ex, i) => (
                      <div key={`${ex.exerciseId}_${i}`} className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300 truncate pr-2">{ex.name}</span>
                        <span className="font-mono text-zinc-400 tabular-nums shrink-0">
                          {ex.sets} × {ex.reps}
                        </span>
                      </div>
                    ))}
                    {workout.exercises.length > 4 && (
                      <div className="text-xs text-zinc-500">
                        +{workout.exercises.length - 4} more exercises
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={workout.exercises.length === 0}
                  onClick={() =>
                    setActiveSession({
                      title: workout.title,
                      source: 'self',
                      focus: workout.focus,
                      exercises: workout.exercises,
                    })
                  }
                  className="w-full min-h-[44px] px-4 rounded-xl bg-[#C9A45C] text-[#0B0B0D] font-semibold text-sm hover:bg-[#D8B774] disabled:opacity-40 flex items-center justify-center gap-2 transition-colors"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Start Workout
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Personal Training Enquiry Banner */}
      <section className="bg-[#141418] border border-[#C9A45C]/30 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs font-medium text-[#C9A45C]">1-on-1 Personal Training</div>
          <h3 className="font-display text-xl font-semibold text-white">
            Interested in personal training with Coach Raj?
          </h3>
          <p className="text-sm text-zinc-400">
            Send a quick enquiry for customized weekly workouts, personalized diet plans, and direct WhatsApp guidance.
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigateUpgrade}
          className="min-h-[48px] px-6 rounded-xl bg-[#C9A45C] text-[#0B0B0D] font-semibold text-sm hover:bg-[#D8B774] flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          Enquire for Personal Training
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* FITNESS PROFILE EDITOR MODAL */}
      {profileEditorOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => void handleSaveProfile(e)}
            className="w-full sm:max-w-lg bg-[#141418] border border-white/10 rounded-t-3xl sm:rounded-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
              <h2 className="font-display text-lg font-semibold text-white">Personal Fitness Profile</h2>
              <button type="button" onClick={() => setProfileEditorOpen(false)} className="text-zinc-400 hover:text-white p-2">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs text-zinc-300">Display Name</label>
                <input
                  required
                  maxLength={100}
                  value={profileForm.displayName}
                  onChange={(e) => setProfileForm({ ...profileForm, displayName: e.target.value })}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Primary Goal</label>
                  <select
                    value={profileForm.goal}
                    onChange={(e) => setProfileForm({ ...profileForm, goal: e.target.value as FitnessGoal })}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  >
                    {(Object.keys(GOAL_LABELS) as FitnessGoal[]).map((k) => (
                      <option key={k} value={k}>
                        {GOAL_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Experience Level</label>
                  <select
                    value={profileForm.level}
                    onChange={(e) => setProfileForm({ ...profileForm, level: e.target.value as FitnessLevel })}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Training Days / Week</label>
                  <select
                    value={profileForm.trainingDaysPerWeek}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, trainingDaysPerWeek: parseInt(e.target.value, 10) })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono text-white"
                  >
                    {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                      <option key={d} value={d}>
                        {d} {d === 1 ? 'day' : 'days'} / week
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Equipment Setup</label>
                  <select
                    value={profileForm.equipmentSetup}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, equipmentSetup: e.target.value as EquipmentSetup })
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  >
                    {(Object.keys(EQUIPMENT_LABELS) as EquipmentSetup[]).map((k) => (
                      <option key={k} value={k}>
                        {EQUIPMENT_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-300">WhatsApp Number (optional)</label>
                <input
                  maxLength={30}
                  value={profileForm.whatsappNumber}
                  onChange={(e) => setProfileForm({ ...profileForm, whatsappNumber: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-white/[0.08] flex justify-end gap-2">
              <button type="button" onClick={() => setProfileEditorOpen(false)} className="min-h-[44px] px-4 rounded-xl bg-[#1B1B21] text-sm text-zinc-300">
                Cancel
              </button>
              <button type="submit" className="min-h-[44px] px-5 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold">
                Save Profile
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CUSTOM WORKOUT BUILDER MODAL */}
      {builderOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => void handleSaveWorkout(e)}
            className="w-full sm:max-w-2xl bg-[#141418] border border-white/10 rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingWorkoutId ? 'Edit Workout Routine' : 'Build Custom Workout Day'}
              </h2>
              <button type="button" onClick={() => setBuilderOpen(false)} className="text-zinc-400 hover:text-white p-2">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs text-zinc-300">Routine Title</label>
                  <input
                    required
                    maxLength={120}
                    value={workoutForm.title}
                    onChange={(e) => setWorkoutForm({ ...workoutForm, title: e.target.value })}
                    placeholder="e.g. Push Day — Chest & Shoulders"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Day of Week</label>
                  <select
                    value={workoutForm.dayOfWeek}
                    onChange={(e) => setWorkoutForm({ ...workoutForm, dayOfWeek: e.target.value as DayOfWeek })}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1 sm:col-span-3">
                  <label className="text-xs text-zinc-300">Target Focus</label>
                  <input
                    maxLength={80}
                    value={workoutForm.focus}
                    onChange={(e) => setWorkoutForm({ ...workoutForm, focus: e.target.value })}
                    placeholder="Chest, Shoulders & Triceps"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  />
                </div>
              </div>

              {/* Exercise Picker */}
              <div className="pt-2 border-t border-white/[0.08] space-y-3">
                <label className="text-xs font-medium text-zinc-300">Add Exercises from Database</label>
                <div className="flex gap-2">
                  <select
                    value={pickerExerciseId}
                    onChange={(e) => setPickerExerciseId(e.target.value)}
                    className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  >
                    {exercises.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} · {ex.muscleGroup}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={addExerciseToRoutine}
                    className="min-h-[44px] px-4 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Dumbbell className="w-4 h-4" />
                    Add
                  </button>
                </div>

                {workoutForm.exercises.length === 0 ? (
                  <p className="text-xs text-zinc-500">Add at least one exercise to save this workout.</p>
                ) : (
                  <div className="space-y-2">
                    {workoutForm.exercises.map((item, idx) => (
                      <div
                        key={`${item.exerciseId}_${idx}`}
                        className="p-3 rounded-xl bg-[#0B0B0D] border border-white/[0.08] grid grid-cols-12 gap-2 items-center"
                      >
                        <div className="col-span-12 sm:col-span-4 text-xs font-medium text-white truncate">
                          {item.name}
                        </div>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={item.sets}
                          onChange={(e) =>
                            setWorkoutForm((prev) => ({
                              ...prev,
                              exercises: prev.exercises.map((ex, i) =>
                                i === idx ? { ...ex, sets: parseInt(e.target.value, 10) || 3 } : ex
                              ),
                            }))
                          }
                          aria-label="Sets"
                          className="col-span-3 sm:col-span-2 min-h-[38px] px-2 rounded-lg bg-[#141418] border border-white/10 text-xs font-mono text-white"
                        />
                        <input
                          value={item.reps}
                          onChange={(e) =>
                            setWorkoutForm((prev) => ({
                              ...prev,
                              exercises: prev.exercises.map((ex, i) =>
                                i === idx ? { ...ex, reps: e.target.value } : ex
                              ),
                            }))
                          }
                          aria-label="Reps"
                          className="col-span-4 sm:col-span-2 min-h-[38px] px-2 rounded-lg bg-[#141418] border border-white/10 text-xs font-mono text-white"
                        />
                        <input
                          type="number"
                          value={item.restSeconds}
                          onChange={(e) =>
                            setWorkoutForm((prev) => ({
                              ...prev,
                              exercises: prev.exercises.map((ex, i) =>
                                i === idx ? { ...ex, restSeconds: parseInt(e.target.value, 10) || 60 } : ex
                              ),
                            }))
                          }
                          aria-label="Rest seconds"
                          className="col-span-3 sm:col-span-2 min-h-[38px] px-2 rounded-lg bg-[#141418] border border-white/10 text-xs font-mono text-white"
                        />
                        <div className="col-span-2 flex justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              setWorkoutForm((prev) => ({
                                ...prev,
                                exercises: prev.exercises.filter((_, i) => i !== idx),
                              }))
                            }
                            className="p-1.5 text-zinc-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-white/[0.08] flex justify-end gap-2">
              <button type="button" onClick={() => setBuilderOpen(false)} className="min-h-[44px] px-4 rounded-xl bg-[#1B1B21] text-sm text-zinc-300">
                Cancel
              </button>
              <button type="submit" className="min-h-[44px] px-5 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold">
                Save Routine
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
