import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { AppShell } from './components/AppShell';
import { AuthModal } from './components/AuthModal';
import { NativeAndroidBridge } from './components/NativeAndroidBridge';

function RootRouter() {
  const { authReady, profile, activeRole } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0B0B0D] flex flex-col items-center justify-center gap-4">
        <div className="font-display text-xl font-bold tracking-[0.12em] text-white">
          FIT JOURNEY
        </div>
        <div className="w-32 h-0.5 bg-white/10 overflow-hidden rounded-full">
          <div className="w-1/2 h-full bg-[#C9A45C] animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <>
      <NativeAndroidBridge />
      {profile || activeRole ? <AppShell /> : <LandingPage />}
      <AuthModal />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <RootRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
