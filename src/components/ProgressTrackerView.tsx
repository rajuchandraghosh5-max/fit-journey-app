import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CheckCircle2, Plus, Target, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ProgressTrackerView({ targetUserId }: { targetUserId?: string }) {
  const {
    profile,
    progressLogs,
    workoutLogs,
    personalGoals,
    addProgressLog,
    deleteProgressLog,
    savePersonalGoal,
    deletePersonalGoal,
  } = useApp();

  const effectiveUid = targetUserId || profile?.uid || '';
  const isInspectingOther = Boolean(targetUserId && targetUserId !== profile?.uid);

  const [rangeMode, setRangeMode] = useState<'weekly' | 'monthly'>('monthly');
  const [showLogForm, setShowLogForm] = useState(false);
  const [showGoalForm, setShowGoalForm] = useState(false);

  const [checkinForm, setCheckinForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    weightKg: 76.0,
    bodyFatPct: 16.0,
    chestCm: 100.0,
    waistCm: 83.0,
    armsCm: 36.0,
    thighsCm: 57.5,
    notes: '',
  });

  const [goalForm, setGoalForm] = useState({
    title: '',
    targetValue: '',
    currentValue: '',
    targetDate: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
  });

  const scopedProgress = useMemo(() => {
    const list = progressLogs
      .filter((p) => p.userId === effectiveUid)
      .sort((a, b) => a.date.localeCompare(b.date));
    return rangeMode === 'weekly' ? list.slice(-4) : list;
  }, [progressLogs, effectiveUid, rangeMode]);

  const scopedWorkouts = useMemo(
    () =>
      workoutLogs
        .filter((w) => w.userId === effectiveUid)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [workoutLogs, effectiveUid]
  );

  const scopedGoals = useMemo(
    () => personalGoals.filter((g) => g.userId === effectiveUid),
    [personalGoals, effectiveUid]
  );

  const latest = scopedProgress[scopedProgress.length - 1];
  const earliest = scopedProgress[0];
  const weightDelta = latest && earliest ? Number((latest.weightKg - earliest.weightKg).toFixed(1)) : 0;
  const waistDelta =
    latest && earliest && latest.waistCm > 0 && earliest.waistCm > 0
      ? Number((latest.waistCm - earliest.waistCm).toFixed(1))
      : 0;

  const handleAddCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    await addProgressLog(checkinForm);
    setShowLogForm(false);
  };

  const handleAddGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalForm.title.trim()) return;
    await savePersonalGoal({
      ...goalForm,
      status: 'active',
    });
    setGoalForm({
      title: '',
      targetValue: '',
      currentValue: '',
      targetDate: new Date(Date.now() + 60 * 86400000).toISOString().slice(0, 10),
    });
    setShowGoalForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
            {isInspectingOther ? 'Client Progress & Metrics' : 'Progress & Measurements'}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Body weight trends, tape measurements, completed workout history, and active milestones.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-[#141418] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setRangeMode('weekly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                rangeMode === 'weekly'
                  ? 'bg-[#C9A45C] text-[#0B0B0D] font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Weekly
            </button>
            <button
              type="button"
              onClick={() => setRangeMode('monthly')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                rangeMode === 'monthly'
                  ? 'bg-[#C9A45C] text-[#0B0B0D] font-semibold'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Monthly
            </button>
          </div>

          {!isInspectingOther && (
            <button
              type="button"
              onClick={() => setShowLogForm((v) => !v)}
              className="min-h-[44px] px-4 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold hover:bg-[#D8B774] flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Log Check-in
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-zinc-400">Current Weight</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white mt-1.5">
            {latest ? `${latest.weightKg.toFixed(1)} kg` : '—'}
          </div>
          <div className="text-xs text-zinc-400 mt-1 font-mono tabular-nums">
            {latest ? `${weightDelta >= 0 ? '+' : ''}${weightDelta} kg in view` : 'Log first entry'}
          </div>
        </div>

        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-zinc-400">Waist Measurement</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white mt-1.5">
            {latest && latest.waistCm > 0 ? `${latest.waistCm.toFixed(1)} cm` : '—'}
          </div>
          <div className="text-xs text-zinc-400 mt-1 font-mono tabular-nums">
            {waistDelta !== 0 ? `${waistDelta > 0 ? '+' : ''}${waistDelta} cm delta` : 'Baseline tracking'}
          </div>
        </div>

        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-zinc-400">Body Fat Estimate</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-[#C9A45C] mt-1.5">
            {latest && latest.bodyFatPct > 0 ? `${latest.bodyFatPct.toFixed(1)}%` : '—'}
          </div>
          <div className="text-xs text-zinc-400 mt-1">
            {latest?.chestCm ? `Chest ${latest.chestCm} cm · Arms ${latest.armsCm} cm` : 'Add tape stats'}
          </div>
        </div>

        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-zinc-400">Completed Sessions</div>
          <div className="font-mono text-2xl font-semibold tabular-nums text-white mt-1.5">
            {scopedWorkouts.length}
          </div>
          <div className="text-xs text-zinc-400 mt-1 font-mono tabular-nums">
            {scopedWorkouts.reduce((acc, w) => acc + w.totalVolumeKg, 0).toLocaleString()} kg total vol
          </div>
        </div>
      </div>

      {/* Add Body Check-in Form */}
      {showLogForm && !isInspectingOther && (
        <form
          onSubmit={(e) => void handleAddCheckin(e)}
          className="bg-[#141418] border border-[#C9A45C]/40 rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">New Body Check-in</h2>
            <button
              type="button"
              onClick={() => setShowLogForm(false)}
              className="text-xs text-zinc-400 hover:text-white"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">Date</label>
              <input
                type="date"
                required
                value={checkinForm.date}
                onChange={(e) => setCheckinForm({ ...checkinForm, date: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                min={25}
                max={300}
                required
                value={checkinForm.weightKg}
                onChange={(e) => setCheckinForm({ ...checkinForm, weightKg: parseFloat(e.target.value) || 0 })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">Body Fat (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={65}
                value={checkinForm.bodyFatPct}
                onChange={(e) => setCheckinForm({ ...checkinForm, bodyFatPct: parseFloat(e.target.value) || 0 })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">Waist (cm)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={200}
                value={checkinForm.waistCm}
                onChange={(e) => setCheckinForm({ ...checkinForm, waistCm: parseFloat(e.target.value) || 0 })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">Chest (cm)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={200}
                value={checkinForm.chestCm}
                onChange={(e) => setCheckinForm({ ...checkinForm, chestCm: parseFloat(e.target.value) || 0 })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">Arms (cm)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={80}
                value={checkinForm.armsCm}
                onChange={(e) => setCheckinForm({ ...checkinForm, armsCm: parseFloat(e.target.value) || 0 })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">Thighs (cm)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={120}
                value={checkinForm.thighsCm}
                onChange={(e) => setCheckinForm({ ...checkinForm, thighsCm: parseFloat(e.target.value) || 0 })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono text-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-zinc-400">Notes</label>
              <input
                maxLength={400}
                value={checkinForm.notes}
                onChange={(e) => setCheckinForm({ ...checkinForm, notes: e.target.value })}
                placeholder="Morning fasted weigh-in"
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowLogForm(false)}
              className="min-h-[44px] px-4 rounded-xl bg-[#1B1B21] text-sm text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold hover:bg-[#D8B774]"
            >
              Save Check-in
            </button>
          </div>
        </form>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-white">Body Weight Trend (kg)</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              {rangeMode === 'weekly' ? 'Recent 4 check-ins' : 'Full check-in progression'}
            </p>
          </div>
          <div className="h-64 w-full">
            {scopedProgress.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={scopedProgress} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="goldWeightGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C9A45C" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#C9A45C" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="#71717A" fontSize={11} tickMargin={8} />
                  <YAxis stroke="#71717A" fontSize={11} domain={['dataMin - 2', 'dataMax + 2']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#141418',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="weightKg"
                    name="Weight (kg)"
                    stroke="#C9A45C"
                    strokeWidth={2}
                    fill="url(#goldWeightGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-zinc-500">
                Log your first body weight check-in to generate trend analytics.
              </div>
            )}
          </div>
        </div>

        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-white">Body Measurements (cm)</h2>
            <p className="text-xs text-zinc-400 mt-0.5">Chest · Waist · Thighs · Arms</p>
          </div>
          <div className="h-64 w-full">
            {scopedProgress.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={scopedProgress} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="date" stroke="#71717A" fontSize={11} tickMargin={8} />
                  <YAxis stroke="#71717A" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#141418',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Line type="monotone" dataKey="chestCm" name="Chest (cm)" stroke="#F4F4F5" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="waistCm" name="Waist (cm)" stroke="#C9A45C" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="thighsCm" name="Thighs (cm)" stroke="#34D399" strokeWidth={1.75} dot={false} />
                  <Line type="monotone" dataKey="armsCm" name="Arms (cm)" stroke="#A1A1AA" strokeWidth={1.75} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-zinc-500">
                Tape measurements appear here as you log check-ins.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Personal Goals + Workout History Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Personal Fitness Goals */}
        <section className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-white">Personal Fitness Goals</h2>
              <p className="text-xs text-zinc-400 mt-0.5">Active strength and body-composition targets</p>
            </div>
            {!isInspectingOther && (
              <button
                type="button"
                onClick={() => setShowGoalForm((v) => !v)}
                className="min-h-[40px] px-3 rounded-xl bg-[#1B1B21] text-xs font-medium text-[#C9A45C] hover:bg-[#24242E] flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Goal
              </button>
            )}
          </div>

          {showGoalForm && !isInspectingOther && (
            <form onSubmit={(e) => void handleAddGoal(e)} className="p-4 rounded-xl bg-[#0B0B0D] border border-white/[0.08] space-y-3">
              <input
                required
                maxLength={120}
                value={goalForm.title}
                onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
                placeholder="Goal title (e.g. Bench Press 100 kg × 5)"
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#141418] border border-white/10 text-sm text-white"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  maxLength={60}
                  value={goalForm.currentValue}
                  onChange={(e) => setGoalForm({ ...goalForm, currentValue: e.target.value })}
                  placeholder="Current (85 kg)"
                  className="min-h-[40px] px-3 rounded-lg bg-[#141418] border border-white/10 text-xs text-white"
                />
                <input
                  required
                  maxLength={60}
                  value={goalForm.targetValue}
                  onChange={(e) => setGoalForm({ ...goalForm, targetValue: e.target.value })}
                  placeholder="Target (100 kg)"
                  className="min-h-[40px] px-3 rounded-lg bg-[#141418] border border-white/10 text-xs text-white"
                />
                <input
                  type="date"
                  value={goalForm.targetDate}
                  onChange={(e) => setGoalForm({ ...goalForm, targetDate: e.target.value })}
                  className="min-h-[40px] px-2 rounded-lg bg-[#141418] border border-white/10 text-xs font-mono text-white"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowGoalForm(false)}
                  className="px-3 py-1.5 text-xs text-zinc-400"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#C9A45C] text-[#0B0B0D] text-xs font-semibold"
                >
                  Save Goal
                </button>
              </div>
            </form>
          )}

          {scopedGoals.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4">No personal goals set yet.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {scopedGoals.map((goal) => (
                <div key={goal.id} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Target className="w-4 h-4 text-[#C9A45C] shrink-0" />
                      <span
                        className={`text-sm font-medium ${
                          goal.status === 'achieved' ? 'line-through text-zinc-400' : 'text-white'
                        }`}
                      >
                        {goal.title}
                      </span>
                    </div>
                    <div className="text-xs text-zinc-400 mt-1 font-mono tabular-nums">
                      Current {goal.currentValue} · Target {goal.targetValue} · Due {goal.targetDate}
                    </div>
                  </div>
                  {!isInspectingOther && (
                    <div className="flex items-center gap-1 shrink-0">
                      {goal.status === 'active' && (
                        <button
                          type="button"
                          onClick={() =>
                            void savePersonalGoal(
                              {
                                title: goal.title,
                                currentValue: goal.targetValue,
                                targetValue: goal.targetValue,
                                targetDate: goal.targetDate,
                                status: 'achieved',
                              },
                              goal.id
                            )
                          }
                          className="min-h-[38px] px-2.5 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-medium hover:bg-emerald-500/25 flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Achieved
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deletePersonalGoal(goal.id)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-rose-400"
                        aria-label="Delete goal"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Completed Workout History */}
        <section className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-semibold text-white">Workout Completion History</h2>
            <p className="text-xs text-zinc-400 mt-0.5">Logged sessions with sets and total lifted volume</p>
          </div>

          {scopedWorkouts.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4">Complete a workout session to start building your training log.</p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {scopedWorkouts.slice(0, 8).map((log) => (
                <div key={log.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-white truncate">{log.workoutTitle}</div>
                    <div className="text-xs text-zinc-400 mt-0.5 flex flex-wrap items-center gap-x-2">
                      <span className="font-mono tabular-nums">{log.date}</span>
                      <span aria-hidden="true">·</span>
                      <span>{log.source === 'coaching' ? 'Coaching Plan' : 'Self-Service'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{log.durationMinutes} min</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-semibold tabular-nums text-[#C9A45C]">
                      {log.totalVolumeKg.toLocaleString()} kg
                    </div>
                    <div className="font-mono text-xs text-zinc-400 tabular-nums">
                      {log.completedSets} sets
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Raw Check-in Ledger */}
      {scopedProgress.length > 0 && (
        <section className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">Body Check-in History</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-zinc-400">
                  <th className="py-2.5 pr-4 font-medium">Date</th>
                  <th className="py-2.5 px-3 font-medium text-right">Weight</th>
                  <th className="py-2.5 px-3 font-medium text-right">Body Fat</th>
                  <th className="py-2.5 px-3 font-medium text-right">Waist</th>
                  <th className="py-2.5 px-3 font-medium text-right">Chest</th>
                  <th className="py-2.5 px-3 font-medium">Notes</th>
                  {!isInspectingOther && <th className="py-2.5 pl-3 text-right font-medium">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05] text-sm">
                {[...scopedProgress].reverse().map((row) => (
                  <tr key={row.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 pr-4 font-mono text-xs tabular-nums text-zinc-300 whitespace-nowrap">
                      {row.date}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-right text-white">
                      {row.weightKg.toFixed(1)} kg
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-right text-zinc-300">
                      {row.bodyFatPct > 0 ? `${row.bodyFatPct.toFixed(1)}%` : '—'}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-right text-zinc-300">
                      {row.waistCm > 0 ? `${row.waistCm.toFixed(1)} cm` : '—'}
                    </td>
                    <td className="py-3 px-3 font-mono tabular-nums text-right text-zinc-300">
                      {row.chestCm > 0 ? `${row.chestCm.toFixed(1)} cm` : '—'}
                    </td>
                    <td className="py-3 px-3 text-xs text-zinc-400 max-w-xs truncate">{row.notes || '—'}</td>
                    {!isInspectingOther && (
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => void deleteProgressLog(row.id)}
                          className="text-zinc-500 hover:text-rose-400 p-1.5"
                          aria-label="Delete check-in"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
