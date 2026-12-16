/**
 * STEP 6 OF THE NLP PIPELINE — NATURAL LANGUAGE QUESTION ANSWERING,
 * LEARNING SUMMARY & FULL DATE / PURCHASE RECALL
 * -----------------------------------------------------------------
 * Turns Taglish/English finance questions ("what have you learned about me?",
 * "what did I buy today?", "when did I buy coffee?", "what did I buy on Dec 15?",
 * "magkano food this month?", "how much left in SeaBank?", "sino may utang sakin?")
 * into structured answers and optional inline Recall Cards over the user's real
 * on-device data.
 *
 * Pure TypeScript — no Node APIs — runs directly in React Native (Hermes).
 */
import { computeHabits } from '../../analytics/insights';
import type {
  Bill,
  Budget,
  Category,
  Correction,
  Goal,
  Loan,
  Subscription,
  Transaction,
  UserProfile,
  Wallet,
} from '../../types';
import { computeHealthInputs, evaluateMoneyHealth } from '../fuzzy/moneyHealth';
import { extractEntities, matchWalletInList, type Period } from './entities';
import { normalize, peso, titleCase } from './normalize';

export interface RecallCardData {
  kind: 'learned' | 'purchases';
  title: string;
  subtitle: string;
  totalAmount?: number;
  facts?: Array<{ label: string; value: string }>;
  items?: Array<{
    id: string;
    title: string;
    dateLabel: string;
    wallet: string;
    category: string;
    amount: number;
    kind: string;
  }>;
}

export interface QAContext {
  transactions: Transaction[];
  wallets: Wallet[];
  loans: Loan[];
  subscriptions: Subscription[];
  budgets: Budget[];
  now: Date;
  corrections?: Correction[];
  bills?: Bill[];
  goals?: Goal[];
  profile?: UserProfile;
}

export interface QAAnswer {
  answer: string;
  type: string;
  value?: number;
  breakdown?: { label: string; value: number }[];
  recallCard?: RecallCardData;
}

const DAY_MS = 86400000;

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

const WEEKDAY_MAP: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

const RECALL_ALIASES: Record<string, { terms: string[]; category?: Category; display?: string }> = {
  kape: {
    terms: ['kape', 'coffee', 'starbucks', 'cafe', 'latte', 'espresso', 'zus', 'pickup', 'dunkin', 'tim hortons', 'bos coffee', 'americano', 'matcha'],
    display: 'coffee',
  },
  coffee: {
    terms: ['coffee', 'kape', 'starbucks', 'cafe', 'latte', 'espresso', 'zus', 'pickup', 'dunkin', 'tim hortons', 'bos coffee', 'americano'],
    display: 'coffee',
  },
  milktea: {
    terms: ['milktea', 'milk tea', 'coco', 'macao', 'gong cha', 'chatime', 'tiger sugar'],
    display: 'milk tea',
  },
  pagkain: { terms: ['pagkain', 'food'], category: 'Food', display: 'food' },
  food: { terms: ['food', 'pagkain'], category: 'Food', display: 'food' },
  meals: { terms: ['meal', 'meals', 'lunch', 'dinner', 'breakfast'], category: 'Food', display: 'food' },
  pamasahe: {
    terms: ['pamasahe', 'fare', 'grab', 'angkas', 'joyride', 'jeep', 'tricycle', 'lrt', 'mrt', 'bus'],
    category: 'Transport',
    display: 'transport',
  },
  fare: {
    terms: ['fare', 'pamasahe', 'grab', 'angkas', 'joyride', 'jeep', 'tricycle', 'lrt', 'mrt', 'bus'],
    category: 'Transport',
    display: 'transport',
  },
  transpo: {
    terms: ['transpo', 'transport', 'grab', 'angkas', 'joyride', 'jeep', 'tricycle', 'lrt', 'mrt', 'bus'],
    category: 'Transport',
    display: 'transport',
  },
  transport: {
    terms: ['transport', 'transpo', 'grab', 'angkas', 'joyride', 'jeep', 'tricycle', 'lrt', 'mrt', 'bus'],
    category: 'Transport',
    display: 'transport',
  },
  groceries: {
    terms: ['groceries', 'grocery', 'puregold', 'savemore', 'sm supermarket', 'robinsons', 'snr', 'landers'],
    category: 'Groceries',
    display: 'groceries',
  },
  grocery: {
    terms: ['grocery', 'groceries', 'puregold', 'savemore', 'sm supermarket', 'robinsons', 'snr', 'landers'],
    category: 'Groceries',
    display: 'groceries',
  },
  gamot: { terms: ['gamot', 'medicine', 'mercury', 'watsons', 'pharmacy'], category: 'Health', display: 'health' },
  health: { terms: ['health', 'medicine', 'mercury', 'watsons', 'pharmacy', 'hospital'], category: 'Health', display: 'health' },
  bills: { terms: ['bills', 'bill', 'meralco', 'maynilad', 'pldt', 'converge'], category: 'Bills', display: 'bills' },
  shopping: { terms: ['shopping', 'shopee', 'lazada', 'uniqlo', 'zara', 'h&m'], category: 'Shopping', display: 'shopping' },
  load: { terms: ['load', 'data', 'globe', 'smart', 'gomo', 'dito'], category: 'Load & Data', display: 'load & data' },
  subscriptions: {
    terms: ['subscription', 'subscriptions', 'netflix', 'spotify', 'youtube', 'icloud'],
    category: 'Subscriptions',
    display: 'subscriptions',
  },
  entertainment: {
    terms: ['entertainment', 'cinema', 'movie', 'games', 'steam'],
    category: 'Entertainment',
    display: 'entertainment',
  },
  education: {
    terms: ['education', 'school', 'tuition', 'books', 'photocopy'],
    category: 'Education',
    display: 'education',
  },
  'personal care': {
    terms: ['personal care', 'haircut', 'barbershop', 'laundry', 'skincare', 'watsons'],
    category: 'Personal Care',
    display: 'personal care',
  },
  gifts: { terms: ['gift', 'gifts', 'padala', 'family'], category: 'Gifts & Family', display: 'gifts & family' },
};

const RECALL_STOPWORDS = new Set([
  'what', 'when', 'where', 'who', 'which', 'how', 'many', 'times', 'did', 'do', 'does', 'have', 'has', 'had',
  'was', 'were', 'is', 'are', 'i', 'me', 'my', 'mine', 'we', 'our', 'you', 'your', 'the', 'a', 'an', 'of',
  'in', 'on', 'at', 'to', 'for', 'from', 'via', 'using', 'with', 'by', 'about', 'during', 'since', 'until',
  'buy', 'bought', 'purchase', 'purchases', 'purchased', 'spend', 'spent', 'spending', 'expense', 'expenses',
  'pay', 'paid', 'order', 'ordered', 'get', 'got', 'show', 'list', 'recall', 'find', 'search', 'view', 'see',
  'give', 'tell', 'all', 'everything', 'anything', 'something', 'every', 'ever', 'last', 'latest', 'recent',
  'most', 'thing', 'things', 'item', 'items', 'stuff', 'history', 'log', 'logged', 'transactions', 'transaction',
  'entries', 'entry', 'receipts', 'receipt', 'todays', 'yesterdays', 'today', 'yesterday', 'this', 'past',
  'week', 'weeks', 'month', 'months', 'year', 'years', 'day', 'days', 'ago', 'time', 'date', 'dates',
  // Tagalog / Taglish recall boilerplate
  'ano', 'anong', 'anu', 'kelan', 'kailan', 'ako', 'ko', 'mo', 'ka', 'ng', 'nang', 'sa', 'ang', 'mga',
  'yung', 'ung', 'ba', 'na', 'pa', 'po', 'lang', 'din', 'rin', 'naman', 'may', 'meron', 'lahat', 'ilang',
  'beses', 'nag', 'bumili', 'binili', 'nabili', 'gastos', 'nagastos', 'ginastos', 'gumastos', 'pakita',
  'ipakita', 'tingnan', 'tignan', 'araw', 'linggo', 'buwan', 'taon', 'nakaraang', 'nakaraan', 'noong', 'nung',
  'nong', 'ngayon', 'ngayong', 'kahapon', 'kanina', '?',
  ...Object.keys(MONTH_MAP),
  ...Object.keys(WEEKDAY_MAP),
]);

interface DateScope {
  start: Date;
  end: Date;
  label: string;
  isSpecificDate: boolean;
}

function dayBounds(y: number, m: number, d: number, now: Date, customLabel?: string): DateScope {
  const start = new Date(y, m, d, 0, 0, 0, 0);
  const end = new Date(y, m, d, 23, 59, 59, 999);
  const yrSuffix = start.getFullYear() !== now.getFullYear() ? `, ${start.getFullYear()}` : '';
  return {
    start,
    end,
    label: customLabel ?? `${SHORT_MONTHS[start.getMonth()]} ${start.getDate()}${yrSuffix}`,
    isSpecificDate: true,
  };
}

function formatDateTimeLabel(iso: string, now: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown date';
  const mon = SHORT_MONTHS[d.getMonth()];
  const day = d.getDate();
  const yr = d.getFullYear() !== now.getFullYear() ? `, ${d.getFullYear()}` : '';
  let h = d.getHours();
  const m = d.getMinutes();
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${mon} ${day}${yr} · ${h}:${m.toString().padStart(2, '0')} ${ap}`;
}

function parseDateQuery(rawLower: string, norm: string, now: Date): DateScope | null {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const sod = new Date(y, m, d, 0, 0, 0, 0);
  const eod = new Date(y, m, d, 23, 59, 59, 999);

  // 1. ISO date: 2026-12-16
  const isoMatch = /\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/.exec(rawLower);
  if (isoMatch) {
    const yr = parseInt(isoMatch[1], 10);
    const mon = parseInt(isoMatch[2], 10) - 1;
    const day = parseInt(isoMatch[3], 10);
    if (mon >= 0 && mon <= 11 && day >= 1 && day <= 31) {
      return dayBounds(yr, mon, day, now);
    }
  }

  // 2. Numeric MM/DD(/YYYY) or MM-DD
  const slashMatch = /\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/.exec(rawLower);
  if (slashMatch) {
    const mon = parseInt(slashMatch[1], 10) - 1;
    const day = parseInt(slashMatch[2], 10);
    const yr = slashMatch[3]
      ? slashMatch[3].length === 2
        ? 2000 + parseInt(slashMatch[3], 10)
        : parseInt(slashMatch[3], 10)
      : y;
    if (mon >= 0 && mon <= 11 && day >= 1 && day <= 31) {
      return dayBounds(yr, mon, day, now);
    }
  }

  // 3. Named month + day: "Dec 16", "December 16th", "Dec 16, 2026"
  const monDayMatch =
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(20\d{2}))?\b/i.exec(
      rawLower,
    );
  if (monDayMatch) {
    const mon = MONTH_MAP[monDayMatch[1].toLowerCase()];
    const day = parseInt(monDayMatch[2], 10);
    const yr = monDayMatch[3] ? parseInt(monDayMatch[3], 10) : y;
    if (mon !== undefined && day >= 1 && day <= 31) {
      return dayBounds(yr, mon, day, now);
    }
  }

  // 3b. Day + named month: "16 Dec", "15th of December"
  const dayMonMatch =
    /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s*,?\s*(20\d{2}))?\b/i.exec(
      rawLower,
    );
  if (dayMonMatch) {
    const day = parseInt(dayMonMatch[1], 10);
    const mon = MONTH_MAP[dayMonMatch[2].toLowerCase()];
    const yr = dayMonMatch[3] ? parseInt(dayMonMatch[3], 10) : y;
    if (mon !== undefined && day >= 1 && day <= 31) {
      return dayBounds(yr, mon, day, now);
    }
  }

  // 4. Ordinal day of month: "on the 15th", "the 15th", "on 15th"
  const ordMatch = /\b(?:on\s+)?(?:the\s+)?(\d{1,2})(?:st|nd|rd|th)\b/i.exec(rawLower);
  if (ordMatch) {
    const day = parseInt(ordMatch[1], 10);
    if (day >= 1 && day <= 31) {
      const targetMonth = day <= d ? m : m - 1;
      const resolved = new Date(y, targetMonth, day);
      return dayBounds(resolved.getFullYear(), resolved.getMonth(), resolved.getDate(), now);
    }
  }

  // 5. Last / past N days or weeks: "last 3 days", "past 5 days", "last 30 days", "nakaraang 7 araw"
  const lastNMatch = /\b(?:last|past|nakaraang?)\s+(\d+)\s+(day|days|araw|week|weeks|linggo)\b/i.exec(rawLower);
  if (lastNMatch) {
    const n = Math.max(1, Math.min(365, parseInt(lastNMatch[1], 10)));
    const isWeeks = /^(week|weeks|linggo)$/i.test(lastNMatch[2]);
    const spanDays = isWeeks ? n * 7 : n;
    const start = new Date(sod.getTime() - (spanDays - 1) * DAY_MS);
    return {
      start,
      end: eod,
      label: isWeeks ? `Last ${n} ${n === 1 ? 'week' : 'weeks'}` : `Last ${n} ${n === 1 ? 'day' : 'days'}`,
      isSpecificDate: true,
    };
  }

  // 6. N days ago: "3 days ago"
  const agoMatch = /\b(\d+)\s+(?:day|days|araw)\s+ago\b/i.exec(rawLower);
  if (agoMatch) {
    const n = Math.max(1, Math.min(365, parseInt(agoMatch[1], 10)));
    const target = new Date(sod.getTime() - n * DAY_MS);
    return dayBounds(target.getFullYear(), target.getMonth(), target.getDate(), now);
  }

  // 7. Relative periods (normalized Taglish + English)
  if (/\byesterday\b|\byesterdays\b/.test(norm) || /\byesterday'?s\b/.test(rawLower)) {
    const yest = new Date(sod.getTime() - DAY_MS);
    return dayBounds(yest.getFullYear(), yest.getMonth(), yest.getDate(), now, 'Yesterday');
  }
  if (/\btoday\b|\btodays\b/.test(norm) || /\btoday'?s\b/.test(rawLower)) {
    return dayBounds(y, m, d, now, 'Today');
  }
  if (/\bthis week\b/.test(norm)) {
    const dow = now.getDay();
    const start = new Date(sod.getTime() - dow * DAY_MS);
    return { start, end: eod, label: 'This week', isSpecificDate: false };
  }
  if (/\blast week\b/.test(norm)) {
    const dow = now.getDay();
    const thisWeekStart = new Date(sod.getTime() - dow * DAY_MS);
    return {
      start: new Date(thisWeekStart.getTime() - 7 * DAY_MS),
      end: new Date(thisWeekStart.getTime() - 1),
      label: 'Last week',
      isSpecificDate: false,
    };
  }
  if (/\bthis month\b/.test(norm)) {
    return { start: new Date(y, m, 1), end: eod, label: 'This month', isSpecificDate: false };
  }
  if (/\blast month\b/.test(norm)) {
    const lm = new Date(y, m - 1, 1);
    return {
      start: lm,
      end: new Date(y, m, 0, 23, 59, 59, 999),
      label: 'Last month',
      isSpecificDate: false,
    };
  }
  if (/\bthis year\b/.test(norm)) {
    return { start: new Date(y, 0, 1), end: eod, label: `In ${y}`, isSpecificDate: false };
  }

  // 8. Day of week ("on Monday", "last Friday", "nung Sabado", "Sunday")
  const dowMatch = /\b(last\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/.exec(norm);
  if (dowMatch) {
    const isExplicitLast = Boolean(dowMatch[1]);
    const targetDow = WEEKDAY_MAP[dowMatch[2]];
    let diff = (now.getDay() - targetDow + 7) % 7;
    if (diff === 0 && isExplicitLast) diff = 7;
    const target = new Date(sod.getTime() - diff * DAY_MS);
    const label = `${WEEKDAY_NAMES[target.getDay()]}, ${SHORT_MONTHS[target.getMonth()]} ${target.getDate()}`;
    return dayBounds(target.getFullYear(), target.getMonth(), target.getDate(), now, label);
  }

  // 9. Named month only ("November", "in Oct", "in December 2026")
  // Carefully guard bare "may" (Tagalog for "has/there is") unless explicitly preceded by month context.
  const monthOnlyMatch =
    /\b(?:(in|last|for|during|of|noong|nung)\s+)?(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)(?:\s+(20\d{2}))?\b/i.exec(
      rawLower,
    );
  if (monthOnlyMatch) {
    const prep = monthOnlyMatch[1]?.toLowerCase();
    const monTok = monthOnlyMatch[2].toLowerCase();
    const yrStr = monthOnlyMatch[3];
    if (monTok === 'may' && !prep && !yrStr && !/\bmay\s+(purchases?|spending|expenses?|history)\b/i.test(rawLower)) {
      return null;
    }
    const mon = MONTH_MAP[monTok];
    if (mon !== undefined) {
      let yr = yrStr ? parseInt(yrStr, 10) : y;
      if (!yrStr && mon > m) yr = y - 1;
      const start = new Date(yr, mon, 1, 0, 0, 0, 0);
      const end = new Date(yr, mon + 1, 0, 23, 59, 59, 999);
      const label = yr !== y ? `${LONG_MONTHS[mon]} ${yr}` : LONG_MONTHS[mon];
      return { start, end, label, isSpecificDate: true };
    }
  }

  return null;
}

function periodRange(
  period: Period | undefined,
  now: Date,
): { start: Date; end: Date; label: string; prevStart?: Date; prevEnd?: Date } {
  const y = now.getFullYear();
  const m = now.getMonth();
  const d = now.getDate();
  const sod = new Date(y, m, d, 0, 0, 0, 0);
  const eod = new Date(y, m, d, 23, 59, 59, 999);

  switch (period ?? 'this_month') {
    case 'today':
      return { start: sod, end: eod, label: 'today', prevStart: new Date(sod.getTime() - DAY_MS), prevEnd: new Date(sod.getTime() - 1) };
    case 'yesterday':
      return { start: new Date(sod.getTime() - DAY_MS), end: new Date(sod.getTime() - 1), label: 'yesterday' };
    case 'this_week': {
      const dow = now.getDay();
      const start = new Date(sod.getTime() - dow * DAY_MS);
      return { start, end: eod, label: 'this week', prevStart: new Date(start.getTime() - 7 * DAY_MS), prevEnd: new Date(start.getTime() - 1) };
    }
    case 'last_week': {
      const dow = now.getDay();
      const thisWeekStart = new Date(sod.getTime() - dow * DAY_MS);
      return { start: new Date(thisWeekStart.getTime() - 7 * DAY_MS), end: new Date(thisWeekStart.getTime() - 1), label: 'last week' };
    }
    case 'last_month':
      return { start: new Date(y, m - 1, 1), end: new Date(y, m, 0, 23, 59, 59, 999), label: 'last month' };
    case 'this_year':
      return { start: new Date(y, 0, 1), end: eod, label: `in ${y}` };
    case 'all':
      return { start: new Date(2000, 0, 1), end: eod, label: 'all time' };
    case 'this_month':
    default:
      return {
        start: new Date(y, m, 1),
        end: eod,
        label: 'this month',
        prevStart: new Date(y, m - 1, 1),
        prevEnd: new Date(y, m, 0, 23, 59, 59, 999),
      };
  }
}

function inRange(tx: Transaction, start: Date, end: Date): boolean {
  const t = new Date(tx.date).getTime();
  return t >= start.getTime() && t <= end.getTime();
}

function isLearningSummaryQuery(rawLower: string, norm: string): boolean {
  if (
    /\bwhat\s+(?:have|did|has)\s+(?:you|eggy|pip)\s+learn(?:ed)?\b/.test(rawLower) ||
    /\bwhat(?:'s|\s+is|\s+have)?\s+(?:eggy|you)\s+learned\b/.test(rawLower) ||
    /\bshow\s+(?:me\s+)?what\s+(?:you(?:'ve|\s+have)?|eggy(?:'s|\s+has)?)\s+learned\b/.test(rawLower) ||
    /\bwhat\s+do\s+you\s+know\s+about\s+me\b/.test(rawLower) ||
    /\bwhat\s+(?:did|have)\s+you\s+notice(?:d)?\b/.test(rawLower) ||
    /\bwhat\s+patterns?\s+(?:did|have)\s+you\b/.test(rawLower) ||
    /\banong?\s+(?:mga\s+)?(?:natutunan|alam)\s+mo\b/.test(rawLower) ||
    /\b(?:natutunan|alam)\s+mo\s+(?:tungkol\s+)?(?:sa\s*akin|sakin)\b/.test(rawLower) ||
    /\b(?:tell\s+me|show(?:\s+me)?|what\s+are)\s+(?:my\s+)?(?:spending\s+)?(?:habits|patterns)\b/.test(rawLower) ||
    /^(?:my\s+)?(?:spending\s+)?(?:habits|patterns)\b/.test(rawLower)
  ) {
    return true;
  }
  return /\b(habit|habits|weak spot|overspend|overspending|tip|tips|advice|pattern|patterns|noticed|natutunan)\b/.test(norm);
}

function buildLearningSummary(ctx: QAContext): QAAnswer {
  const corrections = ctx.corrections ?? [];
  const goals = ctx.goals ?? [];
  const bills = ctx.bills ?? [];
  const expenses = ctx.transactions.filter((t) => t.kind === 'expense');

  // Deduplicate user-taught rules (latest category per phrase wins)
  const ruleMap = new Map<string, { text: string; category: Category }>();
  for (const c of corrections) {
    const k = c.text.trim().toLowerCase();
    if (k) ruleMap.set(k, { text: c.text.trim(), category: c.category });
  }
  const uniqueRules = Array.from(ruleMap.values()).reverse();

  // Brand-new honest reply when 0 transactions logged
  if (ctx.transactions.length === 0) {
    const facts: Array<{ label: string; value: string }> = [
      { label: 'Entries logged', value: '0 so far' },
      {
        label: 'Custom rules',
        value:
          uniqueRules.length > 0
            ? `${uniqueRules.length} (${uniqueRules
                .slice(0, 2)
                .map((r) => `"${r.text}" → ${r.category}`)
                .join(', ')})`
            : 'None yet — tap a category to teach me',
      },
      {
        label: 'Accounts tracked',
        value:
          ctx.wallets.length > 0
            ? `${ctx.wallets.length} ${ctx.wallets.length === 1 ? 'account' : 'accounts'}`
            : 'None yet',
      },
    ];

    const catBudgetSum = ctx.budgets.reduce((a, b) => a + b.limit, 0);
    const monthlyBudget = catBudgetSum > 0 ? catBudgetSum : Math.max(0, ctx.profile?.monthlyBudget ?? 0);
    if (monthlyBudget > 0) {
      facts.push({ label: 'Monthly plan', value: peso(monthlyBudget) });
    }
    if (goals.length > 0) {
      facts.push({ label: 'Savings goals', value: `${goals.length} active` });
    }

    const ruleSnippet =
      uniqueRules.length > 0
        ? ` You've already taught me ${uniqueRules.length} custom ${uniqueRules.length === 1 ? 'rule' : 'rules'} (like mapping "${uniqueRules[0].text}" → ${uniqueRules[0].category}).`
        : '';

    return {
      type: 'learned_summary',
      value: 0,
      answer: `I'm still getting to know your spending! As you log expenses and adjust any categories, I'll learn your go-to spots, busiest days and hours, monthly pace, and custom rules.${ruleSnippet}`,
      recallCard: {
        kind: 'learned',
        title: 'What Eggy learned',
        subtitle: uniqueRules.length > 0 ? `${uniqueRules.length} custom rule${uniqueRules.length === 1 ? '' : 's'} saved` : 'Just getting started',
        facts,
      },
    };
  }

  // Real data analysis
  const habits = computeHabits(ctx.transactions, ctx.subscriptions, goals, ctx.now);

  // Top category & share %
  const totalExp = expenses.reduce((a, t) => a + t.amount, 0);
  const byCat = new Map<string, number>();
  for (const t of expenses) {
    byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount);
  }
  const topCat = Array.from(byCat.entries()).sort((a, b) => b[1] - a[1])[0];
  const topCatShare = topCat && totalExp > 0 ? Math.round((topCat[1] / totalExp) * 100) : 0;

  // Favorite / most frequent merchant
  const byMerchant = new Map<string, { name: string; count: number; total: number }>();
  for (const t of expenses) {
    const raw = (t.merchant || '').trim();
    if (!raw) continue;
    const k = raw.toLowerCase();
    const cur = byMerchant.get(k) ?? { name: raw, count: 0, total: 0 };
    cur.count += 1;
    cur.total += t.amount;
    byMerchant.set(k, cur);
  }
  const favMerchants = Array.from(byMerchant.values()).sort((a, b) => b.count - a.count || b.total - a.total);
  const favSpot = favMerchants[0];

  // Distinct expense days for reliable rhythm summary
  const distinctExpDays = new Set(
    expenses.map((t) => {
      const dt = new Date(t.date);
      return `${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}`;
    }),
  ).size;

  // Monthly pace & budget
  const monthStart = new Date(ctx.now.getFullYear(), ctx.now.getMonth(), 1).getTime();
  const daysInMonth = new Date(ctx.now.getFullYear(), ctx.now.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(1, daysInMonth - ctx.now.getDate() + 1);
  const monthSpent = expenses
    .filter((t) => new Date(t.date).getTime() >= monthStart && new Date(t.date).getTime() <= ctx.now.getTime())
    .reduce((a, t) => a + t.amount, 0);

  const catBudgetSum = ctx.budgets.reduce((a, b) => a + b.limit, 0);
  const totalBudget = catBudgetSum > 0 ? catBudgetSum : Math.max(0, ctx.profile?.monthlyBudget ?? 0);
  const effectiveBudgets: Budget[] =
    ctx.budgets.length > 0
      ? ctx.budgets
      : totalBudget > 0
        ? [{ category: 'Others', limit: totalBudget }]
        : [];

  const health = evaluateMoneyHealth(
    computeHealthInputs(
      {
        transactions: ctx.transactions,
        wallets: ctx.wallets,
        budgets: effectiveBudgets,
        subscriptions: ctx.subscriptions,
        bills,
        loans: ctx.loans,
      },
      ctx.now,
    ),
  );
  const healthLabel =
    health.crisp >= 82 ? 'Strong' : health.crisp >= 62 ? 'Steady' : health.crisp >= 42 ? 'Watch' : 'Tight';

  // Assemble clean structured facts
  const facts: Array<{ label: string; value: string }> = [];
  if (topCat) {
    facts.push({
      label: 'Top category',
      value: `${topCat[0]} · ${peso(Math.round(topCat[1]))} (${topCatShare}%)`,
    });
  }
  if (favSpot) {
    facts.push({
      label: 'Favorite spot',
      value: `${favSpot.name} (${favSpot.count}x · ${peso(Math.round(favSpot.total))})`,
    });
  }
  if (expenses.length >= 2) {
    const dayPart = distinctExpDays >= 2 && habits.topWeekday.avg > 0 ? `${habits.topWeekday.day}s` : '';
    const hourPart = habits.peakHour.count > 0 && habits.peakHour.label !== '—' ? habits.peakHour.label : '';
    const rhythmVal = [dayPart, hourPart].filter(Boolean).join(' · ');
    if (rhythmVal) {
      facts.push({ label: 'Peak time', value: rhythmVal });
    }
  }
  if (uniqueRules.length > 0) {
    const sample = uniqueRules
      .slice(0, 2)
      .map((r) => `${r.text} → ${r.category}`)
      .join(', ');
    facts.push({
      label: 'Custom rules',
      value: `${uniqueRules.length} (${sample})`,
    });
  } else {
    facts.push({
      label: 'Custom rules',
      value: 'None yet — edit any category to teach me',
    });
  }

  if (totalBudget > 0) {
    const remaining = Math.round(totalBudget - monthSpent);
    const safeDaily = remaining > 0 ? Math.round(remaining / daysLeft) : 0;
    facts.push({
      label: 'Monthly pace',
      value:
        remaining >= 0
          ? `${peso(Math.round(monthSpent))} / ${peso(Math.round(totalBudget))} · ${peso(safeDaily)}/day left`
          : `${peso(Math.round(monthSpent))} / ${peso(Math.round(totalBudget))} (${peso(Math.abs(remaining))} over)`,
    });
  } else if (habits.dailyAvg > 0) {
    facts.push({
      label: 'Monthly pace',
      value: `${peso(Math.round(monthSpent))} this month (~${peso(habits.dailyAvg)}/day)`,
    });
  }

  facts.push({
    label: 'Money health',
    value: `${healthLabel} (${Math.round(health.crisp)}/100)`,
  });

  // Build warm, concise, plain-English prose
  const sentences: string[] = [];

  if (topCat && favSpot) {
    sentences.push(
      `Here's what I've learned so far: ${topCat[0]} leads your spending at ${peso(Math.round(topCat[1]))} (${topCatShare}%), and ${favSpot.name} is your most frequent spot (${favSpot.count}x).`,
    );
  } else if (topCat) {
    sentences.push(
      `Here's what I've learned so far: ${topCat[0]} is your biggest spending category at ${peso(Math.round(topCat[1]))} (${topCatShare}%).`,
    );
  } else {
    sentences.push(`You've logged ${ctx.transactions.length} ${ctx.transactions.length === 1 ? 'entry' : 'entries'} so far.`);
  }

  if (distinctExpDays >= 2 && habits.topWeekday.avg > 0) {
    const hourNote =
      habits.peakHour.count >= 2 && habits.peakHour.label !== '—' ? ` around ${habits.peakHour.label}` : '';
    sentences.push(
      `Your heaviest spending tends to happen on ${habits.topWeekday.day}s (~${peso(habits.topWeekday.avg)}/day)${hourNote}.`,
    );
  }

  if (uniqueRules.length > 0) {
    const firstRule = uniqueRules[0];
    const secondRule = uniqueRules[1];
    const exampleText = secondRule
      ? `like mapping "${firstRule.text}" → ${firstRule.category} and "${secondRule.text}" → ${secondRule.category}`
      : `mapping "${firstRule.text}" → ${firstRule.category}`;
    sentences.push(
      `You taught me ${uniqueRules.length} custom ${uniqueRules.length === 1 ? 'rule' : 'rules'} (${exampleText}).`,
    );
  }

  if (totalBudget > 0) {
    const remaining = Math.round(totalBudget - monthSpent);
    const safeDaily = remaining > 0 ? Math.round(remaining / daysLeft) : 0;
    const paceLine =
      remaining >= 0
        ? `This month you've spent ${peso(Math.round(monthSpent))} of ${peso(Math.round(totalBudget))} — about ${peso(safeDaily)}/day safe to spend.`
        : `This month you've spent ${peso(Math.round(monthSpent))} against your ${peso(Math.round(totalBudget))} budget (${peso(Math.abs(remaining))} over).`;
    sentences.push(`${paceLine} ${health.advice}`);
  } else {
    sentences.push(health.advice);
  }

  const ruleSubtitle =
    uniqueRules.length > 0 ? ` · ${uniqueRules.length} custom ${uniqueRules.length === 1 ? 'rule' : 'rules'}` : '';

  return {
    type: 'learned_summary',
    value: Math.round(health.crisp),
    answer: sentences.join(' '),
    recallCard: {
      kind: 'learned',
      title: 'What Eggy learned',
      subtitle: `From ${ctx.transactions.length} logged ${ctx.transactions.length === 1 ? 'entry' : 'entries'}${ruleSubtitle}`,
      facts,
    },
  };
}

function isPurchaseRecallQuery(rawLower: string, norm: string, dateScope: DateScope | null): boolean {
  // Never steal explicit balance, utang/loan, subscription total, budget, top, biggest, or income aggregate queries
  if (
    /\b(balance|balanse|perang natitira|left in|how much money|total money|my wallets|my accounts)\b/.test(norm) ||
    /\b(debt|owe|owes|owed|loan|loans|installment|installments|spaylater|billease|homecredit)\b/.test(norm) ||
    /\b(budget|limit)\b/.test(norm) ||
    /\b(biggest|largest|pinakamalaki|highest|most expensive)\b/.test(norm) ||
    /\b(top|most|madalas|palagi|where.*money|saan.*napunta|favorite)\b/.test(norm) ||
    /\b(income|earned|salary|allowance|kita|pumasok|received)\b/.test(norm)
  ) {
    return false;
  }

  // Keep classic "magkano / how much did I spend on X" aggregate queries on their existing handlers
  // UNLESS the user asked for a specific calendar date / last N days / "how many times"
  const isHowMuchAggregate =
    /^(?:how much|magkano)\b/.test(rawLower) && !/\b(?:how many times|ilang beses)\b/.test(rawLower);
  if (isHowMuchAggregate && (!dateScope || !dateScope.isSpecificDate)) {
    return false;
  }

  // Explicit purchase / date / item recall phrasing (English & Taglish)
  if (
    /\b(?:what|ano|anong|anu)\s+(?:all\s+)?(?:did\s+i|have\s+i|ko|ako|mga)?\s*(?:buy|bought|purchase|purchased|binili|bumili|nabili|gastos|spent)\b/.test(
      rawLower,
    ) ||
    /\b(?:what|ano|anong)\s+(?:did\s+i|have\s+i)\s+(?:buy|bought|spend\s+on|purchase)\b/.test(norm) ||
    /\b(?:when|kelan|kailan)\s+(?:did\s+i|was|have\s+i|ako|ko)\b/.test(rawLower) ||
    /\b(?:have\s+i|did\s+i)\s+(?:ever\s+)?(?:bought|buy|purchase|purchased|order|ordered|spend|spent|eat|ate)\b/.test(
      rawLower,
    ) ||
    /\b(?:bumili|binili|may\s+binili)\s+ba\s+(?:ako|ko)\b/.test(rawLower) ||
    /\bmga\s+(?:binili|gastos|nabili|pinamili)\s+(?:ko|namin|natin)\b/.test(rawLower) ||
    /\b(?:how\s+many\s+times|ilang\s+beses)\b/.test(rawLower) ||
    /\b(?:what\s+was\s+my\s+)?(?:last|latest|most\s+recent)\s+(?:purchase|expense|thing\s+i\s+bought|bought)\b/.test(
      rawLower,
    ) ||
    /\b(?:everything\s+i\s+(?:bought|buy|purchased|spent)|all\s+(?:of\s+)?my\s+(?:purchases?|expenses?|spending|transactions?)|(?:show|list|recall|view|see)\s+(?:all\s+)?(?:my\s+)?(?:\w+\s+)?(?:purchases?|expenses?|spending|history|transactions?))\b/.test(
      rawLower,
    ) ||
    /\b(?:history\s+of\s+\w+|\w+\s+(?:purchase\s+)?history|purchase\s+history|spending\s+history)\b/.test(rawLower) ||
    /\b(?:today'?s|yesterday'?s)\s+(?:spending|purchases?|expenses?)\b/.test(rawLower) ||
    /\bpurchases?\s+(?:on|in|for|from|today|yesterday|this|last|past)\b/.test(rawLower) ||
    /\b(?:all\s+my|my\s+all)\s+\w+\s+(?:purchases?|expenses?)\b/.test(rawLower) ||
    /\bano\s+(?:mga\s+)?(?:binili|gastos)\s+ko\b/.test(rawLower)
  ) {
    return true;
  }

  // Specific calendar date, weekday, or last-N-days query (e.g. "Dec 16", "on Dec 15", "12/16", "2026-12-16",
  // "on the 15th", "last 7 days", "on Monday", "nung Sabado", "in November")
  if (dateScope && dateScope.isSpecificDate) {
    return true;
  }

  return false;
}

function extractRecallKeyword(rawLower: string, norm: string, matchedWallet?: Wallet): string {
  // Remove ISO dates, slash dates, ordinals, and pure numbers before tokenizing
  let cleaned = norm
    .replace(/\b20\d{2}-\d{1,2}-\d{1,2}\b/g, ' ')
    .replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g, ' ')
    .replace(/\b\d{1,2}(?:st|nd|rd|th)\b/g, ' ')
    .replace(/\b\d+(?:\.\d+)?\b/g, ' ');

  // Remove matched wallet name tokens only when preceded by a wallet preposition (e.g. "via GCash")
  if (matchedWallet) {
    const wTokens = matchedWallet.name.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
    if (wTokens && new RegExp(`\\b(?:via|using|from|on|in|sa|with)\\s+${wTokens.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(rawLower)) {
      cleaned = cleaned.replace(new RegExp(`\\b${wTokens.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g'), ' ');
      if (matchedWallet.key) {
        cleaned = cleaned.replace(new RegExp(`\\b${matchedWallet.key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g'), ' ');
      }
    }
  }

  const tokens = cleaned
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !RECALL_STOPWORDS.has(t));

  // Also check rawLower for Taglish words that normalize() might have mapped away (e.g. "kape", "pagkain")
  if (tokens.length === 0) {
    const rawTokens = rawLower
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 2 && !RECALL_STOPWORDS.has(t) && !/^\d+(?:\.\d+)?$/.test(t));
    return rawTokens.slice(0, 3).join(' ');
  }

  return tokens.slice(0, 3).join(' ');
}

function matchesRecallKeyword(tx: Transaction, keyword: string): boolean {
  const kw = keyword.toLowerCase().trim();
  if (!kw) return true;

  const haystack = `${tx.merchant ?? ''} ${tx.note ?? ''} ${tx.rawText ?? ''} ${tx.category} ${tx.person ?? ''}`.toLowerCase();
  if (haystack.includes(kw)) return true;

  const alias = RECALL_ALIASES[kw];
  if (alias) {
    if (alias.category && tx.category === alias.category) return true;
    if (alias.terms.some((term) => haystack.includes(term))) return true;
  }

  // Multi-word keyword fallback: match if every token appears or matches an alias
  const parts = kw.split(/\s+/).filter((p) => p.length >= 2);
  if (parts.length > 1) {
    return parts.every((p) => {
      if (haystack.includes(p)) return true;
      const pAlias = RECALL_ALIASES[p];
      if (!pAlias) return false;
      return (pAlias.category && tx.category === pAlias.category) || pAlias.terms.some((t) => haystack.includes(t));
    });
  }

  // Single token singular/plural tolerance (e.g. "coffees" -> "coffee", "burgers" -> "burger")
  if (kw.endsWith('s') && kw.length >= 4) {
    const singular = kw.slice(0, -1);
    if (haystack.includes(singular)) return true;
    const sAlias = RECALL_ALIASES[singular];
    if (sAlias) {
      if (sAlias.category && tx.category === sAlias.category) return true;
      if (sAlias.terms.some((t) => haystack.includes(t))) return true;
    }
  }

  return false;
}

function buildPurchaseRecallAnswer(
  rawLower: string,
  norm: string,
  dateScope: DateScope | null,
  matchedWallet: Wallet | undefined,
  ctx: QAContext,
): QAAnswer {
  const isLatestQuery =
    /\b(?:last|latest|most\s+recent)\s+(?:purchase|expense|thing\s+i\s+bought|bought)\b/.test(rawLower) ||
    /^(?:latest|last)\s+purchase\b/.test(rawLower);
  const isWhenQuery = /\b(?:when|kelan|kailan)\b/.test(rawLower);
  const isCountQuery = /\b(?:how\s+many\s+times|ilang\s+beses)\b/.test(rawLower);
  const isHaveBoughtQuery =
    /\b(?:have\s+i|did\s+i)\s+(?:ever\s+)?(?:bought|buy|purchase|purchased|order|ordered)\b/.test(rawLower) ||
    /\b(?:bumili|binili|may\s+binili)\s+ba\b/.test(rawLower);

  // Only treat wallet as a filter when explicitly used with a wallet preposition (e.g. "via GCash", "on BPI")
  const walletFilter =
    matchedWallet &&
    new RegExp(
      `\\b(?:via|using|from|on|in|sa|with)\\s+${matchedWallet.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
    ).test(rawLower)
      ? matchedWallet
      : undefined;

  const keyword = isLatestQuery ? '' : extractRecallKeyword(rawLower, norm, walletFilter);
  const aliasInfo = keyword ? RECALL_ALIASES[keyword] : undefined;
  const displayKeyword = aliasInfo?.display ?? keyword;

  const walletById = new Map(ctx.wallets.map((w) => [w.id, w.name]));

  // Start with expenses sorted newest-first
  let matched = ctx.transactions
    .filter((t) => t.kind === 'expense')
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (dateScope) {
    matched = matched.filter((t) => inRange(t, dateScope.start, dateScope.end));
  }
  if (walletFilter) {
    matched = matched.filter((t) => t.walletId === walletFilter.id);
  }
  if (keyword) {
    matched = matched.filter((t) => matchesRecallKeyword(t, keyword));
  }

  const toCardItem = (tx: Transaction) => ({
    id: tx.id,
    title: tx.merchant || tx.note || tx.category,
    dateLabel: formatDateTimeLabel(tx.date, ctx.now),
    wallet: walletById.get(tx.walletId) ?? 'Wallet',
    category: tx.category,
    amount: tx.amount,
    kind: tx.kind,
  });

  // 1. Latest / last purchase
  if (isLatestQuery) {
    const latest = matched[0];
    if (!latest) {
      return {
        type: 'purchase_recall',
        value: 0,
        answer: dateScope
          ? `No purchases logged for ${dateScope.label.toLowerCase()} yet.`
          : "You haven't logged any purchases yet.",
      };
    }
    const item = toCardItem(latest);
    return {
      type: 'purchase_recall',
      value: latest.amount,
      answer: `Your latest purchase was ${item.title} for ${peso(item.amount)} (${item.category}) via ${item.wallet} on ${item.dateLabel}.`,
      recallCard: {
        kind: 'purchases',
        title: 'Latest purchase',
        subtitle: item.dateLabel,
        totalAmount: item.amount,
        items: [item],
      },
    };
  }

  // Scope description for human replies
  const scopeParts: string[] = [];
  if (dateScope) {
    const lbl = dateScope.label;
    scopeParts.push(/^(Today|Yesterday|This |Last |In )/i.test(lbl) ? lbl.toLowerCase() : `on ${lbl}`);
  }
  if (walletFilter) {
    scopeParts.push(`via ${walletFilter.name}`);
  }
  const scopeSuffix = scopeParts.length > 0 ? ` ${scopeParts.join(' ')}` : '';

  // 2. Zero matches
  if (matched.length === 0) {
    if (keyword) {
      return {
        type: 'purchase_recall',
        value: 0,
        answer: isHaveBoughtQuery
          ? `No purchases matching "${displayKeyword}"${scopeSuffix} so far.`
          : `I couldn't find any "${displayKeyword}" purchases${scopeSuffix} yet.`,
      };
    }
    return {
      type: 'purchase_recall',
      value: 0,
      answer: dateScope
        ? `No purchases logged ${scopeSuffix.trim()} yet.`
        : "You haven't logged any purchases yet. Tell me what you spent and I'll remember every date and item for you.",
    };
  }

  const total = Math.round(matched.reduce((a, t) => a + t.amount, 0) * 100) / 100;
  const items = matched.slice(0, 20).map(toCardItem);
  const latest = items[0];
  const count = matched.length;

  // Card title & subtitle
  let cardTitle = 'Purchases';
  if (keyword && dateScope) {
    cardTitle = `${titleCase(displayKeyword)} · ${dateScope.label}`;
  } else if (keyword) {
    cardTitle = `${titleCase(displayKeyword)} history`;
  } else if (dateScope) {
    cardTitle = `Purchases · ${dateScope.label}`;
  } else {
    cardTitle = 'All purchases';
  }
  const cardSubtitle = `${count} ${count === 1 ? 'entry' : 'entries'}${walletFilter ? ` · ${walletFilter.name}` : ''}`;

  // Tailored natural-language prose by question style
  let answer: string;
  if (isWhenQuery && keyword) {
    answer =
      count === 1
        ? `You bought ${latest.title} for ${peso(latest.amount)} via ${latest.wallet} on ${latest.dateLabel}.`
        : `You bought ${displayKeyword} ${count} times${scopeSuffix} totaling ${peso(total)} — most recently ${latest.title} (${peso(latest.amount)}) via ${latest.wallet} on ${latest.dateLabel}.`;
  } else if (isCountQuery && keyword) {
    answer = `You bought ${displayKeyword} ${count} ${count === 1 ? 'time' : 'times'}${scopeSuffix}, totaling ${peso(total)}. Most recent: ${latest.title} (${peso(latest.amount)}) on ${latest.dateLabel}.`;
  } else if (isHaveBoughtQuery && keyword) {
    answer = `Yes — ${count} ${count === 1 ? 'time' : 'times'}${scopeSuffix} totaling ${peso(total)}. Latest: ${latest.title} (${peso(latest.amount)}) via ${latest.wallet} on ${latest.dateLabel}.`;
  } else {
    const inlinePreview = items
      .slice(0, 3)
      .map((it) => `${it.title} (${peso(it.amount)} · ${it.dateLabel})`)
      .join(', ');
    const moreText = count > 3 ? `, plus ${count - 3} more below` : '';
    const subject = keyword ? `${displayKeyword} ${count === 1 ? 'purchase' : 'purchases'}` : count === 1 ? 'purchase' : 'purchases';
    answer = `You logged ${count} ${subject}${scopeSuffix} totaling ${peso(total)}: ${inlinePreview}${moreText}.`;
  }

  return {
    type: 'purchase_recall',
    value: total,
    answer,
    recallCard: {
      kind: 'purchases',
      title: cardTitle,
      subtitle: cardSubtitle,
      totalAmount: total,
      items,
    },
  };
}

export function answerQuestion(
  text: string,
  ctx: QAContext,
  classifyCategory?: (phrase: string) => Category | undefined,
): QAAnswer {
  const rawLower = text.toLowerCase().trim();
  const norm = normalize(text);
  const ent = extractEntities(text, ctx.now, ctx.wallets);
  const range = periodRange(ent.period, ctx.now);

  // 0. Smart Affordability Advisor ("can i afford 1500?", "kaya pa ba 800?", "pwede pa ba bumili ng 2k?")
  if (/\b(afford|kaya|kasya|can i buy|should i buy|buy.*for)\b/.test(norm) && ent.amount && ent.amount > 0) {
    const liquid = ctx.wallets.filter((w) => w.type !== 'credit').reduce((a, w) => a + w.balance, 0);
    const horizon = ctx.now.getTime() + 14 * DAY_MS;
    const dueSubs = ctx.subscriptions
      .filter((s) => s.active && new Date(s.nextDue).getTime() <= horizon)
      .reduce((a, s) => a + s.amount, 0);
    const dueLoans = ctx.loans
      .filter((l) => !l.settled && l.direction === 'owe' && l.dueDate && new Date(l.dueDate).getTime() <= horizon)
      .reduce((a, l) => a + (l.installment ? l.installment.amountEach : l.principal - l.paid), 0);
    const upcoming = Math.round(dueSubs + dueLoans);
    const safeSpend = Math.round(liquid - upcoming);
    const after = safeSpend - ent.amount;

    const monthStart = new Date(ctx.now.getFullYear(), ctx.now.getMonth(), 1).getTime();
    const monthSpent = ctx.transactions
      .filter((t) => t.kind === 'expense' && new Date(t.date).getTime() >= monthStart)
      .reduce((a, t) => a + t.amount, 0);
    const totalBudget = ctx.budgets.reduce((a, b) => a + b.limit, 0) || Math.max(0, ctx.profile?.monthlyBudget ?? 0);
    const budgetLeft = Math.round(totalBudget - monthSpent);

    if (ctx.wallets.length === 0) {
      return {
        type: 'affordability',
        value: 0,
        answer: `Add a wallet or bank balance first so I can check if ${peso(ent.amount)} fits comfortably.`,
      };
    }

    if (after >= 2500 && (totalBudget === 0 || ent.amount <= budgetLeft)) {
      const budgetNote =
        totalBudget > 0 ? ` (and ${peso(Math.max(0, budgetLeft - ent.amount))} left in this month's budget)` : '';
      return {
        type: 'affordability',
        value: after,
        answer: `Yes, comfortably. After setting aside ${peso(upcoming)} for upcoming dues, you'd still have ${peso(after)} free${budgetNote}.`,
        breakdown: [
          { label: 'Available balance', value: Math.round(liquid) },
          { label: 'Upcoming 14-day dues', value: upcoming },
          { label: 'Left after purchase', value: after },
        ],
      };
    }
    if (after >= 0) {
      return {
        type: 'affordability',
        value: after,
        answer: `It's tight. You can cover ${peso(ent.amount)}, but once ${peso(upcoming)} in upcoming dues hit you'd be down to ${peso(after)}.`,
        breakdown: [
          { label: 'Safe to spend now', value: safeSpend },
          { label: 'Left after purchase', value: after },
        ],
      };
    }
    return {
      type: 'affordability',
      value: after,
      answer: `Hold off on ${peso(ent.amount)}. Once ${peso(upcoming)} in upcoming bills & loans hit, this would leave you ${peso(Math.abs(after))} short.`,
    };
  }

  // 0a. "What Has Eggy Learned?" Intelligence Summary & Habits
  if (isLearningSummaryQuery(rawLower, norm)) {
    return buildLearningSummary(ctx);
  }

  // 0b. Full Date, Relative-Date & Purchase History Recall
  const dateScope = parseDateQuery(rawLower, norm, ctx.now);
  if (isPurchaseRecallQuery(rawLower, norm, dateScope)) {
    const matchedWallet =
      ent.walletId || ent.walletKey
        ? matchWalletInList(ctx.wallets, ent.walletName ?? ent.walletKey, ent.walletId)
        : undefined;
    return buildPurchaseRecallAnswer(rawLower, norm, dateScope, matchedWallet, ctx);
  }

  // 1. Balance question ("balance ko?", "magkano nasa seabank?", "total money")
  if (
    /\b(balance|balanse|perang natitira|natitira|left in|nasa|how much money|total money|how much do i have|my wallets|my accounts)\b/.test(
      norm,
    )
  ) {
    if (ent.walletId || ent.walletKey) {
      const w = matchWalletInList(ctx.wallets, ent.walletName ?? ent.walletKey, ent.walletId);
      if (w) {
        return {
          type: 'wallet_balance',
          value: w.balance,
          answer: `Your ${w.name} has ${peso(w.balance)} right now.`,
        };
      }
      return {
        type: 'wallet_balance',
        value: 0,
        answer: `I couldn't find a wallet matching "${ent.walletName ?? ent.walletKey}". Add it in the Wallets tab to track it.`,
      };
    }
    const liquid = ctx.wallets.filter((w) => w.type !== 'credit');
    if (liquid.length === 0) {
      return {
        type: 'total_balance',
        value: 0,
        answer: 'You have no wallets added yet. Head to the Wallets tab to add your banks or e-wallets.',
      };
    }
    const total = liquid.reduce((a, w) => a + w.balance, 0);
    return {
      type: 'total_balance',
      value: total,
      answer: `You have ${peso(total)} across ${liquid.length} ${liquid.length === 1 ? 'wallet' : 'wallets'}.`,
      breakdown: liquid.map((w) => ({ label: w.name, value: w.balance })),
    };
  }

  // 2. Utang / loans ("sino may utang sakin?", "magkano utang ko?", "installments")
  if (/\b(debt|owe|owes|owed|loan|loans|installment|installments|spaylater|billease|homecredit)\b/.test(norm)) {
    const active = ctx.loans.filter((l) => !l.settled);
    const owedToMe = active.filter((l) => l.direction === 'owed');
    const iOwe = active.filter((l) => l.direction === 'owe');
    const sumOwed = owedToMe.reduce((a, l) => a + Math.max(0, l.principal - l.paid), 0);
    const sumOwe = iOwe.reduce((a, l) => a + Math.max(0, l.principal - l.paid), 0);

    if (/\b(owes me|may debt me|sino|collect|owed to me)\b/.test(norm) || (norm.includes('me') && !norm.includes('i owe'))) {
      if (owedToMe.length === 0) {
        return { type: 'loans_owed', value: 0, answer: 'Walang may utang sa iyo right now. Clean slate!' };
      }
      const list = owedToMe.map((l) => `${l.person} (${peso(l.principal - l.paid)})`).join(', ');
      return {
        type: 'loans_owed',
        value: sumOwed,
        answer: `Total owed to you is ${peso(sumOwed)}: ${list}.`,
        breakdown: owedToMe.map((l) => ({ label: l.person, value: l.principal - l.paid })),
      };
    }

    if (iOwe.length === 0 && owedToMe.length === 0) {
      return { type: 'loans_summary', value: 0, answer: 'Zero active utang or installments right now!' };
    }
    return {
      type: 'loans_summary',
      value: sumOwe,
      answer: `You owe ${peso(sumOwe)} (${iOwe.length} active) and friends owe you ${peso(sumOwed)} (${owedToMe.length}).`,
      breakdown: [
        ...iOwe.map((l) => ({ label: `Owe ${l.person}`, value: l.principal - l.paid })),
        ...owedToMe.map((l) => ({ label: `${l.person} owes you`, value: l.principal - l.paid })),
      ],
    };
  }

  // 3. Subscriptions ("magkano subscriptions ko?", "monthly subs")
  if (/\b(sub|subs|subscription|subscriptions|netflix|spotify|renew|renewal)\b/.test(norm)) {
    const active = ctx.subscriptions.filter((s) => s.active);
    if (active.length === 0) {
      return {
        type: 'subscriptions',
        value: 0,
        answer: 'You have no active subscriptions tracked yet.',
      };
    }
    const monthly = active.reduce(
      (a, s) => a + (s.cycle === 'yearly' ? s.amount / 12 : s.cycle === 'weekly' ? s.amount * 4.33 : s.amount),
      0,
    );
    const yearly = monthly * 12;
    return {
      type: 'subscriptions',
      value: Math.round(monthly),
      answer: `You have ${active.length} active subscriptions totaling ~${peso(Math.round(monthly))}/month (${peso(Math.round(yearly))}/year).`,
      breakdown: active.map((s) => ({ label: s.name, value: s.amount })),
    };
  }

  // 4. Budget remaining ("budget ko sa food?", "how much budget left")
  if (/\b(budget|limit|remaining|kasya)\b/.test(norm)) {
    const monthRange = periodRange('this_month', ctx.now);
    const monthExp = ctx.transactions.filter((t) => t.kind === 'expense' && inRange(t, monthRange.start, monthRange.end));
    if (ent.categoryHint) {
      const b = ctx.budgets.find((x) => x.category === ent.categoryHint);
      const spent = monthExp.filter((t) => t.category === ent.categoryHint).reduce((a, t) => a + t.amount, 0);
      if (b) {
        const left = b.limit - spent;
        return {
          type: 'budget_category',
          value: left,
          answer:
            left >= 0
              ? `${ent.categoryHint} budget: ${peso(spent)} of ${peso(b.limit)} used — ${peso(left)} left this month.`
              : `${ent.categoryHint} is over budget by ${peso(-left)} (${peso(spent)} / ${peso(b.limit)}).`,
        };
      }
    }
    const totalLimit = ctx.budgets.reduce((a, b) => a + b.limit, 0) || Math.max(0, ctx.profile?.monthlyBudget ?? 0);
    const totalSpent = monthExp.reduce((a, t) => a + t.amount, 0);
    if (totalLimit === 0) {
      return {
        type: 'budget_total',
        value: totalSpent,
        answer: `You haven't set a monthly budget yet. You've spent ${peso(totalSpent)} so far this month.`,
      };
    }
    const left = totalLimit - totalSpent;
    return {
      type: 'budget_total',
      value: left,
      answer:
        left >= 0
          ? `You've spent ${peso(totalSpent)} of your ${peso(totalLimit)} monthly budget (${peso(left)} left).`
          : `Careful! You're ${peso(-left)} over your ${peso(totalLimit)} monthly budget.`,
    };
  }

  // 5. Top merchants / where does my money go
  if (/\b(top|most|madalas|palagi|where.*money|saan.*napunta|favorite)\b/.test(norm)) {
    const exp = ctx.transactions.filter((t) => t.kind === 'expense' && inRange(t, range.start, range.end));
    const byMerchant = new Map<string, number>();
    for (const t of exp) {
      const k = t.merchant || t.category;
      byMerchant.set(k, (byMerchant.get(k) ?? 0) + t.amount);
    }
    const top = Array.from(byMerchant.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    if (top.length === 0) return { type: 'top_merchants', value: 0, answer: `No expenses logged ${range.label} yet.` };
    const summary = top
      .slice(0, 3)
      .map(([k, v], i) => `${i + 1}. ${k} (${peso(v)})`)
      .join(', ');
    return {
      type: 'top_merchants',
      value: top[0][1],
      answer: `Top spending spots ${range.label}: ${summary}.`,
      breakdown: top.map(([label, value]) => ({ label, value })),
    };
  }

  // 6. Biggest expense
  if (/\b(biggest|largest|pinakamalaki|highest|most expensive)\b/.test(norm)) {
    const exp = ctx.transactions.filter((t) => t.kind === 'expense' && inRange(t, range.start, range.end));
    if (exp.length === 0) return { type: 'biggest_expense', value: 0, answer: `No expenses logged ${range.label}.` };
    const big = exp.reduce((a, b) => (b.amount > a.amount ? b : a));
    return {
      type: 'biggest_expense',
      value: big.amount,
      answer: `Your biggest expense ${range.label} was ${peso(big.amount)} at ${big.merchant || big.category} (${formatDateTimeLabel(big.date, ctx.now)}).`,
    };
  }

  // 7. Income total
  if (/\b(income|earned|salary|allowance|kita|pumasok|received)\b/.test(norm)) {
    const inc = ctx.transactions.filter((t) => t.kind === 'income' && inRange(t, range.start, range.end));
    const total = inc.reduce((a, t) => a + t.amount, 0);
    return {
      type: 'income_total',
      value: total,
      answer: `You received ${peso(total)} in income ${range.label} across ${inc.length} entries.`,
    };
  }

  // 8. Category, wallet-specific, or overall spending
  const exp = ctx.transactions.filter((t) => t.kind === 'expense' && inRange(t, range.start, range.end));
  let targetCategory = ent.categoryHint as Category | undefined;
  if (!targetCategory && ent.merchant && classifyCategory && /\b(spent|how much|total|spend|spending|cost)\b/.test(norm)) {
    const mLower = ent.merchant.toLowerCase();
    const merchantMatches = exp.filter((t) => (t.merchant ?? '').toLowerCase().includes(mLower));
    if (merchantMatches.length > 0) {
      const mTotal = merchantMatches.reduce((a, t) => a + t.amount, 0);
      return {
        type: 'merchant_spending',
        value: mTotal,
        answer: `You spent ${peso(mTotal)} on ${ent.merchant} ${range.label} (${merchantMatches.length}x).`,
      };
    }
    targetCategory = classifyCategory(ent.merchant);
  }

  if (targetCategory) {
    const catExp = exp.filter((t) => t.category === targetCategory);
    const total = catExp.reduce((a, t) => a + t.amount, 0);
    let comp = '';
    if (range.prevStart && range.prevEnd) {
      const prev = ctx.transactions
        .filter((t) => t.kind === 'expense' && t.category === targetCategory && inRange(t, range.prevStart!, range.prevEnd!))
        .reduce((a, t) => a + t.amount, 0);
      if (prev > 0) {
        const pct = Math.round(((total - prev) / prev) * 100);
        comp = pct >= 0 ? ` (${pct}% higher than previous period)` : ` (${Math.abs(pct)}% lower than previous period)`;
      }
    }
    return {
      type: 'category_spending',
      value: total,
      answer: `You spent ${peso(total)} on ${targetCategory} ${range.label}${comp}.`,
    };
  }

  // Wallet-filtered spending ("how much did I spend on SeaBank this month?")
  if ((ent.walletId || ent.walletKey) && /\b(spent|spend|spending|how much|total)\b/.test(norm)) {
    const w = matchWalletInList(ctx.wallets, ent.walletName ?? ent.walletKey, ent.walletId);
    if (w) {
      const wExp = exp.filter((t) => t.walletId === w.id);
      const total = wExp.reduce((a, t) => a + t.amount, 0);
      return {
        type: 'wallet_spending',
        value: total,
        answer: `You spent ${peso(total)} via ${w.name} ${range.label} across ${wExp.length} entries.`,
      };
    }
  }

  if (/\b(spent|spend|spending|how much|total|summary|compare)\b/.test(norm) || ent.period) {
    const total = exp.reduce((a, t) => a + t.amount, 0);
    const byCat = new Map<string, number>();
    for (const t of exp) byCat.set(t.category, (byCat.get(t.category) ?? 0) + t.amount);
    const breakdown = Array.from(byCat.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value]) => ({ label, value }));
    let comp = '';
    if (range.prevStart && range.prevEnd) {
      const prev = ctx.transactions
        .filter((t) => t.kind === 'expense' && inRange(t, range.prevStart!, range.prevEnd!))
        .reduce((a, t) => a + t.amount, 0);
      if (prev > 0) {
        const pct = Math.round(((total - prev) / prev) * 100);
        comp = pct >= 0 ? ` — up ${pct}% vs previous period` : ` — down ${Math.abs(pct)}% vs previous period`;
      }
    }
    return {
      type: 'total_spending',
      value: total,
      answer: `Total spending ${range.label} is ${peso(total)} across ${exp.length} transactions${comp}.`,
      breakdown,
    };
  }

  // Direct mention of a wallet name without extra keywords ("SeaBank?")
  if (ent.walletId || ent.walletKey) {
    const w = matchWalletInList(ctx.wallets, ent.walletName ?? ent.walletKey, ent.walletId);
    if (w) {
      return {
        type: 'wallet_balance',
        value: w.balance,
        answer: `Your ${w.name} balance is ${peso(w.balance)}.`,
      };
    }
  }

  return {
    type: 'fallback',
    answer:
      'Try asking: "What have you learned about me?", "What did I buy today?", "When did I buy coffee?", or "Can I afford 1,500?"',
  };
}
