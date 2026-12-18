import { Platform } from 'react-native';
import type { EggyBackupData } from '../types';

export interface BackupEnvelope {
  app: 'eggy';
  version: 1;
  exportedAt: string;
  data: EggyBackupData;
}

const REQUIRED_ARRAYS: (keyof EggyBackupData)[] = [
  'wallets',
  'transactions',
  'loans',
  'subscriptions',
  'bills',
  'budgets',
  'goals',
  'goalContributions',
  'recurringRules',
  'corrections',
];

export function serializeBackup(data: EggyBackupData): string {
  const envelope: BackupEnvelope = {
    app: 'eggy',
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseBackup(raw: string): EggyBackupData {
  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (parsed?.app === 'eggy' && Number(parsed?.version) > 1) {
    throw new Error('This backup came from a newer Eggy version. Update Eggy, then try again.');
  }
  const source = parsed?.app === 'eggy' && parsed?.data ? parsed.data : parsed;
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    throw new Error('This does not look like an Eggy backup.');
  }
  if (!Array.isArray(source.wallets) || !Array.isArray(source.transactions)) {
    throw new Error('Backup is missing wallets or transactions.');
  }
  const invalidWallet = source.wallets.find(
    (w: any) =>
      !w ||
      typeof w !== 'object' ||
      typeof w.id !== 'string' ||
      typeof w.name !== 'string' ||
      !Number.isFinite(Number(w.balance)),
  );
  if (invalidWallet) {
    throw new Error('Backup contains an invalid account. Export a fresh backup from Eggy.');
  }
  const invalidTx = source.transactions.find(
    (t: any) =>
      !t ||
      typeof t !== 'object' ||
      typeof t.id !== 'string' ||
      !['expense', 'income', 'transfer'].includes(t.kind) ||
      !Number.isFinite(Number(t.amount)) ||
      typeof t.date !== 'string' ||
      Number.isNaN(new Date(t.date).getTime()),
  );
  if (invalidTx) {
    throw new Error('Backup contains an invalid entry. Export a fresh backup from Eggy.');
  }
  const clean: EggyBackupData = {
    wallets: source.wallets,
    transactions: source.transactions,
    loans: Array.isArray(source.loans) ? source.loans : [],
    subscriptions: Array.isArray(source.subscriptions) ? source.subscriptions : [],
    bills: Array.isArray(source.bills) ? source.bills : [],
    budgets: Array.isArray(source.budgets) ? source.budgets : [],
    goals: Array.isArray(source.goals) ? source.goals : [],
    goalContributions: Array.isArray(source.goalContributions) ? source.goalContributions : [],
    recurringRules: Array.isArray(source.recurringRules) ? source.recurringRules : [],
    corrections: Array.isArray(source.corrections) ? source.corrections : [],
    personality: source.personality ?? 'chill',
    profile: source.profile ?? {},
    onboarded: Boolean(source.onboarded),
    petCount: Number(source.petCount) || 0,
    customizedPet: Boolean(source.customizedPet),
    smsCount: Number(source.smsCount) || 0,
    transferCount: Number(source.transferCount) || 0,
    billPaidCount: Number(source.billPaidCount) || 0,
    loanSettledCount: Number(source.loanSettledCount) || 0,
  };
  for (const key of REQUIRED_ARRAYS) {
    if (!Array.isArray((clean as any)[key])) {
      throw new Error(`Backup field "${key}" is malformed.`);
    }
  }
  return clean;
}

export function backupFilename(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `eggy-backup-${y}${m}${d}-${hh}${mm}.json`;
}

export async function exportBackup(raw: string, filename: string): Promise<'downloaded' | 'shared' | 'cancelled'> {
  if (Platform.OS === 'web') {
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return 'downloaded';
  }
  const FileSystem = await import('expo-file-system/legacy');
  const Sharing = await import('expo-sharing');
  const dir = FileSystem.cacheDirectory;
  if (!dir) throw new Error('No writable cache directory.');
  const uri = `${dir}${filename}`;
  await FileSystem.writeAsStringAsync(uri, raw, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/json',
      UTI: 'public.json',
      dialogTitle: 'Save Eggy backup',
    });
    return 'shared';
  }
  throw new Error('Sharing is not available on this device.');
}

export async function pickBackupText(): Promise<string | null> {
  const DocumentPicker = await import('expo-document-picker');
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.[0]?.uri) return null;
  const uri = result.assets[0].uri;
  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    return res.text();
  }
  const FileSystem = await import('expo-file-system/legacy');
  return FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.UTF8 });
}
