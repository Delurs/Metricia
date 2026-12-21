import { motion } from 'motion/react';
import { ClipboardEdit, History, LineChart, Moon, SlidersHorizontal, Sun } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { SPLIT_PROGRAMS } from '../constants/defaults';
import { cmToFeetInches } from '../lib/dates';
import type { TabId, ThemeMode, UserProfile } from '../types/metricia';

interface HeaderBarProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenProfile: () => void;
  profile: UserProfile;
  effectiveCurrentWeight: number;
  totalLogsCount: number;
}

const TABS: Array<{ id: TabId; label: string; icon: typeof ClipboardEdit }> = [
  { id: 'today', label: "Today's Log", icon: ClipboardEdit },
  { id: 'progress', label: 'Progress & Charts', icon: LineChart },
  { id: 'history', label: 'History', icon: History },
];

export function HeaderBar({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  onOpenProfile,
  profile,
  effectiveCurrentWeight,
  totalLogsCount,
}: HeaderBarProps) {
  const splitLabel = SPLIT_PROGRAMS[profile.splitProgram]?.label ?? 'Anterior / Posterior';

  return (
    <header className="mb-6 space-y-3.5">
      {/* Top Brand + Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <motion.div whileHover={{ scale: 1.04, rotate: -2 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}>
            <BrandLogo size={42} />
          </motion.div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
                Metricia
              </h1>
              <span
                className="rounded-full px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase"
                style={{
                  backgroundColor: 'var(--emerald-soft)',
                  color: 'var(--emerald-text)',
                  border: '1px solid var(--emerald-border)',
                }}
              >
                Local
              </span>
            </div>
            <p className="text-xs font-medium" style={{ color: 'var(--muted)' }}>
              Personal Fitness, Macro Budget & Zone 2 Command Center
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Animated Theme Toggle */}
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            className="surface-card flex h-10 cursor-pointer items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition-colors"
            style={{ color: 'var(--text-secondary)' }}
          >
            <motion.span
              key={theme}
              initial={{ rotate: -45, opacity: 0, scale: 0.7 }}
              animate={{ rotate: 0, opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              className="flex items-center"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-sky-600" />
              )}
            </motion.span>
            <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </motion.button>

          {/* Profile Modal Button */}
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            onClick={onOpenProfile}
            aria-label="Open Profile & Plan Settings"
            className="surface-card flex h-10 cursor-pointer items-center gap-2 rounded-full px-3.5 text-xs font-semibold transition-colors"
            style={{ color: 'var(--text)' }}
          >
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full"
              style={{
                backgroundColor: 'var(--emerald-soft)',
                color: 'var(--emerald-text)',
                border: '1px solid var(--emerald-border)',
              }}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
            </span>
            <span>Profile</span>
          </motion.button>
        </div>
      </div>

      {/* Whisper-Clean Profile Telemetry Strip */}
      <div className="surface-card flex flex-wrap items-center gap-1.5 rounded-2xl px-3.5 py-2.5 text-xs">
        <span
          className="tabular-nums rounded-full px-2.5 py-1 font-semibold"
          style={{ backgroundColor: 'var(--pill)', color: 'var(--text-secondary)' }}
        >
          Start <strong style={{ color: 'var(--text)' }}>{profile.startWeight.toFixed(1)} kg</strong>
        </span>
        <span
          className="tabular-nums rounded-full px-2.5 py-1 font-semibold"
          style={{ backgroundColor: 'var(--pill)', color: 'var(--text-secondary)' }}
        >
          Current <strong style={{ color: 'var(--emerald-text)' }}>{effectiveCurrentWeight.toFixed(1)} kg</strong>
        </span>
        <span
          className="tabular-nums rounded-full px-2.5 py-1 font-semibold"
          style={{ backgroundColor: 'var(--pill)', color: 'var(--text-secondary)' }}
        >
          {profile.heightCm} cm ({cmToFeetInches(profile.heightCm)}) · Age {profile.age}
        </span>
        <span
          className="rounded-full px-2.5 py-1 font-semibold"
          style={{ backgroundColor: 'var(--sky-soft)', color: 'var(--sky)', border: '1px solid var(--sky-border)' }}
        >
          {splitLabel}
        </span>
        <span className="ml-auto hidden truncate text-xs lg:inline" style={{ color: 'var(--muted)', maxWidth: '340px' }}>
          {profile.goal}
        </span>
      </div>

      {/* Fluent 3-Tab Switcher with Shared-Layout Spring Glider */}
      <nav
        role="tablist"
        aria-label="Primary navigation"
        className="surface-card grid grid-cols-3 gap-1.5 rounded-2xl p-1.5"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTab(tab.id)}
              className="relative flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-bold transition-colors sm:text-sm"
              style={{
                color: isActive ? 'var(--emerald-text)' : 'var(--muted)',
              }}
            >
              {isActive && (
                <motion.div
                  layoutId="metricia-main-tab-pill"
                  transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                  className="absolute inset-0 rounded-xl"
                  style={{
                    backgroundColor: 'var(--emerald-soft)',
                    border: '1px solid var(--emerald-border)',
                  }}
                />
              )}
              <span className="relative z-10 flex items-center gap-2">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
                {tab.id === 'history' && (
                  <span
                    className="tabular-nums rounded-full px-1.5 py-0.2 text-[11px] font-semibold"
                    style={{
                      backgroundColor: isActive ? 'rgba(16, 185, 129, 0.18)' : 'var(--pill)',
                      color: isActive ? 'var(--emerald-text)' : 'var(--muted)',
                    }}
                  >
                    {totalLogsCount}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
