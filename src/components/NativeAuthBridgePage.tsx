import React, { useMemo, useState } from 'react';
import { GoogleAuthProvider } from 'firebase/auth';
import { CheckCircle2, ExternalLink, Loader2, ShieldCheck } from 'lucide-react';
import { signInWithGoogle } from '../firebase';
import { NATIVE_AUTH_CALLBACK_PREFIX } from '../utils/nativeBridge';

interface TokenResponseShape {
  _tokenResponse?: {
    oauthIdToken?: string;
    oauthAccessToken?: string;
  };
}

export function NativeAuthBridgePage() {
  const state = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('state') || '';
    } catch {
      return '';
    }
  }, []);

  const [status, setStatus] = useState<'idle' | 'signing_in' | 'redirecting' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [returnDeepLink, setReturnDeepLink] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setStatus('signing_in');
    setErrorMessage(null);
    try {
      const result = await signInWithGoogle();
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const tokenResponse = (result as unknown as TokenResponseShape)?._tokenResponse;

      const idToken = credential?.idToken || tokenResponse?.oauthIdToken || '';
      const accessToken = credential?.accessToken || tokenResponse?.oauthAccessToken || '';

      if (!idToken && !accessToken) {
        setStatus('error');
        setErrorMessage('Google sign-in succeeded but did not provide a mobile session token. Please try again.');
        return;
      }

      const hash = new URLSearchParams();
      if (idToken) hash.set('id_token', idToken);
      if (accessToken) hash.set('access_token', accessToken);
      if (state) hash.set('state', state);

      const deepLink = `${NATIVE_AUTH_CALLBACK_PREFIX}#${hash.toString()}`;
      setReturnDeepLink(deepLink);
      setStatus('redirecting');

      // Hand credentials straight back to the native Fit Journey Android app
      window.location.href = deepLink;
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const rawMsg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setStatus('error');
      if (code === 'auth/popup-closed-by-user') {
        setErrorMessage('Sign-in was cancelled. Tap Continue with Google to try again.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMessage('Popup was blocked by your browser. Tap Continue with Google again and allow the popup.');
      } else {
        setErrorMessage(rawMsg);
      }
    }
  };

  const cancelLink = useMemo(() => {
    const hash = new URLSearchParams();
    hash.set('error', 'Sign-in was cancelled.');
    if (state) hash.set('state', state);
    return `${NATIVE_AUTH_CALLBACK_PREFIX}#${hash.toString()}`;
  }, [state]);

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-white flex items-center justify-center p-5">
      <div className="w-full max-w-md bg-[#141418] border border-white/10 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#C9A45C]/15 border border-[#C9A45C]/30 text-[#C9A45C] mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="font-display text-xl font-bold tracking-[0.12em] text-white pt-1">
            FIT JOURNEY
          </div>
          <h1 className="font-display text-lg font-semibold text-white">
            Secure Android App Sign-In
          </h1>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Sign in with your Google account below and you will be returned straight to the Fit Journey Android app.
          </p>
        </div>

        {status === 'redirecting' && returnDeepLink ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs text-emerald-100 leading-relaxed">
                Google sign-in verified! Returning you to the Fit Journey app now. If it does not open automatically, tap the button below.
              </div>
            </div>
            <a
              href={returnDeepLink}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#C9A45C] text-[#0B0B0D] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#D8B774] transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              Open Fit Journey App
            </a>
          </div>
        ) : (
          <div className="space-y-4">
            {errorMessage && (
              <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-xs text-red-200 leading-relaxed">
                {errorMessage}
              </div>
            )}

            <button
              type="button"
              disabled={status === 'signing_in'}
              onClick={() => void handleGoogleSignIn()}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#C9A45C] text-[#0B0B0D] font-semibold text-sm flex items-center justify-center gap-3 hover:bg-[#D8B774] disabled:opacity-60 transition-colors"
            >
              {status === 'signing_in' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Connecting to Google...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.46-1.69 4.27-5.27 4.27-3.17 0-5.76-2.63-5.76-5.85s2.59-5.85 5.76-5.85c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.78 4.13 14.68 3.2 12.17 3.2 7.21 3.2 3.2 7.21 3.2 12.17s4.01 8.97 8.97 8.97c5.18 0 8.62-3.64 8.62-8.77 0-.59-.06-1.04-.14-1.27z"
                    />
                  </svg>
                  Continue with Google
                </>
              )}
            </button>

            <a
              href={cancelLink}
              className="block w-full text-center text-xs text-zinc-400 hover:text-zinc-200 py-2 transition-colors"
            >
              Cancel and return to app
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
