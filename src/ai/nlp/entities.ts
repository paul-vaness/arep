/**
 * STEP 4 OF THE NLP PIPELINE — ENTITY EXTRACTION (RULES + GAZETTEERS)
 * -------------------------------------------------------------------
 * Extracts structured slots from a free-form Taglish/English message:
 *   - amount:      150, 1500, 249.50
 *   - walletKey:   source wallet ("gcash", "maya", "bpi", "bdo", "cash", ...)
 *   - toWalletKey: destination wallet for transfers ("cash in 1000 gcash from bpi")
 *   - person:      friend/family name ("lent 500 kay mark", "baon from mama")
 *   - date:        ISO date ("yesterday", "last friday", "dec 5", "12/05", "3 days ago")
 *   - cycle:       recurring billing cycle ("monthly", "weekly", "yearly")
 *   - period:      query time window ("this_month", "last_week", "today", ...)
 *   - merchant:    remaining salient phrase ("Jollibee", "Grab", "Meralco")
 *
 * Pure TypeScript — no Node APIs — runs directly in React Native (Hermes).
 */
import { normalize, parseAmount, titleCase } from './normalize';

export type Period =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'last_month'
  | 'this_year'
  | 'all';

export interface Entities {
  amount?: number;
  walletKey?: string;
  toWalletKey?: string;
  merchant?: string;
  person?: string;
  date?: string; // ISO
  cycle?: 'weekly' | 'monthly' | 'yearly';
  period?: Period;
  categoryHint?: string;
}

/** Gazetteer of Philippine e-wallets, banks, cash, and credit cards. */
export const WALLET_KEYS: Record<string, string> = {
  gcash: 'gcash',
  maya: 'maya',
  gotyme: 'gotyme',
  shopeepay: 'shopeepay',
  grabpay: 'grabpay',
  bpi: 'bpi',
  bdo: 'bdo',
  unionbank: 'unionbank',
  ub: 'unionbank',
  metrobank: 'metrobank',
  landbank: 'landbank',
  lbp: 'landbank',
  securitybank: 'securitybank',
  rcbc: 'rcbc',
  seabank: 'seabank',
  cimb: 'cimb',
  cash: 'cash',
  wallet: 'cash',
  credit: 'credit',
  creditcard: 'credit',
  cc: 'credit',
};

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

const MONTHS: Record<string, number> = {
  jan: 0, january: 0,
  feb: 1, february: 1,
  mar: 2, march: 2,
  apr: 3, april: 3,
  may: 4,
  jun: 5, june: 5,
  jul: 6, july: 6,
  aug: 7, august: 7,
  sep: 8, sept: 8, september: 8,
  oct: 9, october: 9,
  nov: 10, november: 10,
  dec: 11, december: 11,
};

const HONORIFICS = new Set(['ate', 'kuya', 'tita', 'tito', 'mama', 'papa', 'nanay', 'tatay', 'lola', 'lolo', 'maam', 'sir', 'bro', 'sis', 'mang', 'aling', 'manong', 'mrs', 'mr', 'ms', 'dra', 'dr']);

const NOT_A_PERSON = new Set([
  'school', 'work', 'home', 'office', 'mall', 'dorm', 'house', 'class', 'uni', 'college',
  'food', 'lunch', 'dinner', 'breakfast', 'merienda', 'snacks', 'grocery', 'groceries',
  'transport', 'bills', 'rent', 'wifi', 'internet', 'electric', 'water', 'load', 'data',
  'today', 'yesterday', 'tomorrow', 'now', 'week', 'month', 'year', 'monthly', 'weekly', 'yearly',
  'my', 'the', 'a', 'an', 'me', 'ko', 'mo', 'na', 'pa', 'po', 'php', 'peso', 'pesos',
  'debt', 'utang', 'loan', 'installment', 'subscription', 'sub', 'subs',
  'gcash', 'maya', 'bpi', 'bdo', 'gotyme', 'cash', 'credit', 'creditcard', 'shopeepay', 'grabpay',
  'unionbank', 'metrobank', 'landbank', 'securitybank', 'rcbc', 'seabank', 'cimb',
  'spaylater', 'billease', 'homecredit', 'netflix', 'spotify', 'youtube', 'icloud', 'meralco', 'pldt', 'converge',
  'jollibee', 'mcdonalds', 'shopee', 'lazada', 'grab', 'angkas', '7eleven',
]);

/** Words removed when distilling the clean merchant/description label. */
const MERCHANT_STOP = new Set([
  'i', 'me', 'my', 'ko', 'ako', 'mo', 'ka', 'si', 'ni', 'kay', 'kina', 'sa', 'ng', 'nang', 'ang', 'yung', 'ung', 'mga',
  'na', 'pa', 'po', 'lang', 'din', 'rin', 'naman', 'the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'for', 'from', 'via', 'using', 'with', 'by',
  'php', 'peso', 'pesos', 'spent', 'bought', 'paid', 'pay', 'got', 'received', 'earned', 'transferred', 'transfer', 'sent', 'send',
  'cashin', 'cashout', 'topup', 'withdraw', 'lent', 'lend', 'borrowed', 'borrow', 'owed', 'owe', 'owes', 'debt', 'repaid', 'settled',
  'subscribe', 'subscribed', 'subscription', 'renew', 'renewed', 'renewal', 'monthly', 'weekly', 'yearly',
  'today', 'yesterday', 'tomorrow', 'last', 'this', 'week', 'month', 'year', 'days', 'day', 'ago',
  'how', 'much', 'what', 'who', 'where', 'when', 'is', 'are', 'was', 'did', 'do', '?',
  ...Object.keys(WEEKDAYS),
  ...Object.keys(MONTHS),
]);

const CATEGORY_HINTS: Record<string, string> = {
  food: 'Food',
  pagkain: 'Food',
  lunch: 'Food',
  dinner: 'Food',
  breakfast: 'Food',
  merienda: 'Food',
  snacks: 'Food',
  coffee: 'Food',
  milktea: 'Food',
  transport: 'Transport',
  transpo: 'Transport',
  commute: 'Transport',
  fare: 'Transport',
  groceries: 'Groceries',
  grocery: 'Groceries',
  bills: 'Bills',
  utilities: 'Bills',
  shopping: 'Shopping',
  subscriptions: 'Subscriptions',
  subscription: 'Subscriptions',
  subs: 'Subscriptions',
  load: 'Load & Data',
  data: 'Load & Data',
  health: 'Health',
  medicine: 'Health',
  gamot: 'Health',
  education: 'Education',
  school: 'Education',
  tuition: 'Education',
  entertainment: 'Entertainment',
  games: 'Entertainment',
  movies: 'Entertainment',
  skincare: 'Personal Care',
  laundry: 'Personal Care',
  gifts: 'Gifts & Family',
  family: 'Gifts & Family',
};

const DAY_MS = 86400000;

export function extractEntities(text: string, now: Date = new Date()): Entities {
  const norm = normalize(text);
  const words = norm ? norm.split(' ') : [];
  const out: Entities = {};

  // 1. Amount
  const amount = parseAmount(text);
  if (amount !== undefined) out.amount = amount;

  // 2. Billing cycle
  if (words.includes('monthly')) out.cycle = 'monthly';
  else if (words.includes('yearly')) out.cycle = 'yearly';
  else if (words.includes('weekly')) out.cycle = 'weekly';

  // 3. Period (for Q&A) & explicit date
  out.period = detectPeriod(norm);
  const parsedDate = detectDate(norm, words, now);
  if (parsedDate) out.date = parsedDate.toISOString();

  // 4. Wallets (including transfer direction: source -> destination)
  const walletHits: { key: string; index: number; raw: string }[] = [];
  words.forEach((w, i) => {
    const mapped = WALLET_KEYS[w];
    if (mapped) walletHits.push({ key: mapped, index: i, raw: w });
  });

  if (walletHits.length === 1) {
    out.walletKey = walletHits[0].key;
  } else if (walletHits.length >= 2) {
    const first = walletHits[0];
    const second = walletHits[1];
    const prevFirst = words[first.index - 1] ?? '';
    const prevSecond = words[second.index - 1] ?? '';
    // "cash in 1000 gcash from bpi" or "to gcash from bpi" -> source is bpi, dest is gcash
    if (prevSecond === 'from' || prevFirst === 'to' || prevFirst === 'into' || prevFirst === 'sa') {
      out.walletKey = second.key;
      out.toWalletKey = first.key;
    } else {
      // "transfer 500 bpi to maya" or "from bpi to gcash"
      out.walletKey = first.key;
      out.toWalletKey = second.key;
    }
  }

  // 5. Person ("kay mark", "si joy", "kay ate joy", "from mama", "to mark")
  const person = extractPerson(words);
  if (person) out.person = person;

  // 6. Category hint (useful for Q&A: "how much sa food this month?")
  for (const w of words) {
    if (CATEGORY_HINTS[w]) {
      out.categoryHint = CATEGORY_HINTS[w];
      break;
    }
  }

  // 7. Merchant / note phrase (salient words left after removing amount, wallets, person, date, stop words)
  const walletWordSet = new Set(walletHits.map((h) => h.raw));
  const personParts = new Set((person ?? '').toLowerCase().split(' ').filter(Boolean));
  const merchantWords = words.filter((w) => {
    if (/^\d+(?:[./:-]\d+)*$/.test(w)) return false;
    if (walletWordSet.has(w)) return false;
    if (personParts.has(w)) return false;
    if (MERCHANT_STOP.has(w)) return false;
    return true;
  });
  if (merchantWords.length > 0) {
    out.merchant = titleCase(merchantWords.slice(0, 4).join(' '));
  }

  return out;
}

function detectPeriod(norm: string): Period | undefined {
  if (/\bthis month\b/.test(norm)) return 'this_month';
  if (/\blast month\b/.test(norm)) return 'last_month';
  if (/\bthis week\b/.test(norm)) return 'this_week';
  if (/\blast week\b/.test(norm)) return 'last_week';
  if (/\bthis year\b|\b202\d\b/.test(norm)) return 'this_year';
  if (/\byesterday\b/.test(norm)) return 'yesterday';
  if (/\btoday\b/.test(norm)) return 'today';
  if (/\ball time\b|\boverall\b|\bever\b/.test(norm)) return 'all';
  return undefined;
}

function detectDate(norm: string, words: string[], now: Date): Date | undefined {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours(), now.getMinutes());

  // "yesterday" / "tomorrow" / "today"
  if (words.includes('yesterday')) return new Date(base.getTime() - DAY_MS);
  if (words.includes('tomorrow')) return new Date(base.getTime() + DAY_MS);

  // "3 days ago"
  const ago = /\b(\d+)\s+days?\s+ago\b/.exec(norm);
  if (ago) return new Date(base.getTime() - parseInt(ago[1], 10) * DAY_MS);

  // "last friday" / "monday"
  for (let i = 0; i < words.length; i++) {
    const dow = WEEKDAYS[words[i]];
    if (dow !== undefined) {
      let diff = (base.getDay() - dow + 7) % 7;
      if (diff === 0 && words[i - 1] === 'last') diff = 7;
      return new Date(base.getTime() - diff * DAY_MS);
    }
  }

  // "dec 5" or "december 16"
  for (let i = 0; i < words.length - 1; i++) {
    const mon = MONTHS[words[i]];
    if (mon !== undefined && /^\d{1,2}$/.test(words[i + 1])) {
      const day = parseInt(words[i + 1], 10);
      if (day >= 1 && day <= 31) return new Date(now.getFullYear(), mon, day, 12, 0);
    }
  }

  // "12/05" or "12-05-2026"
  for (const w of words) {
    const m = /^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?$/.exec(w);
    if (m) {
      const mon = parseInt(m[1], 10) - 1;
      const day = parseInt(m[2], 10);
      const yr = m[3] ? (m[3].length === 2 ? 2000 + parseInt(m[3], 10) : parseInt(m[3], 10)) : now.getFullYear();
      if (mon >= 0 && mon <= 11 && day >= 1 && day <= 31) return new Date(yr, mon, day, 12, 0);
    }
  }

  if (words.includes('today')) return base;
  return undefined;
}

function extractPerson(words: string[]): string | undefined {
  const markers = new Set(['kay', 'si', 'ni', 'kina', 'to', 'from']);
  for (let i = 0; i < words.length - 1; i++) {
    if (!markers.has(words[i])) continue;
    const w1 = words[i + 1];
    if (!w1 || /^\d/.test(w1) || WALLET_KEYS[w1] || NOT_A_PERSON.has(w1)) continue;
    // Allow honorific + name ("ate joy", "kuya mark", "maam cruz")
    if (HONORIFICS.has(w1)) {
      const w2 = words[i + 2];
      if (w2 && !/^\d/.test(w2) && !WALLET_KEYS[w2] && !NOT_A_PERSON.has(w2)) {
        return titleCase(`${w1} ${w2}`);
      }
      // Standalone family member ("mama", "papa", "ate", "kuya")
      if (['mama', 'papa', 'nanay', 'tatay', 'ate', 'kuya', 'lola', 'lolo', 'tita', 'tito'].includes(w1)) {
        return titleCase(w1);
      }
      continue;
    }
    return titleCase(w1);
  }
  return undefined;
}
