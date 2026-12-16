/**
 * Demo data: a realistic year for "Juan", a 3rd-year student with a part-time job.
 * Deterministic (seeded PRNG) so the demo video is reproducible.
 */
import type { Bill, Budget, Goal, Loan, Subscription, Transaction, Wallet } from '../types';
import { DAY } from '../utils/format';

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SeedState {
  wallets: Wallet[];
  transactions: Transaction[];
  loans: Loan[];
  subscriptions: Subscription[];
  bills: Bill[];
  budgets: Budget[];
  goals: Goal[];
}

export function buildDemo(now = new Date()): SeedState {
  const rnd = mulberry32(2026);
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const between = (a: number, b: number) => Math.round(a + rnd() * (b - a));
  const chance = (p: number) => rnd() < p;

  const wallets: Wallet[] = [
    { id: 'w_gcash', key: 'gcash', name: 'GCash', type: 'ewallet', balance: 2140.5, color: '#1F6BFF' },
    { id: 'w_maya', key: 'maya', name: 'Maya', type: 'ewallet', balance: 865, color: '#11B67A' },
    { id: 'w_bpi', key: 'bpi', name: 'BPI', type: 'bank', balance: 18420.75, color: '#B11F24' },
    { id: 'w_gotyme', key: 'gotyme', name: 'GoTyme', type: 'bank', balance: 6200, color: '#00B3B0' },
    { id: 'w_cash', key: 'cash', name: 'Cash', type: 'cash', balance: 640, color: '#7CB342' },
  ];

  const txs: Transaction[] = [];
  let n = 0;
  const add = (t: Omit<Transaction, 'id' | 'source'>) => txs.push({ ...t, id: `seed_${n++}`, source: 'seed' });
  const at = (day: Date, h: number, m = between(0, 59)) => {
    const d = new Date(day);
    d.setHours(h, m, 0, 0);
    return d.toISOString();
  };

  const year = now.getFullYear();
  const start = new Date(year, 0, 1);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const carinderia = ["Aling Nena's Carinderia", 'Carinderia', 'Tapsilogan', 'Siomai House', 'Lugawan'];
  const fastfood = ['Jollibee', "McDonald's", 'Chowking', 'Mang Inasal', 'Greenwich', 'KFC'];
  const milktea = ['Coco', 'Macao Imperial', 'Gong Cha', 'Tiger Sugar', 'Chatime'];
  const lateSnacks = ['7-Eleven', 'FamilyMart', 'GrabFood', 'Ministop'];

  for (let d = new Date(start); d <= end; d = new Date(d.getTime() + DAY)) {
    const dow = d.getDay();
    const dom = d.getDate();
    const month = d.getMonth();
    const school = dow >= 1 && dow <= 5 && !(month === 5 || month === 6); // June-July break-ish
    const isToday = d.getTime() === end.getTime();
    const hourNow = now.getHours();
    const ok = (h: number) => !isToday || h <= hourNow;

    // Income
    if (dow === 1 && ok(8)) add({ kind: 'income', amount: 1500, category: 'Allowance', walletId: 'w_gcash', person: 'Mama', merchant: 'Baon from Mama', date: at(d, 8) });
    if ((dom === 15 || dom === 30 || (month === 1 && dom === 28)) && ok(17))
      add({ kind: 'income', amount: 6000, category: 'Salary', walletId: 'w_bpi', merchant: 'Part-time sahod', date: at(d, 17) });
    if (chance(0.025) && ok(20)) add({ kind: 'income', amount: between(5, 15) * 100, category: 'Freelance', walletId: 'w_gotyme', merchant: 'Canva commission', date: at(d, 20) });

    // Cash-ins (transfer) – BPI to GCash twice a month
    if ((dom === 16 || dom === 1) && ok(9))
      add({ kind: 'transfer', amount: 2000, category: 'Transfer', walletId: 'w_bpi', toWalletId: 'w_gcash', merchant: 'Cash in', date: at(d, 9) });
    if (dom === 2 && ok(10)) add({ kind: 'transfer', amount: 1000, category: 'Transfer', walletId: 'w_bpi', toWalletId: 'w_gotyme', merchant: 'Ipon transfer', date: at(d, 10) });

    // Food
    if (ok(7) && chance(0.6)) add({ kind: 'expense', amount: between(45, 85), category: 'Food', walletId: 'w_cash', merchant: pick(carinderia), date: at(d, 7) });
    if (ok(12)) {
      const ff = chance(school ? 0.35 : 0.5);
      add({ kind: 'expense', amount: ff ? between(130, 260) : between(60, 110), category: 'Food', walletId: ff ? 'w_gcash' : 'w_cash', merchant: ff ? pick(fastfood) : pick(carinderia), date: at(d, 12) });
    }
    if (ok(15) && chance(dow === 5 ? 0.75 : 0.32)) add({ kind: 'expense', amount: between(110, 180), category: 'Food', walletId: 'w_gcash', merchant: pick(milktea), note: 'milk tea', date: at(d, 15) });
    if (ok(19) && chance(0.7)) add({ kind: 'expense', amount: between(70, 220), category: 'Food', walletId: chance(0.5) ? 'w_cash' : 'w_maya', merchant: pick([...carinderia, ...fastfood]), date: at(d, 19) });
    if (ok(23) && chance(dow === 5 || dow === 6 ? 0.45 : 0.18)) add({ kind: 'expense', amount: between(80, 320), category: 'Food', walletId: 'w_gcash', merchant: pick(lateSnacks), note: 'midnight snack', date: at(d, 23) });

    // Transport
    if (school && ok(8)) {
      add({ kind: 'expense', amount: pick([13, 15, 26, 30]), category: 'Transport', walletId: 'w_cash', merchant: pick(['Jeep', 'Jeep', 'Tricycle', 'Beep card - LRT']), date: at(d, 8) });
      if (ok(18)) add({ kind: 'expense', amount: pick([13, 15, 26]), category: 'Transport', walletId: 'w_cash', merchant: pick(['Jeep', 'Tricycle']), date: at(d, 18) });
    }
    if (ok(21) && chance(0.13)) add({ kind: 'expense', amount: between(120, 340), category: 'Transport', walletId: 'w_maya', merchant: pick(['Grab', 'Angkas', 'JoyRide']), date: at(d, 21) });

    // Groceries weekly
    if (dow === 6 && ok(16)) add({ kind: 'expense', amount: between(450, 1300), category: 'Groceries', walletId: chance(0.5) ? 'w_gcash' : 'w_bpi', merchant: pick(['Puregold', 'SM Supermarket', 'Savemore', 'Robinsons Supermarket']), date: at(d, 16) });

    // Load weekly
    if (dow === 0 && ok(10)) add({ kind: 'expense', amount: 99, category: 'Load & Data', walletId: 'w_gcash', merchant: 'Globe GoSURF99', date: at(d, 10) });

    // Shopping
    if (ok(22) && chance(month === 10 || month === 11 ? 0.12 : 0.06))
      add({ kind: 'expense', amount: between(2, 18) * 100 - 1, category: 'Shopping', walletId: pick(['w_gcash', 'w_maya']), merchant: pick(['Shopee', 'Lazada', 'Shopee', 'Uniqlo', 'Penshoppe', 'TikTok Shop']), date: at(d, 22) });

    // Entertainment
    if (ok(20) && chance(0.05)) add({ kind: 'expense', amount: pick([300, 350, 420]), category: 'Entertainment', walletId: 'w_gcash', merchant: pick(['SM Cinema', 'Ayala Malls Cinema']), date: at(d, 20) });
    if (ok(21) && chance(0.05)) add({ kind: 'expense', amount: pick([55, 110, 275]), category: 'Entertainment', walletId: 'w_gcash', merchant: 'Mobile Legends diamonds', date: at(d, 21) });

    // Education
    if (school && ok(10) && chance(0.2)) add({ kind: 'expense', amount: between(10, 60), category: 'Education', walletId: 'w_cash', merchant: pick(['Photocopy', 'Printing', 'School supplies']), date: at(d, 10) });
    if ((month === 0 || month === 7) && dom === 8 && ok(11)) add({ kind: 'expense', amount: 4500, category: 'Education', walletId: 'w_bpi', merchant: 'Tuition downpayment', date: at(d, 11) });

    // Personal care, health
    if (dom === 20 && ok(14)) add({ kind: 'expense', amount: 150, category: 'Personal Care', walletId: 'w_cash', merchant: 'Barbershop haircut', date: at(d, 14) });
    if (ok(17) && chance(0.04)) add({ kind: 'expense', amount: between(120, 450), category: 'Personal Care', walletId: 'w_gcash', merchant: 'Watsons', date: at(d, 17) });
    if (ok(13) && chance(0.03)) add({ kind: 'expense', amount: between(60, 380), category: 'Health', walletId: 'w_gcash', merchant: 'Mercury Drug', date: at(d, 13) });

    // Bills (monthly)
    if (dom === 28 && ok(9)) add({ kind: 'expense', amount: 3500, category: 'Bills', walletId: 'w_bpi', merchant: 'Dorm rent', date: at(d, 9) });
    if (dom === 18 && ok(9)) add({ kind: 'expense', amount: 500, category: 'Bills', walletId: 'w_gcash', merchant: 'Converge WiFi share', date: at(d, 9) });
    if (dom === 20 && ok(9)) add({ kind: 'expense', amount: between(520, 780), category: 'Bills', walletId: 'w_gcash', merchant: 'Meralco share', date: at(d, 9) });

    // Subscriptions
    if (dom === 17 && ok(6)) add({ kind: 'expense', amount: 249, category: 'Subscriptions', walletId: 'w_gcash', merchant: 'Netflix', date: at(d, 6) });
    if (dom === 28 && ok(6)) add({ kind: 'expense', amount: 75, category: 'Subscriptions', walletId: 'w_gcash', merchant: 'Spotify Premium Student', date: at(d, 6) });
    if (dom === 3 && ok(6)) add({ kind: 'expense', amount: 159, category: 'Subscriptions', walletId: 'w_maya', merchant: 'YouTube Premium', date: at(d, 6) });
    if (dom === 20 && ok(6)) add({ kind: 'expense', amount: 49, category: 'Subscriptions', walletId: 'w_gcash', merchant: 'iCloud+ 50GB', date: at(d, 6) });

    // Gifts & family
    if ((month === 1 && dom === 14) || (month === 4 && dom === 10)) add({ kind: 'expense', amount: between(500, 1200), category: 'Gifts & Family', walletId: 'w_gcash', merchant: month === 1 ? 'Flowers' : "Mother's Day gift", date: at(d, 15) });
    if (month === 11 && dom >= 5 && ok(18) && chance(0.35)) add({ kind: 'expense', amount: between(250, 900), category: 'Gifts & Family', walletId: pick(['w_gcash', 'w_bpi']), merchant: pick(['Christmas gift', 'Monito monita', 'Noche Buena share']), date: at(d, 18) });
  }

  // The big splurge day (for Wrapped)
  const splurge = new Date(year, 9, 11);
  if (splurge <= end) {
    add({ kind: 'expense', amount: 3299, category: 'Shopping', walletId: 'w_bpi', merchant: 'Shopee 10.10 sale', date: at(splurge, 0, 12) });
    add({ kind: 'expense', amount: 1890, category: 'Shopping', walletId: 'w_gcash', merchant: 'Lazada 10.10', date: at(splurge, 0, 40) });
    add({ kind: 'expense', amount: 640, category: 'Food', walletId: 'w_gcash', merchant: 'Samgyupsal', date: at(splurge, 19, 0) });
  }

  txs.sort((a, b) => b.date.localeCompare(a.date));

  const iso = (y: number, m: number, d: number) => new Date(y, m, d, 9).toISOString();
  const nm = now.getMonth();
  const loans: Loan[] = [
    { id: 'l_mark', direction: 'owed', kind: 'personal', person: 'Mark', principal: 500, paid: 0, note: 'Pang-print ng thesis', createdAt: new Date(now.getTime() - 9 * DAY).toISOString(), settled: false },
    { id: 'l_bea', direction: 'owed', kind: 'personal', person: 'Bea', principal: 350, paid: 150, note: 'Samgyup share', createdAt: new Date(now.getTime() - 20 * DAY).toISOString(), settled: false },
    { id: 'l_joy', direction: 'owe', kind: 'personal', person: 'Ate Joy', principal: 1000, paid: 0, dueDate: new Date(now.getTime() + 4 * DAY).toISOString(), note: 'Pang-tuition dagdag', createdAt: new Date(now.getTime() - 14 * DAY).toISOString(), settled: false },
    { id: 'l_spay', direction: 'owe', kind: 'installment', person: 'SPayLater', principal: 3150, paid: 1050, dueDate: iso(year, nm, 25), installment: { count: 3, paidCount: 1, amountEach: 1050 }, note: 'Wireless earbuds', createdAt: new Date(now.getTime() - 40 * DAY).toISOString(), settled: false },
    { id: 'l_billease', direction: 'owe', kind: 'installment', person: 'BillEase', principal: 13200, paid: 8800, dueDate: iso(year, nm, 22), installment: { count: 6, paidCount: 4, amountEach: 2200 }, note: 'Laptop for school', createdAt: new Date(now.getTime() - 130 * DAY).toISOString(), settled: false },
  ];

  const nextDom = (dom: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), dom, 6);
    if (d.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) d.setMonth(d.getMonth() + 1);
    return d.toISOString();
  };
  const subscriptions: Subscription[] = [
    { id: 's_netflix', name: 'Netflix', amount: 249, cycle: 'monthly', nextDue: nextDom(17), walletId: 'w_gcash', active: true, lastUsed: new Date(now.getTime() - 1 * DAY).toISOString() },
    { id: 's_spotify', name: 'Spotify Premium Student', amount: 75, cycle: 'monthly', nextDue: nextDom(28), walletId: 'w_gcash', active: true, lastUsed: now.toISOString() },
    { id: 's_yt', name: 'YouTube Premium', amount: 159, cycle: 'monthly', nextDue: nextDom(3), walletId: 'w_maya', active: true, lastUsed: new Date(now.getTime() - 3 * DAY).toISOString() },
    { id: 's_icloud', name: 'iCloud+ 50GB', amount: 49, cycle: 'monthly', nextDue: nextDom(20), walletId: 'w_gcash', active: true, lastUsed: new Date(now.getTime() - 70 * DAY).toISOString() },
  ];

  const bills: Bill[] = [
    { id: 'b_rent', name: 'Dorm rent', amount: 3500, dueDay: 28, walletId: 'w_bpi' },
    { id: 'b_wifi', name: 'Converge WiFi share', amount: 500, dueDay: 18, walletId: 'w_gcash' },
    { id: 'b_meralco', name: 'Meralco share', amount: 650, dueDay: 20, walletId: 'w_gcash' },
  ];
  // Mark bills already paid this month if their day passed
  for (const b of bills) if (now.getDate() > b.dueDay) b.lastPaid = new Date(now.getFullYear(), now.getMonth(), b.dueDay, 9).toISOString();

  const budgets: Budget[] = [
    { category: 'Food', limit: 7500 },
    { category: 'Transport', limit: 1800 },
    { category: 'Groceries', limit: 3500 },
    { category: 'Bills', limit: 4800 },
    { category: 'Shopping', limit: 1500 },
    { category: 'Subscriptions', limit: 550 },
    { category: 'Load & Data', limit: 450 },
    { category: 'Entertainment', limit: 800 },
    { category: 'Education', limit: 800 },
    { category: 'Personal Care', limit: 500 },
    { category: 'Gifts & Family', limit: 2500 },
  ];

  const goals: Goal[] = [
    { id: 'g_phone', name: 'New phone', emoji: 'smartphone', target: 15000, saved: 9450 },
    { id: 'g_baguio', name: 'Baguio trip', emoji: 'compass', target: 5000, saved: 1800 },
    { id: 'g_emergency', name: 'Emergency fund', emoji: 'shield', target: 10000, saved: 6200 },
  ];

  return { wallets, transactions: txs, loans, subscriptions, bills, budgets, goals };
}
