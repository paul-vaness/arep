/**
 * STEP 5 OF THE NLP PIPELINE — E-WALLET & BANK SMS/NOTIFICATION PARSER
 * ---------------------------------------------------------------------
 * Parses real Philippine e-wallet & bank transaction SMS/push alerts:
 *   GCash, Maya, BPI, BDO, UnionBank, SeaBank, GoTyme, Metrobank, RCBC, LandBank,
 *   plus generic bank debit/credit/transfer alert formats.
 *
 * Extracts amount, counterparty, date, balance after, and reference number (for deduplication).
 * Pure TypeScript — no Node APIs — runs directly in React Native (Hermes).
 */

export interface SmsResult {
  provider: string;
  walletKey: string;
  kind: 'expense' | 'income' | 'transfer';
  amount: number;
  counterparty?: string;
  date?: string; // ISO
  balanceAfter?: number;
  refNo?: string;
}

function toNum(s: string | undefined): number | undefined {
  if (!s) return undefined;
  const n = parseFloat(s.replace(/,/g, ''));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : undefined;
}

function cleanCounterparty(s: string | undefined): string | undefined {
  if (!s) return undefined;
  return (
    s
      .replace(/\s+09\d{2}[\d*]+$/i, '') // strip masked PH mobile numbers
      .replace(/\s+\+?639\d{2}[\d*]+$/i, '')
      .replace(/\s+with\s+ref.*$/i, '')
      .replace(/\s+using\s+(?:gcash|maya|bpi|bdo|seabank|gotyme|metrobank|rcbc|unionbank).*$/i, '')
      .replace(/[.,;:\s]+$/, '')
      .trim() || undefined
  );
}

function parseSmsDate(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const m = /(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:\s+(\d{1,2}):(\d{2})(?:\s*(AM|PM))?)?/i.exec(raw);
  if (m) {
    const mon = parseInt(m[1], 10) - 1;
    const day = parseInt(m[2], 10);
    const yr = m[3].length === 2 ? 2000 + parseInt(m[3], 10) : parseInt(m[3], 10);
    let hr = m[4] ? parseInt(m[4], 10) : 12;
    const min = m[5] ? parseInt(m[5], 10) : 0;
    const ap = m[6]?.toUpperCase();
    if (ap === 'PM' && hr < 12) hr += 12;
    if (ap === 'AM' && hr === 12) hr = 0;
    const d = new Date(yr, mon, day, hr, min);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  const d2 = new Date(raw);
  return Number.isNaN(d2.getTime()) ? undefined : d2.toISOString();
}

function extractRef(text: string): string | undefined {
  const m = /(?:ref(?:erence)?\.?\s*(?:no\.?|number|#)?[:\s]+)([A-Z0-9-]{6,24})/i.exec(text);
  return m?.[1];
}

function extractBalance(text: string): number | undefined {
  const m = /(?:new|available|remaining)?\s*balance(?:\s+is)?[:\s]+(?:php|₱|p)\s*([\d,]+(?:\.\d{1,2})?)/i.exec(text);
  return toNum(m?.[1]);
}

function extractDateFromText(text: string): string | undefined {
  const m = /\bon\s+(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}(?:\s+\d{1,2}:\d{2}(?:\s*[AP]M)?)?)/i.exec(text);
  return parseSmsDate(m?.[1]);
}

function isTransferCounterparty(cp: string | undefined): boolean {
  return /\b(gcash|maya|gotyme|seabank|bpi|bdo|unionbank|metrobank|rcbc|landbank|own account|instapay|pesonet)\b/i.test(
    cp ?? '',
  );
}

/**
 * Helper for standard Philippine bank SMS alerts (SeaBank, GoTyme, Metrobank, RCBC, LandBank, etc.).
 */
function parseBankStandard(
  t: string,
  provider: string,
  walletKey: string,
  meta: { date?: string; balanceAfter?: number; refNo?: string },
): SmsResult | null {
  // Outgoing: paid, spent, debited, charged, transferred, sent, purchase
  let m =
    /(?:you(?:'ve| have)?\s+)?(?:transferred|paid|sent|spent|debited|charged|used|purchase(?:d)?\s+of)(?:\s+your\s+account)?\s+(?:php|₱|p)\s*([\d,]+(?:\.\d{1,2})?)(?:\s+(?:to|at|for|in)\s+(.+?))?(?:\s+on\s+\d|\s+via\s+|\.\s|$)/i.exec(
      t,
    );
  if (m) {
    const amt = toNum(m[1]);
    if (amt !== undefined && amt > 0) {
      const cp = cleanCounterparty(m[2]);
      const isTransfer = /\btransfer(?:red)?\b/i.test(m[0]) && isTransferCounterparty(cp);
      return {
        provider,
        walletKey,
        kind: isTransfer ? 'transfer' : 'expense',
        amount: amt,
        counterparty: cp,
        ...meta,
      };
    }
  }

  // Incoming: received, credited, deposited, interest earned
  m =
    /(?:received|credited|deposited|earned)(?:\s+with)?\s+(?:php|₱|p)\s*([\d,]+(?:\.\d{1,2})?)(?:\s+(?:from|via|interest)\s*(.+?))?(?:\s+on\s+\d|\.\s|$)/i.exec(
      t,
    );
  if (m) {
    const amt = toNum(m[1]);
    if (amt !== undefined && amt > 0) {
      return {
        provider,
        walletKey,
        kind: 'income',
        amount: amt,
        counterparty: cleanCounterparty(m[2]),
        ...meta,
      };
    }
  }

  return null;
}

/**
 * Attempts to parse an e-wallet or bank SMS/notification.
 * Returns `null` for ordinary user messages so the main NLP classifier handles them.
 */
export function parseSms(text: string): SmsResult | null {
  const t = text.trim();
  if (t.length < 20) return null;

  const refNo = extractRef(t);
  const balanceAfter = extractBalance(t);
  const date = extractDateFromText(t);
  const meta = { date, balanceAfter, refNo };

  // --- 1. GCash ---
  if (/\bgcash\b/i.test(t)) {
    let m = /you have sent\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)\s+(?:of\s+gcash\s+)?to\s+(.+?)(?:\s+on\s+\d|\.\s|$)/i.exec(t);
    if (m) {
      return { provider: 'GCash', walletKey: 'gcash', kind: 'expense', amount: toNum(m[1])!, counterparty: cleanCounterparty(m[2]), ...meta };
    }
    m = /you have received\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)\s+(?:of\s+gcash\s+)?from\s+(.+?)(?:\s+on\s+\d|\.\s|$)/i.exec(t);
    if (m) {
      return { provider: 'GCash', walletKey: 'gcash', kind: 'income', amount: toNum(m[1])!, counterparty: cleanCounterparty(m[2]), ...meta };
    }
    m = /you have paid\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)\s+(?:to|for)\s+(.+?)(?:\s+on\s+\d|\s+using\s+gcash|\.\s|$)/i.exec(t);
    if (m) {
      return { provider: 'GCash', walletKey: 'gcash', kind: 'expense', amount: toNum(m[1])!, counterparty: cleanCounterparty(m[2]), ...meta };
    }
    m = /(?:cashed in|cash[- ]?in(?:\s+of)?)\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)(?:\s+(?:from|via)\s+(.+?))?(?:\s+on\s+\d|\.\s|$)/i.exec(t);
    if (m) {
      return { provider: 'GCash', walletKey: 'gcash', kind: 'transfer', amount: toNum(m[1])!, counterparty: cleanCounterparty(m[2]) ?? 'Cash-In', ...meta };
    }
  }

  // --- 2. Maya ---
  if (/\bmaya\b/i.test(t)) {
    let m = /you(?:'ve| have)?\s+(?:sent|paid)\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)\s+to\s+(.+?)(?:\s+on\s+\d|\s+using|\.\s|$)/i.exec(t);
    if (m) {
      return { provider: 'Maya', walletKey: 'maya', kind: 'expense', amount: toNum(m[1])!, counterparty: cleanCounterparty(m[2]), ...meta };
    }
    m = /you(?:'ve| have)?\s+received\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)\s+from\s+(.+?)(?:\s+on\s+\d|\.\s|$)/i.exec(t);
    if (m) {
      return { provider: 'Maya', walletKey: 'maya', kind: 'income', amount: toNum(m[1])!, counterparty: cleanCounterparty(m[2]), ...meta };
    }
  }

  // --- 3. BPI ---
  if (/\bbpi\b/i.test(t)) {
    let m = /(?:transferred|paid|sent)\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)\s+to\s+(.+?)(?:\s+on\s+\d|\.\s|$)/i.exec(t);
    if (m) {
      const cp = cleanCounterparty(m[2]);
      return {
        provider: 'BPI',
        walletKey: 'bpi',
        kind: isTransferCounterparty(cp) ? 'transfer' : 'expense',
        amount: toNum(m[1])!,
        counterparty: cp,
        ...meta,
      };
    }
    m = /(?:received|credited)\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)(?:\s+from\s+(.+?))?(?:\s+on\s+\d|\.\s|$)/i.exec(t);
    if (m) {
      return { provider: 'BPI', walletKey: 'bpi', kind: 'income', amount: toNum(m[1])!, counterparty: cleanCounterparty(m[2]), ...meta };
    }
  }

  // --- 4. BDO ---
  if (/\bbdo\b/i.test(t)) {
    let m = /(?:debited|charged|paid|transferred)\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)(?:\s+(?:at|to|for)\s+(.+?))?(?:\s+on\s+\d|\.\s|$)/i.exec(t);
    if (m) {
      return { provider: 'BDO', walletKey: 'bdo', kind: 'expense', amount: toNum(m[1])!, counterparty: cleanCounterparty(m[2]), ...meta };
    }
    m = /(?:credited|deposited|received)\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)(?:\s+from\s+(.+?))?(?:\s+on\s+\d|\.\s|$)/i.exec(t);
    if (m) {
      return { provider: 'BDO', walletKey: 'bdo', kind: 'income', amount: toNum(m[1])!, counterparty: cleanCounterparty(m[2]), ...meta };
    }
  }

  // --- 5. UnionBank ---
  if (/\bunionbank\b/i.test(t)) {
    let m = /(?:paid|transferred|sent|debited)\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)\s+(?:to|at)\s+(.+?)(?:\s+on\s+\d|\.\s|$)/i.exec(t);
    if (m) {
      return { provider: 'UnionBank', walletKey: 'unionbank', kind: 'expense', amount: toNum(m[1])!, counterparty: cleanCounterparty(m[2]), ...meta };
    }
    m = /(?:received|credited)\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)(?:\s+from\s+(.+?))?(?:\s+on\s+\d|\.\s|$)/i.exec(t);
    if (m) {
      return { provider: 'UnionBank', walletKey: 'unionbank', kind: 'income', amount: toNum(m[1])!, counterparty: cleanCounterparty(m[2]), ...meta };
    }
  }

  // --- 6. SeaBank ---
  if (/\bsea\s?bank\b/i.test(t)) {
    const res = parseBankStandard(t, 'SeaBank', 'seabank', meta);
    if (res) return res;
  }

  // --- 7. GoTyme ---
  if (/\bgo\s?tyme\b/i.test(t)) {
    const res = parseBankStandard(t, 'GoTyme', 'gotyme', meta);
    if (res) return res;
  }

  // --- 8. Metrobank ---
  if (/\bmetro\s?bank\b/i.test(t)) {
    const res = parseBankStandard(t, 'Metrobank', 'metrobank', meta);
    if (res) return res;
  }

  // --- 9. RCBC ---
  if (/\brcbc\b/i.test(t)) {
    const res = parseBankStandard(t, 'RCBC', 'rcbc', meta);
    if (res) return res;
  }

  // --- 10. LandBank / Security Bank / CIMB ---
  if (/\bland\s?bank\b/i.test(t)) {
    const res = parseBankStandard(t, 'LandBank', 'landbank', meta);
    if (res) return res;
  }
  if (/\bsecurity\s?bank\b/i.test(t)) {
    const res = parseBankStandard(t, 'Security Bank', 'securitybank', meta);
    if (res) return res;
  }
  if (/\bcimb\b/i.test(t)) {
    const res = parseBankStandard(t, 'CIMB', 'cimb', meta);
    if (res) return res;
  }

  // --- 11. Generic merchant/bank alert (requires explicit bank/ref/currency alert structure) ---
  if (refNo && /you have paid\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)\s+to\s+(.+?)(?:\s+on\s+\d|\.\s|$)/i.test(t)) {
    const m = /you have paid\s+(?:php|₱)\s*([\d,]+(?:\.\d{1,2})?)\s+to\s+(.+?)(?:\s+on\s+\d|\.\s|$)/i.exec(t)!;
    return {
      provider: 'GCash',
      walletKey: 'gcash',
      kind: 'expense',
      amount: toNum(m[1])!,
      counterparty: cleanCounterparty(m[2]),
      ...meta,
    };
  }

  if (refNo || balanceAfter !== undefined || /\b(?:alert|notification|transaction|account)\b/i.test(t)) {
    const generic = parseBankStandard(t, 'Bank Alert', 'bank', meta);
    if (generic) return generic;
  }

  return null;
}
