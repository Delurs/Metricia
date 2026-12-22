import { motion } from 'motion/react';
import { Moon, Sun } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import type { ThemeMode } from '../types/metricia';

interface HeaderBarProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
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
            <span className="text-lg font-extrabold tracking-tight" style={{ color: '#138662' }}>
              Metricia
            </span>
          </div>
        </div>

        <ThemePillSwitch isDark={isDark} onToggle={onToggleTheme} />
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

        {/* Desktop Theme Switch */}
        <div className="hidden items-center lg:flex">
          <ThemePillSwitch isDark={isDark} onToggle={onToggleTheme} />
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
