import React, { useState } from 'react';
import { AlertCircle, MessageCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { STUDIO_IMAGES } from '../data/seedData';
import { FIREBASE_AUTH_SETTINGS_URL, TRAINER_WHATSAPP_NUMBER } from '../firebase';
import {
  EQUIPMENT_LABELS,
  EquipmentSetup,
  FitnessGoal,
  FitnessLevel,
  GOAL_LABELS,
} from '../types';

export const SIGNUP_PREFS_STORAGE_KEY = 'fitjourney_signup_prefs';

export function LandingPage() {
  const { loginWithGoogle, authError, clearAuthError } = useApp();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [goal, setGoal] = useState<FitnessGoal>('fat_loss');
  const [level, setLevel] = useState<FitnessLevel>('beginner');
  const [equipmentSetup, setEquipmentSetup] = useState<EquipmentSetup>('full_gym');
  const [submitting, setSubmitting] = useState(false);

  const whatsappHref = `https://wa.me/${TRAINER_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    'Hi Coach Raj, I would like to know more about FIT JOURNEY Personal Coaching.'
  )}`;

  const handleContinueGoogle = async () => {
    clearAuthError();
    setSubmitting(true);
    try {
      if (mode === 'signup') {
        try {
          window.sessionStorage.setItem(
            SIGNUP_PREFS_STORAGE_KEY,
            JSON.stringify({ goal, level, equipmentSetup })
          );
        } catch {
          // Storage optional
        }
      } else {
        try {
          window.sessionStorage.removeItem(SIGNUP_PREFS_STORAGE_KEY);
        } catch {
          // Storage optional
        }
      }
      await loginWithGoogle();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F5] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Column: Studio Atmosphere (Desktop) */}
      <div className="hidden lg:flex lg:col-span-6 relative bg-[#141418] border-r border-white/[0.08] overflow-hidden flex-col justify-between p-12">
        <img
          src={STUDIO_IMAGES.heroStudio}
          alt="FIT JOURNEY private training studio"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0D] via-[#0B0B0D]/55 to-[#0B0B0D]/40" />

        <div className="relative z-10">
          <span className="font-display text-xl font-bold tracking-[0.12em] text-white">
            FIT JOURNEY
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <p className="text-xs font-medium text-[#C9A45C]">
            Personal Coaching · Self-Service Training
          </p>
          <h1 className="font-display text-4xl font-semibold text-white leading-[1.12] [text-wrap:balance]">
            Structured training, clear nutrition, and measurable progress.
          </h1>
          <p className="text-sm text-zinc-300 leading-relaxed">
            Access your personalized workout split, video demonstrations, rest timer, and body check-in charts from any device.
          </p>
        </div>

        <div className="relative z-10 text-xs text-zinc-400">
          © {new Date().getFullYear()} FIT JOURNEY
        </div>
      </div>

      {/* Right Column: Clean Mobile-First Login / Sign Up Gate */}
      <div className="lg:col-span-6 flex flex-col justify-between min-h-screen px-5 py-8 sm:px-10 lg:px-14">
        {/* Mobile Brand Header */}
        <header className="flex items-center justify-between lg:justify-end">
          <span className="lg:hidden font-display text-lg font-bold tracking-[0.12em] text-white">
            FIT JOURNEY
          </span>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[40px] px-3.5 rounded-xl bg-[#141418] border border-white/[0.08] text-xs font-medium text-zinc-300 hover:text-white hover:border-[#C9A45C]/50 flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5 text-[#C9A45C]" />
            WhatsApp Support
          </a>
        </header>

        {/* Centered Auth Card */}
        <main className="w-full max-w-md mx-auto my-auto py-8 space-y-6">
          <div className="space-y-2 text-center sm:text-left">
            <h2 className="font-display text-3xl font-semibold text-white">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {mode === 'login'
                ? 'Log in to access your assigned coaching plan, workouts, and progress.'
                : 'Sign up free to build your custom workout split or apply for 1-on-1 coaching.'}
            </p>
          </div>

          {/* Log In / Sign Up Segmented Switcher */}
          <div
            className="grid grid-cols-2 p-1 rounded-xl bg-[#141418] border border-white/[0.08]"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                clearAuthError();
                setMode('login');
              }}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'bg-[#C9A45C] text-[#0B0B0D]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Log In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                clearAuthError();
                setMode('signup');
              }}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                mode === 'signup'
                  ? 'bg-[#C9A45C] text-[#0B0B0D]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Auth Panel */}
          <div className="bg-[#141418] border border-white/[0.08] rounded-2xl p-6 space-y-5">
            {mode === 'signup' && (
              <div className="space-y-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="signup-goal" className="text-xs font-medium text-zinc-300">
                    Primary Fitness Goal
                  </label>
                  <select
                    id="signup-goal"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value as FitnessGoal)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C]"
                  >
                    {(Object.keys(GOAL_LABELS) as FitnessGoal[]).map((k) => (
                      <option key={k} value={k}>
                        {GOAL_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="signup-level" className="text-xs font-medium text-zinc-300">
                      Experience Level
                    </label>
                    <select
                      id="signup-level"
                      value={level}
                      onChange={(e) => setLevel(e.target.value as FitnessLevel)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C]"
                    >
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="signup-equipment" className="text-xs font-medium text-zinc-300">
                      Equipment Setup
                    </label>
                    <select
                      id="signup-equipment"
                      value={equipmentSetup}
                      onChange={(e) => setEquipmentSetup(e.target.value as EquipmentSetup)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-[#0B0B0D] border border-white/10 text-sm text-white focus:outline-none focus:border-[#C9A45C]"
                    >
                      {(Object.keys(EQUIPMENT_LABELS) as EquipmentSetup[]).map((k) => (
                        <option key={k} value={k}>
                          {EQUIPMENT_LABELS[k]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 space-y-2 leading-relaxed"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
                {authError.includes('Authorized domains') && (
                  <a
                    href={FIREBASE_AUTH_SETTINGS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-[#C9A45C] underline hover:text-[#D8B774] pl-6"
                  >
                    Open Firebase Authorized Domains Settings →
                  </a>
                )}
              </div>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleContinueGoogle()}
              className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-[#C9A45C] text-[#0B0B0D] font-semibold text-sm flex items-center justify-center gap-3 hover:bg-[#D8B774] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.46-1.69 4.27-5.27 4.27-3.17 0-5.76-2.63-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.78 4.13 14.68 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.17s4.01 8.97 8.97 8.97c5.18 0 8.62-3.64 8.62-8.77 0-.59-.06-1.04-.14-1.27z"
                />
              </svg>
              {submitting
                ? 'Connecting...'
                : mode === 'login'
                ? 'Log In with Google'
                : 'Sign Up with Google'}
            </button>

            <p className="text-xs text-zinc-400 text-center leading-relaxed">
              {mode === 'login'
                ? 'Your account automatically opens your Client Portal, Free Self-Service Hub, or Trainer Dashboard.'
                : 'Free accounts get instant access to Self-Service Mode and can upgrade to 1-on-1 Coaching anytime.'}
            </p>
          </div>

          {/* Toggle Helper Link */}
          <p className="text-center text-xs text-zinc-400">
            {mode === 'login' ? (
              <>
                New to FIT JOURNEY?{' '}
                <button
                  type="button"
                  onClick={() => {
                    clearAuthError();
                    setMode('signup');
                  }}
                  className="text-[#C9A45C] font-medium hover:text-[#D8B774]"
                >
                  Create a free account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    clearAuthError();
                    setMode('login');
                  }}
                  className="text-[#C9A45C] font-medium hover:text-[#D8B774]"
                >
                  Log in
                </button>
              </>
            )}
          </p>
        </main>

        {/* Quiet Mobile Footer */}
        <footer className="text-center text-xs text-zinc-500 lg:hidden">
          © {new Date().getFullYear()} FIT JOURNEY
        </footer>
      </div>
    </div>
  );
}
