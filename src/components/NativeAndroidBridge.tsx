import React, { useEffect, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Network } from '@capacitor/network';
import { WifiOff, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { initNativeChrome, isNativePlatform, openExternalUrl } from '../utils/nativeBridge';

export function NativeAndroidBridge() {
  const {
    authReady,
    activeSession,
    setActiveSession,
    authModalOpen,
    setAuthModalOpen,
    showToast,
  } = useApp();

  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const lastBackPressRef = useRef<number>(0);

  // Configure native status bar and hide splash screen once auth bootstrap finishes
  useEffect(() => {
    if (!authReady) return;
    void initNativeChrome();
  }, [authReady]);

  // Real-time connectivity monitoring (Capacitor Network plugin + browser fallback)
  useEffect(() => {
    let mounted = true;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    let removeCapListener: (() => void) | null = null;
    void (async () => {
      try {
        const status = await Network.getStatus();
        if (mounted) {
          setIsOffline(!status.connected);
        }
        const listener = await Network.addListener('networkStatusChange', (nextStatus) => {
          if (mounted) {
            setIsOffline(!nextStatus.connected);
          }
        });
        removeCapListener = () => {
          void listener.remove();
        };
      } catch {
        // Browser online/offline listeners remain active
      }
    })();

    return () => {
      mounted = false;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (removeCapListener) removeCapListener();
    };
  }, []);

  // Android hardware back button navigation (close modals -> return to primary tab -> double-tap to exit)
  useEffect(() => {
    if (!isNativePlatform()) return;

    let removeListener: (() => void) | null = null;
    void (async () => {
      try {
        const handle = await CapApp.addListener('backButton', ({ canGoBack }) => {
          if (activeSession) {
            setActiveSession(null);
            return;
          }
          if (authModalOpen) {
            setAuthModalOpen(false);
            return;
          }

          const backEvent = new CustomEvent('fitjourney:back', { cancelable: true });
          const notHandled = window.dispatchEvent(backEvent);
          if (!notHandled) {
            return;
          }

          if (canGoBack && window.history.length > 1) {
            window.history.back();
            return;
          }

          const now = Date.now();
          if (now - lastBackPressRef.current < 2200) {
            void CapApp.exitApp();
          } else {
            lastBackPressRef.current = now;
            showToast('Press back again to exit Fit Journey');
          }
        });
        removeListener = () => {
          void handle.remove();
        };
      } catch {
        // Ignore outside native Capacitor shell
      }
    })();

    return () => {
      if (removeListener) removeListener();
    };
  }, [activeSession, authModalOpen, setActiveSession, setAuthModalOpen, showToast]);

  // Intercept external links on native Android so web/video links open cleanly in native browser
  useEffect(() => {
    if (!isNativePlatform()) return;

    const onDocumentClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;

      const href = anchor.getAttribute('href') || '';
      if (!href || href.startsWith('#') || href.startsWith('/')) return;

      const isExternal =
        href.startsWith('http://') ||
        href.startsWith('https://') ||
        href.startsWith('mailto:') ||
        href.startsWith('tel:');

      if (!isExternal) return;

      try {
        const parsed = new URL(href);
        if (parsed.origin === window.location.origin) return;
      } catch {
        return;
      }

      event.preventDefault();
      void openExternalUrl(href);
    };

    document.addEventListener('click', onDocumentClick, true);
    return () => document.removeEventListener('click', onDocumentClick, true);
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="alert"
      className="fixed top-0 inset-x-0 z-[70] bg-[#1A1A20]/95 backdrop-blur-md border-b border-[#C9A45C]/40 px-4 py-3 text-xs text-zinc-100 shadow-lg"
    >
      <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <WifiOff className="w-4 h-4 text-[#C9A45C] shrink-0" />
          <span className="leading-snug">
            You are offline. Reconnect to the internet to sync workouts, login, or submit enquiries.
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            if (navigator.onLine) {
              setIsOffline(false);
            } else {
              showToast('Still offline — check Wi-Fi or mobile data.');
            }
          }}
          className="min-h-[34px] px-3 rounded-lg bg-[#C9A45C] text-[#0B0B0D] font-semibold flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry
        </button>
      </div>
    </div>
  );
}
