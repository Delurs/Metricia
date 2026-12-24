import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';

interface ToastProps {
  message: string | null;
}

export function Toast({ message }: ToastProps) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          key={message}
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ type: 'spring', stiffness: 460, damping: 32 }}
          role="status"
          aria-live="polite"
          className="fixed inset-x-3.5 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-[60] flex items-center gap-2.5 rounded-2xl px-4 py-3 text-xs font-semibold shadow-2xl backdrop-blur-xl sm:inset-x-auto sm:right-5 sm:max-w-md sm:text-sm lg:bottom-5"
          style={{
            backgroundColor: 'var(--card)',
            border: '1px solid var(--emerald-border)',
            color: 'var(--text)',
          }}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--emerald)' }} />
          <span>{message}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
