import {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  useFonts,
} from '@expo-google-fonts/outfit';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { computeHealthInputs, evaluateMoneyHealth } from './src/ai/fuzzy/moneyHealth';
import { computeHabits, computeWrapped, getReminders, getSmartObservations } from './src/analytics/insights';
import { ArepIcon, type ArepIconName } from './src/components/ArepIcons';
import type { ArepPose } from './src/components/ArepMascot';
import { BrainSheet } from './src/components/BrainSheet';
import { BudgetLimitsList } from './src/components/DeckPanes';
import { CreditsSheet, TermsSheet } from './src/components/LegalSheets';
import { OnboardingFlow } from './src/components/OnboardingFlow';
import { SettingsSheet } from './src/components/SettingsSheet';
import { Sheet } from './src/components/Sheet';
import { SkeletonHome } from './src/components/SkeletonHome';
import { SplashOverlay } from './src/components/SplashOverlay';
import { TellPipSheet, type SlashTarget } from './src/components/TellPipSheet';
import { TxDetailSheet } from './src/components/TxDetailSheet';
import { WrappedModal } from './src/components/WrappedModal';
import { ActivityScreen } from './src/screens/ActivityScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { WalletsScreen } from './src/screens/WalletsScreen';
import { usePipStore } from './src/store/usePipStore';
import { C, F } from './src/theme';
import type { Transaction } from './src/types';
import { peso } from './src/utils/format';

type MainTab = 'home' | 'wallets' | 'activity' | 'profile';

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
  const scale = useRef(new Animated.Value(active ? 1.12 : 1)).current;

  useEffect(() => {
    Animated.spring(scale, {
      toValue: active ? 1.12 : 1,
      friction: 6,
      tension: 190,
      useNativeDriver: true,
    }).start();
  }, [active, scale]);

  return (
    <Pressable onPress={onPress} style={styles.dockItem} hitSlop={4}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <ArepIcon name={icon} size={22} color={active ? C.accent : C.ink3} active={active} />
      </Animated.View>
      <Text style={[styles.dockLbl, active && styles.dockLblOn]}>{label}</Text>
    </Pressable>
  );
};

function ArepShell() {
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
    completeOnboarding,
    paySubscription,
    payBill,
    payLoan,
    contributeGoal,
  } = usePipStore();

  const [splashDone, setSplashDone] = useState(false);
  const [transitionLoading, setTransitionLoading] = useState(false);
  const [tab, setTab] = useState<MainTab>('home');
  const [tellOpen, setTellOpen] = useState(false);
  const [tellSeed, setTellSeed] = useState('');
  const [remindersOpen, setRemindersOpen] = useState(false);
  const [budgetsOpen, setBudgetsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiInspectorOpen, setAiInspectorOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [wrappedOpen, setWrappedOpen] = useState(false);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const [reactionKey, setReactionKey] = useState(0);
  const [reactionPose, setReactionPose] = useState<ArepPose | undefined>(undefined);
  const [companionNote, setCompanionNote] = useState<string | null>(null);
  const [obsIndex, setObsIndex] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const reactTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Smooth tab transition animation
  const tabFade = useRef(new Animated.Value(1)).current;
  const tabY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    tabFade.setValue(0);
    tabY.setValue(8);
    Animated.parallel([
      Animated.timing(tabFade, { toValue: 1, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(tabY, { toValue: 0, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
  }, [tab, tabFade, tabY]);

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2800);
  };

  const triggerReaction = (pose: ArepPose = 'happy', note?: string) => {
    setReactionKey((k) => k + 1);
    setReactionPose(pose);
    if (note) setCompanionNote(note);
    if (reactTimer.current) clearTimeout(reactTimer.current);
    reactTimer.current = setTimeout(() => {
      setReactionPose(undefined);
      setCompanionNote(null);
    }, 3400);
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
    () => getSmartObservations({ transactions, subscriptions, budgets, goals }, now),
    [transactions, subscriptions, budgets, goals, now],
  );
  const wrapped = useMemo(
    () => computeWrapped({ transactions, subscriptions, loans, wallets }, now.getFullYear()),
    [transactions, subscriptions, loans, wallets, now],
  );

  const openTell = (seed = '') => {
    setTellSeed(seed);
    setTellOpen(true);
  };

  const handleSms = async () => {
    try {
      const clip = await Clipboard.getStringAsync();
      openTell(clip || '');
    } catch {
      openTell('');
    }
  };

  const handleMascotTap = () => {
    if (observations.length > 0) {
      const next = observations[obsIndex % observations.length];
      setObsIndex((i) => i + 1);
      triggerReaction('happy', next.title);
    } else {
      triggerReaction('happy', 'Tell me a gasto or ask anything.');
    }
  };

  const handleCompanionAction = () => {
    const top = reminders[0];
    if (top?.kind === 'sub' && top.targetId) {
      paySubscription(top.targetId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      triggerReaction('happy', 'Paid and logged.');
      showToast(`Paid ${top.title.split('·')[0].trim()}`);
      return;
    }
    if (top?.kind === 'bill' && top.targetId) {
      payBill(top.targetId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      triggerReaction('happy', 'Bill marked paid.');
      showToast(`Marked ${top.title.split('·')[0].trim()} paid`);
      return;
    }
    if (top?.kind === 'loan' && top.targetId) {
      const loan = loans.find((l) => l.id === top.targetId);
      if (loan) {
        const amt = loan.installment ? loan.installment.amountEach : loan.principal - loan.paid;
        payLoan(loan.id, amt);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        triggerReaction('happy', `Updated ${loan.person}.`);
        showToast(`Settled ${peso(amt)} with ${loan.person}`);
        return;
      }
    }
    if (goals[0]) {
      contributeGoal(goals[0].id, 100, wallets[0]?.id);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      triggerReaction('celebrating', `Saved ₱100 to ${goals[0].name}!`);
      showToast(`Saved ₱100 to ${goals[0].name}`);
    }
  };

  const handleSlashNav = (target: SlashTarget) => {
    if (target === 'wrapped') setWrappedOpen(true);
    else setTab(target);
  };

  const handleFinishOnboarding = (opts: Parameters<typeof completeOnboarding>[0]) => {
    setTransitionLoading(true);
    completeOnboarding(opts);
    setTimeout(() => setTransitionLoading(false), 550);
  };

  // Multi-step guided onboarding before entering main app
  if (splashDone && hydrated && !onboarded) {
    return (
      <>
        <StatusBar style="dark" />
        <OnboardingFlow onComplete={handleFinishOnboarding} />
      </>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar style={splashDone ? 'dark' : 'light'} />

      {!hydrated || transitionLoading ? (
        <SkeletonHome />
      ) : (
        <View style={{ flex: 1 }}>
          <Animated.View style={{ flex: 1, opacity: tabFade, transform: [{ translateY: tabY }] }}>
            {tab === 'home' && (
              <HomeScreen
                totalLiquid={totalLiquid}
                health={health}
                reminders={reminders}
                observations={observations}
                reactionPose={reactionPose}
                reactionKey={reactionKey}
                companionNote={companionNote}
                onActionAdd={() => openTell('')}
                onActionMove={() => openTell('transfer ')}
                onActionSms={handleSms}
                onActionAsk={() => openTell('kaya pa ba ')}
                onCompanionAction={handleCompanionAction}
                onOpenReminders={() => setRemindersOpen(true)}
                onOpenWallets={() => setTab('wallets')}
                onOpenProfile={() => setTab('profile')}
                onOpenWrapped={() => setWrappedOpen(true)}
                onOpenInsights={() => setAiInspectorOpen(true)}
                onMascotTap={handleMascotTap}
              />
            )}
            {tab === 'wallets' && (
              <WalletsScreen
                onToast={showToast}
                onActionSuccess={(p) => triggerReaction(p ?? 'happy')}
                onOpenBudgets={() => setBudgetsOpen(true)}
              />
            )}
            {tab === 'activity' && <ActivityScreen onSelectTx={setSelectedTx} onQuickAdd={() => openTell('')} />}
            {tab === 'profile' && (
              <ProfileScreen
                onOpenSettings={() => setSettingsOpen(true)}
                onOpenCredits={() => setCreditsOpen(true)}
                onOpenTerms={() => setTermsOpen(true)}
                onToast={showToast}
              />
            )}
          </Animated.View>

          {/* Ultra-sleek Flat Hairline 4-Tab Bottom Dock — Zero Pill-on-Pill */}
          <View style={[styles.dock, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            {DOCK_ITEMS.map((item) => (
              <DockTabButton
                key={item.id}
                label={item.label}
                icon={item.icon}
                active={tab === item.id}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  setTab(item.id);
                }}
              />
            ))}
          </View>

          {/* Toast */}
          {toast && (
            <Animated.View pointerEvents="none" style={[styles.toast, { bottom: Math.max(insets.bottom, 10) + 74 }]}>
              <Text style={styles.toastTxt}>{toast}</Text>
            </Animated.View>
          )}
        </View>
      )}

      {/* Animated Splash Art Overlay */}
      {!splashDone && <SplashOverlay onFinish={() => setSplashDone(true)} />}

      {/* Sheets & Modals */}
      <TellPipSheet
        visible={tellOpen}
        initialText={tellSeed}
        onClose={() => setTellOpen(false)}
        onNavigate={handleSlashNav}
        onToast={showToast}
        onActionSuccess={(p) => triggerReaction(p ?? 'happy', 'Saved and updated.')}
      />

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
        <BudgetLimitsList onToast={showToast} />
      </Sheet>

      <SettingsSheet
        visible={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        onOpenAiInspector={() => setAiInspectorOpen(true)}
        onPreviewWrapped={() => setWrappedOpen(true)}
        onOpenCredits={() => setCreditsOpen(true)}
        onOpenTerms={() => setTermsOpen(true)}
        onToast={showToast}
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
        onToast={showToast}
      />

      <CreditsSheet visible={creditsOpen} onClose={() => setCreditsOpen(false)} />
      <TermsSheet visible={termsOpen} onClose={() => setTermsOpen(false)} />
      <TxDetailSheet tx={selectedTx} onClose={() => setSelectedTx(null)} onToast={showToast} />
      <WrappedModal visible={wrappedOpen} data={wrapped} onClose={() => setWrappedOpen(false)} onToast={showToast} />
    </SafeAreaView>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  if (!fontsLoaded) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={{ flex: 1, backgroundColor: '#FFFFFF' }}>
          <SkeletonHome />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <ArepShell />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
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
  dockLblOn: { fontFamily: F.semi, color: C.accent },
  toast: {
    position: 'absolute',
    left: 24,
    right: 24,
    backgroundColor: C.obsidian,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  toastTxt: { fontFamily: F.medium, fontSize: 13.5, color: '#FFFFFF', textAlign: 'center' },
  emptyBox: { paddingVertical: 24, alignItems: 'center' },
  emptyTxt: { fontFamily: F.medium, fontSize: 14, color: C.ink2 },
  remRow: { paddingVertical: 13 },
  remRowDiv: { borderTopWidth: 1, borderTopColor: C.border },
  remTitle: { fontFamily: F.semi, fontSize: 14.5, color: C.ink },
  remSub: { fontFamily: F.regular, fontSize: 12.5, color: C.ink2, marginTop: 2 },
});
