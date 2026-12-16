/**
 * STEP 2 OF THE NLP PIPELINE — TOKENIZATION & N-GRAMS
 * ----------------------------------------------------
 * Splits normalized text into tokens (words), replaces raw numbers with a `<num>`
 * placeholder (so "150" and "2340" share one feature instead of fragmenting the vocabulary),
 * removes low-signal stopwords while KEEPING directional / intent words ("kay", "si", "to",
 * "from", "how", "much", "?"), and optionally generates word bigrams ("how_much", "paid_for").
 *
 * Pure TypeScript — no Node APIs — runs directly in React Native (Hermes).
 */
import { normalize } from './normalize';

/**
 * Stopwords removed before classification.
 * NOTE: We intentionally KEEP "kay", "si", "sa", "ko", "mo", "ni", "to", "from", "for",
 * "my", "me", "i", "how", "much", "what", "who", "when", "where", "?" because they carry
 * critical intent signal in Taglish finance commands:
 *   "lent 500 kay mark" vs "borrowed 500 kay mark" vs "paid ko na si mark" vs "paid si mark"
 */
export const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'in', 'on', 'at', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'it', 'its', 'that', 'this', 'those', 'these', 'just', 'very',
  'really', 'actually', 'pls', 'please', 'po', 'opo', 'naman', 'lang', 'din', 'rin',
  'ba', 'eh', 'uy', 'ay', 'mga', 'yung', 'ung', 'ang', 'ng', 'nang', 'pa', 'na',
  'sa', 'with', 'using', 'via',
  'php', 'peso', 'pesos',
]);

const WALLET_TOKENS = new Set([
  'gcash', 'maya', 'gotyme', 'shopeepay', 'grabpay',
  'bpi', 'bdo', 'unionbank', 'ub', 'metrobank', 'landbank', 'lbp',
  'securitybank', 'rcbc', 'seabank', 'cimb', 'cash', 'credit', 'creditcard', 'cc',
]);

/**
 * Intent-specific feature extractor: abstracts specific wallet names into `<wallet>`
 * (plus `<two_wallets>` when a source & destination wallet both appear) so the intent
 * classifier generalizes across all banks and e-wallets instead of overfitting to one.
 */
export function featurizeIntent(text: string, opts: { alreadyNormalized?: boolean } = {}): string[] {
  const raw = tokenize(text, opts);
  const walletCount = raw.reduce((n, t) => n + (WALLET_TOKENS.has(t) ? 1 : 0), 0);
  const placeholder = walletCount >= 2 ? '<w2>' : '<w1>';
  const mapped = raw.map((t) => (WALLET_TOKENS.has(t) ? placeholder : t));
  const feats = withBigrams(mapped);
  if (walletCount >= 2) feats.push('<two_wallets>');
  else if (walletCount === 1) feats.push('<one_wallet>');
  return feats;
}

const NUM_RE = /^\d+(?:\.\d+)?$/;
const DATE_OR_TIME_RE = /^\d+[/:-]\d+(?:[/:-]\d+)?$/;

/**
 * Converts text into clean unigram tokens.
 * Example:
 *   tokenize("150 jabee gcash") -> ["<num>", "jollibee", "gcash"]
 */
export function tokenize(text: string, opts: { alreadyNormalized?: boolean; keepStopwords?: boolean } = {}): string[] {
  const norm = opts.alreadyNormalized ? text : normalize(text);
  if (!norm) return [];
  const raw = norm.split(' ').filter(Boolean);
  const tokens: string[] = [];
  for (const w of raw) {
    if (NUM_RE.test(w)) {
      tokens.push('<num>');
      continue;
    }
    if (DATE_OR_TIME_RE.test(w)) {
      tokens.push('<date>');
      continue;
    }
    if (!opts.keepStopwords && STOPWORDS.has(w)) continue;
    tokens.push(w);
  }
  return tokens;
}

/**
 * Appends consecutive word bigrams to a unigram list so phrases like
 * "how_much", "paid_si", "cashin_from", "this_month" become distinct features.
 */
export function withBigrams(tokens: string[]): string[] {
  if (tokens.length < 2) return [...tokens];
  const out = [...tokens];
  for (let i = 0; i < tokens.length - 1; i++) {
    out.push(`${tokens[i]}_${tokens[i + 1]}`);
  }
  return out;
}

/** Convenience: normalize -> tokenize -> add bigrams. */
export function featurize(text: string, opts: { alreadyNormalized?: boolean } = {}): string[] {
  return withBigrams(tokenize(text, opts));
}
