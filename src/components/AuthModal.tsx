import React from 'react';
import { X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isNativePlatform } from '../utils/nativeBridge';

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, loginWithGoogle, authError } = useApp();

  if (!authModalOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in to FIT JOURNEY"
    >
      <div className="w-full sm:max-w-md bg-[#141418] border border-white/10 rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/[0.08]">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">Sign in to FIT JOURNEY</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Log in or create your account securely with Google
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
            aria-label="Close sign in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {authError && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-xs text-red-200 leading-relaxed">
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={() => void loginWithGoogle()}
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#C9A45C] text-[#0B0B0D] font-semibold text-sm flex items-center justify-center gap-3 hover:bg-[#D8B774] transition-colors whitespace-nowrap"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.46-1.69 4.27-5.27 4.27-3.17 0-5.76-2.63-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.78 4.13 14.68 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.17s4.01 8.97 8.97 8.97c5.18 0 8.62-3.64 8.62-8.77 0-.59-.06-1.04-.14-1.27z"
              />
            </svg>
            Continue with Google
          </button>
          <p className="text-xs text-zinc-400 leading-relaxed text-center">
            {isNativePlatform()
              ? 'Google sign-in opens safely in your device browser and returns you straight to Fit Journey.'
              : 'Your account automatically opens your assigned dashboard after sign-in.'}
          </p>
        </div>
      </div>
    </div>
  );
}
