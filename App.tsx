import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  useFonts,
} from '@expo-google-fonts/outfit';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { computeHealthInputs, evaluateMoneyHealth } from './src/ai/fuzzy/moneyHealth';
import { computeHabits, computeWrapped, getReminders, getSmartObservations } from './src/analytics/insights';
import { ArepIcon, type ArepIconName } from './src/components/ArepIcons';
import { BankPickerModal } from './src/components/BankPickerModal';
import { BrainSheet } from './src/components/BrainSheet';
import { BudgetLimitsList } from './src/components/DeckPanes';
import { EggyCustomizerSheet } from './src/components/EggyCustomizerSheet';
import { CreditsSheet, TermsSheet } from './src/components/LegalSheets';
import { OnboardingFlow } from './src/components/OnboardingFlow';
import { QuickLogSheet } from './src/components/QuickLogSheet';
import { QuickTransferSheet } from './src/components/QuickTransferSheet';
import { SettingsSheet } from './src/components/SettingsSheet';
import { Sheet } from './src/components/Sheet';
import { SkeletonHome } from './src/components/SkeletonHome';
import { SplashOverlay } from './src/components/SplashOverlay';
import { SuccessFeedback } from './src/components/SuccessFeedback';
import { TellPipSheet, type SlashTarget, type TellPipInitialMode } from './src/components/TellPipSheet';
import { TxDetailSheet } from './src/components/TxDetailSheet';
import { WrappedModal } from './src/components/WrappedModal';
import { ActivityScreen } from './src/screens/ActivityScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { WalletsScreen } from './src/screens/WalletsScreen';
import { usePipStore } from './src/store/usePipStore';
import { C, F } from './src/theme';
import type { Transaction, Wallet } from './src/types';

type MainTab = 'home' | 'wallets' | 'activity' | 'profile';

const USE_NATIVE = Platform.OS !== 'web';

const DOCK_ITEMS: { id: MainTab; label: string; icon: ArepIconName }[] = [
  { id: 'home', label: 'Home', icon: 'home' },
  { id: 'wallets', label: 'Wallets', icon: 'wallet' },
  { id: 'activity', label: 'Activity', icon: 'activity' },
  { id: 'profile', label: 'Profile', icon: 'profile' },
];

const DockTabButton: React.FC<{
  label: string;
  icon: ArepIconName;
  active: boolean;
  onPress: () => void;
}> = ({ label, icon, active, onPress }) => {
  const activeScale = useRef(new Animated.Value(active ? 1.08 : 1)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(activeScale, {
      toValue: active ? 1.05 : 1,
      friction: 8,
      tension: 220,
      useNativeDriver: USE_NATIVE,
    }).start();
  }, [active, activeScale]);

  const handlePressIn = () => {
    Animated.spring(pressScale, {
      toValue: 0.94,
      friction: 8,
      tension: 260,
      useNativeDriver: USE_NATIVE,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      friction: 7,
      tension: 220,
      useNativeDriver: USE_NATIVE,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={styles.dockItem}
      hitSlop={4}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${label} tab`}
    >
      <Animated.View style={{ transform: [{ scale: Animated.multiply(activeScale, pressScale) }] }}>
        <ArepIcon name={icon} size={22} color={active ? C.accent : C.ink3} active={active} />
      </Animated.View>
      <Text style={[styles.dockLbl, active && styles.dockLblOn]}>{label}</Text>
    </Pressable>
  );
};

function EggyShell() {
  const insets = useSafeAreaInsets();
  const {
    hydrated,
    onboarded,
    wallets,
    transactions,
    loans,
    subscriptions,
    bills,
    budgets,
    goals,
    profile,
    triggerFeedback,
  } = usePipStore();

  const [splashDone, setSplashDone] = useState(false);
  const [tab, setTab] = useState<MainTab>('home');
  const [editProfileSignal, setEditProfileSignal] = useState(0);
  const [petOpen, setPetOpen] = useState(false);

  // Conversational Ask Eggy chat sheet
  const [tellOpen, setTellOpen] = useState(false);
  const [tellMode, setTellMode] = useState<TellPipInitialMode>('chat');
  const [tellSeed, setTellSeed] = useState('');

  // Fast tactile quick-action modals (distinct from conversational chat)
  const [quickLogOpen, setQuickLogOpen] = useState(false);
  const [quickLogKind, setQuickLogKind] = useState<'expense' | 'income'>('expense');
  const [quickTransferOpen, setQuickTransferOpen] = useState(false);
  const [bankPickerOpen, setBankPickerOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<Wallet | null>(null);

  const [remindersOpen, setRemindersOpen] = useState(false);
  const [budgetsOpen, setBudgetsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiInspectorOpen, setAiInspectorOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  // Crisp, quick fade on tab changes (keeps the UI feeling instant)
  const tabOpacity = useRef(new Animated.Value(1)).current;

  const switchTab = (nextTab: MainTab) => {
    if (nextTab === tab) return;
    setTab(nextTab);
    tabOpacity.setValue(0.72);
    Animated.timing(tabOpacity, {
      toValue: 1,
      duration: 150,
      easing: Easing.out(Easing.quad),
      useNativeDriver: USE_NATIVE,
    }).start();
  };

  const now = useMemo(() => new Date(), [transactions.length]);
  const totalLiquid = useMemo(
    () => wallets.filter((w) => w.type !== 'credit').reduce((a, w) => a + w.balance, 0),
    [wallets],
  );
  const health = useMemo(
    () => evaluateMoneyHealth(computeHealthInputs({ transactions, wallets, budgets, subscriptions, bills, loans }, now)),
    [transactions, wallets, budgets, subscriptions, bills, loans, now],
  );
  const reminders = useMemo(
    () => getReminders({ transactions, subscriptions, bills, loans, budgets }, now),
    [transactions, subscriptions, bills, loans, budgets, now],
  );
  const habits = useMemo(
    () => computeHabits(transactions, subscriptions, goals, now),
    [transactions, subscriptions, goals, now],
  );
  const observations = useMemo(
    () => getSmartObservations({ transactions, subscriptions, budgets, goals, monthlyBudget: profile.monthlyBudget }, now),
    [transactions, subscriptions, budgets, goals, profile.monthlyBudget, now],
  );
  const wrapped = useMemo(
    () => computeWrapped({ transactions, subscriptions, loans, wallets }, now.getFullYear()),
    [transactions, subscriptions, loans, wallets, now],
  );

  const openTell = (mode: TellPipInitialMode = 'chat', seed = '') => {
    setTellMode(mode);
    setTellSeed(seed);
    setTellOpen(true);
  };

  const openQuickLog = (kind: 'expense' | 'income' = 'expense') => {
    setQuickLogKind(kind);
    setQuickLogOpen(true);
  };

  const openAddWallet = () => {
    setEditingWallet(null);
    setBankPickerOpen(true);
  };

  const openEditWallet = (wallet: Wallet) => {
    setEditingWallet(wallet);
    setBankPickerOpen(true);
  };

  const handleSlashNav = (target: SlashTarget) => {
    if (target === 'wrapped') setWrappedOpen(true);
    else switchTab(target);
  };

  const handleToastBridge = (msg: string) => {
    triggerFeedback({ title: msg, kind: 'info' });
  };

  // Multi-step guided onboarding before entering main app
  if (hydrated && !onboarded) {
    return (
      <View style={styles.outerShell}>
        <View style={styles.centeredFrame}>
          <StatusBar style="dark" />
          <OnboardingFlow onComplete={() => {}} />
          {!splashDone && <SplashOverlay onFinish={() => setSplashDone(true)} />}
          <SuccessFeedback />
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style="dark" />

      <View style={styles.centeredFrame}>
        {!hydrated ? (
          <SkeletonHome />
        ) : (
          <View style={styles.innerStage}>
            <Animated.View style={{ flex: 1, opacity: tabOpacity }}>
              {tab === 'home' && (
                <HomeScreen
                  totalLiquid={totalLiquid}
                  health={health}
                  reminders={reminders}
                  observations={observations}
                  onActionAsk={() => openTell('chat')}
                  onActionLog={() => openQuickLog('expense')}
                  onActionTransfer={() => setQuickTransferOpen(true)}
                  onActionAddWallet={openAddWallet}
                  onCustomizePet={() => setPetOpen(true)}
                  onOpenReminders={() => setRemindersOpen(true)}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onOpenActivity={() => switchTab('activity')}
                  onOpenWrapped={() => setWrappedOpen(true)}
                  onSelectTx={setSelectedTx}
                />
              )}
              {tab === 'wallets' && (
                <WalletsScreen
                  onOpenBudgets={() => setBudgetsOpen(true)}
                  onOpenAddWallet={openAddWallet}
                  onOpenEditWallet={openEditWallet}
                  onOpenTransfer={() => setQuickTransferOpen(true)}
                />
              )}
              {tab === 'activity' && (
                <ActivityScreen
                  onSelectTx={setSelectedTx}
                  onQuickAdd={() => openQuickLog('expense')}
                />
              )}
              {tab === 'profile' && (
                <ProfileScreen
                  openEditSignal={editProfileSignal}
                  onCustomizePet={() => setPetOpen(true)}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onOpenCredits={() => setCreditsOpen(true)}
                  onOpenTerms={() => setTermsOpen(true)}
                />
              )}
            </Animated.View>

            {/* Ultra-sleek Flat Hairline 4-Tab Bottom Dock — Constrained cleanly inside frame */}
            <View style={[styles.dock, { paddingBottom: Math.max(insets.bottom, 10) }]}>
              {DOCK_ITEMS.map((item) => (
                <DockTabButton
                  key={item.id}
                  label={item.label}
                  icon={item.icon}
                  active={tab === item.id}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    switchTab(item.id);
                  }}
                />
              ))}
            </View>
          </View>
        )}

        {/* Clean Flagship Splash Overlay */}
        {!splashDone && <SplashOverlay onFinish={() => setSplashDone(true)} />}
      </View>

      {/* Fast Tactile Quick Action Sheets */}
      <QuickLogSheet
        visible={quickLogOpen}
        initialKind={quickLogKind}
        onClose={() => setQuickLogOpen(false)}
        onOpenChat={() => openTell('chat')}
      />

      <QuickTransferSheet
        visible={quickTransferOpen}
        onClose={() => setQuickTransferOpen(false)}
      />

      <BankPickerModal
        visible={bankPickerOpen}
        editingWallet={editingWallet}
        onClose={() => {
          setBankPickerOpen(false);
          setEditingWallet(null);
        }}
      />

      {/* Conversational Ask Eggy Chat */}
      <TellPipSheet
        visible={tellOpen}
        initialMode={tellMode}
        initialText={tellSeed}
        onClose={() => setTellOpen(false)}
        onNavigate={handleSlashNav}
        onToast={handleToastBridge}
      />

      {/* Interactive Eggy Kaomoji Customizer */}
      <EggyCustomizerSheet visible={petOpen} onClose={() => setPetOpen(false)} />

      <Sheet visible={remindersOpen} onClose={() => setRemindersOpen(false)} title="Upcoming" subtitle="Bills, renewals & nudges">
        {reminders.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTxt}>You're all caught up.</Text>
          </View>
        ) : (
          <View>
            {reminders.map((r, idx) => (
              <View key={r.id} style={[styles.remRow, idx > 0 && styles.remRowDiv]}>
                <Text style={styles.remTitle}>{r.title}</Text>
                <Text style={styles.remSub}>{r.subtitle}</Text>
              </View>
            ))}
          </View>
        )}
      </Sheet>

      <Sheet visible={budgetsOpen} onClose={() => setBudgetsOpen(false)} title="Monthly Budgets" subtitle="Tap any category to set its limit">
        <BudgetLimitsList />
      </Sheet>

      <SettingsSheet
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onEditProfile={() => {
          switchTab('profile');
          setEditProfileSignal((n) => n + 1);
        }}
        onCustomizePet={() => setPetOpen(true)}
        onManageWallets={() => switchTab('wallets')}
        onOpenAiInspector={() => setAiInspectorOpen(true)}
        onPreviewWrapped={() => setWrappedOpen(true)}
        onOpenCredits={() => setCreditsOpen(true)}
        onOpenTerms={() => setTermsOpen(true)}
      />

      <BrainSheet
        visible={aiInspectorOpen}
        health={health}
        habits={habits}
        onClose={() => setAiInspectorOpen(false)}
        onPreviewWrapped={() => {
          setAiInspectorOpen(false);
          setWrappedOpen(true);
        }}
        onToast={handleToastBridge}
      />

      <CreditsSheet visible={creditsOpen} onClose={() => setCreditsOpen(false)} />
      <TermsSheet visible={termsOpen} onClose={() => setTermsOpen(false)} />
      <TxDetailSheet tx={selectedTx} onClose={() => setSelectedTx(null)} />
      <WrappedModal visible={wrappedOpen} data={wrapped} onClose={() => setWrappedOpen(false)} onToast={handleToastBridge} />

      {/* Root Animated Checkmark Feedback — renders cleanly above all screens & sheets */}
      <SuccessFeedback />
    </SafeAreaView>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  // Ensure Web title & body/form elements default to Plus Jakarta Sans (zero serif ₱ fallback!)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.title = 'Eggy';
    const styleId = 'eggy-web-typography';
    if (document.getElementById(styleId)) return;
    const styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent = `
      html, body, #root, input, textarea, button, select {
        font-family: PlusJakartaSans_400Regular, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        -webkit-font-smoothing: antialiased;
        -moz-osx-font-smoothing: grayscale;
      }
    `;
    document.head.appendChild(styleEl);
  }, []);

  if (!fontsLoaded) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.safe}>
          <View style={styles.centeredFrame}>
            <SkeletonHome />
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <EggyShell />
    </SafeAreaProvider>
  );
}

const isWeb = Platform.OS === 'web';

const styles = StyleSheet.create({
  outerShell: {
    flex: 1,
    backgroundColor: isWeb ? C.webBackdrop : C.bg,
  },
  safe: {
    flex: 1,
    backgroundColor: isWeb ? C.webBackdrop : C.bg,
  },
  centeredFrame: {
    flex: 1,
    width: '100%',
    maxWidth: isWeb ? 540 : undefined,
    alignSelf: 'center',
    backgroundColor: C.bg,
    ...(isWeb
      ? {
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderColor: C.border,
          overflow: 'hidden' as const,
        }
      : null),
  },
  innerStage: {
    flex: 1,
    backgroundColor: C.bg,
  },
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    backgroundColor: C.bg,
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 10,
    paddingHorizontal: 12,
  },
  dockItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 4,
  },
  dockLbl: { fontFamily: F.medium, fontSize: 11, lineHeight: 14, color: C.ink3 },
  dockLblOn: { fontFamily: F.semi, color: C.accentDeep },
  emptyBox: { paddingVertical: 24, alignItems: 'center' },
  emptyTxt: { fontFamily: F.medium, fontSize: 14, color: C.ink2 },
  remRow: { paddingVertical: 13 },
  remRowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  remTitle: { fontFamily: F.semi, fontSize: 14.5, color: C.ink },
  remSub: { fontFamily: F.regular, fontSize: 12.5, color: C.ink2, marginTop: 2 },
});
