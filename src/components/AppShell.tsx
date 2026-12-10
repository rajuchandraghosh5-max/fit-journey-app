import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  ClipboardList,
  Crown,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Users,
  Utensils,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';
import { TrainerDashboard, TrainerTab } from './TrainerDashboard';
import { ClientDashboard } from './ClientDashboard';
import { GeneralUserDashboard } from './GeneralUserDashboard';
import { ExerciseLibraryView } from './ExerciseLibraryView';
import { ProgressTrackerView } from './ProgressTrackerView';
import { UpgradeCoachingView } from './UpgradeCoachingView';
import { WorkoutPlayerModal } from './WorkoutPlayerModal';

type NavDest =
  | 'trainer_overview'
  | 'trainer_clients'
  | 'trainer_programs'
  | 'trainer_diet'
  | 'trainer_library'
  | 'client_training'
  | 'client_diet'
  | 'client_library'
  | 'client_progress'
  | 'user_dashboard'
  | 'user_library'
  | 'user_progress'
  | 'user_upgrade';

export function AppShell() {
  const {
    profile,
    activeRole,
    isDemoMode,
    loadingData,
    logout,
    enterDemoRole,
    setAuthModalOpen,
    toastMessage,
  } = useApp();

  const defaultNavForRole = (role: UserRole | null): NavDest => {
    if (role === 'trainer') return 'trainer_overview';
    if (role === 'coaching_client') return 'client_training';
    return 'user_dashboard';
  };

  const [activeNav, setActiveNav] = useState<NavDest>(() => defaultNavForRole(activeRole));
  const [trainerTab, setTrainerTab] = useState<TrainerTab>('overview');

  useEffect(() => {
    setActiveNav(defaultNavForRole(activeRole));
    setTrainerTab('overview');
  }, [activeRole]);

  useEffect(() => {
    const handleNativeBack = (event: Event) => {
      const homeNav = defaultNavForRole(activeRole);
      if (activeNav !== homeNav) {
        event.preventDefault();
        setActiveNav(homeNav);
        if (activeRole === 'trainer') {
          setTrainerTab('overview');
        }
      }
    };
    window.addEventListener('fitjourney:back', handleNativeBack);
    return () => window.removeEventListener('fitjourney:back', handleNativeBack);
  }, [activeNav, activeRole]);

  const navItems: { id: NavDest; label: string; icon: React.ReactNode }[] =
    activeRole === 'trainer'
      ? [
          { id: 'trainer_overview', label: 'Dashboard', icon: <LayoutDashboard className="w-5 h-5" /> },
          { id: 'trainer_clients', label: 'Clients', icon: <Users className="w-5 h-5" /> },
          { id: 'trainer_programs', label: 'Programs', icon: <ClipboardList className="w-5 h-5" /> },
          { id: 'trainer_diet', label: 'Diet', icon: <Utensils className="w-5 h-5" /> },
          { id: 'trainer_library', label: 'Library', icon: <BookOpen className="w-5 h-5" /> },
        ]
      : activeRole === 'coaching_client'
      ? [
          { id: 'client_training', label: 'My Plan', icon: <Dumbbell className="w-5 h-5" /> },
          { id: 'client_diet', label: 'Diet', icon: <Utensils className="w-5 h-5" /> },
          { id: 'client_library', label: 'Library', icon: <BookOpen className="w-5 h-5" /> },
          { id: 'client_progress', label: 'Progress', icon: <Activity className="w-5 h-5" /> },
        ]
      : [
          { id: 'user_dashboard', label: 'Workouts', icon: <Dumbbell className="w-5 h-5" /> },
          { id: 'user_library', label: 'Library', icon: <BookOpen className="w-5 h-5" /> },
          { id: 'user_progress', label: 'Progress', icon: <Activity className="w-5 h-5" /> },
          { id: 'user_upgrade', label: 'PT Enquiry', icon: <Crown className="w-5 h-5" /> },
        ];

  const handleSelectNav = (id: NavDest) => {
    setActiveNav(id);
    if (id === 'trainer_overview') setTrainerTab('overview');
    if (id === 'trainer_clients') setTrainerTab('clients');
    if (id === 'trainer_programs') setTrainerTab('programs');
    if (id === 'trainer_diet') setTrainerTab('diet');
  };

  const roleDisplayName =
    activeRole === 'trainer'
      ? 'Trainer Admin'
      : activeRole === 'coaching_client'
      ? 'Coaching Client'
      : 'Free Self-Service';

  return (
    <div className="min-h-screen bg-[#0B0B0D] text-[#F4F4F5] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-[#141418] border-r border-white/[0.08] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-white/[0.08]">
          <span className="font-display text-lg font-bold tracking-[0.08em] text-white">
            FIT JOURNEY
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full min-h-[44px] px-3.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors ${
                  active
                    ? 'bg-[#C9A45C]/15 text-[#C9A45C] font-semibold'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Demo Mode Role Switcher (only shown in preview mode) */}
        {isDemoMode && (
          <div className="px-4 pb-3 space-y-2">
            <div className="text-[11px] font-medium text-zinc-500 px-1">Switch Preview Role</div>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0B0B0D] border border-white/[0.08]">
              {(
                [
                  { role: 'trainer', label: 'Trainer' },
                  { role: 'coaching_client', label: 'Client' },
                  { role: 'general_user', label: 'Free' },
                ] as { role: UserRole; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.role}
                  type="button"
                  onClick={() => enterDemoRole(opt.role)}
                  className={`py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                    activeRole === opt.role
                      ? 'bg-[#C9A45C] text-[#0B0B0D] font-semibold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="w-full min-h-[40px] rounded-xl bg-[#C9A45C] text-[#0B0B0D] text-xs font-semibold hover:bg-[#D8B774] transition-colors"
            >
              Sign in with Google to Sync
            </button>
          </div>
        )}

        {/* Account Footer */}
        <div className="p-4 border-t border-white/[0.08] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-medium text-white truncate">
              {profile?.displayName || 'Athlete'}
            </div>
            <div className="text-xs text-zinc-400 truncate">{roleDisplayName}</div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/[0.06] shrink-0"
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Mobile Top App Bar (56px) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-[#141418]/95 backdrop-blur-md border-b border-white/[0.08] flex items-center justify-between gap-3">
          <span className="font-display text-base font-bold tracking-[0.08em] text-white whitespace-nowrap shrink-0">
            FIT JOURNEY
          </span>

          <div className="flex items-center gap-2 shrink-0">
            {isDemoMode && (
              <select
                value={activeRole || 'general_user'}
                onChange={(e) => enterDemoRole(e.target.value as UserRole)}
                aria-label="Switch preview role"
                className="min-h-[36px] px-2.5 rounded-lg bg-[#0B0B0D] border border-white/10 text-xs text-[#C9A45C] font-medium"
              >
                <option value="trainer">Trainer</option>
                <option value="coaching_client">Client</option>
                <option value="general_user">Free User</option>
              </select>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Scroll Viewport */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 pb-24 lg:pb-12">
          {loadingData ? (
            <div className="space-y-4 py-10">
              <div className="h-8 w-64 rounded-xl bg-white/[0.06] animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-28 rounded-2xl bg-[#141418] border border-white/[0.06] animate-pulse" />
                ))}
              </div>
              <div className="h-64 rounded-2xl bg-[#141418] border border-white/[0.06] animate-pulse" />
            </div>
          ) : (
            <>
              {/* TRAINER VIEWS */}
              {activeRole === 'trainer' && activeNav !== 'trainer_library' && (
                <TrainerDashboard
                  activeTab={trainerTab}
                  onChangeTab={(tab) => {
                    setTrainerTab(tab);
                    if (tab === 'overview') setActiveNav('trainer_overview');
                    if (tab === 'clients') setActiveNav('trainer_clients');
                    if (tab === 'programs') setActiveNav('trainer_programs');
                    if (tab === 'diet') setActiveNav('trainer_diet');
                  }}
                />
              )}
              {activeRole === 'trainer' && activeNav === 'trainer_library' && (
                <ExerciseLibraryView />
              )}

              {/* COACHING CLIENT VIEWS */}
              {activeRole === 'coaching_client' && activeNav === 'client_training' && (
                <ClientDashboard section="training" />
              )}
              {activeRole === 'coaching_client' && activeNav === 'client_diet' && (
                <ClientDashboard section="diet" />
              )}
              {activeRole === 'coaching_client' && activeNav === 'client_library' && (
                <ExerciseLibraryView />
              )}
              {activeRole === 'coaching_client' && activeNav === 'client_progress' && (
                <ProgressTrackerView />
              )}

              {/* GENERAL SELF-SERVICE USER VIEWS */}
              {activeRole === 'general_user' && activeNav === 'user_dashboard' && (
                <GeneralUserDashboard
                  onNavigateUpgrade={() => setActiveNav('user_upgrade')}
                  onNavigateLibrary={() => setActiveNav('user_library')}
                />
              )}
              {activeRole === 'general_user' && activeNav === 'user_library' && (
                <ExerciseLibraryView />
              )}
              {activeRole === 'general_user' && activeNav === 'user_progress' && (
                <ProgressTrackerView />
              )}
              {activeRole === 'general_user' && activeNav === 'user_upgrade' && (
                <UpgradeCoachingView />
              )}
            </>
          )}
        </main>

        {/* Mobile Fixed Bottom Navigation Bar */}
        <nav
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#141418]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
          aria-label="Primary navigation"
        >
          <div
            className={`grid h-16 items-center ${
              navItems.length === 5 ? 'grid-cols-5' : 'grid-cols-4'
            }`}
          >
            {navItems.map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors ${
                    active ? 'text-[#C9A45C]' : 'text-zinc-400'
                  }`}
                >
                  {item.icon}
                  <span className="text-[10px] font-medium tracking-tight leading-none">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Active Workout Player Modal */}
      <WorkoutPlayerModal />

      {/* Subtle Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 px-4 py-3 rounded-xl bg-[#1A1A20] border border-[#C9A45C]/50 text-sm text-white shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
