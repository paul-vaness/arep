import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { WALLET_COLORS, WALLET_TYPE_LABELS } from '../data/seed';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, themedStyles } from '../theme';
import type { Wallet, WalletType } from '../types';
import { peso } from '../utils/format';
import { ArepIcon } from './ArepIcons';
import { BankLogo, getBankBrandColor } from './BankLogo';
import { Sheet } from './Sheet';

export interface BankPickerModalProps {
  visible: boolean;
  onClose: () => void;
  editingWallet?: Wallet | null;
  onSaved?: (wallet: Wallet) => void;
}

interface BankPresetItem {
  name: string;
  type: WalletType;
  fallbackColor: string;
}

const POPULAR_BANKS: BankPresetItem[] = [
  { name: 'GCash', type: 'ewallet', fallbackColor: '#007DFE' },
  { name: 'Maya', type: 'ewallet', fallbackColor: '#00B86B' },
  { name: 'BPI', type: 'bank', fallbackColor: '#B11116' },
  { name: 'BDO', type: 'bank', fallbackColor: '#0038A8' },
  { name: 'UnionBank', type: 'bank', fallbackColor: '#FF6B00' },
  { name: 'SeaBank', type: 'bank', fallbackColor: '#F2542D' },
  { name: 'GoTyme', type: 'bank', fallbackColor: '#00B8B0' },
  { name: 'Metrobank', type: 'bank', fallbackColor: '#0033A0' },
  { name: 'RCBC', type: 'bank', fallbackColor: '#0057B8' },
  { name: 'LandBank', type: 'bank', fallbackColor: '#00843D' },
  { name: 'Security Bank', type: 'bank', fallbackColor: '#004B87' },
  { name: 'CIMB', type: 'bank', fallbackColor: '#C8102E' },
  { name: 'PayPal', type: 'ewallet', fallbackColor: '#003087' },
  { name: 'Wise', type: 'bank', fallbackColor: '#9FE870' },
  { name: 'Cash', type: 'cash', fallbackColor: '#00B86B' },
];

const WALLET_TYPES: WalletType[] = ['ewallet', 'bank', 'cash', 'savings', 'credit'];

function parseBalance(raw: string): number {
  const cleaned = raw.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  const normalized = parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
  const num = parseFloat(normalized);
  return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : 0;
}

export const BankPickerModal: React.FC<BankPickerModalProps> = ({
  visible,
  onClose,
  editingWallet = null,
  onSaved,
}) => {
  const addWallet = usePipStore((s) => s.addWallet);
  const updateWallet = usePipStore((s) => s.updateWallet);
  const setWalletBalance = usePipStore((s) => s.setWalletBalance);
  const deleteWallet = usePipStore((s) => s.deleteWallet);
  const triggerFeedback = usePipStore((s) => s.triggerFeedback);
  const wallets = usePipStore((s) => s.wallets);

  const [step, setStep] = useState<'pick' | 'configure'>('pick');
  const [search, setSearch] = useState('');

  // Configure state
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('bank');
  const [color, setColor] = useState<string>(WALLET_COLORS[1] ?? C.accent);
  const [balanceText, setBalanceText] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [showColors, setShowColors] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setSearch('');
    setError(null);
    setConfirmRemove(false);

    if (editingWallet) {
      setStep('configure');
      setName(editingWallet.name);
      setType(editingWallet.type);
      setColor(editingWallet.color || getBankBrandColor(editingWallet.name, C.accent));
      setBalanceText(
        editingWallet.balance === 0
          ? ''
          : editingWallet.balance % 1 === 0
            ? String(Math.round(editingWallet.balance))
            : editingWallet.balance.toFixed(2),
      );
      setIsCustom(Boolean(editingWallet.isCustom));
      setShowColors(true);
    } else {
      setStep('pick');
      setName('');
      setType('bank');
      setColor(WALLET_COLORS[1] ?? C.accent);
      setBalanceText('');
      setIsCustom(false);
      setShowColors(false);
    }
  }, [visible, editingWallet]);

  const trimmedSearch = search.trim();
  const filteredBanks = useMemo(() => {
    if (!trimmedSearch) return POPULAR_BANKS;
    const q = trimmedSearch.toLowerCase();
    return POPULAR_BANKS.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        WALLET_TYPE_LABELS[b.type].toLowerCase().includes(q),
    );
  }, [trimmedSearch]);

  const exactPresetMatch = useMemo(() => {
    if (!trimmedSearch) return true;
    const q = trimmedSearch.toLowerCase();
    return POPULAR_BANKS.some((b) => b.name.toLowerCase() === q);
  }, [trimmedSearch]);

  const selectPreset = (preset: BankPresetItem) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    setName(preset.name);
    setType(preset.type);
    setColor(getBankBrandColor(preset.name, preset.fallbackColor));
    setBalanceText('');
    setIsCustom(false);
    setShowColors(false);
    setError(null);
    setStep('configure');
  };

  const startCustom = (prefillName = '') => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    const clean = prefillName.trim();
    setName(clean);
    setType('bank');
    setColor(clean ? getBankBrandColor(clean, WALLET_COLORS[1] ?? C.accent) : WALLET_COLORS[1] ?? C.accent);
    setBalanceText('');
    setIsCustom(true);
    setShowColors(true);
    setError(null);
    setStep('configure');
  };

  const parsedBalance = useMemo(() => parseBalance(balanceText), [balanceText]);

  const handleSave = () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Enter a name for this account.');
      return;
    }
    const duplicate = wallets.some(
      (w) =>
        w.id !== editingWallet?.id &&
        w.name.trim().toLowerCase() === cleanName.toLowerCase(),
    );
    if (duplicate) {
      setError('An account with this name already exists.');
      return;
    }

    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    if (editingWallet) {
      updateWallet(editingWallet.id, { name: cleanName, type, color });
      if (parsedBalance !== editingWallet.balance) {
        setWalletBalance(editingWallet.id, parsedBalance);
      }
      const updated: Wallet = {
        ...editingWallet,
        name: cleanName,
        type,
        color,
        balance: parsedBalance,
      };
      triggerFeedback({
        title: 'Account updated',
        subtitle: `${cleanName} · ${peso(parsedBalance)}`,
        kind: 'success',
      });
      onSaved?.(updated);
      onClose();
      return;
    }

    const created = addWallet({
      name: cleanName,
      type,
      color,
      balance: parsedBalance,
      isCustom,
    });
    triggerFeedback({
      title: 'Account added',
      subtitle: `${created.name} · ${peso(created.balance)}`,
      kind: 'success',
    });
    onSaved?.(created);
    onClose();
  };

  const handleRemove = () => {
    if (!editingWallet) return;
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
    deleteWallet(editingWallet.id);
    triggerFeedback({
      title: 'Account removed',
      subtitle: editingWallet.name,
      kind: 'info',
    });
    onClose();
  };

  const sheetTitle = editingWallet
    ? 'Edit account'
    : step === 'pick'
      ? 'Add account'
      : 'Configure account';

  const webNoOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none', outlineWidth: 0 } as any) : null;

  return (
    <Sheet visible={visible} onClose={onClose} title={sheetTitle} full={step === 'pick'}>
      {step === 'pick' && !editingWallet ? (
        <View style={styles.stepBody}>
          {/* Clean Search Input */}
          <View style={styles.searchBox}>
            <ArepIcon name="search" size={16} color={C.ink3} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search PH banks, e-wallets, or custom..."
              placeholderTextColor={C.ink3}
              autoCapitalize="words"
              style={[styles.searchInput, webNoOutline]}
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear search">
                <ArepIcon name="close" size={14} color={C.ink3} />
              </Pressable>
            )}
          </View>

          {/* Auto-offer Custom Account when searching an unlisted name */}
          {trimmedSearch.length > 0 && !exactPresetMatch && (
            <Pressable
              onPress={() => startCustom(trimmedSearch)}
              style={({ pressed }) => [styles.customRow, styles.customRowHighlight, pressed && styles.rowPressed]}
            >
              <BankLogo
                name={trimmedSearch}
                color={getBankBrandColor(trimmedSearch, C.accent)}
                size={36}
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.customRowTitle} numberOfLines={1}>
                  Create "{trimmedSearch}"
                </Text>
                <Text style={styles.customRowSub}>Add as custom account</Text>
              </View>
              <ArepIcon name="chevronRight" size={16} color={C.accentDeep} />
            </Pressable>
          )}

          {/* Clean 2-Column Popular Banks & E-Wallets Grid */}
          {filteredBanks.length > 0 && (
            <View style={styles.bankGrid}>
              {filteredBanks.map((bank) => {
                const brandColor = getBankBrandColor(bank.name, bank.fallbackColor);
                return (
                  <Pressable
                    key={bank.name}
                    onPress={() => selectPreset(bank)}
                    style={({ pressed }) => [styles.bankCard, pressed && styles.bankCardPressed]}
                  >
                    <BankLogo name={bank.name} color={brandColor} size={36} />
                    <View style={styles.bankCardText}>
                      <Text style={styles.bankName} numberOfLines={1}>
                        {bank.name}
                      </Text>
                      <Text style={styles.bankType} numberOfLines={1}>
                        {WALLET_TYPE_LABELS[bank.type]}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Prominent Clean Create Custom Account Row */}
          {!(trimmedSearch.length > 0 && !exactPresetMatch) && (
            <Pressable
              onPress={() => startCustom(trimmedSearch)}
              style={({ pressed }) => [styles.customRow, pressed && styles.rowPressed]}
              accessibilityRole="button"
            >
              <View style={styles.customPlusTile}>
                <ArepIcon name="plus" size={18} color={C.accentDeep} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.customRowTitle}>Create custom account</Text>
                <Text style={styles.customRowSub}>Any bank, allowance, savings stash, or card</Text>
              </View>
              <ArepIcon name="chevronRight" size={16} color={C.ink3} />
            </Pressable>
          )}
        </View>
      ) : (
        <View style={styles.stepBody}>
          {/* Crisp Back Link when Adding */}
          {!editingWallet && (
            <Pressable
              onPress={() => setStep('pick')}
              style={({ pressed }) => [styles.backLink, pressed && styles.pressed]}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={styles.backLinkTxt}>← Back to banks</Text>
            </Pressable>
          )}

          {/* Live Preview Card */}
          <View style={styles.previewCard}>
            <BankLogo name={name.trim() || 'Account'} color={color} size={44} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.previewName} numberOfLines={1}>
                {name.trim() || 'Account name'}
              </Text>
              <Text style={styles.previewType}>{WALLET_TYPE_LABELS[type]}</Text>
            </View>
            <Text style={[styles.previewBal, TABULAR]}>{peso(parsedBalance)}</Text>
          </View>

          {/* Account Name */}
          <Text style={styles.fieldLabel}>Account name</Text>
          <TextInput
            value={name}
            onChangeText={(v) => {
              setName(v);
              if (error) setError(null);
            }}
            placeholder="e.g. BDO Payroll, GCash Personal, EastWest"
            placeholderTextColor={C.ink3}
            autoCapitalize="words"
            style={[styles.boxInput, webNoOutline]}
          />

          {/* Account Type Segmented Row (text-only, zero icons) */}
          <Text style={styles.fieldLabel}>Account type</Text>
          <View style={styles.typeRow}>
            {WALLET_TYPES.map((t) => {
              const active = type === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => {
                    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                    setType(t);
                  }}
                  style={[styles.typeChip, active && styles.typeChipActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.typeChipTxt, active && styles.typeChipTxtActive]}>
                    {WALLET_TYPE_LABELS[t]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Accent Color Swatches (prominent for custom/edit, collapsible for preset) */}
          {showColors ? (
            <View>
              <Text style={styles.fieldLabel}>Accent color</Text>
              <View style={styles.swatchRow}>
                {WALLET_COLORS.map((col) => {
                  const active = color.toLowerCase() === col.toLowerCase();
                  return (
                    <Pressable
                      key={col}
                      onPress={() => setColor(col)}
                      style={[styles.swatch, { backgroundColor: col }, active && styles.swatchActive]}
                      accessibilityRole="button"
                      accessibilityLabel={`Accent color ${col}`}
                      accessibilityState={{ selected: active }}
                    >
                      {active && <ArepIcon name="check" size={12} color="#FFFFFF" />}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <Pressable
              onPress={() => setShowColors(true)}
              style={({ pressed }) => [styles.colorToggle, pressed && styles.pressed]}
              hitSlop={6}
              accessibilityRole="button"
            >
              <View style={[styles.colorPreviewDot, { backgroundColor: color }]} />
              <Text style={styles.colorToggleTxt}>Customize accent color</Text>
            </Pressable>
          )}

          {/* Opening / Current Balance */}
          <Text style={styles.fieldLabel}>
            {editingWallet ? 'Current balance' : 'Opening balance'}
          </Text>
          <View style={styles.balBox}>
            <Text style={[styles.balPeso, TABULAR]}>₱</Text>
            <TextInput
              value={balanceText}
              onChangeText={(v) => {
                const cleaned = v.replace(/[^0-9.]/g, '');
                const parts = cleaned.split('.');
                setBalanceText(parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned);
              }}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor="#B8C2BD"
              style={[styles.balInput, TABULAR, webNoOutline]}
            />
          </View>

          {error ? <Text style={styles.errorTxt}>{error}</Text> : null}

          {/* Primary CTA */}
          <Pressable
            onPress={handleSave}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.primaryBtnPressed]}
          >
            <Text style={styles.primaryBtnTxt}>
              {editingWallet ? 'Save changes' : 'Add account'}
            </Text>
          </Pressable>

          {/* Subtle Red Remove Account (Edit Mode Only) */}
          {editingWallet && !confirmRemove && (
            <Pressable
              onPress={() => setConfirmRemove(true)}
              style={({ pressed }) => [styles.removeTrigger, pressed && styles.pressed]}
              hitSlop={8}
              accessibilityRole="button"
            >
              <Text style={styles.removeTriggerTxt}>Remove account</Text>
            </Pressable>
          )}

          {editingWallet && confirmRemove && (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmTitle}>Remove {editingWallet.name}?</Text>
              <Text style={styles.confirmSub}>
                Past entries stay in Activity, but this account will be removed from your balances.
              </Text>
              <View style={styles.confirmActions}>
                <Pressable
                  onPress={() => setConfirmRemove(false)}
                  style={({ pressed }) => [styles.confirmCancelBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.confirmCancelTxt}>Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleRemove}
                  style={({ pressed }) => [styles.confirmDeleteBtn, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={styles.confirmDeleteTxt}>Remove</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      )}
    </Sheet>
  );
};

const styles = themedStyles({
  stepBody: {
    paddingBottom: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: F.medium,
    fontSize: 14.5,
    color: C.ink,
    padding: 0,
  },
  bankGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  bankCard: {
    width: '48%',
    flexGrow: 1,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    paddingHorizontal: 11,
    paddingVertical: 11,
  },
  bankCardPressed: {
    backgroundColor: '#F2FBF6',
    borderColor: C.accent,
  },
  bankCardText: {
    flex: 1,
    minWidth: 0,
  },
  bankName: {
    fontFamily: F.semi,
    fontSize: 14,
    color: C.ink,
  },
  bankType: {
    fontFamily: F.regular,
    fontSize: 11.5,
    color: C.ink3,
    marginTop: 1,
  },
  pressed: { opacity: 0.6 },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 10,
  },
  customRowHighlight: {
    backgroundColor: '#F2FBF6',
    borderColor: C.accent,
  },
  rowPressed: {
    backgroundColor: '#F4FCF8',
  },
  customPlusTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: C.accentTint,
    borderWidth: 1,
    borderColor: '#CBEFD9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customRowTitle: {
    fontFamily: F.semi,
    fontSize: 14,
    color: C.ink,
  },
  customRowSub: {
    fontFamily: F.regular,
    fontSize: 12,
    color: C.ink2,
    marginTop: 1,
  },
  backLink: {
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  backLinkTxt: {
    fontFamily: F.semi,
    fontSize: 13.5,
    color: C.ink2,
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#F7FAF8',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 15,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 10,
  },
  previewName: {
    fontFamily: F.bold,
    fontSize: 15.5,
    color: C.ink,
  },
  previewType: {
    fontFamily: F.regular,
    fontSize: 12,
    color: C.ink2,
    marginTop: 1,
  },
  previewBal: {
    fontFamily: F.bold,
    fontSize: 16.5,
    color: C.ink,
  },
  fieldLabel: {
    fontFamily: F.semi,
    fontSize: 12,
    color: C.ink2,
    marginBottom: 6,
    marginTop: 10,
  },
  boxInput: {
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontFamily: F.medium,
    fontSize: 14.5,
    color: C.ink,
  },
  typeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  typeChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  typeChipActive: {
    backgroundColor: '#0E1111',
    borderColor: '#0E1111',
  },
  typeChipTxt: {
    fontFamily: F.semi,
    fontSize: 12.5,
    color: C.ink2,
  },
  typeChipTxtActive: {
    color: '#FFFFFF',
  },
  colorToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    alignSelf: 'flex-start',
  },
  colorPreviewDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  colorToggleTxt: {
    fontFamily: F.medium,
    fontSize: 12.5,
    color: C.ink2,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchActive: {
    borderWidth: 2,
    borderColor: '#FFFFFF',
    shadowColor: '#0E1111',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  balBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: C.mist,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 13,
    paddingHorizontal: 13,
    paddingVertical: 10,
  },
  balPeso: {
    fontFamily: F.bold,
    fontSize: 22,
    color: C.ink3,
  },
  balInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: F.bold,
    fontSize: 22,
    color: C.ink,
    textAlign: 'left',
    padding: 0,
  },
  errorTxt: {
    fontFamily: F.medium,
    fontSize: 12.5,
    color: C.danger,
    marginTop: 8,
  },
  primaryBtn: {
    marginTop: 14,
    backgroundColor: C.accent,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnPressed: {
    backgroundColor: C.accentDeep,
  },
  primaryBtnTxt: {
    fontFamily: F.bold,
    fontSize: 15.5,
    color: '#FFFFFF',
  },
  removeTrigger: {
    marginTop: 14,
    paddingVertical: 10,
    alignItems: 'center',
  },
  removeTriggerTxt: {
    fontFamily: F.semi,
    fontSize: 13.5,
    color: C.danger,
  },
  confirmBox: {
    marginTop: 14,
    backgroundColor: C.dangerTint,
    borderRadius: 14,
    padding: 14,
  },
  confirmTitle: {
    fontFamily: F.bold,
    fontSize: 14.5,
    color: C.danger,
  },
  confirmSub: {
    fontFamily: F.regular,
    fontSize: 12.5,
    lineHeight: 18,
    color: C.ink2,
    marginTop: 4,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  confirmCancelBtn: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  confirmCancelTxt: {
    fontFamily: F.semi,
    fontSize: 13.5,
    color: C.ink,
  },
  confirmDeleteBtn: {
    flex: 1,
    backgroundColor: C.danger,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  confirmDeleteTxt: {
    fontFamily: F.bold,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
});
