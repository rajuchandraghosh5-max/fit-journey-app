import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

const DEFAULT_NATIVE_API_ORIGIN = 'https://fit-journey.ai.studio';

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!Capacitor.isNativePlatform()) {
    return normalizedPath;
  }
  const base = (import.meta.env.VITE_API_BASE_URL || DEFAULT_NATIVE_API_ORIGIN).replace(/\/+$/, '');
  return `${base}${normalizedPath}`;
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
