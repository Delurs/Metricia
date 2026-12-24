import { motion } from 'motion/react';
import { BarChart3, Clock, Home, Settings, Sparkles } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { SPLIT_PROGRAMS } from '../constants/defaults';
import type { TabId, UserProfile } from '../types/metricia';

interface SidebarNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenSettings: () => void;
  profile: UserProfile;
  effectiveCurrentWeight: number;
  totalLogsCount: number;
}

const NAV_ITEMS: Array<{ id: Exclude<TabId, 'advisor'>; label: string; icon: typeof Home }> = [
  { id: 'today', label: 'Today', icon: Home },
  { id: 'progress', label: 'Progress', icon: BarChart3 },
  { id: 'history', label: 'History', icon: Clock },
];

export function SidebarNav({
  activeTab,
  onSelectTab,
  onOpenSettings,
  profile,
  effectiveCurrentWeight,
  totalLogsCount,
}: SidebarNavProps) {
  const splitLabel = SPLIT_PROGRAMS[profile.splitProgram]?.label ?? 'Anterior / Posterior';
  const isAdvisorActive = activeTab === 'advisor';

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside
        aria-label="Sidebar navigation"
        className="relative hidden lg:flex lg:h-screen lg:w-[228px] lg:shrink-0 lg:flex-col lg:overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-sidebar)',
          borderRight: '1px solid var(--border)',
        }}
      >
        {/* Subtle bottom-left emerald ambient wash (no silhouette) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-52"
          style={{
            background:
              'radial-gradient(240px circle at 35% 95%, var(--emerald-soft), transparent 75%)',
          }}
        />

        {/* Brand Identity Block */}
        <div className="relative z-10 flex items-center justify-center px-4 pt-5 pb-4">
          <BrandLogo size={108} />
        </div>

        {/* Primary Vertical Menu */}
        <nav className="relative z-10 flex-1 space-y-1.5 px-3.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className="relative flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-2.5 text-left text-[13.5px] font-bold transition-colors"
                style={{
                  color: isActive ? '#ffffff' : 'var(--text-secondary)',
                }}
              >
                {isActive && (
                  <motion.div
                    layoutId="metricia-sidebar-active"
                    transition={{ type: 'spring', stiffness: 430, damping: 34 }}
                    className="absolute inset-0 rounded-2xl"
                    style={{
                      background: 'var(--sidebar-active-bg)',
                      boxShadow: '0 8px 20px -6px var(--emerald-glow)',
                    }}
                  />
                )}
                <Icon
                  className="relative z-10 h-[18px] w-[18px] shrink-0"
                  style={{ color: isActive ? '#ffffff' : 'var(--muted)' }}
                />
                <span className="relative z-10 flex-1">{item.label}</span>
                {item.id === 'history' && totalLogsCount > 0 && (
                  <span
                    className="tabular-nums relative z-10 rounded-full px-2 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: isActive ? 'rgba(255, 255, 255, 0.2)' : 'var(--pill)',
                      color: isActive ? '#ffffff' : 'var(--muted)',
                    }}
                  >
                    {totalLogsCount}
                  </span>
                )}
              </button>
            );
          })}

          {/* Animated Highlighted "Can I Eat This?" Navigation Button below History */}
          <div className="pt-1.5">
            <div className="metricia-advisor-border">
              <button
                type="button"
                onClick={() => onSelectTab('advisor')}
                className={`flex w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left text-[13.5px] font-extrabold transition-all ${
                  isAdvisorActive ? 'metricia-advisor-inner-active' : 'metricia-advisor-inner'
                }`}
                style={{
                  color: isAdvisorActive ? '#ffffff' : 'var(--text)',
                }}
              >
                <Sparkles
                  className="h-[18px] w-[18px] shrink-0"
                  style={{ color: isAdvisorActive ? '#ffffff' : 'var(--emerald)' }}
                />
                <span className="truncate">Can I Eat This?</span>
              </button>
            </div>
          </div>

          <div
            className="my-3 border-t"
            style={{ borderColor: 'var(--border)' }}
          />

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl px-4 py-2.5 text-left text-[13.5px] font-bold transition-colors hover:opacity-90"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Settings className="h-[18px] w-[18px] shrink-0" style={{ color: 'var(--muted)' }} />
            <span>Settings</span>
          </button>
        </nav>

        {/* Bottom Clean Motivational & Live Profile Accent (excludes character graphic) */}
        <div className="relative z-10 mt-auto px-4 pb-5 pt-2">
          <button
            type="button"
            onClick={onOpenSettings}
            title="Edit profile & targets"
            className="group w-full cursor-pointer rounded-2xl p-3 text-left transition-colors"
            style={{
              backgroundColor: 'var(--card-subtle)',
              border: '1px solid var(--border)',
            }}
          >
            <div className="flex items-center justify-between text-[11px] font-semibold" style={{ color: 'var(--muted)' }}>
              <span>Current Weight</span>
              <span className="tabular-nums font-bold" style={{ color: 'var(--emerald-text)' }}>
                {effectiveCurrentWeight.toFixed(1)} kg
              </span>
            </div>
            <div className="mt-0.5 truncate text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
              {splitLabel}
            </div>

            <div className="mt-2.5 pt-2 text-center" style={{ borderTop: '1px solid var(--border)' }}>
              <p className="-rotate-2 text-[12.5px] font-extrabold leading-snug tracking-tight" style={{ color: 'var(--text)' }}>
                You&apos;re stronger
                <br />
                than you think!
              </p>
              <svg
                viewBox="0 0 120 12"
                fill="none"
                className="mx-auto mt-0.5 h-2.5 w-24"
                aria-hidden="true"
              >
                <path
                  d="M6 9.5C36 3.5 82 2.2 114 4.5"
                  stroke="var(--emerald)"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile bottom navigation"
        className="safe-bottom-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 items-center gap-1 px-2 pt-1.5 backdrop-blur-xl lg:hidden"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--bg-sidebar) 94%, transparent)',
          borderTop: '1px solid var(--border-strong)',
          boxShadow: '0 -8px 24px -10px rgba(0, 0, 0, 0.35)',
        }}
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className="relative flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-[10.5px] font-bold transition-colors"
              style={{ color: isActive ? 'var(--emerald-text)' : 'var(--muted)' }}
            >
              {isActive && (
                <motion.span
                  layoutId="metricia-mobile-nav-active"
                  transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                  className="absolute inset-0 rounded-2xl"
                  style={{
                    backgroundColor: 'var(--emerald-soft)',
                    border: '1px solid var(--emerald-border)',
                  }}
                />
              )}
              <Icon className="relative z-10 h-[18px] w-[18px] shrink-0" />
              <span className="relative z-10 truncate">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onSelectTab('advisor')}
          className="relative flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-[10.5px] font-extrabold transition-colors"
          style={{ color: isAdvisorActive ? 'var(--emerald-text)' : 'var(--text-secondary)' }}
        >
          {isAdvisorActive && (
            <motion.span
              layoutId="metricia-mobile-nav-active"
              transition={{ type: 'spring', stiffness: 450, damping: 34 }}
              className="absolute inset-0 rounded-2xl"
              style={{
                backgroundColor: 'var(--emerald-soft)',
                border: '1px solid var(--emerald-border)',
              }}
            />
          )}
          <Sparkles
            className="relative z-10 h-[18px] w-[18px] shrink-0"
            style={{ color: 'var(--emerald)' }}
          />
          <span className="relative z-10 truncate">Can I Eat?</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="relative flex min-h-[48px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 text-[10.5px] font-bold transition-colors"
          style={{ color: 'var(--muted)' }}
        >
          <Settings className="h-[18px] w-[18px] shrink-0" />
          <span className="truncate">Settings</span>
        </button>
      </nav>
    </>
  );
}
