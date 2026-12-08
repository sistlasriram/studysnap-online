import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Coins,
  Flame,
  GraduationCap,
  HelpCircle,
  Home,
  LogOut,
  Menu,
  MessageSquare,
  ShieldCheck,
  User,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  formatDateTime,
  type AppNotification,
  type NavSection,
  type PublicProfile,
} from '../types/studysnap';
import { StudySnapLogo } from './StudySnapLogo';
import { ThemeToggle } from './ThemeToggle';

interface WorkspaceShellProps {
  profile: PublicProfile;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  notifications: AppNotification[];
  onMarkNotificationRead: (notifId: string) => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

const SECTION_LABELS: Record<NavSection, string> = {
  dashboard: 'Dashboard',
  library: 'Study Library',
  videos: 'Lecture Videos',
  quizzes: 'Quizzes & Missions',
  connect: 'Campus Connect',
  groups: 'Study Groups',
  messages: 'Direct Messages',
  tokens: 'Token History',
  profile: 'Academic Profile',
  professor: 'Professor Portal',
  admin: 'Admin Console',
};

export function WorkspaceShell({
  profile,
  activeSection,
  onSelectSection,
  notifications,
  onMarkNotificationRead,
  onSignOut,
  children,
}: WorkspaceShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const canAccessProfessor =
    profile.role === 'admin' ||
    (profile.role === 'professor' && profile.professorStatus === 'approved');
  const isAdmin = profile.role === 'admin';

  const studentNav: {
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: Home },
    { id: 'library', label: 'Study Library', icon: BookOpen },
    { id: 'videos', label: 'Lecture Videos', icon: Video },
    { id: 'quizzes', label: 'Quizzes', icon: HelpCircle },
    { id: 'groups', label: 'Study Groups', icon: Users },
    { id: 'connect', label: 'Campus Connect', icon: UserPlus },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'tokens', label: 'Token History', icon: Coins },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const handleNav = (id: NavSection) => {
    onSelectSection(id);
    setMobileMenuOpen(false);
  };

  const renderSidebarLinks = () => (
    <div className="flex flex-col h-full bg-[#0B192C] text-slate-100">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="cursor-pointer"
          aria-label="StudySnap Dashboard"
        >
          <StudySnapLogo variant="dark" size="md" />
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-md cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <div>
          <p className="px-3 text-[11px] font-medium text-slate-400 mb-2">
            Campus Workspace
          </p>
          <nav className="space-y-1">
            {studentNav.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-teal-500/15 text-teal-300 border border-teal-400/25'
                      : 'text-slate-300 hover:text-white hover:bg-white/6 border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-teal-300' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {(canAccessProfessor || isAdmin) && (
          <div className="pt-4 border-t border-white/10">
            <p className="px-3 text-[11px] font-medium text-slate-400 mb-2">
              Governance
            </p>
            <nav className="space-y-1">
              {canAccessProfessor && (
                <button
                  type="button"
                  onClick={() => handleNav('professor')}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    activeSection === 'professor'
                      ? 'bg-teal-500/15 text-teal-300 border border-teal-400/25'
                      : 'text-slate-300 hover:text-white hover:bg-white/6 border border-transparent'
                  }`}
                >
                  <GraduationCap
                    className={`w-4 h-4 shrink-0 ${
                      activeSection === 'professor' ? 'text-teal-300' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">Professor Portal</span>
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => handleNav('admin')}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    activeSection === 'admin'
                      ? 'bg-teal-500/15 text-teal-300 border border-teal-400/25'
                      : 'text-slate-300 hover:text-white hover:bg-white/6 border border-transparent'
                  }`}
                >
                  <ShieldCheck
                    className={`w-4 h-4 shrink-0 ${
                      activeSection === 'admin' ? 'text-teal-300' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">Admin Console</span>
                </button>
              )}
            </nav>
          </div>
        )}
      </div>

      {/* Oxford-Ink Scholar Identity Footer */}
      <div className="p-4 border-t border-white/10 bg-[#081322]">
        <div className="mb-3">
          <p className="text-sm font-semibold text-white truncate">{profile.displayName}</p>
          <p className="text-xs text-slate-400 truncate mt-0.5">
            @{profile.username} · {profile.role.charAt(0).toUpperCase() + profile.role.slice(1)}
          </p>
          <div className="mt-2.5 flex items-center gap-3 text-xs font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 text-amber-400 font-medium">
              <Coins className="w-3.5 h-3.5" />
              {profile.studyTokens}
            </span>
            <span className="text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="inline-flex items-center gap-1 text-teal-300">
              <Flame className="w-3.5 h-3.5" />
              {profile.dailyStreak}d
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 bg-white/6 hover:bg-white/12 border border-white/10 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F7FA] dark:bg-[#08101C] text-[#0B192C] dark:text-slate-100 flex">
      {/* Desktop Oxford-Ink Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800/80 sticky top-0 h-screen">
        {renderSidebarLinks()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full border-r border-slate-800">
            {renderSidebarLinks()}
          </aside>
        </div>
      )}

      {/* Main Content Area on StudySnap Drafting Dot-Grid Canvas */}
      <div className="flex-1 min-w-0 flex flex-col snap-canvas-grid">
        <header className="sticky top-0 z-20 h-16 bg-white/90 dark:bg-[#0F1B2D]/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white rounded-lg cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white truncate">
              {SECTION_LABELS[activeSection]}
            </h1>
          </div>

          <div className="flex items-center gap-3 sm:gap-5 shrink-0">
            {/* Unboxed Tabular Stats Readout */}
            <button
              type="button"
              onClick={() => onSelectSection('tokens')}
              className="hidden sm:inline-flex items-center gap-3 text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 transition-colors cursor-pointer"
              title="View StudyToken History"
            >
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Flame className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                {profile.dailyStreak}d streak
              </span>
              <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[#0B192C] dark:text-white">
                <Coins className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                {profile.studyTokens} Tokens
              </span>
            </button>

            {/* Global Light / Dark Mode Switch */}
            <ThemeToggle />

            {/* Notifications Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative p-2 text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-teal-700 dark:bg-teal-500 text-white font-mono text-[10px] font-semibold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#0B192C] dark:text-white">
                        Notifications
                      </span>
                      <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                        {unreadCount} unread
                      </span>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {notifications.length === 0 ? (
                        <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                          No notifications yet.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.read) onMarkNotificationRead(n.id);
                            }}
                            className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer ${
                              n.read
                                ? 'bg-white dark:bg-[#0F1B2D]'
                                : 'bg-teal-50/50 dark:bg-teal-950/30'
                            }`}
                          >
                            <p className="text-sm text-slate-800 dark:text-slate-200 leading-snug">
                              {n.message}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                              {n.senderName} · {formatDateTime(n.createdAt)}
                              {!n.read ? ' · Unread' : ''}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
