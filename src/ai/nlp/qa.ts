/**
 * STEP 6 OF THE NLP PIPELINE — NATURAL LANGUAGE QUESTION ANSWERING
 * -----------------------------------------------------------------
 * Turns Taglish/English finance questions ("magkano food this month?", "how much left in gcash?",
 * "sino may utang sakin?", "top merchants ko?") into structured queries over the user's
 * transactions, wallets, loans, subscriptions, and budgets, returning a friendly answer
 * plus an optional numeric breakdown.
 *
 * Pure TypeScript — no Node APIs — runs directly in React Native (Hermes).
 */
import type { Budget, Category, Loan, Subscription, Transaction, Wallet } from '../../types';
import { extractEntities, type Period } from './entities';
import { normalize, peso } from './normalize';

export interface QAContext {
  transactions: Transaction[];
  wallets: Wallet[];
  loans: Loan[];
  subscriptions: Subscription[];
  budgets: Budget[];
  now: Date;
}

export interface QAAnswer {
  answer: string;
  type: string;
  value?: number;
  breakdown?: { label: string; value: number }[];
}

const DAY_MS = 86400000;

function periodRange(period: Period | undefined, now: Date): { start: Date; end: Date; label: string; prevStart?: Date; prevEnd?: Date } {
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

export function answerQuestion(
  text: string,
  ctx: QAContext,
  classifyCategory?: (phrase: string) => Category | undefined,
): QAAnswer {
  const norm = normalize(text);
  const ent = extractEntities(text, ctx.now);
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
    const totalBudget = ctx.budgets.reduce((a, b) => a + b.limit, 0);
    const budgetLeft = Math.round(totalBudget - monthSpent);

    if (after >= 2500 && (totalBudget === 0 || ent.amount <= budgetLeft)) {
      return {
        type: 'affordability',
        value: after,
        answer: `Yes, comfortably. After setting aside ${peso(upcoming)} for upcoming dues, you'd still have ${peso(after)} free (and ${peso(Math.max(0, budgetLeft - ent.amount))} left in this month's budget).`,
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

  // 0b. Habit & Weak-Spot Advisor ("what's my weak spot?", "habits ko?", "any tips?", "how am i doing?")
  if (/\b(habit|habits|weak spot|overspend|overspending|tip|tips|advice|pattern|patterns|doing|noticed)\b/.test(norm)) {
    const expenses = ctx.transactions.filter((t) => t.kind === 'expense');
    const dowTotals = Array(7).fill(0);
    const dowDays = Array.from({ length: 7 }, () => new Set<string>());
    let lateOrders = 0;
    for (const tx of expenses) {
      const d = new Date(tx.date);
      dowTotals[d.getDay()] += tx.amount;
      dowDays[d.getDay()].add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
      if (d.getHours() >= 22 || d.getHours() <= 3) lateOrders++;
    }
    const avgs = dowTotals.map((t, i) => (dowDays[i].size ? t / dowDays[i].size : 0));
    const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    let maxI = 0;
    for (let i = 1; i < 7; i++) if (avgs[i] > avgs[maxI]) maxI = i;
    const mean = avgs.reduce((a, b) => a + b, 0) / Math.max(1, avgs.filter((x) => x > 0).length);
    const ratio = (avgs[maxI] / Math.max(1, mean)).toFixed(1);
    return {
      type: 'habit_summary',
      value: Math.round(avgs[maxI]),
      answer: `${names[maxI]}s are your priciest day (~${peso(Math.round(avgs[maxI]))}/day, ${ratio}× typical), and you've placed ${lateOrders} late-night orders after 10 PM.`,
    };
  }

  // 1. Balance question ("balance ko?", "magkano nasa gcash?", "total money")
  if (/\b(balance|balanse|perang natitira|natitira|left in|nasa|how much money|total money|how much do i have)\b/.test(norm)) {
    if (ent.walletKey) {
      const w = ctx.wallets.find((x) => x.key === ent.walletKey);
      if (w) {
        return {
          type: 'wallet_balance',
          value: w.balance,
          answer: `Your ${w.name} has ${peso(w.balance)} right now.`,
        };
      }
    }
    const liquid = ctx.wallets.filter((w) => w.type !== 'credit');
    const total = liquid.reduce((a, w) => a + w.balance, 0);
    return {
      type: 'total_balance',
      value: total,
      answer: `You have ${peso(total)} across ${liquid.length} wallets.`,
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
      if (owedToMe.length === 0) return { type: 'loans_owed', value: 0, answer: 'Walang may utang sa iyo right now. Clean slate!' };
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
    const monthly = active.reduce((a, s) => a + (s.cycle === 'yearly' ? s.amount / 12 : s.cycle === 'weekly' ? s.amount * 4.33 : s.amount), 0);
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
    const totalLimit = ctx.budgets.reduce((a, b) => a + b.limit, 0);
    const totalSpent = monthExp.reduce((a, t) => a + t.amount, 0);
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
    const summary = top.slice(0, 3).map(([k, v], i) => `${i + 1}. ${k} (${peso(v)})`).join(', ');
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
      answer: `Your biggest expense ${range.label} was ${peso(big.amount)} at ${big.merchant || big.category}.`,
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

  // 8. Category or overall spending (with comparison to previous period)
  const exp = ctx.transactions.filter((t) => t.kind === 'expense' && inRange(t, range.start, range.end));
  let targetCategory = ent.categoryHint as Category | undefined;
  if (!targetCategory && ent.merchant && classifyCategory && /\b(spent|how much|total|spend|spending|cost)\b/.test(norm)) {
    // Check if they asked about a specific merchant first ("how much at jollibee?")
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

  return {
    type: 'fallback',
    answer: 'Try asking: "Magkano food this month?", "Balance ko sa GCash?", "Sino may utang sakin?", or "Top merchants this month?"',
  };
}
