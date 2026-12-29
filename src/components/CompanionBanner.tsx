import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, ChevronRight, MessageSquareHeart, ShieldAlert, Sparkles } from 'lucide-react';
import type { CompanionTip, CompanionTone } from '../lib/companion';

interface CompanionBannerProps {
  tips: CompanionTip[];
  contextKey: string;
}

const TONE_STYLES: Record<
  CompanionTone,
  { bg: string; border: string; badgeBg: string; color: string }
> = {
  emerald: {
    bg: 'color-mix(in srgb, var(--card) 86%, var(--emerald) 14%)',
    border: 'var(--emerald-border)',
    badgeBg: 'var(--emerald-soft)',
    color: 'var(--emerald-text)',
  },
  sky: {
    bg: 'color-mix(in srgb, var(--card) 88%, var(--sky) 12%)',
    border: 'var(--sky-border)',
    badgeBg: 'var(--sky-soft)',
    color: 'var(--sky)',
  },
  amber: {
    bg: 'color-mix(in srgb, var(--card) 88%, var(--amber) 12%)',
    border: 'var(--amber-border)',
    badgeBg: 'var(--amber-soft)',
    color: 'var(--amber)',
  },
  coral: {
    bg: 'color-mix(in srgb, var(--card) 88%, var(--coral) 12%)',
    border: 'var(--coral-border)',
    badgeBg: 'var(--coral-soft)',
    color: 'var(--coral)',
  },
};

function renderToneIcon(tone: CompanionTone) {
  switch (tone) {
    case 'coral':
      return <ShieldAlert className="h-3.5 w-3.5 shrink-0" />;
    case 'amber':
      return <AlertTriangle className="h-3.5 w-3.5 shrink-0" />;
    case 'sky':
      return <MessageSquareHeart className="h-3.5 w-3.5 shrink-0" />;
    default:
      return <Sparkles className="h-3.5 w-3.5 shrink-0" />;
  }
}

export function CompanionBanner({ tips, contextKey }: CompanionBannerProps) {
  const [tipIdx, setTipIdx] = useState(0);

  useEffect(() => {
    setTipIdx(0);
  }, [contextKey, tips.length]);

  if (tips.length === 0) return null;

  const safeIdx = tipIdx % tips.length;
  const activeTip = tips[safeIdx];
  const st = TONE_STYLES[activeTip.tone];

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-3 flex shrink-0 flex-col gap-1.5 rounded-2xl px-3.5 py-2.5 transition-colors sm:flex-row sm:items-center sm:justify-between sm:gap-2.5 sm:py-2"
      style={{
        backgroundColor: st.bg,
        border: `1px solid ${st.border}`,
      }}
    >
      <div className="flex items-center justify-between gap-2 sm:hidden">
        <span
          className="flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wide"
          style={{ backgroundColor: st.badgeBg, color: st.color }}
        >
          {renderToneIcon(activeTip.tone)}
          <span>{activeTip.tag}</span>
        </span>

        {tips.length > 1 && (
          <button
            type="button"
            onClick={() => setTipIdx((i) => (i + 1) % tips.length)}
            title="Next coach tip"
            className="flex shrink-0 cursor-pointer items-center gap-0.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold transition-opacity active:opacity-75"
            style={{ backgroundColor: st.badgeBg, color: st.color }}
          >
            <span className="tabular-nums">
              {safeIdx + 1}/{tips.length}
            </span>
            <ChevronRight className="h-3 w-3" />
          </button>
        )}
      </div>

      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span
          className="hidden shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wide sm:flex"
          style={{ backgroundColor: st.badgeBg, color: st.color }}
        >
          {renderToneIcon(activeTip.tone)}
          <span>{activeTip.tag}</span>
        </span>

        <AnimatePresence mode="wait">
          <motion.p
            key={activeTip.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="min-w-0 flex-1 text-xs font-semibold leading-snug sm:text-[12.5px] lg:line-clamp-2"
            title={activeTip.message}
            style={{ color: 'var(--text)' }}
          >
            {activeTip.message}
          </motion.p>
        </AnimatePresence>
      </div>

      {tips.length > 1 && (
        <button
          type="button"
          onClick={() => setTipIdx((i) => (i + 1) % tips.length)}
          title="Next coach tip"
          className="hidden shrink-0 cursor-pointer items-center gap-0.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold transition-opacity hover:opacity-80 sm:flex"
          style={{ backgroundColor: st.badgeBg, color: st.color }}
        >
          <span className="tabular-nums">
            {safeIdx + 1}/{tips.length}
          </span>
          <ChevronRight className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
