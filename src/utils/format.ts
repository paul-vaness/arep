export const DAY = 86400000;

export function peso(n: number, opts: { sign?: boolean; decimals?: boolean } = {}): string {
  const abs = Math.abs(n);
  const dec = opts.decimals ?? abs % 1 !== 0;
  const s = abs.toLocaleString('en-US', { minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 });
  const sign = n < 0 ? '-' : opts.sign ? '+' : '';
  return `${sign}₱${s}`;
}

export function compactPeso(n: number): string {
  const abs = Math.abs(n);
  if (abs >= 1_000_000) return `₱${(n / 1_000_000).toFixed(1)}M`;
  if (abs >= 10_000) return `₱${(n / 1000).toFixed(1)}k`;
  return peso(Math.round(n));
}

let counter = 0;
export function uid(prefix = 'id'): string {
  counter = (counter + 1) % 100000;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function monthName(m: number) {
  return MONTHS[m];
}
export function weekdayName(d: number) {
  return WEEKDAYS[d];
}

export function dayLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  const diff = Math.round((startOfDay(now).getTime() - startOfDay(d).getTime()) / DAY);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff === -1) return 'Tomorrow';
  if (diff > 1 && diff < 7) return WEEKDAYS_LONG[d.getDay()];
  return `${MONTHS[d.getMonth()]} ${d.getDate()}${d.getFullYear() !== now.getFullYear() ? ', ' + d.getFullYear() : ''}`;
}

export function dueLabel(iso: string, now = new Date()): string {
  const diff = Math.round((startOfDay(new Date(iso)).getTime() - startOfDay(now).getTime()) / DAY);
  if (diff < 0) return `${-diff}d overdue`;
  if (diff === 0) return 'due today';
  if (diff === 1) return 'tomorrow';
  if (diff < 7) return `in ${diff} days`;
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

export function timeLabel(iso: string): string {
  const d = new Date(iso);
  let h = d.getHours();
  const m = d.getMinutes();
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m.toString().padStart(2, '0')} ${ap}`;
}

export function addCycle(iso: string, cycle: 'weekly' | 'monthly' | 'yearly'): string {
  const d = new Date(iso);
  if (cycle === 'weekly') d.setDate(d.getDate() + 7);
  if (cycle === 'monthly') d.setMonth(d.getMonth() + 1);
  if (cycle === 'yearly') d.setFullYear(d.getFullYear() + 1);
  return d.toISOString();
}

export function titleCase(s: string) {
  return s.replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1));
}

export function monthBounds(d: Date): { start: number; end: number; daysInMonth: number } {
  const start = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
  const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  return { start, end, daysInMonth };
}

export function sanitizeHandle(raw: string | undefined): string {
  if (!raw) return '';
  return raw.replace(/^@+/, '').replace(/[^a-zA-Z0-9._]/g, '').toLowerCase().trim();
}
