/**
 * STEP 4 OF THE NLP PIPELINE — ENTITY EXTRACTION (RULES + GAZETTEERS + DYNAMIC WALLETS)
 * --------------------------------------------------------------------------------------
 * Extracts structured slots from a free-form Taglish/English message:
 *   - amount:      150, 1500, 249.50
 *   - walletKey:   source wallet slug ("gcash", "maya", "seabank", "emergencystash", ...)
 *   - walletId:    resolved Wallet.id when user's wallets list is provided
 *   - walletName:  resolved Wallet.name when user's wallets list is provided
 *   - toWalletKey: destination wallet slug for transfers ("cash in 1000 gcash from bpi")
 *   - toWalletId:  resolved destination Wallet.id
 *   - toWalletName:resolved destination Wallet.name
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

export interface WalletRef {
  id: string;
  name: string;
  key?: string;
  type?: string;
}

export interface Entities {
  amount?: number;
  walletKey?: string;
  walletId?: string;
  walletName?: string;
  toWalletKey?: string;
  toWalletId?: string;
  toWalletName?: string;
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
  pnb: 'pnb',
  chinabank: 'chinabank',
  eastwest: 'eastwest',
  tonik: 'tonik',
  komo: 'komo',
  ownbank: 'ownbank',
  paypal: 'paypal',
  wise: 'wise',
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

const HONORIFICS = new Set([
  'ate', 'kuya', 'tita', 'tito', 'mama', 'papa', 'nanay', 'tatay', 'lola', 'lolo',
  'maam', 'sir', 'bro', 'sis', 'mang', 'aling', 'manong', 'mrs', 'mr', 'ms', 'dra', 'dr',
]);

const NOT_A_PERSON = new Set([
  'school', 'work', 'home', 'office', 'mall', 'dorm', 'house', 'class', 'uni', 'college',
  'food', 'lunch', 'dinner', 'breakfast', 'merienda', 'snacks', 'grocery', 'groceries',
  'transport', 'bills', 'rent', 'wifi', 'internet', 'electric', 'water', 'load', 'data',
  'today', 'yesterday', 'tomorrow', 'now', 'week', 'month', 'year', 'monthly', 'weekly', 'yearly',
  'my', 'the', 'a', 'an', 'me', 'ko', 'mo', 'na', 'pa', 'po', 'php', 'peso', 'pesos',
  'debt', 'utang', 'loan', 'installment', 'subscription', 'sub', 'subs',
  'gcash', 'maya', 'bpi', 'bdo', 'gotyme', 'cash', 'credit', 'creditcard', 'shopeepay', 'grabpay',
  'unionbank', 'metrobank', 'landbank', 'securitybank', 'rcbc', 'seabank', 'cimb', 'pnb',
  'chinabank', 'eastwest', 'tonik', 'komo', 'ownbank', 'paypal', 'wise',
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

/** Ambiguous single-word wallet names that need a preposition or balance cue to avoid false positives. */
const AMBIGUOUS_SINGLE_WALLET_NAMES = new Set([
  'allowance',
  'salary',
  'food',
  'savings',
  'bills',
  'budget',
  'rent',
  'school',
  'work',
  'home',
  'coffee',
  'lunch',
  'dinner',
  'shopping',
]);

const WALLET_PREPOSITIONS = new Set(['via', 'using', 'from', 'to', 'into', 'in', 'sa', 'nasa', 'on', 'with', 'of']);

const DAY_MS = 86400000;

function walletSlug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/** Bounded Levenshtein distance for lightweight typo tolerance on wallet/bank names. */
function editDistance(a: string, b: string, maxDist = 2): number {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  let prev = new Array<number>(lb + 1);
  let curr = new Array<number>(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;
  for (let i = 1; i <= la; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[lb];
}

function isTypoMatch(token: string, target: string): boolean {
  if (token === target) return true;
  if (token.length < 4 || target.length < 4) return false;
  if (MERCHANT_STOP.has(token) || CATEGORY_HINTS[token] || WEEKDAYS[token] !== undefined || MONTHS[token] !== undefined) {
    return false;
  }
  const minLen = Math.min(token.length, target.length);
  const maxAllowed = minLen >= 8 ? 2 : minLen >= 5 ? 1 : 0;
  if (maxAllowed === 0) return false;
  // Require first character match to avoid noisy false matches
  if (token[0] !== target[0]) return false;
  return editDistance(token, target, maxAllowed) <= maxAllowed;
}

/**
 * Resolves a wallet from a user's wallet list by id, key, exact name, slug, or typo-tolerant match.
 */
export function matchWalletInList<T extends WalletRef>(
  wallets: T[],
  keyOrName?: string,
  id?: string,
): T | undefined {
  if (!wallets || wallets.length === 0) return undefined;
  if (id) {
    const byId = wallets.find((w) => w.id === id);
    if (byId) return byId;
  }
  if (!keyOrName) return undefined;
  const qLower = keyOrName.toLowerCase().trim();
  const qSlug = walletSlug(qLower);
  if (!qSlug) return undefined;

  // 1. Exact key or name or slug match
  const exact = wallets.find((w) => {
    const wk = (w.key ?? walletSlug(w.name)).toLowerCase();
    const ws = walletSlug(w.name);
    return wk === qLower || wk === qSlug || ws === qSlug || w.name.toLowerCase() === qLower;
  });
  if (exact) return exact;

  // 2. Substring match (for queries like "bdo" matching "BDO Payroll")
  const partial = wallets.find((w) => {
    const ws = walletSlug(w.name);
    const words = w.name.toLowerCase().split(/\s+/);
    return words.includes(qLower) || (qSlug.length >= 3 && ws.includes(qSlug));
  });
  if (partial) return partial;

  // 3. Typo-tolerant match
  return wallets.find((w) => isTypoMatch(qSlug, walletSlug(w.name)));
}

interface WalletHit {
  key: string;
  id?: string;
  name?: string;
  start: number;
  end: number; // inclusive token index
  priority: number; // higher wins on overlap
}

function findWalletHits(words: string[], norm: string, wallets?: WalletRef[]): WalletHit[] {
  const hits: WalletHit[] = [];
  const isBalanceContext = /\b(balance|balanse|left|natitira|nasa|money|how much)\b/.test(norm);

  // 1. Dynamic custom & user-owned wallets (multi-word phrases, compact slugs, single-word, typo-tolerant)
  if (wallets && wallets.length > 0) {
    for (const w of wallets) {
      const wNameNorm = w.name.toLowerCase().replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
      if (!wNameNorm) continue;
      const wTokens = wNameNorm.split(' ').filter(Boolean);
      const wSlug = walletSlug(w.key ?? w.name);
      const canonicalKey = WALLET_KEYS[wSlug] ?? wSlug;

      // 1a. Multi-word exact sequence match (e.g. "emergency stash", "bdo payroll")
      if (wTokens.length > 1) {
        for (let i = 0; i <= words.length - wTokens.length; i++) {
          let allMatch = true;
          for (let j = 0; j < wTokens.length; j++) {
            if (words[i + j] !== wTokens[j] && !isTypoMatch(words[i + j], wTokens[j])) {
              allMatch = false;
              break;
            }
          }
          if (allMatch) {
            hits.push({
              key: canonicalKey,
              id: w.id,
              name: w.name,
              start: i,
              end: i + wTokens.length - 1,
              priority: 100 + wTokens.length,
            });
          }
        }
      }

      // 1b. Adjacent 2-word concatenation match (e.g. "sea bank" -> "SeaBank", "go tyme" -> "GoTyme")
      for (let i = 0; i < words.length - 1; i++) {
        const pair = words[i] + words[i + 1];
        if (pair === wSlug || (wSlug.length >= 6 && isTypoMatch(pair, wSlug))) {
          hits.push({
            key: canonicalKey,
            id: w.id,
            name: w.name,
            start: i,
            end: i + 1,
            priority: 95,
          });
        }
      }

      // 1c. Single-token exact / slug / typo match
      for (let i = 0; i < words.length; i++) {
        const tok = words[i];
        if (!tok || /^\d/.test(tok)) continue;
        const tokSlug = walletSlug(tok);
        const exactTok = tokSlug === wSlug || (wTokens.length === 1 && tok === wTokens[0]);
        const typoTok = !exactTok && wTokens.length === 1 && isTypoMatch(tokSlug, wSlug);
        if (!exactTok && !typoTok) continue;

        // Guard ambiguous single-word wallet names like "Allowance" or "Savings"
        if (AMBIGUOUS_SINGLE_WALLET_NAMES.has(wSlug)) {
          const prev = words[i - 1] ?? '';
          const next = words[i + 1] ?? '';
          if (!WALLET_PREPOSITIONS.has(prev) && !WALLET_PREPOSITIONS.has(next) && !isBalanceContext) {
            continue;
          }
        }

        hits.push({
          key: canonicalKey,
          id: w.id,
          name: w.name,
          start: i,
          end: i,
          priority: exactTok ? 90 : 75,
        });
      }
    }
  }

  // 2. Built-in PH bank / e-wallet gazetteer (2-word join + single-word + typo tolerance)
  for (let i = 0; i < words.length - 1; i++) {
    const pair = words[i] + words[i + 1];
    const mapped = WALLET_KEYS[pair];
    if (mapped) {
      const resolved = wallets ? matchWalletInList(wallets, mapped) : undefined;
      hits.push({
        key: mapped,
        id: resolved?.id,
        name: resolved?.name,
        start: i,
        end: i + 1,
        priority: 65,
      });
    }
  }

  const knownKeys = Object.keys(WALLET_KEYS);
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (!w || /^\d/.test(w)) continue;
    let mapped: string | undefined = WALLET_KEYS[w];
    let prio = 60;
    if (!mapped && w.length >= 5) {
      for (const k of knownKeys) {
        if (k.length >= 5 && isTypoMatch(w, k)) {
          mapped = WALLET_KEYS[k];
          prio = 45;
          break;
        }
      }
    }
    if (mapped) {
      const resolved = wallets ? matchWalletInList(wallets, mapped) : undefined;
      hits.push({
        key: mapped,
        id: resolved?.id,
        name: resolved?.name,
        start: i,
        end: i,
        priority: prio,
      });
    }
  }

  // Resolve overlapping spans: highest priority first, then earliest position
  hits.sort((a, b) => b.priority - a.priority || a.start - b.start);
  const chosen: WalletHit[] = [];
  const used = new Set<number>();
  for (const h of hits) {
    let overlaps = false;
    for (let idx = h.start; idx <= h.end; idx++) {
      if (used.has(idx)) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;
    for (let idx = h.start; idx <= h.end; idx++) used.add(idx);
    chosen.push(h);
  }

  chosen.sort((a, b) => a.start - b.start);
  return chosen;
}

export function extractEntities(text: string, now: Date = new Date(), wallets?: WalletRef[]): Entities {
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

  // 4. Wallets (built-in PH banks/e-wallets + dynamic user custom wallets)
  const walletHits = findWalletHits(words, norm, wallets);
  const walletTokenIndices = new Set<number>();
  for (const h of walletHits) {
    for (let idx = h.start; idx <= h.end; idx++) walletTokenIndices.add(idx);
  }

  if (walletHits.length === 1) {
    out.walletKey = walletHits[0].key;
    if (walletHits[0].id) out.walletId = walletHits[0].id;
    if (walletHits[0].name) out.walletName = walletHits[0].name;
  } else if (walletHits.length >= 2) {
    const first = walletHits[0];
    const second = walletHits[1];
    const prevFirst = words[first.start - 1] ?? '';
    const prevSecond = words[second.start - 1] ?? '';
    // "cash in 1000 gcash from bpi" or "to gcash from bpi" -> source is bpi, dest is gcash
    if (prevSecond === 'from' || prevFirst === 'to' || prevFirst === 'into' || prevFirst === 'sa') {
      out.walletKey = second.key;
      if (second.id) out.walletId = second.id;
      if (second.name) out.walletName = second.name;
      out.toWalletKey = first.key;
      if (first.id) out.toWalletId = first.id;
      if (first.name) out.toWalletName = first.name;
    } else {
      // "transfer 500 bpi to maya" or "from bpi to gcash"
      out.walletKey = first.key;
      if (first.id) out.walletId = first.id;
      if (first.name) out.walletName = first.name;
      out.toWalletKey = second.key;
      if (second.id) out.toWalletId = second.id;
      if (second.name) out.toWalletName = second.name;
    }
  }

  // 5. Person ("kay mark", "si joy", "kay ate joy", "from mama", "to mark")
  const person = extractPerson(words, walletTokenIndices);
  if (person) out.person = person;

  // 6. Category hint (useful for Q&A: "how much sa food this month?")
  for (let i = 0; i < words.length; i++) {
    if (walletTokenIndices.has(i)) continue;
    const w = words[i];
    if (CATEGORY_HINTS[w]) {
      out.categoryHint = CATEGORY_HINTS[w];
      break;
    }
  }

  // 7. Merchant / note phrase (salient words left after removing amount, wallets, person, date, stop words)
  const personParts = new Set((person ?? '').toLowerCase().split(' ').filter(Boolean));
  const merchantWords = words.filter((w, idx) => {
    if (/^\d+(?:[./:-]\d+)*$/.test(w)) return false;
    if (walletTokenIndices.has(idx)) return false;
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

  if (words.includes('yesterday')) return new Date(base.getTime() - DAY_MS);
  if (words.includes('tomorrow')) return new Date(base.getTime() + DAY_MS);

  const ago = /\b(\d+)\s+days?\s+ago\b/.exec(norm);
  if (ago) return new Date(base.getTime() - parseInt(ago[1], 10) * DAY_MS);

  for (let i = 0; i < words.length; i++) {
    const dow = WEEKDAYS[words[i]];
    if (dow !== undefined) {
      let diff = (base.getDay() - dow + 7) % 7;
      if (diff === 0 && words[i - 1] === 'last') diff = 7;
      return new Date(base.getTime() - diff * DAY_MS);
    }
  }

  for (let i = 0; i < words.length - 1; i++) {
    const mon = MONTHS[words[i]];
    if (mon !== undefined && /^\d{1,2}$/.test(words[i + 1])) {
      const day = parseInt(words[i + 1], 10);
      if (day >= 1 && day <= 31) return new Date(now.getFullYear(), mon, day, 12, 0);
    }
  }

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

function extractPerson(words: string[], walletTokenIndices: Set<number>): string | undefined {
  const markers = new Set(['kay', 'si', 'ni', 'kina', 'to', 'from']);
  for (let i = 0; i < words.length - 1; i++) {
    if (!markers.has(words[i])) continue;
    const nextIdx = i + 1;
    const w1 = words[nextIdx];
    if (!w1 || /^\d/.test(w1) || walletTokenIndices.has(nextIdx) || WALLET_KEYS[w1] || NOT_A_PERSON.has(w1)) continue;
    if (HONORIFICS.has(w1)) {
      const w2Idx = i + 2;
      const w2 = words[w2Idx];
      if (w2 && !/^\d/.test(w2) && !walletTokenIndices.has(w2Idx) && !WALLET_KEYS[w2] && !NOT_A_PERSON.has(w2)) {
        return titleCase(`${w1} ${w2}`);
      }
      if (['mama', 'papa', 'nanay', 'tatay', 'ate', 'kuya', 'lola', 'lolo', 'tita', 'tito'].includes(w1)) {
        return titleCase(w1);
      }
      continue;
    }
    return titleCase(w1);
  }
  return undefined;
}
