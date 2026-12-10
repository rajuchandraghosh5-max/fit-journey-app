import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface SetLogEntry {
  setIndex: number;
  weightKg: number;
  reps: number;
  completed: boolean;
}

function getYoutubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
    }
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '');
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}

function playRestBeep() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Audio playback optional
  }
}

export function WorkoutPlayerModal() {
  const { activeSession, setActiveSession, exercises: libraryExercises, logCompletedWorkout } = useApp();

  const [isRunning, setIsRunning] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [sessionNotes, setSessionNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [videoPreviewTitle, setVideoPreviewTitle] = useState<string>('');

  // Rest timer state
  const [restTotal, setRestTotal] = useState(90);
  const [restRemaining, setRestRemaining] = useState(0);
  const [restActive, setRestActive] = useState(false);

  // Set logs per exercise index
  const [setLogs, setSetLogs] = useState<Record<number, SetLogEntry[]>>({});
  const initializedTitleRef = useRef<string | null>(null);

  useEffect(() => {
    if (!activeSession) {
      initializedTitleRef.current = null;
      return;
    }
    if (initializedTitleRef.current === activeSession.title) return;
    initializedTitleRef.current = activeSession.title;

    const initial: Record<number, SetLogEntry[]> = {};
    activeSession.exercises.forEach((item, exIdx) => {
      const parsedReps = parseInt(item.reps, 10);
      const defaultReps = Number.isFinite(parsedReps) && parsedReps > 0 ? parsedReps : 10;
      const count = Math.max(1, Math.min(8, item.sets || 3));
      initial[exIdx] = Array.from({ length: count }, (_, i) => ({
        setIndex: i + 1,
        weightKg: 20,
        reps: defaultReps,
        completed: false,
      }));
    });
    setSetLogs(initial);
    setElapsedSeconds(0);
    setIsRunning(true);
    setRestActive(false);
    setRestRemaining(0);
    setSessionNotes('');
  }, [activeSession]);

  // Workout stopwatch
  useEffect(() => {
    if (!activeSession || !isRunning) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeSession, isRunning]);

  // Rest countdown timer
  useEffect(() => {
    if (!restActive) return;
    if (restRemaining <= 0) {
      setRestActive(false);
      playRestBeep();
      return;
    }
    const timer = window.setInterval(() => {
      setRestRemaining((r) => {
        if (r <= 1) {
          setRestActive(false);
          playRestBeep();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [restActive, restRemaining]);

  const stats = useMemo(() => {
    let completedSets = 0;
    let totalSets = 0;
    let totalVolumeKg = 0;
    Object.values(setLogs).forEach((entries) => {
      entries.forEach((entry) => {
        totalSets += 1;
        if (entry.completed) {
          completedSets += 1;
          totalVolumeKg += Math.max(0, entry.weightKg) * Math.max(0, entry.reps);
        }
      });
    });
    return { completedSets, totalSets, totalVolumeKg };
  }, [setLogs]);

  if (!activeSession) return null;

  const startRestTimer = (seconds: number) => {
    const cleanSec = Math.max(15, Math.min(300, seconds));
    setRestTotal(cleanSec);
    setRestRemaining(cleanSec);
    setRestActive(true);
  };

  const toggleSetCompleted = (exIdx: number, setIdx: number, restSeconds: number) => {
    setSetLogs((prev) => {
      const list = prev[exIdx] || [];
      const updated = list.map((entry, idx) => {
        if (idx !== setIdx) return entry;
        const nextCompleted = !entry.completed;
        if (nextCompleted) {
          startRestTimer(restSeconds || 90);
        }
        return { ...entry, completed: nextCompleted };
      });
      return { ...prev, [exIdx]: updated };
    });
  };

  const updateSetField = (exIdx: number, setIdx: number, field: 'weightKg' | 'reps', value: number) => {
    setSetLogs((prev) => {
      const list = prev[exIdx] || [];
      return {
        ...prev,
        [exIdx]: list.map((entry, idx) =>
          idx === setIdx ? { ...entry, [field]: Math.max(0, value) } : entry
        ),
      };
    });
  };

  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleCompleteWorkout = async () => {
    setSaving(true);
    try {
      await logCompletedWorkout({
        workoutTitle: activeSession.title,
        source: activeSession.source,
        date: new Date().toISOString().slice(0, 10),
        durationMinutes: Math.max(1, Math.round(elapsedSeconds / 60) || 1),
        completedSets: stats.completedSets,
        totalVolumeKg: Math.round(stats.totalVolumeKg),
        notes:
          sessionNotes.trim() ||
          `Completed ${stats.completedSets}/${stats.totalSets} sets (${activeSession.focus}).`,
      });
      setActiveSession(null);
    } finally {
      setSaving(false);
    }
  };

  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    restTotal > 0 ? ringCircumference * (1 - restRemaining / restTotal) : ringCircumference;

  const embedUrl = videoPreviewUrl ? getYoutubeEmbedUrl(videoPreviewUrl) : null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B0B0D]/95 backdrop-blur-md flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Live workout session"
    >
      {/* Compact Top Bar */}
      <header className="shrink-0 h-16 px-4 sm:px-6 border-b border-white/[0.08] bg-[#141418] flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-sm sm:text-base font-display font-semibold text-white truncate">
            {activeSession.title}
          </div>
          <div className="text-xs text-zinc-400 flex items-center gap-2">
            <span>{activeSession.focus}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-[#C9A45C]">
              {stats.completedSets}/{stats.totalSets} sets
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0B0B0D] border border-white/[0.08] font-mono text-sm tabular-nums text-white">
            <Clock className="w-4 h-4 text-[#C9A45C]" />
            {formatTime(elapsedSeconds)}
          </div>
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="min-h-[44px] px-3.5 rounded-xl bg-[#1B1B21] border border-white/10 text-xs font-medium text-white hover:bg-[#23232B] flex items-center gap-1.5 whitespace-nowrap"
          >
            {isRunning ? <Pause className="w-4 h-4 text-[#C9A45C]" /> : <Play className="w-4 h-4 text-[#C9A45C]" />}
            <span className="hidden sm:inline">{isRunning ? 'Pause' : 'Resume'}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSession(null)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06]"
            aria-label="Exit workout"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-32 max-w-4xl w-full mx-auto space-y-6">
        {/* Built-in Rest Timer Bar */}
        <section className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16 flex items-center justify-center shrink-0">
              <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="4"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={ringRadius}
                  fill="none"
                  stroke="#C9A45C"
                  strokeWidth="4"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={restActive ? ringOffset : 0}
                  strokeLinecap="round"
                  className="transition-all duration-300"
                />
              </svg>
              <span className="absolute font-mono text-sm font-semibold tabular-nums text-white">
                {restRemaining > 0 ? formatTime(restRemaining) : formatTime(restTotal)}
              </span>
            </div>

            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Timer className="w-4 h-4 text-[#C9A45C]" />
                Rest Interval Timer
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">
                {restActive
                  ? 'Recovering between sets — chimes automatically at 00:00'
                  : 'Check off any set to trigger its prescribed rest timer'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[45, 60, 90, 120].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => startRestTimer(sec)}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-mono tabular-nums transition-colors ${
                  restTotal === sec && restActive
                    ? 'bg-[#C9A45C] text-[#0B0B0D] font-semibold'
                    : 'bg-[#1B1B21] text-zinc-300 hover:bg-[#25252E]'
                }`}
              >
                {sec}s
              </button>
            ))}
            {restActive && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setRestRemaining((r) => r + 15);
                    setRestTotal((t) => t + 15);
                  }}
                  className="min-h-[40px] px-3 rounded-lg bg-[#1B1B21] text-xs font-medium text-white hover:bg-[#25252E] flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  15s
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRestActive(false);
                    setRestRemaining(0);
                  }}
                  className="min-h-[40px] px-3 rounded-lg bg-[#1B1B21] text-xs font-medium text-zinc-300 hover:text-white flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Skip
                </button>
              </>
            )}
          </div>
        </section>

        {/* Mobile Stopwatch + Volume Summary */}
        <div className="grid grid-cols-3 gap-3 sm:hidden">
          <div className="bg-[#141418] border border-white/[0.08] rounded-xl p-3">
            <div className="text-[11px] text-zinc-400">Elapsed</div>
            <div className="font-mono text-base font-semibold tabular-nums text-white mt-0.5">
              {formatTime(elapsedSeconds)}
            </div>
          </div>
          <div className="bg-[#141418] border border-white/[0.08] rounded-xl p-3">
            <div className="text-[11px] text-zinc-400">Sets Done</div>
            <div className="font-mono text-base font-semibold tabular-nums text-[#C9A45C] mt-0.5">
              {stats.completedSets}/{stats.totalSets}
            </div>
          </div>
          <div className="bg-[#141418] border border-white/[0.08] rounded-xl p-3">
            <div className="text-[11px] text-zinc-400">Volume</div>
            <div className="font-mono text-base font-semibold tabular-nums text-white mt-0.5">
              {stats.totalVolumeKg.toLocaleString()} kg
            </div>
          </div>
        </div>

        {/* Exercise Cards */}
        <div className="space-y-4">
          {activeSession.exercises.map((item, exIdx) => {
            const libMatch = libraryExercises.find((e) => e.id === item.exerciseId || e.name === item.name);
            const entries = setLogs[exIdx] || [];
            const allDone = entries.length > 0 && entries.every((e) => e.completed);

            return (
              <div
                key={`${item.exerciseId}_${exIdx}`}
                className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[#C9A45C] tabular-nums">
                        {String(exIdx + 1).padStart(2, '0')}.
                      </span>
                      <h3 className="font-display text-base sm:text-lg font-semibold text-white">
                        {item.name}
                      </h3>
                      {allDone && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                    </div>
                    <div className="text-xs text-zinc-400 mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>{item.muscleGroup}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {item.sets} × {item.reps}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Rest {item.restSeconds}s</span>
                      {item.tempo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">Tempo {item.tempo}</span>
                        </>
                      )}
                    </div>
                    {item.notes && (
                      <p className="text-xs text-zinc-300 mt-2">{item.notes}</p>
                    )}
                    {libMatch?.instructions && (
                      <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                        {libMatch.instructions}
                      </p>
                    )}
                  </div>

                  {item.videoUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setVideoPreviewUrl(item.videoUrl);
                        setVideoPreviewTitle(item.name);
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1B1B21] border border-white/10 hover:border-[#C9A45C]/50 text-xs font-medium text-white flex items-center gap-2 self-start shrink-0 whitespace-nowrap"
                    >
                      <Video className="w-4 h-4 text-[#C9A45C]" />
                      Demo Video
                    </button>
                  )}
                </div>

                {/* Set Tracker Table */}
                <div className="overflow-x-auto">
                  <div className="grid grid-cols-12 gap-2 text-[11px] font-medium text-zinc-500 pb-2 border-b border-white/[0.06]">
                    <div className="col-span-2">Set</div>
                    <div className="col-span-4">Weight (kg)</div>
                    <div className="col-span-3">Reps</div>
                    <div className="col-span-3 text-right">Done</div>
                  </div>
                  <div className="divide-y divide-white/[0.05]">
                    {entries.map((entry, setIdx) => (
                      <div
                        key={entry.setIndex}
                        className={`grid grid-cols-12 gap-2 items-center py-2.5 transition-colors ${
                          entry.completed ? 'opacity-80' : ''
                        }`}
                      >
                        <div className="col-span-2 font-mono text-sm tabular-nums text-zinc-300">
                          {entry.setIndex}
                        </div>
                        <div className="col-span-4">
                          <input
                            type="number"
                            min={0}
                            max={500}
                            step={2.5}
                            value={entry.weightKg}
                            onChange={(e) =>
                              updateSetField(exIdx, setIdx, 'weightKg', parseFloat(e.target.value) || 0)
                            }
                            aria-label={`Set ${entry.setIndex} weight in kg`}
                            className="w-full min-h-[40px] px-3 rounded-lg bg-[#0B0B0D] border border-white/10 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A45C]"
                          />
                        </div>
                        <div className="col-span-3">
                          <input
                            type="number"
                            min={1}
                            max={200}
                            value={entry.reps}
                            onChange={(e) =>
                              updateSetField(exIdx, setIdx, 'reps', parseInt(e.target.value, 10) || 0)
                            }
                            aria-label={`Set ${entry.setIndex} reps`}
                            className="w-full min-h-[40px] px-3 rounded-lg bg-[#0B0B0D] border border-white/10 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#C9A45C]"
                          />
                        </div>
                        <div className="col-span-3 flex justify-end">
                          <button
                            type="button"
                            onClick={() => toggleSetCompleted(exIdx, setIdx, item.restSeconds)}
                            className={`min-h-[44px] min-w-[44px] px-3 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors ${
                              entry.completed
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : 'bg-[#1B1B21] text-zinc-300 border border-white/10 hover:border-[#C9A45C]/50'
                            }`}
                            aria-label={entry.completed ? 'Mark set incomplete' : 'Mark set complete'}
                          >
                            <Check className="w-4 h-4" />
                            <span className="hidden sm:inline">{entry.completed ? 'Done' : 'Log'}</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Session Notes */}
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4 sm:p-5 space-y-2">
          <label htmlFor="session-notes" className="text-xs font-medium text-zinc-300">
            Session Notes (optional)
          </label>
          <textarea
            id="session-notes"
            rows={2}
            maxLength={500}
            value={sessionNotes}
            onChange={(e) => setSessionNotes(e.target.value)}
            placeholder="Record energy levels, PRs, or form feedback for Coach Raj..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#C9A45C]"
          />
        </div>
      </div>

      {/* Sticky Bottom Finish Bar */}
      <div className="shrink-0 px-4 sm:px-6 py-4 pb-safe bg-[#141418] border-t border-white/[0.08]">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <div className="hidden sm:block">
            <div className="text-xs text-zinc-400">Logged Volume</div>
            <div className="font-mono text-base font-semibold tabular-nums text-white">
              {stats.totalVolumeKg.toLocaleString()} kg · {stats.completedSets} sets
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleCompleteWorkout()}
            className="flex-1 sm:flex-none min-h-[48px] px-7 py-3 rounded-xl bg-[#C9A45C] text-[#0B0B0D] font-semibold text-sm hover:bg-[#D8B774] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Saving Workout...' : 'Complete & Save Workout'}
          </button>
        </div>
      </div>

      {/* Inline Video Demonstration Overlay */}
      {videoPreviewUrl && (
        <div className="fixed inset-0 z-60 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="max-w-2xl w-full bg-[#141418] border border-white/10 rounded-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
              <h3 className="font-display text-base font-semibold text-white truncate">
                {videoPreviewTitle} — Form Demonstration
              </h3>
              <button
                type="button"
                onClick={() => setVideoPreviewUrl(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="aspect-video bg-black">
              {embedUrl ? (
                <iframe
                  src={embedUrl}
                  title={videoPreviewTitle}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <Video className="w-10 h-10 text-[#C9A45C]" />
                  <p className="text-sm text-zinc-300">Open this exercise demonstration video in a new tab.</p>
                </div>
              )}
            </div>
            <div className="px-5 py-3.5 flex items-center justify-between bg-[#0B0B0D]">
              <span className="text-xs text-zinc-400 truncate max-w-xs">{videoPreviewUrl}</span>
              <a
                href={videoPreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-medium text-[#C9A45C] hover:text-[#D8B774] flex items-center gap-1.5 whitespace-nowrap"
              >
                Watch on YouTube
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
