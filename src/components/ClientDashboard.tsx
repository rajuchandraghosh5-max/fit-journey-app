import React, { useMemo, useState } from 'react';
import {
  Droplets,
  ExternalLink,
  MessageCircle,
  Play,
  Utensils,
  Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TRAINER_WHATSAPP_NUMBER } from '../firebase';

export function ClientDashboard({ section }: { section: 'training' | 'diet' }) {
  const { profile, coachingPrograms, dietPlans, workoutLogs, setActiveSession } = useApp();

  const myUid = profile?.uid || '';

  const myPrograms = useMemo(
    () => coachingPrograms.filter((p) => p.clientId === myUid),
    [coachingPrograms, myUid]
  );

  const activeProgram = myPrograms.find((p) => p.status === 'active') || myPrograms[0] || null;
  const myDiet = useMemo(
    () => dietPlans.find((d) => d.clientId === myUid) || null,
    [dietPlans, myUid]
  );

  const myLogs = useMemo(
    () => workoutLogs.filter((l) => l.userId === myUid),
    [workoutLogs, myUid]
  );

  const [selectedDayIdx, setSelectedDayIdx] = useState(0);

  const selectedDay = activeProgram?.days[selectedDayIdx] || activeProgram?.days[0] || null;

  const whatsappHref = `https://wa.me/${TRAINER_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Hi Coach Raj, checking in from FIT JOURNEY (${profile?.displayName || 'Coaching Client'}).`
  )}`;

  if (section === 'diet') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">
              Assigned Diet Plan
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Personalized daily nutrition targets and meal timing curated exclusively for you.
            </p>
          </div>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm font-medium hover:bg-emerald-500/25 flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            Message Coach on WhatsApp
          </a>
        </div>

        {!myDiet ? (
          <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-10 text-center space-y-3">
            <Utensils className="w-8 h-8 text-[#C9A45C] mx-auto" />
            <p className="text-base font-medium text-white">Your custom diet plan is being finalized.</p>
            <p className="text-sm text-zinc-400">
              Reach out to Coach Raj on WhatsApp if you have dietary swaps or travel updates.
            </p>
          </div>
        ) : (
          <>
            <section className="bg-[#141418] border border-white/[0.08] rounded-2xl p-6 space-y-5">
              <div>
                <div className="text-xs font-medium text-[#C9A45C]">Coach-Assigned Nutrition Protocol</div>
                <h2 className="font-display text-xl font-semibold text-white mt-1">{myDiet.title}</h2>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="bg-[#0B0B0D] border border-white/[0.06] rounded-xl p-4">
                  <div className="text-xs text-zinc-400">Daily Target</div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-white mt-1">
                    {myDiet.dailyCalories} kcal
                  </div>
                </div>
                <div className="bg-[#0B0B0D] border border-white/[0.06] rounded-xl p-4">
                  <div className="text-xs text-zinc-400">Protein</div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-[#C9A45C] mt-1">
                    {myDiet.proteinGrams}g
                  </div>
                </div>
                <div className="bg-[#0B0B0D] border border-white/[0.06] rounded-xl p-4">
                  <div className="text-xs text-zinc-400">Carbohydrates</div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-white mt-1">
                    {myDiet.carbsGrams}g
                  </div>
                </div>
                <div className="bg-[#0B0B0D] border border-white/[0.06] rounded-xl p-4">
                  <div className="text-xs text-zinc-400">Healthy Fats</div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-white mt-1">
                    {myDiet.fatsGrams}g
                  </div>
                </div>
                <div className="bg-[#0B0B0D] border border-white/[0.06] rounded-xl p-4 col-span-2 sm:col-span-1">
                  <div className="text-xs text-zinc-400 flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5 text-[#C9A45C]" />
                    Hydration
                  </div>
                  <div className="font-mono text-xl font-semibold tabular-nums text-white mt-1">
                    {myDiet.hydrationLiters} L
                  </div>
                </div>
              </div>

              {myDiet.notes && (
                <p className="text-sm text-zinc-300 pt-2 border-t border-white/[0.06] leading-relaxed">
                  {myDiet.notes}
                </p>
              )}
            </section>

            <section className="space-y-3">
              <h3 className="font-display text-lg font-semibold text-white">Daily Meal Schedule</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {myDiet.meals.map((meal, idx) => (
                  <article
                    key={`${meal.mealName}_${idx}`}
                    className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-display text-base font-semibold text-white">{meal.mealName}</h4>
                      <span className="font-mono text-xs text-[#C9A45C] tabular-nums">{meal.timing}</span>
                    </div>
                    <p className="text-sm text-zinc-300 leading-relaxed">{meal.foods}</p>
                    <div className="pt-2 border-t border-white/[0.06] flex items-center gap-3 font-mono text-xs tabular-nums text-zinc-400">
                      <span>{meal.calories} kcal</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-zinc-200">{meal.proteinGrams}g protein</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-medium text-[#C9A45C]">
            Personal Coaching Portal · {profile?.subscriptionPlan || 'Active Client'}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1">
            Welcome back, {profile?.displayName}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Your private trainer-assigned weekly schedule, video form cues, and check-in support.
          </p>
        </div>

        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[44px] px-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-sm font-medium hover:bg-emerald-500/25 flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          <MessageCircle className="w-4 h-4" />
          WhatsApp Coach Raj
        </a>
      </div>

      {/* Quick KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Active Phase</div>
          <div className="text-sm font-semibold text-white mt-1 truncate">
            {activeProgram?.title || 'Pending Assignment'}
          </div>
        </div>
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Training Days</div>
          <div className="font-mono text-xl font-semibold tabular-nums text-[#C9A45C] mt-1">
            {activeProgram?.days.length || 0} / week
          </div>
        </div>
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Sessions Completed</div>
          <div className="font-mono text-xl font-semibold tabular-nums text-white mt-1">
            {myLogs.length}
          </div>
        </div>
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-4">
          <div className="text-xs text-zinc-400">Daily Calorie Target</div>
          <div className="font-mono text-xl font-semibold tabular-nums text-white mt-1">
            {myDiet ? `${myDiet.dailyCalories} kcal` : '—'}
          </div>
        </div>
      </div>

      {/* Assigned Program Schedule */}
      {!activeProgram ? (
        <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-10 text-center space-y-3">
          <p className="text-base font-medium text-white">No active coaching program assigned yet.</p>
          <p className="text-sm text-zinc-400">
            Coach Raj will assign your personalized weekly split here shortly.
          </p>
        </div>
      ) : (
        <section className="space-y-4">
          <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="text-xs text-[#C9A45C] font-medium">
                  {activeProgram.cadence === 'monthly' ? 'Monthly Coaching Plan' : 'Weekly Coaching Plan'} ·{' '}
                  {activeProgram.phase}
                </div>
                <h2 className="font-display text-xl font-semibold text-white mt-1">
                  {activeProgram.title}
                </h2>
                {activeProgram.notes && (
                  <p className="text-xs text-zinc-400 mt-1.5 max-w-2xl leading-relaxed">
                    {activeProgram.notes}
                  </p>
                )}
              </div>

              {selectedDay && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveSession({
                      title: `${selectedDay.dayName} — ${selectedDay.focus}`,
                      source: 'coaching',
                      focus: selectedDay.focus,
                      exercises: selectedDay.exercises,
                    })
                  }
                  className="min-h-[48px] px-6 rounded-xl bg-[#C9A45C] text-[#0B0B0D] font-semibold text-sm hover:bg-[#D8B774] flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Start {selectedDay.dayName} Workout
                </button>
              )}
            </div>

            {/* Day Selector Buttons */}
            <div className="flex items-center gap-2 overflow-x-auto pt-2 pb-1">
              {activeProgram.days.map((day, idx) => (
                <button
                  key={`${day.dayName}_${idx}`}
                  type="button"
                  onClick={() => setSelectedDayIdx(idx)}
                  className={`min-h-[44px] px-4 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    selectedDayIdx === idx
                      ? 'bg-white text-[#0B0B0D] font-semibold'
                      : 'bg-[#1B1B21] text-zinc-300 hover:bg-[#25252E]'
                  }`}
                >
                  {day.dayName}
                </button>
              ))}
            </div>
          </div>

          {/* Selected Day Exercise Breakdown */}
          {selectedDay && (
            <div className="bg-[#141418] border border-white/[0.08] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-base font-semibold text-white">
                    {selectedDay.dayName} — {selectedDay.focus}
                  </h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {selectedDay.exercises.length} prescribed exercises with tempo and rest guidance
                  </p>
                </div>
              </div>

              <div className="divide-y divide-white/[0.06]">
                {selectedDay.exercises.map((item, idx) => (
                  <div
                    key={`${item.exerciseId}_${idx}`}
                    className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs text-[#C9A45C] tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <h4 className="font-display text-base font-semibold text-white">
                          {item.name}
                        </h4>
                      </div>
                      <div className="text-xs text-zinc-400 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span>{item.muscleGroup}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-zinc-200 tabular-nums">
                          {item.sets} sets × {item.reps} reps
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
                        <p className="text-xs text-zinc-300 pt-0.5">Coach cue: {item.notes}</p>
                      )}
                    </div>

                    {item.videoUrl && (
                      <a
                        href={item.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[42px] px-4 rounded-xl bg-[#1B1B21] border border-white/10 hover:border-[#C9A45C]/50 text-xs font-medium text-white flex items-center justify-center gap-2 self-start sm:self-center shrink-0 whitespace-nowrap"
                      >
                        <Video className="w-4 h-4 text-[#C9A45C]" />
                        Watch Demo
                        <ExternalLink className="w-3.5 h-3.5 text-zinc-400" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
