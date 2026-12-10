import React, { useMemo, useState } from 'react';
import {
  Check,
  Database,
  Dumbbell,
  MessageCircle,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  ClientSubscriptionStatus,
  CoachingProgram,
  DAYS_OF_WEEK,
  DayOfWeek,
  DietMeal,
  DietPlan,
  FitnessLevel,
  ManagedClient,
  PlannedExerciseItem,
  ProgramDay,
} from '../types';
import { ProgressTrackerView } from './ProgressTrackerView';

export type TrainerTab = 'overview' | 'clients' | 'programs' | 'diet' | 'inquiries';

export function TrainerDashboard({ activeTab, onChangeTab }: { activeTab: TrainerTab; onChangeTab: (tab: TrainerTab) => void }) {
  const {
    firebaseUser,
    clients,
    registeredUsers,
    coachingPrograms,
    dietPlans,
    coachingInquiries,
    exercises,
    workoutLogs,
    saveManagedClient,
    deleteManagedClient,
    promoteUserToCoachingClient,
    saveCoachingProgram,
    deleteCoachingProgram,
    saveDietPlan,
    updateInquiryStatus,
    seedFirestoreStarterData,
    showToast,
  } = useApp();

  // Client Modal state
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [editingClientId, setEditingClientId] = useState<string | undefined>(undefined);
  const [selectedClientForProgress, setSelectedClientForProgress] = useState<ManagedClient | null>(null);
  const [clientForm, setClientForm] = useState({
    fullName: '',
    email: '',
    whatsapp: '',
    linkedUserId: '',
    goal: 'Lean Muscle Gain',
    level: 'intermediate' as FitnessLevel,
    subscriptionStatus: 'active' as ClientSubscriptionStatus,
    subscriptionPlan: 'Transformation Pro',
    renewalDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    currentWeightKg: 75,
    targetWeightKg: 72,
    adherencePct: 90,
    notes: '',
  });

  // Program Builder Modal state
  const [programModalOpen, setProgramModalOpen] = useState(false);
  const [editingProgramId, setEditingProgramId] = useState<string | undefined>(undefined);
  const [programForm, setProgramForm] = useState<{
    clientId: string;
    clientName: string;
    title: string;
    cadence: 'weekly' | 'monthly';
    phase: string;
    notes: string;
    status: 'active' | 'completed' | 'archived';
    days: ProgramDay[];
  }>({
    clientId: '',
    clientName: '',
    title: '',
    cadence: 'weekly',
    phase: 'Phase 1 · Foundation',
    notes: '',
    status: 'active',
    days: [{ dayName: 'Monday', focus: 'Upper Body', exercises: [] }],
  });
  const [activeBuilderDayIdx, setActiveBuilderDayIdx] = useState(0);
  const [exToAddId, setExToAddId] = useState('');

  // Diet Plan Builder Modal state
  const [dietModalOpen, setDietModalOpen] = useState(false);
  const [editingDietId, setEditingDietId] = useState<string | undefined>(undefined);
  const [dietForm, setDietForm] = useState<{
    clientId: string;
    title: string;
    dailyCalories: number;
    proteinGrams: number;
    carbsGrams: number;
    fatsGrams: number;
    hydrationLiters: number;
    notes: string;
    meals: DietMeal[];
  }>({
    clientId: '',
    title: '',
    dailyCalories: 2200,
    proteinGrams: 165,
    carbsGrams: 220,
    fatsGrams: 65,
    hydrationLiters: 3.5,
    notes: '',
    meals: [
      { mealName: 'Breakfast', timing: '08:00 AM', foods: 'Eggs, oats & fruit', calories: 550, proteinGrams: 40 },
      { mealName: 'Lunch', timing: '01:00 PM', foods: 'Chicken/paneer, rice & greens', calories: 680, proteinGrams: 50 },
    ],
  });

  const activeClientsCount = useMemo(
    () => clients.filter((c) => c.subscriptionStatus === 'active').length,
    [clients]
  );

  const avgAdherence = useMemo(() => {
    if (clients.length === 0) return 0;
    return Math.round(clients.reduce((sum, c) => sum + c.adherencePct, 0) / clients.length);
  }, [clients]);

  const pendingInquiriesCount = useMemo(
    () => coachingInquiries.filter((i) => i.status === 'pending').length,
    [coachingInquiries]
  );

  const generalRegisteredUsers = useMemo(
    () => registeredUsers.filter((u) => u.role === 'general_user'),
    [registeredUsers]
  );

  // Client handlers
  const openNewClientModal = () => {
    setEditingClientId(undefined);
    setClientForm({
      fullName: '',
      email: '',
      whatsapp: '+91 ',
      linkedUserId: '',
      goal: 'Fat Loss & Conditioning',
      level: 'intermediate',
      subscriptionStatus: 'active',
      subscriptionPlan: 'Transformation Pro',
      renewalDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      currentWeightKg: 75,
      targetWeightKg: 70,
      adherencePct: 100,
      notes: '',
    });
    setClientModalOpen(true);
  };

  const openEditClientModal = (c: ManagedClient) => {
    setEditingClientId(c.id);
    setClientForm({
      fullName: c.fullName,
      email: c.email,
      whatsapp: c.whatsapp,
      linkedUserId: c.linkedUserId,
      goal: c.goal,
      level: c.level,
      subscriptionStatus: c.subscriptionStatus,
      subscriptionPlan: c.subscriptionPlan,
      renewalDate: c.renewalDate,
      currentWeightKg: c.currentWeightKg,
      targetWeightKg: c.targetWeightKg,
      adherencePct: c.adherencePct,
      notes: c.notes,
    });
    setClientModalOpen(true);
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (clientForm.fullName.trim().length < 2) return;
    await saveManagedClient(clientForm, editingClientId);
    setClientModalOpen(false);
  };

  // Program handlers
  const openNewProgramModal = (preselectedClient?: ManagedClient) => {
    const targetClient = preselectedClient || clients[0];
    setEditingProgramId(undefined);
    setProgramForm({
      clientId: targetClient?.linkedUserId || targetClient?.id || 'demo_coaching_client',
      clientName: targetClient?.fullName || 'Coaching Client',
      title: 'Custom Strength & Hypertrophy Block',
      cadence: 'weekly',
      phase: 'Weeks 1-4 · Base Building',
      notes: 'Focus on controlled eccentrics and progressive weight increases each week.',
      status: 'active',
      days: [{ dayName: 'Monday', focus: 'Upper Body Strength', exercises: [] }],
    });
    setActiveBuilderDayIdx(0);
    setExToAddId(exercises[0]?.id || '');
    setProgramModalOpen(true);
  };

  const openEditProgramModal = (prog: CoachingProgram) => {
    setEditingProgramId(prog.id);
    setProgramForm({
      clientId: prog.clientId,
      clientName: prog.clientName,
      title: prog.title,
      cadence: prog.cadence,
      phase: prog.phase,
      notes: prog.notes,
      status: prog.status,
      days: prog.days.length > 0 ? prog.days : [{ dayName: 'Monday', focus: 'Full Body', exercises: [] }],
    });
    setActiveBuilderDayIdx(0);
    setExToAddId(exercises[0]?.id || '');
    setProgramModalOpen(true);
  };

  const addDayToProgram = () => {
    if (programForm.days.length >= 7) return;
    const used = new Set(programForm.days.map((d) => d.dayName));
    const nextDay = DAYS_OF_WEEK.find((d) => !used.has(d)) || 'Saturday';
    setProgramForm((prev) => ({
      ...prev,
      days: [...prev.days, { dayName: nextDay, focus: 'Training Day', exercises: [] }],
    }));
    setActiveBuilderDayIdx(programForm.days.length);
  };

  const addExerciseToProgramDay = () => {
    const found = exercises.find((e) => e.id === exToAddId);
    if (!found) return;
    const newItem: PlannedExerciseItem = {
      exerciseId: found.id,
      name: found.name,
      muscleGroup: found.muscleGroup,
      sets: 4,
      reps: '8-10',
      restSeconds: found.defaultRestSeconds,
      tempo: found.tempo,
      videoUrl: found.videoUrl,
    };
    setProgramForm((prev) => ({
      ...prev,
      days: prev.days.map((day, idx) =>
        idx === activeBuilderDayIdx ? { ...day, exercises: [...day.exercises, newItem] } : day
      ),
    }));
  };

  const removeExerciseFromProgramDay = (dayIdx: number, exIdx: number) => {
    setProgramForm((prev) => ({
      ...prev,
      days: prev.days.map((day, idx) =>
        idx === dayIdx
          ? { ...day, exercises: day.exercises.filter((_, i) => i !== exIdx) }
          : day
      ),
    }));
  };

  const updateProgramExerciseField = (
    dayIdx: number,
    exIdx: number,
    field: 'sets' | 'reps' | 'restSeconds' | 'tempo',
    value: string | number
  ) => {
    setProgramForm((prev) => ({
      ...prev,
      days: prev.days.map((day, idx) =>
        idx === dayIdx
          ? {
              ...day,
              exercises: day.exercises.map((item, i) =>
                i === exIdx ? { ...item, [field]: value } : item
              ),
            }
          : day
      ),
    }));
  };

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!programForm.title.trim() || !programForm.clientId.trim()) {
      showToast('Please pick a client and enter a program title.');
      return;
    }
    await saveCoachingProgram(programForm, editingProgramId);
    setProgramModalOpen(false);
  };

  // Diet handlers
  const openNewDietModal = (preselectedClient?: ManagedClient) => {
    const targetClient = preselectedClient || clients[0];
    setEditingDietId(undefined);
    setDietForm({
      clientId: targetClient?.linkedUserId || targetClient?.id || 'demo_coaching_client',
      title: `${targetClient?.fullName || 'Client'} — Tailored Nutrition Protocol`,
      dailyCalories: 2200,
      proteinGrams: 165,
      carbsGrams: 220,
      fatsGrams: 65,
      hydrationLiters: 3.5,
      notes: 'Hit protein target daily and weigh yourself fasted every Monday morning.',
      meals: [
        { mealName: 'Meal 1 — Breakfast', timing: '08:00 AM', foods: '4 eggs, oats & berries', calories: 560, proteinGrams: 40 },
        { mealName: 'Meal 2 — Lunch', timing: '01:00 PM', foods: '180g grilled chicken/paneer, rice & salad', calories: 680, proteinGrams: 50 },
        { mealName: 'Meal 3 — Dinner', timing: '08:00 PM', foods: 'Lean fish/tofu, sweet potato & vegetables', calories: 620, proteinGrams: 45 },
      ],
    });
    setDietModalOpen(true);
  };

  const openEditDietModal = (plan: DietPlan) => {
    setEditingDietId(plan.id);
    setDietForm({
      clientId: plan.clientId,
      title: plan.title,
      dailyCalories: plan.dailyCalories,
      proteinGrams: plan.proteinGrams,
      carbsGrams: plan.carbsGrams,
      fatsGrams: plan.fatsGrams,
      hydrationLiters: plan.hydrationLiters,
      notes: plan.notes,
      meals: plan.meals,
    });
    setDietModalOpen(true);
  };

  const handleSaveDiet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dietForm.title.trim() || !dietForm.clientId.trim()) return;
    await saveDietPlan(dietForm, editingDietId);
    setDietModalOpen(false);
  };

  const statusColor = (status: string) => {
    if (status === 'active' || status === 'converted') return 'text-emerald-400';
    if (status === 'paused' || status === 'pending' || status === 'trial' || status === 'contacted')
      return 'text-amber-400';
    return 'text-rose-400';
  };

  return (
    <div className="space-y-6">
      {/* Selected Client Progress Inspector Overlay */}
      {selectedClientForProgress ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
            <div>
              <button
                type="button"
                onClick={() => setSelectedClientForProgress(null)}
                className="text-xs font-medium text-[#C9A45C] hover:text-[#D8B774]"
              >
                ← Back to Client Roster
              </button>
              <h2 className="font-display text-2xl font-semibold text-white mt-1">
                {selectedClientForProgress.fullName}
              </h2>
              <p className="text-xs text-zinc-400">
                {selectedClientForProgress.subscriptionPlan} · {selectedClientForProgress.goal} · Target{' '}
                {selectedClientForProgress.targetWeightKg} kg
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openNewProgramModal(selectedClientForProgress)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#1B1B21] text-xs font-medium text-white hover:bg-[#24242E] whitespace-nowrap"
              >
                + Assign Program
              </button>
              <button
                type="button"
                onClick={() => openNewDietModal(selectedClientForProgress)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-xs font-semibold hover:bg-[#D8B774] whitespace-nowrap"
              >
                + Assign Diet
              </button>
            </div>
          </div>

          <ProgressTrackerView
            targetUserId={selectedClientForProgress.linkedUserId || selectedClientForProgress.id}
          />
        </div>
      ) : (
        <>
          {/* Header & Primary Action */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
                Trainer Admin Dashboard
              </h1>
              <p className="text-sm text-zinc-400 mt-1">
                Manage personal coaching clients, assign workout &amp; diet protocols, and monitor adherence.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {firebaseUser && clients.length === 0 && (
                <button
                  type="button"
                  onClick={() => void seedFirestoreStarterData()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#1B1B21] border border-white/10 text-xs font-medium text-[#C9A45C] hover:border-[#C9A45C]/60 flex items-center gap-2 whitespace-nowrap"
                >
                  <Database className="w-4 h-4" />
                  Seed Starter Data
                </button>
              )}
              <button
                type="button"
                onClick={openNewClientModal}
                className="min-h-[44px] px-4 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold hover:bg-[#D8B774] flex items-center gap-2 whitespace-nowrap"
              >
                <UserPlus className="w-4 h-4" />
                Add Client
              </button>
            </div>
          </div>

          {/* Sub-navigation Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-white/[0.08]">
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'clients', label: `Clients (${clients.length})` },
                { id: 'programs', label: `Programs (${coachingPrograms.length})` },
                { id: 'diet', label: `Diet Plans (${dietPlans.length})` },
                { id: 'inquiries', label: `Upgrade Requests (${pendingInquiriesCount})` },
              ] as { id: TrainerTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeTab(tab.id)}
                className={`min-h-[42px] px-4 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-[#C9A45C] text-white'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5">
                  <div className="text-xs text-zinc-400">Active Coaching Clients</div>
                  <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-white mt-1.5">
                    {activeClientsCount}
                  </div>
                  <div className="text-xs text-zinc-400 mt-1">{clients.length} total in roster</div>
                </div>
                <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5">
                  <div className="text-xs text-zinc-400">Average Adherence</div>
                  <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-[#C9A45C] mt-1.5">
                    {avgAdherence}%
                  </div>
                  <div className="text-xs text-zinc-400 mt-1">Weekly session completion</div>
                </div>
                <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5">
                  <div className="text-xs text-zinc-400">Active Programs &amp; Diets</div>
                  <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-white mt-1.5">
                    {coachingPrograms.length} / {dietPlans.length}
                  </div>
                  <div className="text-xs text-zinc-400 mt-1">Assigned client blueprints</div>
                </div>
                <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5">
                  <div className="text-xs text-zinc-400">Pending Coaching Leads</div>
                  <div className="font-mono text-2xl sm:text-3xl font-semibold tabular-nums text-white mt-1.5">
                    {pendingInquiriesCount}
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeTab('inquiries')}
                    className="text-xs text-[#C9A45C] hover:text-[#D8B774] mt-1"
                  >
                    Review requests →
                  </button>
                </div>
              </div>

              {/* Quick Actions & Recent Client Completions */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <section className="lg:col-span-7 bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-white">Coaching Roster Snapshot</h2>
                    <button
                      type="button"
                      onClick={() => onChangeTab('clients')}
                      className="text-xs text-[#C9A45C] hover:text-[#D8B774]"
                    >
                      Manage all
                    </button>
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {clients.slice(0, 5).map((client) => (
                      <div key={client.id} className="py-3.5 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">{client.fullName}</div>
                          <div className="text-xs text-zinc-400 mt-0.5 flex flex-wrap items-center gap-x-2">
                            <span>{client.subscriptionPlan}</span>
                            <span aria-hidden="true">·</span>
                            <span className={`capitalize font-medium ${statusColor(client.subscriptionStatus)}`}>
                              {client.subscriptionStatus}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">{client.adherencePct}% adherence</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedClientForProgress(client)}
                          className="min-h-[38px] px-3 rounded-lg bg-[#1B1B21] text-xs font-medium text-white hover:bg-[#25252E] whitespace-nowrap shrink-0"
                        >
                          Progress
                        </button>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="lg:col-span-5 bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                  <h2 className="font-display text-base font-semibold text-white">Recent Completed Workouts</h2>
                  <div className="divide-y divide-white/[0.06]">
                    {workoutLogs.slice(0, 5).map((log) => (
                      <div key={log.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white truncate">{log.workoutTitle}</div>
                          <div className="text-xs text-zinc-400 font-mono tabular-nums">
                            {log.date} · {log.durationMinutes} min · {log.completedSets} sets
                          </div>
                        </div>
                        <div className="font-mono text-xs font-semibold tabular-nums text-[#C9A45C] shrink-0">
                          {log.totalVolumeKg.toLocaleString()} kg
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              {/* Registered Self-Service Users ready for upgrade */}
              {generalRegisteredUsers.length > 0 && (
                <section className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-base font-semibold text-white">
                        Registered Free Self-Service Users
                      </h2>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Upgrade any registered user directly into Personal Coaching Client mode
                      </p>
                    </div>
                  </div>
                  <div className="divide-y divide-white/[0.06]">
                    {generalRegisteredUsers.map((u) => (
                      <div key={u.uid} className="py-3 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-white">{u.displayName}</div>
                          <div className="text-xs text-zinc-400">
                            {u.email} · {u.goal.replace('_', ' ')} · {u.level}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void promoteUserToCoachingClient(u, 'Transformation Pro')}
                          className="min-h-[40px] px-3.5 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-xs font-semibold hover:bg-[#D8B774] whitespace-nowrap"
                        >
                          Upgrade to Coaching Client
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* TAB 2: CLIENTS & SUBSCRIPTIONS */}
          {activeTab === 'clients' && (
            <div className="space-y-4">
              {clients.length === 0 ? (
                <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-10 text-center space-y-3">
                  <Users className="w-8 h-8 text-[#C9A45C] mx-auto" />
                  <p className="text-base font-medium text-white">No coaching clients yet.</p>
                  <button
                    type="button"
                    onClick={openNewClientModal}
                    className="min-h-[44px] px-5 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold"
                  >
                    Create First Client Profile
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {clients.map((client) => {
                    const waNum = client.whatsapp.replace(/[^0-9]/g, '');
                    return (
                      <article
                        key={client.id}
                        className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <h3 className="font-display text-lg font-semibold text-white">
                                {client.fullName}
                              </h3>
                              <div className="text-xs text-zinc-400 mt-0.5">
                                {client.email} · {client.whatsapp || 'No WhatsApp'}
                              </div>
                            </div>
                            <span
                              className={`text-xs font-semibold capitalize ${statusColor(
                                client.subscriptionStatus
                              )}`}
                            >
                              {client.subscriptionStatus}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/[0.06] text-xs">
                            <div>
                              <div className="text-zinc-500">Current / Target</div>
                              <div className="font-mono tabular-nums text-white mt-0.5">
                                {client.currentWeightKg} / {client.targetWeightKg} kg
                              </div>
                            </div>
                            <div>
                              <div className="text-zinc-500">Adherence</div>
                              <div className="font-mono tabular-nums text-[#C9A45C] mt-0.5">
                                {client.adherencePct}%
                              </div>
                            </div>
                            <div>
                              <div className="text-zinc-500">Renewal</div>
                              <div className="font-mono tabular-nums text-zinc-200 mt-0.5">
                                {client.renewalDate || '—'}
                              </div>
                            </div>
                          </div>

                          <div className="text-xs text-zinc-400">
                            <span className="text-zinc-300 font-medium">{client.subscriptionPlan}</span> ·{' '}
                            {client.goal}
                          </div>
                          {client.notes && (
                            <p className="text-xs text-zinc-400 leading-relaxed">{client.notes}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/[0.06]">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedClientForProgress(client)}
                              className="min-h-[40px] px-3 rounded-lg bg-[#1B1B21] text-xs font-medium text-white hover:bg-[#25252E]"
                            >
                              View Charts
                            </button>
                            <button
                              type="button"
                              onClick={() => openNewProgramModal(client)}
                              className="min-h-[40px] px-3 rounded-lg bg-[#1B1B21] text-xs font-medium text-[#C9A45C] hover:bg-[#25252E]"
                            >
                              Assign Workout
                            </button>
                            <button
                              type="button"
                              onClick={() => openNewDietModal(client)}
                              className="min-h-[40px] px-3 rounded-lg bg-[#1B1B21] text-xs font-medium text-zinc-200 hover:bg-[#25252E]"
                            >
                              Assign Diet
                            </button>
                            {waNum && (
                              <a
                                href={`https://wa.me/${waNum}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="min-h-[40px] px-3 rounded-lg bg-emerald-500/15 text-emerald-300 text-xs font-medium flex items-center gap-1.5 hover:bg-emerald-500/25"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                WhatsApp
                              </a>
                            )}
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditClientModal(client)}
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white"
                              aria-label={`Edit ${client.fullName}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteManagedClient(client.id)}
                              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-rose-400"
                              aria-label={`Delete ${client.fullName}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: WORKOUT PROGRAMS */}
          {activeTab === 'programs' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-zinc-400">
                  Create and edit individual weekly or monthly training plans for any coaching client.
                </p>
                <button
                  type="button"
                  onClick={() => openNewProgramModal()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold hover:bg-[#D8B774] flex items-center gap-2 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Create Program
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {coachingPrograms.map((prog) => (
                  <article
                    key={prog.id}
                    className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-[#C9A45C] font-medium">
                          {prog.clientName} · {prog.cadence === 'monthly' ? 'Monthly Plan' : 'Weekly Plan'}
                        </div>
                        <h3 className="font-display text-lg font-semibold text-white mt-0.5">
                          {prog.title}
                        </h3>
                        <p className="text-xs text-zinc-400 mt-1">{prog.phase}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditProgramModal(prog)}
                          className="min-h-[40px] px-3 rounded-lg bg-[#1B1B21] text-xs font-medium text-white hover:bg-[#25252E]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteCoachingProgram(prog.id)}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2 border-t border-white/[0.06] pt-3">
                      {prog.days.map((d) => (
                        <div key={d.dayName} className="flex items-center justify-between text-xs">
                          <span className="text-zinc-200 font-medium">
                            {d.dayName} — {d.focus}
                          </span>
                          <span className="font-mono text-zinc-400 tabular-nums">
                            {d.exercises.length} exercises
                          </span>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: DIET PLANS */}
          {activeTab === 'diet' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-zinc-400">
                  Assign calorie targets, macronutrients, hydration goals, and timed meal plans.
                </p>
                <button
                  type="button"
                  onClick={() => openNewDietModal()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold hover:bg-[#D8B774] flex items-center gap-2 whitespace-nowrap"
                >
                  <Utensils className="w-4 h-4" />
                  Assign Diet Plan
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {dietPlans.map((plan) => {
                  const owner = clients.find(
                    (c) => c.linkedUserId === plan.clientId || c.id === plan.clientId
                  );
                  return (
                    <article
                      key={plan.id}
                      className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs text-[#C9A45C] font-medium">
                            {owner?.fullName || plan.clientId}
                          </div>
                          <h3 className="font-display text-lg font-semibold text-white mt-0.5">
                            {plan.title}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => openEditDietModal(plan)}
                          className="min-h-[40px] px-3 rounded-lg bg-[#1B1B21] text-xs font-medium text-white hover:bg-[#25252E]"
                        >
                          Edit Diet
                        </button>
                      </div>

                      <div className="grid grid-cols-4 gap-2 pt-3 border-t border-white/[0.06] font-mono tabular-nums text-xs">
                        <div>
                          <div className="text-zinc-500 font-sans">Calories</div>
                          <div className="text-white font-semibold mt-0.5">{plan.dailyCalories}</div>
                        </div>
                        <div>
                          <div className="text-zinc-500 font-sans">Protein</div>
                          <div className="text-[#C9A45C] font-semibold mt-0.5">{plan.proteinGrams}g</div>
                        </div>
                        <div>
                          <div className="text-zinc-500 font-sans">Carbs</div>
                          <div className="text-white font-semibold mt-0.5">{plan.carbsGrams}g</div>
                        </div>
                        <div>
                          <div className="text-zinc-500 font-sans">Fats</div>
                          <div className="text-white font-semibold mt-0.5">{plan.fatsGrams}g</div>
                        </div>
                      </div>

                      <div className="text-xs text-zinc-400">
                        {plan.meals.length} structured meals · {plan.hydrationLiters}L daily water target
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: UPGRADE INQUIRIES */}
          {activeTab === 'inquiries' && (
            <div className="space-y-4">
              {coachingInquiries.length === 0 ? (
                <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-10 text-center text-sm text-zinc-400">
                  No personal coaching applications received yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {coachingInquiries.map((inq) => {
                    const waDigits = inq.whatsapp.replace(/[^0-9]/g, '');
                    return (
                      <article
                        key={inq.id}
                        className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-2 text-xs">
                            <span className="font-semibold text-white text-base font-display">
                              {inq.fullName}
                            </span>
                            <span className="text-zinc-500" aria-hidden="true">·</span>
                            <span className="text-[#C9A45C] capitalize">
                              {inq.selectedPackage.replace('_', ' ')}
                            </span>
                            <span className="text-zinc-500" aria-hidden="true">·</span>
                            <span className={`capitalize font-medium ${statusColor(inq.status)}`}>
                              {inq.status}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400">
                            {inq.email} · WhatsApp: {inq.whatsapp || 'N/A'} · Goal: {inq.primaryGoal}
                          </div>
                          {inq.message && (
                            <p className="text-sm text-zinc-300 pt-1">{inq.message}</p>
                          )}
                          {((inq.preferredDays && inq.preferredDays.length > 0) ||
                            (inq.preferredTimeSlots && inq.preferredTimeSlots.length > 0) ||
                            inq.preferredStartDate ||
                            inq.availabilityNotes) && (
                            <div className="mt-2.5 p-3 rounded-xl bg-[#0B0B0D] border border-white/[0.08] space-y-1.5 text-xs">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#C9A45C]">
                                Preferred Training Availability
                              </div>
                              {inq.preferredDays && inq.preferredDays.length > 0 && (
                                <div className="text-zinc-300">
                                  <span className="text-zinc-500">Days: </span>
                                  {inq.preferredDays.join(', ')}
                                </div>
                              )}
                              {inq.preferredTimeSlots && inq.preferredTimeSlots.length > 0 && (
                                <div className="text-zinc-300">
                                  <span className="text-zinc-500">Time Slots: </span>
                                  {inq.preferredTimeSlots.join(', ')}
                                </div>
                              )}
                              {inq.preferredStartDate && (
                                <div className="text-zinc-300">
                                  <span className="text-zinc-500">Preferred Start Date: </span>
                                  <span className="font-mono">{inq.preferredStartDate}</span>
                                </div>
                              )}
                              {inq.availabilityNotes && (
                                <div className="text-zinc-300">
                                  <span className="text-zinc-500">Scheduling Notes: </span>
                                  {inq.availabilityNotes}
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {waDigits && (() => {
                            const normalizedWa = waDigits.length === 10 ? `91${waDigits}` : waDigits;
                            const refId = `FJ-${inq.id.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(-6)}`;
                            const receiptMsg = [
                              '*FIT JOURNEY — Personal Training Enquiry Confirmed*',
                              `Ref ID: ${refId}`,
                              `Hi ${inq.fullName},`,
                              '',
                              'Thank you for enquiring about 1-on-1 Personal Training with Coach Raj! Here is your confirmation receipt:',
                              `• Goal: ${inq.primaryGoal}`,
                              `• Status: Enquiry Received`,
                              '',
                              'I have reviewed your request — let me know a convenient time to discuss your workout & nutrition plan.',
                              '— Coach Raj Ghosh, FIT JOURNEY',
                            ].join('\n');
                            return (
                              <a
                                href={`https://wa.me/${normalizedWa}?text=${encodeURIComponent(receiptMsg)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => {
                                  if (inq.status === 'pending') {
                                    void updateInquiryStatus(inq.id, 'contacted');
                                  }
                                }}
                                className="min-h-[40px] px-3.5 rounded-xl bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 text-xs font-medium flex items-center gap-1.5 transition-colors"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                                Send WhatsApp Receipt
                              </a>
                            );
                          })()}
                          {inq.status !== 'converted' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await updateInquiryStatus(inq.id, 'converted');
                                await saveManagedClient({
                                  linkedUserId: inq.userId,
                                  fullName: inq.fullName,
                                  email: inq.email,
                                  whatsapp: inq.whatsapp,
                                  goal: inq.primaryGoal,
                                  level: 'intermediate',
                                  subscriptionStatus: 'active',
                                  subscriptionPlan: inq.selectedPackage.replace('_', ' '),
                                  renewalDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
                                  currentWeightKg: 75,
                                  targetWeightKg: 70,
                                  adherencePct: 100,
                                  notes: inq.message || 'Converted from coaching upgrade request.',
                                });
                              }}
                              className="min-h-[40px] px-4 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-xs font-semibold hover:bg-[#D8B774] flex items-center gap-1.5"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Convert to Client
                            </button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* CLIENT CREATE/EDIT MODAL */}
      {clientModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => void handleSaveClient(e)}
            className="w-full sm:max-w-xl bg-[#141418] border border-white/10 rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingClientId ? 'Edit Coaching Client' : 'Create Coaching Client Profile'}
              </h2>
              <button type="button" onClick={() => setClientModalOpen(false)} className="text-zinc-400 hover:text-white p-2">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs text-zinc-300">Full Name</label>
                <input
                  required
                  maxLength={100}
                  value={clientForm.fullName}
                  onChange={(e) => setClientForm({ ...clientForm, fullName: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-300">Email</label>
                <input
                  type="email"
                  required
                  maxLength={150}
                  value={clientForm.email}
                  onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-300">WhatsApp Number</label>
                <input
                  maxLength={30}
                  value={clientForm.whatsapp}
                  onChange={(e) => setClientForm({ ...clientForm, whatsapp: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-300">Coaching Goal</label>
                <input
                  required
                  maxLength={80}
                  value={clientForm.goal}
                  onChange={(e) => setClientForm({ ...clientForm, goal: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-300">Subscription Plan</label>
                <input
                  maxLength={80}
                  value={clientForm.subscriptionPlan}
                  onChange={(e) => setClientForm({ ...clientForm, subscriptionPlan: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-300">Subscription Status</label>
                <select
                  value={clientForm.subscriptionStatus}
                  onChange={(e) =>
                    setClientForm({ ...clientForm, subscriptionStatus: e.target.value as ClientSubscriptionStatus })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                >
                  <option value="active">Active</option>
                  <option value="trial">Trial</option>
                  <option value="paused">Paused</option>
                  <option value="expired">Expired</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-300">Current Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={clientForm.currentWeightKg}
                  onChange={(e) => setClientForm({ ...clientForm, currentWeightKg: parseFloat(e.target.value) || 70 })}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-300">Target Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={clientForm.targetWeightKg}
                  onChange={(e) => setClientForm({ ...clientForm, targetWeightKg: parseFloat(e.target.value) || 70 })}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-300">Renewal Date</label>
                <input
                  type="date"
                  value={clientForm.renewalDate}
                  onChange={(e) => setClientForm({ ...clientForm, renewalDate: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm font-mono text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-zinc-300">Linked Firebase User UID (optional)</label>
                <input
                  maxLength={128}
                  value={clientForm.linkedUserId}
                  onChange={(e) => setClientForm({ ...clientForm, linkedUserId: e.target.value })}
                  placeholder="Optional user UID"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-xs font-mono text-white"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs text-zinc-300">Trainer Notes</label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={clientForm.notes}
                  onChange={(e) => setClientForm({ ...clientForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                />
              </div>
            </div>
            <div className="px-6 py-4 border-t border-white/[0.08] flex justify-end gap-2">
              <button type="button" onClick={() => setClientModalOpen(false)} className="min-h-[44px] px-4 rounded-xl bg-[#1B1B21] text-sm text-zinc-300">
                Cancel
              </button>
              <button type="submit" className="min-h-[44px] px-5 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold">
                Save Client
              </button>
            </div>
          </form>
        </div>
      )}

      {/* WORKOUT PROGRAM BUILDER MODAL */}
      {programModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => void handleSaveProgram(e)}
            className="w-full sm:max-w-3xl bg-[#141418] border border-white/10 rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingProgramId ? 'Edit Assigned Program' : 'Assign Individual Training Program'}
              </h2>
              <button type="button" onClick={() => setProgramModalOpen(false)} className="text-zinc-400 hover:text-white p-2">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Coaching Client</label>
                  <select
                    value={programForm.clientId}
                    onChange={(e) => {
                      const val = e.target.value;
                      const match = clients.find((c) => (c.linkedUserId || c.id) === val);
                      setProgramForm({
                        ...programForm,
                        clientId: val,
                        clientName: match?.fullName || programForm.clientName,
                      });
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.linkedUserId || c.id}>
                        {c.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Plan Cadence</label>
                  <select
                    value={programForm.cadence}
                    onChange={(e) => setProgramForm({ ...programForm, cadence: e.target.value as 'weekly' | 'monthly' })}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  >
                    <option value="weekly">Weekly Training Plan</option>
                    <option value="monthly">Monthly Periodized Plan</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Program Title</label>
                  <input
                    required
                    maxLength={120}
                    value={programForm.title}
                    onChange={(e) => setProgramForm({ ...programForm, title: e.target.value })}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Phase Label</label>
                  <input
                    maxLength={80}
                    value={programForm.phase}
                    onChange={(e) => setProgramForm({ ...programForm, phase: e.target.value })}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  />
                </div>
              </div>

              {/* Days Tabs */}
              <div className="space-y-3 pt-2 border-t border-white/[0.08]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {programForm.days.map((d, idx) => (
                      <button
                        key={`${d.dayName}_${idx}`}
                        type="button"
                        onClick={() => setActiveBuilderDayIdx(idx)}
                        className={`min-h-[38px] px-3 rounded-lg text-xs font-medium whitespace-nowrap ${
                          activeBuilderDayIdx === idx
                            ? 'bg-[#C9A45C] text-[#0B0B0D] font-semibold'
                            : 'bg-[#1B1B21] text-zinc-300'
                        }`}
                      >
                        {d.dayName}
                      </button>
                    ))}
                  </div>
                  {programForm.days.length < 7 && (
                    <button
                      type="button"
                      onClick={addDayToProgram}
                      className="min-h-[38px] px-3 rounded-lg border border-white/10 text-xs text-[#C9A45C] whitespace-nowrap"
                    >
                      + Add Day
                    </button>
                  )}
                </div>

                {programForm.days[activeBuilderDayIdx] && (
                  <div className="p-4 rounded-xl bg-[#0B0B0D] border border-white/[0.08] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={programForm.days[activeBuilderDayIdx].dayName}
                        onChange={(e) =>
                          setProgramForm((prev) => ({
                            ...prev,
                            days: prev.days.map((day, idx) =>
                              idx === activeBuilderDayIdx ? { ...day, dayName: e.target.value as DayOfWeek } : day
                            ),
                          }))
                        }
                        className="min-h-[40px] px-3 rounded-lg bg-[#141418] border border-white/10 text-xs text-white"
                      >
                        {DAYS_OF_WEEK.map((dow) => (
                          <option key={dow} value={dow}>
                            {dow}
                          </option>
                        ))}
                      </select>
                      <input
                        value={programForm.days[activeBuilderDayIdx].focus}
                        onChange={(e) =>
                          setProgramForm((prev) => ({
                            ...prev,
                            days: prev.days.map((day, idx) =>
                              idx === activeBuilderDayIdx ? { ...day, focus: e.target.value } : day
                            ),
                          }))
                        }
                        placeholder="Day focus (e.g. Upper Hypertrophy)"
                        className="min-h-[40px] px-3 rounded-lg bg-[#141418] border border-white/10 text-xs text-white"
                      />
                    </div>

                    {/* Add Exercise Picker */}
                    <div className="flex gap-2">
                      <select
                        value={exToAddId}
                        onChange={(e) => setExToAddId(e.target.value)}
                        className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#141418] border border-white/10 text-xs text-white"
                      >
                        {exercises.map((ex) => (
                          <option key={ex.id} value={ex.id}>
                            {ex.name} ({ex.muscleGroup})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={addExerciseToProgramDay}
                        className="min-h-[40px] px-4 rounded-lg bg-[#C9A45C] text-[#0B0B0D] text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                      >
                        <Dumbbell className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>

                    {/* Day Exercises */}
                    <div className="space-y-2">
                      {programForm.days[activeBuilderDayIdx].exercises.length === 0 ? (
                        <p className="text-xs text-zinc-500">Pick exercises from the library above to populate this day.</p>
                      ) : (
                        programForm.days[activeBuilderDayIdx].exercises.map((item, exIdx) => (
                          <div
                            key={`${item.exerciseId}_${exIdx}`}
                            className="p-3 rounded-lg bg-[#141418] border border-white/[0.06] grid grid-cols-12 gap-2 items-center"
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
                                updateProgramExerciseField(activeBuilderDayIdx, exIdx, 'sets', parseInt(e.target.value, 10) || 3)
                              }
                              aria-label="Sets"
                              className="col-span-3 sm:col-span-2 min-h-[36px] px-2 rounded bg-[#0B0B0D] border border-white/10 text-xs font-mono text-white"
                            />
                            <input
                              value={item.reps}
                              onChange={(e) =>
                                updateProgramExerciseField(activeBuilderDayIdx, exIdx, 'reps', e.target.value)
                              }
                              aria-label="Reps"
                              className="col-span-4 sm:col-span-2 min-h-[36px] px-2 rounded bg-[#0B0B0D] border border-white/10 text-xs font-mono text-white"
                            />
                            <input
                              type="number"
                              value={item.restSeconds}
                              onChange={(e) =>
                                updateProgramExerciseField(activeBuilderDayIdx, exIdx, 'restSeconds', parseInt(e.target.value, 10) || 60)
                              }
                              aria-label="Rest seconds"
                              className="col-span-3 sm:col-span-2 min-h-[36px] px-2 rounded bg-[#0B0B0D] border border-white/10 text-xs font-mono text-white"
                            />
                            <div className="col-span-2 flex justify-end">
                              <button
                                type="button"
                                onClick={() => removeExerciseFromProgramDay(activeBuilderDayIdx, exIdx)}
                                className="p-1.5 text-zinc-500 hover:text-rose-400"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-white/[0.08] flex justify-end gap-2">
              <button type="button" onClick={() => setProgramModalOpen(false)} className="min-h-[44px] px-4 rounded-xl bg-[#1B1B21] text-sm text-zinc-300">
                Cancel
              </button>
              <button type="submit" className="min-h-[44px] px-5 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold">
                Save &amp; Assign Program
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DIET PLAN BUILDER MODAL */}
      {dietModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={(e) => void handleSaveDiet(e)}
            className="w-full sm:max-w-2xl bg-[#141418] border border-white/10 rounded-t-3xl sm:rounded-2xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08]">
              <h2 className="font-display text-lg font-semibold text-white">
                {editingDietId ? 'Edit Assigned Diet Plan' : 'Assign Personal Diet Plan'}
              </h2>
              <button type="button" onClick={() => setDietModalOpen(false)} className="text-zinc-400 hover:text-white p-2">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Client</label>
                  <select
                    value={dietForm.clientId}
                    onChange={(e) => setDietForm({ ...dietForm, clientId: e.target.value })}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.linkedUserId || c.id}>
                        {c.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-300">Diet Plan Title</label>
                  <input
                    required
                    maxLength={120}
                    value={dietForm.title}
                    onChange={(e) => setDietForm({ ...dietForm, title: e.target.value })}
                    className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">Calories</label>
                  <input
                    type="number"
                    value={dietForm.dailyCalories}
                    onChange={(e) => setDietForm({ ...dietForm, dailyCalories: parseInt(e.target.value, 10) || 2000 })}
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs font-mono text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">Protein (g)</label>
                  <input
                    type="number"
                    value={dietForm.proteinGrams}
                    onChange={(e) => setDietForm({ ...dietForm, proteinGrams: parseInt(e.target.value, 10) || 150 })}
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs font-mono text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">Carbs (g)</label>
                  <input
                    type="number"
                    value={dietForm.carbsGrams}
                    onChange={(e) => setDietForm({ ...dietForm, carbsGrams: parseInt(e.target.value, 10) || 200 })}
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs font-mono text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">Fats (g)</label>
                  <input
                    type="number"
                    value={dietForm.fatsGrams}
                    onChange={(e) => setDietForm({ ...dietForm, fatsGrams: parseInt(e.target.value, 10) || 60 })}
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs font-mono text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-zinc-400">Water (L)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={dietForm.hydrationLiters}
                    onChange={(e) => setDietForm({ ...dietForm, hydrationLiters: parseFloat(e.target.value) || 3 })}
                    className="w-full min-h-[40px] px-3 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs font-mono text-white"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-zinc-300">Daily Meals</label>
                  <button
                    type="button"
                    onClick={() =>
                      setDietForm((prev) => ({
                        ...prev,
                        meals: [
                          ...prev.meals,
                          {
                            mealName: `Meal ${prev.meals.length + 1}`,
                            timing: '04:00 PM',
                            foods: 'Protein shake & fruit',
                            calories: 350,
                            proteinGrams: 30,
                          },
                        ],
                      }))
                    }
                    className="text-xs text-[#C9A45C]"
                  >
                    + Add Meal
                  </button>
                </div>
                {dietForm.meals.map((meal, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-[#0B0B0D] border border-white/[0.08] space-y-2">
                    <div className="grid grid-cols-12 gap-2">
                      <input
                        value={meal.mealName}
                        onChange={(e) =>
                          setDietForm((prev) => ({
                            ...prev,
                            meals: prev.meals.map((m, i) => (i === idx ? { ...m, mealName: e.target.value } : m)),
                          }))
                        }
                        className="col-span-5 min-h-[36px] px-2.5 rounded-lg bg-[#141418] border border-white/10 text-xs text-white"
                      />
                      <input
                        value={meal.timing}
                        onChange={(e) =>
                          setDietForm((prev) => ({
                            ...prev,
                            meals: prev.meals.map((m, i) => (i === idx ? { ...m, timing: e.target.value } : m)),
                          }))
                        }
                        className="col-span-3 min-h-[36px] px-2.5 rounded-lg bg-[#141418] border border-white/10 text-xs font-mono text-white"
                      />
                      <input
                        type="number"
                        value={meal.calories}
                        onChange={(e) =>
                          setDietForm((prev) => ({
                            ...prev,
                            meals: prev.meals.map((m, i) =>
                              i === idx ? { ...m, calories: parseInt(e.target.value, 10) || 0 } : m
                            ),
                          }))
                        }
                        placeholder="kcal"
                        className="col-span-2 min-h-[36px] px-2 rounded-lg bg-[#141418] border border-white/10 text-xs font-mono text-white"
                      />
                      <div className="col-span-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setDietForm((prev) => ({
                              ...prev,
                              meals: prev.meals.filter((_, i) => i !== idx),
                            }))
                          }
                          className="p-1.5 text-zinc-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <input
                      value={meal.foods}
                      onChange={(e) =>
                        setDietForm((prev) => ({
                          ...prev,
                          meals: prev.meals.map((m, i) => (i === idx ? { ...m, foods: e.target.value } : m)),
                        }))
                      }
                      placeholder="Foods & portions..."
                      className="w-full min-h-[36px] px-2.5 rounded-lg bg-[#141418] border border-white/10 text-xs text-zinc-200"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <label className="text-xs text-zinc-300">Nutrition Coaching Notes</label>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={dietForm.notes}
                  onChange={(e) => setDietForm({ ...dietForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-white/[0.08] flex justify-end gap-2">
              <button type="button" onClick={() => setDietModalOpen(false)} className="min-h-[44px] px-4 rounded-xl bg-[#1B1B21] text-sm text-zinc-300">
                Cancel
              </button>
              <button type="submit" className="min-h-[44px] px-5 rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-sm font-semibold">
                Save Diet Plan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
