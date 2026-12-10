import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

const DEFAULT_NATIVE_API_ORIGIN = 'https://fit-journey.ai.studio';
const NATIVE_AUTH_STATE_KEY = 'fitjourney_native_auth_state';
const NATIVE_AUTH_STATE_TTL_MS = 10 * 60 * 1000;

export const NATIVE_AUTH_CALLBACK_PREFIX = 'com.fitjourney.app://auth-callback';

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export function getNativeWebOrigin(): string {
  return (import.meta.env.VITE_API_BASE_URL || DEFAULT_NATIVE_API_ORIGIN).replace(/\/+$/, '');
}

export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!Capacitor.isNativePlatform()) {
    return normalizedPath;
  }
  return `${getNativeWebOrigin()}${normalizedPath}`;
}

export async function initNativeChrome(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#0B0B0D' });
  } catch {
    // StatusBar plugin unavailable on this platform
  }

  try {
    await SplashScreen.hide();
  } catch {
    // SplashScreen plugin unavailable on this platform
  }
}

function generateNonce(): string {
  try {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }
}

export async function startNativeGoogleAuth(): Promise<void> {
  const state = generateNonce();
  try {
    localStorage.setItem(
      NATIVE_AUTH_STATE_KEY,
      JSON.stringify({ state, createdAt: Date.now() })
    );
  } catch {
    // Continue even if storage is unavailable
  }

  const authBridgeUrl = `${getNativeWebOrigin()}/?native_auth=1&state=${encodeURIComponent(state)}`;
  await Browser.open({
    url: authBridgeUrl,
    toolbarColor: '#0B0B0D',
  });
}

export interface NativeAuthCallbackResult {
  handled: boolean;
  idToken?: string | null;
  accessToken?: string | null;
  error?: string | null;
}

export async function consumeNativeAuthCallbackUrl(rawUrl: string): Promise<NativeAuthCallbackResult> {
  if (!rawUrl || !rawUrl.startsWith(NATIVE_AUTH_CALLBACK_PREFIX)) {
    return { handled: false };
  }

  try {
    await Browser.close();
  } catch {
    // Custom tab may already be closed
  }

  const hashIndex = rawUrl.indexOf('#');
  const queryIndex = rawUrl.indexOf('?');
  const paramString =
    hashIndex >= 0
      ? rawUrl.slice(hashIndex + 1)
      : queryIndex >= 0
      ? rawUrl.slice(queryIndex + 1)
      : '';

  const params = new URLSearchParams(paramString);
  const returnedState = params.get('state') || '';
  const error = params.get('error');
  const idToken = params.get('id_token');
  const accessToken = params.get('access_token');

  // Verify CSRF state nonce if one was stored
  try {
    const rawStored = localStorage.getItem(NATIVE_AUTH_STATE_KEY);
    localStorage.removeItem(NATIVE_AUTH_STATE_KEY);
    if (rawStored) {
      const parsed = JSON.parse(rawStored) as { state?: string; createdAt?: number };
      const expired = !parsed.createdAt || Date.now() - parsed.createdAt > NATIVE_AUTH_STATE_TTL_MS;
      if (expired || (parsed.state && returnedState !== parsed.state)) {
        return {
          handled: true,
          error: 'Sign-in session expired or did not match. Please tap Continue with Google again.',
        };
      }
    }
  } catch {
    // Proceed if localStorage is restricted
  }

  if (error) {
    return { handled: true, error };
  }

  if (!idToken && !accessToken) {
    return {
      handled: true,
      error: 'Google sign-in did not return a valid session token. Please try again.',
    };
  }

  return {
    handled: true,
    idToken,
    accessToken,
  };
}

export async function openExternalUrl(rawUrl: string): Promise<void> {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return;
  }

  const allowedProtocols = ['https:', 'http:', 'mailto:', 'tel:'];
  if (!allowedProtocols.includes(parsed.protocol)) {
    return;
  }

  // Let WhatsApp, mailto, and tel links resolve directly to native Android apps
  const isWhatsApp =
    parsed.hostname === 'wa.me' ||
    parsed.hostname === 'api.whatsapp.com' ||
    parsed.hostname.endsWith('.whatsapp.com');

  if (!Capacitor.isNativePlatform() || isWhatsApp || parsed.protocol === 'mailto:' || parsed.protocol === 'tel:') {
    window.location.href = parsed.toString();
    return;
  }

  try {
    await Browser.open({
      url: parsed.toString(),
      toolbarColor: '#0B0B0D',
    });
  } catch {
    window.location.href = parsed.toString();
  }
}
