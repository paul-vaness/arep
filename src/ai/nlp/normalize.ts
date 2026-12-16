/**
 * STEP 1 OF THE NLP PIPELINE — TEXT NORMALIZATION
 * ------------------------------------------------
 * Users type in many different ways: "Jabee 150!!", "jolibee ₱150", "JOLLIBEE php150 😋".
 * Before we can count words (bag-of-words) we must make these look the same, otherwise the
 * model would treat "Jabee" and "jollibee" as two unrelated words.
 *
 * normalize() does, in order:
 *   1. lowercase everything
 *   2. turn currency symbols/markers into a standard "php " marker and clean numbers
 *      ("₱1,500" -> "php 1500", "1.5k" -> "1500", "p150" -> "php 150")
 *   3. remove emojis and punctuation (we keep "?" because it is a strong "question" signal,
 *      and keep "." "/" "-" ":" only when they sit between digits: 250.50, 12/05, 8:00)
 *   4. map Taglish / slang / misspellings to one canonical word using a dictionary
 *      ("jabee" -> "jollibee", "kahapon" -> "yesterday", "sahod" -> "salary")
 *
 * Pure TypeScript — no Node APIs — so it runs inside React Native (Hermes).
 */

/**
 * Slang / Taglish dictionary. Keys may be multi-word phrases; they are matched on whole-word
 * boundaries. Longer phrases are applied first so "seven eleven" wins over "eleven".
 */
export const SLANG: Record<string, string> = {
  // --- food brands & items ---
  jabee: 'jollibee',
  jolibee: 'jollibee',
  jollibe: 'jollibee',
  jolibe: 'jollibee',
  mcdo: 'mcdonalds',
  mcdos: 'mcdonalds',
  mcdonald: 'mcdonalds',
  "mcdonald's": 'mcdonalds',
  mickey: 'mcdonalds',
  mt: 'milktea',
  'milk tea': 'milktea',
  milkteas: 'milktea',
  sb: 'starbucks',
  starbs: 'starbucks',
  sbux: 'starbucks',
  '711': '7eleven',
  '7 11': '7eleven',
  '7 eleven': '7eleven',
  'seven eleven': '7eleven',
  seveneleven: '7eleven',
  'grab food': 'grabfood',
  'food panda': 'foodpanda',
  'mang inasal': 'manginasal',
  karinderya: 'carinderia',
  karinderia: 'carinderia',
  carinderya: 'carinderia',
  kainan: 'carinderia',
  // --- utilities / telcos ---
  meralko: 'meralco',
  'pldt home': 'pldt',
  'globe at home': 'globeathome',
  'go surf': 'gosurf',
  'giga surf': 'gigasurf',
  // --- wallets & banks (multi-word wallets become one token) ---
  'g cash': 'gcash',
  'g-cash': 'gcash',
  gcsh: 'gcash',
  paymaya: 'maya',
  'pay maya': 'maya',
  'go tyme': 'gotyme',
  'shopee pay': 'shopeepay',
  'grab pay': 'grabpay',
  'union bank': 'unionbank',
  'security bank': 'securitybank',
  'sea bank': 'seabank',
  'land bank': 'landbank',
  'metro bank': 'metrobank',
  'credit card': 'creditcard',
  'spay later': 'spaylater',
  'shopee paylater': 'spaylater',
  'shopee pay later': 'spaylater',
  'bill ease': 'billease',
  'home credit': 'homecredit',
  // --- transfer verbs ---
  'cash in': 'cashin',
  'cash-in': 'cashin',
  'nag cash in': 'cashin',
  'nagcash in': 'cashin',
  nagcashin: 'cashin',
  'top up': 'topup',
  'cash out': 'cashout',
  'nag cash out': 'cashout',
  nagcashout: 'cashout',
  nagwithdraw: 'withdraw',
  'nag withdraw': 'withdraw',
  winithdraw: 'withdraw',
  // --- time words (Tagalog -> English) ---
  kahapon: 'yesterday',
  kagabi: 'yesterday',
  kanina: 'today',
  kaninang: 'today',
  ngayon: 'today',
  ngayong: 'this',
  'ngayong araw': 'today',
  bukas: 'tomorrow',
  'ngayong linggo': 'this week',
  'this linggo': 'this week',
  'nakaraang linggo': 'last week',
  'last linggo': 'last week',
  'noong isang linggo': 'last week',
  'nung isang linggo': 'last week',
  'ngayong buwan': 'this month',
  'this buwan': 'this month',
  'nakaraang buwan': 'last month',
  'last buwan': 'last month',
  'noong isang buwan': 'last month',
  'nung isang buwan': 'last month',
  'ngayong taon': 'this year',
  'buwan buwan': 'monthly',
  'kada buwan': 'monthly',
  buwanan: 'monthly',
  'every month': 'monthly',
  'per month': 'monthly',
  'a month': 'monthly',
  'taon taon': 'yearly',
  'kada taon': 'yearly',
  taunan: 'yearly',
  'every year': 'yearly',
  'per year': 'yearly',
  annually: 'yearly',
  annual: 'yearly',
  'linggo linggo': 'weekly',
  'kada linggo': 'weekly',
  lingguhan: 'weekly',
  'every week': 'weekly',
  'per week': 'weekly',
  'noong linggo': 'last sunday',
  'nung linggo': 'last sunday',
  lunes: 'monday',
  martes: 'tuesday',
  miyerkules: 'wednesday',
  miyerkoles: 'wednesday',
  huwebes: 'thursday',
  biyernes: 'friday',
  sabado: 'saturday',
  noong: 'last',
  nung: 'last',
  nong: 'last',
  // --- money words ---
  sahod: 'salary',
  sweldo: 'salary',
  suweldo: 'salary',
  sahuran: 'salary',
  baon: 'allowance',
  allowans: 'allowance',
  utang: 'debt',
  inutang: 'borrowed',
  nangutang: 'borrowed',
  umutang: 'borrowed',
  hiniram: 'borrowed',
  humiram: 'borrowed',
  pautang: 'lend',
  pinautang: 'lent',
  nagpautang: 'lent',
  pinahiram: 'lent',
  nagpahiram: 'lent',
  ipon: 'savings',
  naipon: 'savings',
  binayaran: 'paid',
  nagbayad: 'paid',
  bayad: 'paid',
  binayad: 'paid',
  pinambayad: 'paid',
  bumili: 'bought',
  binili: 'bought',
  nabili: 'bought',
  bili: 'bought',
  gastos: 'spent',
  nagastos: 'spent',
  ginastos: 'spent',
  gumastos: 'spent',
  magkano: 'how much',
  'how much': 'how much',
  pamasahe: 'fare',
  pamasahe_: 'fare',
  // --- misc spelling variants ---
  tnx: 'thanks',
  thx: 'thanks',
  ty: 'thanks',
  salamat: 'thanks',
  musta: 'kumusta',
  kamusta: 'kumusta',
  hellow: 'hello',
  helo: 'hello',
  pls: 'please',
  plz: 'please',
  sakin: 'me',
  saakin: 'me',
  akin: 'me',
  ma_am: 'maam',
  // --- expanded informal Taglish & human shorthand ---
  ambag: 'share',
  hati: 'share',
  kain: 'food',
  kumain: 'ate',
  gala: 'entertainment',
  pambayad: 'paid',
  pwede: 'can',
  pede: 'can',
  kaya: 'afford',
  kasya: 'afford',
  natira: 'left',
  natitira: 'left',
  tira: 'left',
  sobra: 'over',
  kulang: 'short',
  gcas: 'gcash',
  gcshh: 'gcash',
  shppee: 'shopee',
  lazda: 'lazada',
  netflx: 'netflix',
  spotfy: 'spotify',
  merlaco: 'meralco',
  tricycel: 'tricycle',
  jolibeee: 'jollibee',
  mcdoo: 'mcdonalds',
  milktae: 'milktea',
  montly: 'monthly',
  salarry: 'salary',
  alowance: 'allowance',
  trnsfer: 'transfer',
};

/**
 * Known finance & Philippine merchant vocabulary for bounded typo tolerance.
 * If a user types "jolibee", "spotfiy", "convrge", "alowance", or "tricycel",
 * Damerau-Levenshtein distance snaps it cleanly to the right canonical word.
 */
const FUZZY_LEXICON = [
  'jollibee', 'mcdonalds', 'chowking', 'manginasal', 'greenwich', 'starbucks', 'milktea',
  'carinderia', 'samgyupsal', 'grabfood', 'foodpanda', '7eleven', 'puregold', 'savemore',
  'supermarket', 'groceries', 'grocery', 'tricycle', 'jeepney', 'angkas', 'joyride',
  'meralco', 'maynilad', 'converge', 'internet', 'electricity', 'netflix', 'spotify',
  'youtube', 'icloud', 'disney', 'canva', 'shopee', 'lazada', 'uniqlo', 'watsons',
  'mercury', 'pharmacy', 'medicine', 'tuition', 'photocopy', 'printing', 'notebook',
  'cinema', 'diamonds', 'haircut', 'barbershop', 'laundry', 'skincare', 'birthday',
  'gcash', 'gotyme', 'shopeepay', 'grabpay', 'unionbank', 'metrobank', 'landbank',
  'securitybank', 'seabank', 'creditcard', 'spaylater', 'billease', 'homecredit',
  'allowance', 'salary', 'freelance', 'commission', 'transfer', 'withdraw', 'cashin',
  'cashout', 'borrowed', 'monthly', 'weekly', 'yearly', 'yesterday', 'tomorrow',
  'balance', 'budget', 'afford', 'spending', 'subscription', 'subscriptions', 'merchants',
];
const LEXICON_SET = new Set(FUZZY_LEXICON);

function damerau(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + cost);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

/** Corrects accidental human typos against known merchants, wallets, and finance keywords. */
export function correctTypos(s: string): string {
  if (!s) return s;
  return s
    .split(' ')
    .map((w) => {
      if (w.length < 5 || /^\d/.test(w) || LEXICON_SET.has(w) || SLANG[w]) return w;
      // Reduce triple repeated letters ("jollibeee" -> "jollibee")
      const collapsed = w.replace(/(.)\1{2,}/g, '$1$1');
      if (LEXICON_SET.has(collapsed)) return collapsed;
      if (SLANG[collapsed]) return SLANG[collapsed];
      const maxDist = collapsed.length >= 7 ? 2 : 1;
      let best = w;
      let bestD = maxDist + 1;
      for (const cand of FUZZY_LEXICON) {
        if (cand[0] !== collapsed[0]) continue; // preserve first letter to avoid false snaps on names
        const d = damerau(collapsed, cand);
        if (d < bestD) {
          bestD = d;
          best = cand;
        }
      }
      return best;
    })
    .join(' ');
}

/** Phrases sorted longest-first so multi-word entries are replaced before their parts. */
const SLANG_KEYS = Object.keys(SLANG).sort((a, b) => b.split(' ').length - a.split(' ').length || b.length - a.length);

/** Removes emoji and other pictographic symbols (works on Hermes: no \p{} unicode escapes needed). */
function stripEmoji(s: string): string {
  // Surrogate pairs cover most emoji; the BMP ranges cover dingbats, arrows, misc symbols.
  return s.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ' ').replace(/[\u2190-\u2BFF\u2600-\u27BF\uFE0F\u200D]/g, ' ');
}

/**
 * Cleans currency expressions so every amount is a plain number:
 *   "₱1,500.00" -> " php 1500.00", "php1500" -> "php 1500", "p150" -> "php 150",
 *   "1.5k" -> "1500", "2k" -> "2000", "1,250" -> "1250".
 */
export function cleanNumbers(s: string): string {
  return (
    s
      // thousands separators: 1,500 -> 1500 (repeat for 1,000,000)
      .replace(/(\d),(?=\d{3}(\D|$))/g, '$1')
      .replace(/(\d),(?=\d{3}(\D|$))/g, '$1')
      // ₱ / php / p prefixes -> " php "
      .replace(/₱\s*/g, ' php ')
      .replace(/\bphp\.?\s*(?=\d)/g, ' php ')
      .replace(/\bp(?=\d)/g, ' php ')
      // "1.5k" / "2k" / "10K" -> thousands (but not "5km")
      .replace(/(\d+(?:\.\d+)?)\s?k\b/g, (_m, n: string) => String(Math.round(parseFloat(n) * 1000)))
  );
}

/** Applies the slang dictionary on whole-word boundaries. Input must already be lowercase + space separated. */
export function applySlang(s: string): string {
  let out = ` ${s} `;
  for (const key of SLANG_KEYS) {
    if (!out.includes(key)) continue; // quick skip
    // escape regex specials in the key (e.g. "mcdonald's")
    const re = new RegExp(` ${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?= )`, 'g');
    out = out.replace(re, ` ${SLANG[key]}`);
  }
  return out.trim().replace(/\s+/g, ' ');
}

/**
 * Main normalizer. Example:
 *   normalize("Jabee ₱1,500 via G-Cash kahapon!! 😋") -> "jollibee php 1500 via gcash yesterday"
 */
export function normalize(text: string): string {
  let s = text.toLowerCase();
  s = stripEmoji(s);
  s = s.replace(/[’‘`]/g, "'");
  s = cleanNumbers(s);
  s = s.replace(/'/g, ''); // ma'am -> maam, nena's -> nenas
  // keep . / - : only between digits (250.50, 12/05, 12-16-2026, 8:00); keep "?" as its own token
  s = s.replace(/(\d)[.](?=\d)/g, '$1\u0001'); // protect decimal point
  s = s.replace(/(\d)\/(?=\d)/g, '$1\u0002');
  s = s.replace(/(\d)-(?=\d)/g, '$1\u0003');
  s = s.replace(/(\d):(?=\d)/g, '$1\u0004');
  s = s.replace(/\?/g, ' ? ');
  s = s.replace(/[^a-z0-9?\u0001-\u0004ñ ]+/g, ' ');
  s = s.replace(/ñ/g, 'n');
  s = s.replace(/\u0001/g, '.').replace(/\u0002/g, '/').replace(/\u0003/g, '-').replace(/\u0004/g, ':');
  s = s.replace(/\s+/g, ' ').trim();
  return correctTypos(applySlang(s));
}

/** Title-cases a phrase and applies nicer display names for well-known brands. */
const DISPLAY: Record<string, string> = {
  jollibee: 'Jollibee',
  mcdonalds: "McDonald's",
  '7eleven': '7-Eleven',
  grabfood: 'GrabFood',
  foodpanda: 'foodpanda',
  milktea: 'Milk Tea',
  manginasal: 'Mang Inasal',
  starbucks: 'Starbucks',
  gcash: 'GCash',
  pldt: 'PLDT',
  meralco: 'Meralco',
  globeathome: 'Globe At Home',
  gosurf: 'GoSURF',
  lrt: 'LRT',
  mrt: 'MRT',
  sm: 'SM',
  kfc: 'KFC',
  bpi: 'BPI',
  bdo: 'BDO',
  carinderia: 'Carinderia',
  spaylater: 'SPayLater',
  billease: 'BillEase',
  homecredit: 'Home Credit',
  icloud: 'iCloud',
  youtube: 'YouTube',
};

export function titleCase(phrase: string): string {
  return phrase
    .split(' ')
    .filter(Boolean)
    .map((w) => DISPLAY[w] ?? w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

// ---------------------------------------------------------------------------
// AMOUNT PARSING
// ---------------------------------------------------------------------------

/**
 * Parses ONE amount-looking token: "1500", "1,500", "₱1,500", "php1500", "p150", "1.5k", "2K",
 * "250.50", "150pesos". Returns undefined if the token is not an amount.
 */
export function parseAmountToken(token: string): number | undefined {
  let t = token.toLowerCase().trim().replace(/,/g, '');
  t = t.replace(/^(₱|php|p)\.?\s*/, '').replace(/\s*(pesos?|php)$/, '');
  const m = /^(\d+(?:\.\d+)?)(k)?$/.exec(t);
  if (!m) return undefined;
  const value = parseFloat(m[1]) * (m[2] ? 1000 : 1);
  return Number.isFinite(value) ? Math.round(value * 100) / 100 : undefined;
}

/** Words that, when right after a number, mean the number is NOT money ("3 days ago", "12 months"). */
const NON_MONEY_UNITS = new Set([
  'day', 'days', 'araw', 'week', 'weeks', 'month', 'months', 'mos', 'mo', 'year', 'years', 'yrs',
  'hours', 'hrs', 'mins', 'minutes', 'gb', 'mb', 'km', 'pcs', 'pc', 'x', 'times', 'beses', 'am', 'pm',
  'ago', 'kilo', 'kg', 'stars', 'star', 'people', 'tao', 'installments', 'gives',
]);

/** Words before a number that mean it is not money ("ending 1234", "ref 123", "no 5"). */
const NON_MONEY_BEFORE = new Set(['ref', 'no', 'number', 'ending', 'acct', 'account', 'last', 'every', 'top']);

export interface AmountMatch {
  value: number;
  index: number; // word index in the normalized word list
  score: number; // higher = more likely to be "the" amount
}

/**
 * Finds every candidate amount in a text and scores it:
 *   +3 if written with a currency marker (₱, php, p150, "pesos")
 *   +1 if it has decimals or was written as "1.5k"
 *   −5 if followed by a time/unit word ("3 days", "12 months") or preceded by "ref"/"ending"
 *   −5 if it looks like a date (12/05) or time (8:00) or a phone/ref number (> 7 digits)
 */
export function findAmounts(text: string): AmountMatch[] {
  const words = normalizeForAmounts(text).split(' ');
  const out: AmountMatch[] = [];
  words.forEach((w, i) => {
    if (!/^\d+(\.\d+)?$/.test(w)) return;
    const value = parseFloat(w);
    if (!(value > 0)) return;
    let score = 0;
    const prev = words[i - 1] ?? '';
    const next = words[i + 1] ?? '';
    if (prev === 'php' || next === 'pesos' || next === 'peso' || next === 'php') score += 3;
    if (w.includes('.')) score += 1;
    if (NON_MONEY_UNITS.has(next) || NON_MONEY_BEFORE.has(prev)) score -= 5;
    if (w.replace('.', '').length > 7) score -= 5; // phone numbers, ref numbers
    out.push({ value: Math.round(value * 100) / 100, index: i, score });
  });
  // date-ish / time-ish tokens are never amounts
  return out;
}

/** Light normalization used for amounts only (keeps numbers, marks currency). */
function normalizeForAmounts(text: string): string {
  let s = cleanNumbers(text.toLowerCase());
  s = s.replace(/\d+[/:-]\d+([/:-]\d+)?/g, ' <date> '); // 12/05, 8:00, 12-16-2026
  s = s.replace(/(\d)(?=[a-z])/g, '$1 '); // "150pesos" -> "150 pesos"
  s = s.replace(/\b(7 ?eleven|711|7 11)\b/g, ' 7eleven ');
  s = s.replace(/[^a-z0-9.<> ]+/g, ' ').replace(/(^|\s)\.|\.(\s|$)/g, ' ');
  return s.replace(/\s+/g, ' ').trim();
}

/**
 * Extracts THE amount from free text: the highest-scoring candidate (ties -> first one).
 *   parseAmount("150 jabee gcash") -> 150
 *   parseAmount("spaylater 3 months 1.2k") -> 1200
 *   parseAmount("hi pip") -> undefined
 */
export function parseAmount(text: string): number | undefined {
  const cands = findAmounts(text);
  if (cands.length === 0) return undefined;
  let best = cands[0];
  for (const c of cands) if (c.score > best.score) best = c;
  return best.score <= -5 ? undefined : best.value;
}

/** Formats pesos with thousands separators: 1500 -> "₱1,500", 249.5 -> "₱249.50". (No Intl needed.) */
export function peso(n: number): string {
  const neg = n < 0;
  const abs = Math.abs(n);
  const hasCents = Math.round(abs * 100) % 100 !== 0;
  const [int, dec] = abs.toFixed(hasCents ? 2 : 0).split('.');
  const withSep = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${neg ? '-' : ''}₱${withSep}${dec ? '.' + dec : ''}`;
}
