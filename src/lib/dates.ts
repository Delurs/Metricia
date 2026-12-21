import type { DayTypeId } from '../types/metricia';

export function todayLocalISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalISO(isoStr: string): Date {
  const [y, m, d] = isoStr.split('-').map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1);
}

export function shiftDateISO(isoStr: string, deltaDays: number): string {
  const dt = parseLocalISO(isoStr);
  dt.setDate(dt.getDate() + deltaDays);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeDateToISO(rawDateStr: string | undefined | null): string | null {
  if (!rawDateStr) return null;
  const s = String(rawDateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dt = new Date(s);
  if (Number.isNaN(dt.getTime())) return null;
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatFriendlyDate(isoStr: string): string {
  if (!isoStr) return '';
  return parseLocalISO(isoStr).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(isoStr: string): string {
  if (!isoStr) return '';
  return parseLocalISO(isoStr).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function inferDayTypeFromDate(isoStr: string): DayTypeId {
  const dow = parseLocalISO(isoStr).getDay();
  if (dow === 0 || dow === 6) return 'wknd';
  if (dow === 2 || dow === 4) return 'tthu';
  return 'mwf';
}

export function cmToFeetInches(cm: number): string {
  const totalIn = cm / 2.54;
  let ft = Math.floor(totalIn / 12);
  let inches = Math.round(totalIn - ft * 12);
  if (inches === 12) {
    ft += 1;
    inches = 0;
  }
  return `${ft}'${inches}"`;
}
