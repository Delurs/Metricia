import { motion } from 'motion/react';
import { ChevronDown, Moon, Sun, User } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { ThemeMode } from '../types/metricia';

interface HeaderBarProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenProfile: () => void;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning!';
  if (hour < 18) return 'Good afternoon!';
  return 'Good evening!';
}

export function HeaderBar({
  theme,
  onToggleTheme,
  onOpenProfile,
}: HeaderBarProps) {
  const greeting = getTimeGreeting();
  const isDark = theme === 'dark';

  return (
    <header className="relative mb-3.5 shrink-0">
      {/* Mobile Top Brand Strip */}
      <div className="mb-3 flex items-center justify-between lg:hidden">
        <div className="flex items-center gap-2.5">
          <BrandLogo size={36} />
          <div>
            <span className="text-lg font-extrabold tracking-tight" style={{ color: 'var(--text)' }}>
              Metricia
            </span>
            <span className="ml-2 text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
              Track &bull; Improve &bull; Thrive
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <ThemePillSwitch isDark={isDark} onToggle={onToggleTheme} />
          <ProfileAvatarButton onClick={onOpenProfile} />
        </div>
      </div>

      {/* Main Greeting + Desktop Controls */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2
            className="text-2xl font-extrabold tracking-tight sm:text-[28px] sm:leading-tight"
            style={{ color: 'var(--text)' }}
          >
            {greeting}
          </h2>
          <p className="mt-0.5 text-xs font-medium sm:text-sm" style={{ color: 'var(--muted)' }}>
            Let&apos;s track your progress today.
          </p>
        </div>

        {/* Desktop Theme Switch & Profile Button */}
        <div className="hidden items-center gap-3.5 lg:flex">
          <ThemePillSwitch isDark={isDark} onToggle={onToggleTheme} />
          <div className="h-6 w-px" style={{ backgroundColor: 'var(--border-strong)' }} />
          <ProfileAvatarButton onClick={onOpenProfile} />
        </div>
      </div>
    </header>
  );
}

function ThemePillSwitch({ isDark, onToggle }: { isDark: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <Sun
        className="h-4 w-4 transition-opacity"
        style={{ color: '#fbbf24', opacity: isDark ? 0.75 : 1 }}
      />
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        aria-label="Toggle dark mode"
        onClick={onToggle}
        className="relative flex h-6 w-11 cursor-pointer items-center rounded-full p-0.5 transition-colors"
        style={{
          backgroundColor: 'var(--emerald)',
          boxShadow: '0 0 14px -2px var(--emerald-glow)',
        }}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
          className="block h-5 w-5 rounded-full bg-white shadow-md"
          style={{
            marginLeft: isDark ? 'auto' : '0px',
          }}
        />
      </button>
      <Moon
        className="h-3.5 w-3.5 transition-opacity"
        style={{ color: isDark ? 'var(--emerald-text)' : 'var(--muted)', opacity: isDark ? 1 : 0.6 }}
      />
    </div>
  );
}

function ProfileAvatarButton({ onClick }: { onClick: () => void }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      onClick={onClick}
      aria-label="Open Profile & Plan Settings"
      className="flex cursor-pointer items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-1.5 transition-colors hover:opacity-90"
    >
      <span
        className="flex h-8 w-8 items-center justify-center rounded-full"
        style={{
          backgroundColor: 'var(--card-inner)',
          border: '1px solid var(--border-strong)',
          color: 'var(--text)',
        }}
      >
        <User className="h-4 w-4" />
      </span>
      <ChevronDown className="h-3.5 w-3.5" style={{ color: 'var(--muted)' }} />
    </motion.button>
  );
}
