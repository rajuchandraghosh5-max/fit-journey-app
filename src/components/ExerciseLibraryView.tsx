import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  Pencil,
  Plus,
  Search,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  Exercise,
  ExerciseDifficulty,
  MUSCLE_GROUPS,
  MuscleGroup,
  SCHEMA_LIMITS,
} from '../types';

export function ExerciseLibraryView({
  onSelectForRoutine,
}: {
  onSelectForRoutine?: (exercise: Exercise) => void;
}) {
  const {
    exercises,
    profile,
    activeRole,
    toggleFavoriteExercise,
    saveExercise,
    deleteExercise,
    selfWorkouts,
    saveSelfWorkout,
    showToast,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | 'All'>('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState<ExerciseDifficulty | 'All'>('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selectedExercise, setSelectedExercise] = useState<Exercise | null>(null);

  // Trainer create/edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [formState, setFormState] = useState({
    name: '',
    muscleGroup: 'Chest' as MuscleGroup,
    equipment: '',
    difficulty: 'Intermediate' as ExerciseDifficulty,
    instructions: '',
    suggestedSetsReps: '4 sets × 8-10 reps',
    defaultRestSeconds: 90,
    tempo: '3-1-1-0',
    videoUrl: '',
    alternativesText: '',
  });

  // Add-to-routine selector for self-service users
  const [routinePickerEx, setRoutinePickerEx] = useState<Exercise | null>(null);

  const isTrainer = activeRole === 'trainer';
  const favorites = profile?.favoriteExerciseIds || [];

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (selectedMuscle !== 'All' && ex.muscleGroup !== selectedMuscle) return false;
      if (selectedDifficulty !== 'All' && ex.difficulty !== selectedDifficulty) return false;
      if (favoritesOnly && !favorites.includes(ex.id)) return false;
      if (q) {
        const hay = `${ex.name} ${ex.muscleGroup} ${ex.equipment} ${ex.instructions}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [exercises, selectedMuscle, selectedDifficulty, favoritesOnly, favorites, searchTerm]);

  const openCreateModal = () => {
    setEditingId(undefined);
    setFormState({
      name: '',
      muscleGroup: 'Chest',
      equipment: 'Dumbbells',
      difficulty: 'Intermediate',
      instructions: '',
      suggestedSetsReps: '4 sets × 8-10 reps',
      defaultRestSeconds: 90,
      tempo: '3-1-1-0',
      videoUrl: 'https://www.youtube.com/watch?v=',
      alternativesText: '',
    });
    setEditorOpen(true);
  };

  const openEditModal = (ex: Exercise) => {
    setEditingId(ex.id);
    setFormState({
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      equipment: ex.equipment,
      difficulty: ex.difficulty,
      instructions: ex.instructions,
      suggestedSetsReps: ex.suggestedSetsReps,
      defaultRestSeconds: ex.defaultRestSeconds,
      tempo: ex.tempo,
      videoUrl: ex.videoUrl,
      alternativesText: ex.alternatives.join(', '),
    });
    setEditorOpen(true);
  };

  const handleSaveExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formState.name.trim().length < 2 || formState.instructions.trim().length < 5) {
      showToast('Please enter a valid exercise name and instructions.');
      return;
    }
    await saveExercise(
      {
        name: formState.name,
        muscleGroup: formState.muscleGroup,
        equipment: formState.equipment || 'Bodyweight',
        difficulty: formState.difficulty,
        instructions: formState.instructions,
        suggestedSetsReps: formState.suggestedSetsReps || '3 sets × 10 reps',
        defaultRestSeconds: Number(formState.defaultRestSeconds) || 90,
        tempo: formState.tempo || '2-1-1-0',
        videoUrl: formState.videoUrl,
        alternatives: formState.alternativesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, SCHEMA_LIMITS.ALTERNATIVES_MAX),
      },
      editingId
    );
    setEditorOpen(false);
  };

  const handleAddToExistingRoutine = async (workoutId: string, ex: Exercise) => {
    const target = selfWorkouts.find((w) => w.id === workoutId);
    if (!target) return;
    await saveSelfWorkout(
      {
        title: target.title,
        dayOfWeek: target.dayOfWeek,
        focus: target.focus,
        exercises: [
          ...target.exercises,
          {
            exerciseId: ex.id,
            name: ex.name,
            muscleGroup: ex.muscleGroup,
            sets: 3,
            reps: '10-12',
            restSeconds: ex.defaultRestSeconds,
            tempo: ex.tempo,
            videoUrl: ex.videoUrl,
          },
        ],
      },
      target.id
    );
    setRoutinePickerEx(null);
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            Exercise Database
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {exercises.length} curated movements with tempo cues, form demonstrations, and substitutions.
          </p>
        </div>

        {isTrainer && (
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#C9A45C] text-[#0B0B0D] font-semibold text-sm hover:bg-[#D8B774] transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Exercise
          </button>
        )}
      </div>

      {/* Search & Filters */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by exercise, equipment, or coaching cue..."
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#141418] border border-white/[0.08] text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#C9A45C]"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value as ExerciseDifficulty | 'All')}
              aria-label="Filter by difficulty"
              className="min-h-[44px] px-3.5 rounded-xl bg-[#141418] border border-white/[0.08] text-sm text-zinc-200 focus:outline-none focus:border-[#C9A45C]"
            >
              <option value="All">All Levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>

            <button
              type="button"
              onClick={() => setFavoritesOnly((v) => !v)}
              className={`min-h-[44px] px-4 rounded-xl text-sm font-medium border transition-colors flex items-center gap-2 whitespace-nowrap ${
                favoritesOnly
                  ? 'bg-[#C9A45C]/15 border-[#C9A45C]/60 text-[#C9A45C]'
                  : 'bg-[#141418] border-white/[0.08] text-zinc-300 hover:text-white'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${favoritesOnly ? 'fill-[#C9A45C]' : ''}`} />
              Saved ({favorites.length})
            </button>
          </div>
        </div>

        {/* Muscle Group Segmented Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(['All', ...MUSCLE_GROUPS] as const).map((group) => (
            <button
              key={group}
              type="button"
              onClick={() => setSelectedMuscle(group)}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                selectedMuscle === group
                  ? 'bg-[#C9A45C] text-[#0B0B0D] font-semibold'
                  : 'bg-[#141418] text-zinc-400 hover:text-white border border-white/[0.06]'
              }`}
            >
              {group}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-medium text-white">No exercises match your current filter.</p>
          <p className="text-sm text-zinc-400">Try clearing the search query or selecting All muscle groups.</p>
          <button
            type="button"
            onClick={() => {
              setSearchTerm('');
              setSelectedMuscle('All');
              setSelectedDifficulty('All');
              setFavoritesOnly(false);
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B1B21] text-sm font-medium text-white hover:bg-[#24242C]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((ex) => {
            const isFav = favorites.includes(ex.id);
            return (
              <article
                key={ex.id}
                className="bg-[#141418] border border-white/[0.08] hover:border-white/[0.16] rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedExercise(ex)}
                      className="text-left group"
                    >
                      <h3 className="font-display text-base font-semibold text-white group-hover:text-[#C9A45C] transition-colors">
                        {ex.name}
                      </h3>
                      <div className="text-xs text-zinc-400 mt-1 flex flex-wrap items-center gap-x-2">
                        <span>{ex.muscleGroup}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ex.difficulty}</span>
                        <span aria-hidden="true">·</span>
                        <span>{ex.equipment}</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => void toggleFavoriteExercise(ex.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-[#C9A45C] hover:bg-white/[0.04] shrink-0"
                      aria-label={isFav ? 'Remove from favorites' : 'Save favorite exercise'}
                    >
                      <Bookmark className={`w-4 h-4 ${isFav ? 'fill-[#C9A45C] text-[#C9A45C]' : ''}`} />
                    </button>
                  </div>

                  <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
                    {ex.instructions}
                  </p>

                  <div className="pt-2 border-t border-white/[0.06] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-zinc-300">
                    <span>{ex.suggestedSetsReps}</span>
                    <span className="text-zinc-600" aria-hidden="true">/</span>
                    <span>Rest {ex.defaultRestSeconds}s</span>
                    {ex.tempo && (
                      <>
                        <span className="text-zinc-600" aria-hidden="true">/</span>
                        <span>Tempo {ex.tempo}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedExercise(ex)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1B1B21] text-xs font-medium text-white hover:bg-[#25252E] whitespace-nowrap"
                    >
                      Instructions
                    </button>
                    {ex.videoUrl && (
                      <a
                        href={ex.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#1B1B21] text-xs font-medium text-[#C9A45C] hover:bg-[#25252E] flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Video className="w-3.5 h-3.5" />
                        Video
                      </a>
                    )}
                  </div>

                  {isTrainer ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(ex)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06]"
                        aria-label={`Edit ${ex.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteExercise(ex.id)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10"
                        aria-label={`Delete ${ex.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : onSelectForRoutine ? (
                    <button
                      type="button"
                      onClick={() => onSelectForRoutine(ex)}
                      className="min-h-[40px] px-3 rounded-lg bg-[#C9A45C] text-[#0B0B0D] text-xs font-semibold hover:bg-[#D8B774] whitespace-nowrap"
                    >
                      Select
                    </button>
                  ) : selfWorkouts.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setRoutinePickerEx(ex)}
                      className="min-h-[40px] px-3 rounded-lg border border-white/10 text-xs font-medium text-zinc-200 hover:border-[#C9A45C]/60 hover:text-[#C9A45C] whitespace-nowrap"
                    >
                      + Routine
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Exercise Detail Modal */}
      {selectedExercise && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-xl bg-[#141418] border border-white/10 rounded-t-3xl sm:rounded-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-white/[0.08]">
              <div>
                <h2 className="font-display text-xl font-semibold text-white">
                  {selectedExercise.name}
                </h2>
                <div className="text-xs text-zinc-400 mt-1 flex flex-wrap items-center gap-x-2">
                  <span>{selectedExercise.muscleGroup}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedExercise.equipment}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedExercise.difficulty}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExercise(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#0B0B0D] border border-white/[0.06] rounded-xl p-3">
                  <div className="text-[11px] text-zinc-400">Prescription</div>
                  <div className="font-mono text-xs font-semibold text-white mt-1 tabular-nums">
                    {selectedExercise.suggestedSetsReps}
                  </div>
                </div>
                <div className="bg-[#0B0B0D] border border-white/[0.06] rounded-xl p-3">
                  <div className="text-[11px] text-zinc-400">Rest Period</div>
                  <div className="font-mono text-xs font-semibold text-[#C9A45C] mt-1 tabular-nums">
                    {selectedExercise.defaultRestSeconds} seconds
                  </div>
                </div>
                <div className="bg-[#0B0B0D] border border-white/[0.06] rounded-xl p-3">
                  <div className="text-[11px] text-zinc-400">Tempo</div>
                  <div className="font-mono text-xs font-semibold text-white mt-1 tabular-nums">
                    {selectedExercise.tempo || 'Controlled'}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-zinc-300">Execution & Form Cues</h3>
                <p className="text-sm text-zinc-300 leading-relaxed">{selectedExercise.instructions}</p>
              </div>

              {selectedExercise.alternatives.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-zinc-300">Smart Exercise Alternatives</h3>
                  <div className="text-sm text-zinc-400">
                    {selectedExercise.alternatives.join(' · ')}
                  </div>
                </div>
              )}

              {selectedExercise.videoUrl && (
                <a
                  href={selectedExercise.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#C9A45C] text-[#0B0B0D] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#D8B774] transition-colors"
                >
                  <Video className="w-4 h-4" />
                  Watch Exercise Demonstration Video
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Add to Routine Modal (Self-Service Users) */}
      {routinePickerEx && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-[#141418] border border-white/10 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-white">
                Add to Personal Routine
              </h3>
              <button
                type="button"
                onClick={() => setRoutinePickerEx(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Choose which weekly workout day to add <span className="text-white">{routinePickerEx.name}</span> into:
            </p>
            <div className="space-y-2">
              {selfWorkouts.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => void handleAddToExistingRoutine(w.id, routinePickerEx)}
                  className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#1B1B21] border border-white/[0.08] hover:border-[#C9A45C]/60 text-left flex items-center justify-between"
                >
                  <div>
                    <div className="text-sm font-medium text-white">{w.title}</div>
                    <div className="text-xs text-zinc-400">
                      {w.dayOfWeek} · {w.exercises.length} exercises
                    </div>
                  </div>
                  <Plus className="w-4 h-4 text-[#C9A45C]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Trainer Add/Edit Exercise Modal */}
      {editorOpen && isTrainer && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => void handleSaveExercise(e)}
            className="w-full sm:max-w-xl bg-[#141418] border border-white/10 rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingId ? 'Edit Exercise' : 'Add Exercise to Library'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium text-zinc-300">Exercise Name</label>
                  <input
                    required
                    maxLength={SCHEMA_LIMITS.EXERCISE_NAME_MAX}
                    value={formState.name}
                    onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                    placeholder="e.g. Incline Dumbbell Press"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Muscle Group</label>
                  <select
                    value={formState.muscleGroup}
                    onChange={(e) =>
                      setFormState({ ...formState, muscleGroup: e.target.value as MuscleGroup })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C]"
                  >
                    {MUSCLE_GROUPS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Difficulty</label>
                  <select
                    value={formState.difficulty}
                    onChange={(e) =>
                      setFormState({ ...formState, difficulty: e.target.value as ExerciseDifficulty })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C]"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Equipment</label>
                  <input
                    required
                    maxLength={SCHEMA_LIMITS.EQUIPMENT_MAX}
                    value={formState.equipment}
                    onChange={(e) => setFormState({ ...formState, equipment: e.target.value })}
                    placeholder="Barbell, Dumbbells, Cable..."
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Suggested Sets & Reps</label>
                  <input
                    required
                    maxLength={SCHEMA_LIMITS.SETS_REPS_MAX}
                    value={formState.suggestedSetsReps}
                    onChange={(e) => setFormState({ ...formState, suggestedSetsReps: e.target.value })}
                    placeholder="4 sets × 8-10 reps"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Default Rest (seconds)</label>
                  <input
                    type="number"
                    min={15}
                    max={300}
                    value={formState.defaultRestSeconds}
                    onChange={(e) =>
                      setFormState({ ...formState, defaultRestSeconds: parseInt(e.target.value, 10) || 60 })
                    }
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A45C]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Tempo</label>
                  <input
                    maxLength={SCHEMA_LIMITS.TEMPO_MAX}
                    value={formState.tempo}
                    onChange={(e) => setFormState({ ...formState, tempo: e.target.value })}
                    placeholder="3-1-1-0"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono text-white focus:outline-none focus:border-[#C9A45C]"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium text-zinc-300">Demonstration Video URL</label>
                  <input
                    maxLength={SCHEMA_LIMITS.VIDEO_URL_MAX}
                    value={formState.videoUrl}
                    onChange={(e) => setFormState({ ...formState, videoUrl: e.target.value })}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C]"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium text-zinc-300">Form Instructions</label>
                  <textarea
                    required
                    rows={3}
                    maxLength={SCHEMA_LIMITS.INSTRUCTIONS_MAX}
                    value={formState.instructions}
                    onChange={(e) => setFormState({ ...formState, instructions: e.target.value })}
                    placeholder="Step-by-step setup, breathing, and execution cues..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C]"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-medium text-zinc-300">
                    Exercise Alternatives (comma-separated)
                  </label>
                  <input
                    value={formState.alternativesText}
                    onChange={(e) => setFormState({ ...formState, alternativesText: e.target.value })}
                    placeholder="Incline Barbell Press, Cable Fly, Deficit Push-Up"
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C]"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-white/[0.08] flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-[#1B1B21] text-sm font-medium text-zinc-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-5 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold hover:bg-[#D8B774]"
              >
                {editingId ? 'Save Changes' : 'Add Exercise'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
