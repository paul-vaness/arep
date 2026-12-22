import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, Easing, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { computeHealthInputs, evaluateMoneyHealth } from './src/ai/fuzzy/moneyHealth';
import { computeHabits, computeWrapped, getReminders, getSmartObservations } from './src/analytics/insights';
import { AppLockScreen } from './src/components/AppLockScreen';
import { AppLockSheet } from './src/components/AppLockSheet';
import { ArepIcon, type ArepIconName } from './src/components/ArepIcons';
import { BackupRestoreSheet } from './src/components/BackupRestoreSheet';
import { BankPickerModal } from './src/components/BankPickerModal';
import { BrainSheet } from './src/components/BrainSheet';
import { BudgetLimitsList } from './src/components/DeckPanes';
import { EggyCustomizerSheet } from './src/components/EggyCustomizerSheet';
import { MonthlyReportSheet } from './src/components/MonthlyReportSheet';
import { RecurringSheet } from './src/components/RecurringSheet';
import { UndoDeleteBar } from './src/components/UndoDeleteBar';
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
import { C, F, setThemeMode, themedStyles } from './src/theme';
import type { Transaction, Wallet } from './src/types';
import { loadLockConfig, type LockConfig } from './src/utils/appLock';
import { syncReminderNotifications } from './src/utils/remindersNotify';
import { configureSoundSettings } from './src/utils/sound';
import { setSoundEnabled as syncWarmSoundEnabled } from './src/utils/sounds';
import { useNow } from './src/utils/useNow';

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
  const [activeScale] = useState(() => new Animated.Value(active ? 1.08 : 1));
  const [pressScale] = useState(() => new Animated.Value(1));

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
    notificationsEnabled,
    darkMode,
    soundEnabled,
    musicEnabled,
    processDueRecurring,
    triggerFeedback,
  } = usePipStore();

  setThemeMode(darkMode ? 'dark' : 'light');

  useEffect(() => {
    configureSoundSettings({ soundEnabled, musicEnabled });
    syncWarmSoundEnabled(soundEnabled);
  }, [soundEnabled, musicEnabled]);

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
  const [backupOpen, setBackupOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [lockSheetOpen, setLockSheetOpen] = useState(false);
  const [lockConfig, setLockConfig] = useState<LockConfig | null>(null);
  const [locked, setLocked] = useState(false);
  const lockConfigRef = useRef<LockConfig | null>(null);

  // Crisp, quick fade on tab changes (keeps the UI feeling instant)
  const [tabOpacity] = useState(() => new Animated.Value(1));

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

  const now = useNow();
  const totalLiquid = useMemo(
    () => wallets.filter((w) => w.type !== 'credit').reduce((a, w) => a + w.balance, 0),
    [wallets],
  );
  const health = useMemo(
    () => evaluateMoneyHealth(
      computeHealthInputs(
        { transactions, wallets, budgets, subscriptions, bills, loans, monthlyBudget: profile.monthlyBudget },
        now,
      ),
    ),
    [transactions, wallets, budgets, subscriptions, bills, loans, profile.monthlyBudget, now],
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
    () => computeWrapped({ transactions, subscriptions, loans, wallets }, now.getFullYear() - (now.getMonth() === 0 && now.getDate() === 1 ? 1 : 0)),
    [transactions, subscriptions, loans, wallets, now],
  );

  // App lock: load preference, lock on launch, re-lock when backgrounded
  useEffect(() => {
    let active = true;
    loadLockConfig().then((cfg) => {
      if (!active) return;
      lockConfigRef.current = cfg;
      setLockConfig(cfg);
      setLocked(cfg.enabled);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    lockConfigRef.current = lockConfig;
  }, [lockConfig]);

  useEffect(() => {
    if (onboarded) return;
    let active = true;
    loadLockConfig().then((cfg) => {
      if (!active) return;
      lockConfigRef.current = cfg;
      setLockConfig(cfg);
      setLocked(false);
    });
    return () => {
      active = false;
    };
  }, [onboarded]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') setWrappedOpen(false);
      if (next === 'background') {
        if (lockConfigRef.current?.enabled) setLocked(true);
      }
    });
    return () => sub.remove();
  }, []);

  // Auto-post due recurring rules once hydrated
  useEffect(() => {
    if (!hydrated) return;
    const posted = processDueRecurring(new Date());
    if (posted > 0) {
      triggerFeedback({
        title: `${posted} recurring ${posted === 1 ? 'entry' : 'entries'} posted`,
        subtitle: 'Check Activity for the new transactions',
        kind: 'success',
      });
    }
  }, [hydrated, processDueRecurring, triggerFeedback]);

  // Keep local reminder notifications in sync with current due items
  useEffect(() => {
    syncReminderNotifications(reminders, notificationsEnabled).catch(() => {});
  }, [reminders, notificationsEnabled]);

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
    switchTab(target);
  };

  const handleToastBridge = (msg: string) => {
    triggerFeedback({ title: msg, kind: 'info' });
  };

  if (!lockConfig) {
    return (
      <View style={styles.outerShell}>
        <View key={darkMode ? 'dark' : 'light'} style={styles.centeredFrame}>
          <StatusBar style={darkMode ? 'light' : 'dark'} />
        </View>
      </View>
    );
  }

  if (lockConfig.enabled && locked) {
    return (
      <View style={styles.outerShell}>
        <View key={darkMode ? 'dark' : 'light'} style={styles.centeredFrame}>
          <StatusBar style={darkMode ? 'light' : 'dark'} />
          <AppLockScreen config={lockConfig} onUnlocked={() => setLocked(false)} />
        </View>
      </View>
    );
  }

  // Multi-step guided onboarding before entering main app
  if (hydrated && !onboarded) {
    return (
      <View style={styles.outerShell}>
        <View key={darkMode ? 'dark' : 'light'} style={styles.centeredFrame}>
          <StatusBar style={darkMode ? 'light' : 'dark'} />
          <OnboardingFlow />
          {!splashDone && <SplashOverlay onFinish={() => setSplashDone(true)} />}
          <SuccessFeedback />
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style={darkMode ? 'light' : 'dark'} />

      <View key={darkMode ? 'dark' : 'light'} style={styles.centeredFrame}>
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
                  onOpenHealth={() => setAiInspectorOpen(true)}
                  onOpenReminders={() => setRemindersOpen(true)}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onOpenActivity={() => switchTab('activity')}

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
                  onOpenReport={() => setReportOpen(true)}
                />
              )}
              {tab === 'profile' && (
                <ProfileScreen
                  openEditSignal={editProfileSignal}
                  onCustomizePet={() => setPetOpen(true)}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onOpenCredits={() => setCreditsOpen(true)}
                  onOpenTerms={() => setTermsOpen(true)}
                  onOpenWrapped={() => setWrappedOpen(true)}
                />
              )}
            </Animated.View>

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

      {tellOpen && (
        <TellPipSheet
          visible={tellOpen}
          initialMode={tellMode}
          initialText={tellSeed}
          onClose={() => setTellOpen(false)}
          onNavigate={handleSlashNav}
          onToast={handleToastBridge}
        />
      )}

      {/* Interactive Eggy Kaomoji Customizer */}
      <EggyCustomizerSheet visible={petOpen} onClose={() => setPetOpen(false)} />

      <Sheet visible={remindersOpen} onClose={() => setRemindersOpen(false)} title="Upcoming" subtitle="Bills, renewals & nudges">
        {reminders.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTxt}>You’re all caught up.</Text>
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

        onOpenCredits={() => setCreditsOpen(true)}
        onOpenTerms={() => setTermsOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
        onOpenReport={() => setReportOpen(true)}
        onOpenRecurring={() => setRecurringOpen(true)}
        onOpenAppLock={() => setLockSheetOpen(true)}
        onOpenWrapped={() => setWrappedOpen(true)}
      />

      <BrainSheet
        visible={aiInspectorOpen}
        health={health}
        habits={habits}
        onClose={() => setAiInspectorOpen(false)}
        onToast={handleToastBridge}
      />

      <BackupRestoreSheet visible={backupOpen} onClose={() => setBackupOpen(false)} />
      <MonthlyReportSheet visible={reportOpen} onClose={() => setReportOpen(false)} />
      <RecurringSheet visible={recurringOpen} onClose={() => setRecurringOpen(false)} />
      <AppLockSheet
        visible={lockSheetOpen}
        onClose={() => setLockSheetOpen(false)}
        onConfigSaved={(cfg) => {
          lockConfigRef.current = cfg;
          setLockConfig(cfg);
          if (!cfg.enabled) setLocked(false);
        }}
        onLockNow={() => {
          setLockSheetOpen(false);
          setLocked(true);
        }}
      />
      <UndoDeleteBar />
      <CreditsSheet onUnlock={() => {setCreditsOpen(false); setWrappedOpen(true)}} visible={creditsOpen} onClose={() => setCreditsOpen(false)} />
      <TermsSheet visible={termsOpen} onClose={() => setTermsOpen(false)} />
      <TxDetailSheet tx={selectedTx} onClose={() => setSelectedTx(null)} />
      {wrappedOpen && <WrappedModal data={wrapped} onClose={() => setWrappedOpen(false)} />}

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
      html, body, #root, * {
        -webkit-user-select: none;
        -moz-user-select: none;
        user-select: none;
        -webkit-touch-callout: none;
        -webkit-tap-highlight-color: transparent;
      }
      input, textarea, [contenteditable="true"] {
        -webkit-user-select: text !important;
        -moz-user-select: text !important;
        user-select: text !important;
      }
      img {
        -webkit-user-drag: none;
        user-drag: none;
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

const styles = themedStyles({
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
