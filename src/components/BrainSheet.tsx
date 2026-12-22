import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { MoneyHealth } from '../ai/fuzzy/moneyHealth';
import { brain } from '../ai/nlp';
import { healthStatusLabel, type HabitSummary } from '../analytics/insights';
import { usePipStore } from '../store/usePipStore';
import { C, F, TABULAR, themedStyles } from '../theme';
import type { Personality } from '../types';
import { addCycle, peso } from '../utils/format';
import { ArepIcon } from './ArepIcons';
import { Sheet } from './Sheet';

interface Props {
  visible: boolean;
  health: MoneyHealth;
  habits: HabitSummary;
  onClose: () => void;
  onToast: (m: string) => void;

}

const TONES: { id: Personality; label: string; desc: string }[] = [
  { id: 'chill', label: 'Calm', desc: 'Quiet & steady' },
  { id: 'nanay', label: 'Direct', desc: 'Firm reminders' },
  { id: 'roast', label: 'Candid', desc: 'Honest nudges' },
];

export const BrainSheet: React.FC<Props> = ({ visible, health, habits, onClose, onToast }) => {
  const personality = usePipStore((s) => s.personality);
  const setPersonality = usePipStore((s) => s.setPersonality);
  const corrections = usePipStore((s) => s.corrections);
  const addSubscription = usePipStore((s) => s.addSubscription);
  const wallets = usePipStore((s) => s.wallets);
  const [showTech, setShowTech] = useState(false);

  const stats = brain.stats();
  const activeRules = health.firings.filter((f) => f.strength > 0).sort((a, b) => b.strength - a.strength);
  const statusWord = healthStatusLabel(health.crisp);


  // SVG path for technical Mamdani output curve
  const W = 280;
  const H = 88;
  const padL = 10;
  const padR = 10;
  const padT = 8;
  const padB = 20;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const toX = (x: number) => padL + (x / 100) * plotW;
  const toY = (y: number) => padT + (1 - y) * plotH;
  const curvePath =
    health.curve.length > 0
      ? `M ${toX(0)} ${toY(0)} ` +
        health.curve.map((p) => `L ${toX(p.x).toFixed(1)} ${toY(p.y).toFixed(1)}`).join(' ') +
        ` L ${toX(100)} ${toY(0)} Z`
      : '';

  const scoreColor = health.crisp >= 62 ? C.accent : health.crisp >= 42 ? C.warn : C.danger;

  return (
    <Sheet visible={visible} onClose={onClose} title="Health & Insights" subtitle="A simple view of your spending" full>
      {/* 1. Plain-language Money Health Summary */}
      <View style={styles.firstSection}>
        <Text style={styles.kicker}>MONEY HEALTH</Text>
        <View style={styles.scoreLine}>
          <Text style={[styles.scoreNum, TABULAR]}>{Math.round(health.crisp)}</Text>
          <Text style={styles.scoreDenom}>/ 100</Text>
          <Text style={[styles.scoreStatus, { color: scoreColor }]}>· {statusWord}</Text>
        </View>
        <Text style={styles.leadBody}>{health.advice}</Text>

        <View style={styles.metricList}>
          <View style={styles.kvRow}>
            <Text style={styles.kvLbl}>Spending pace</Text>
            <Text style={[styles.kvVal, TABULAR]}>{Math.round(health.inputs.pace)}% of plan</Text>
          </View>
          <View style={[styles.kvRow, styles.hairlineTop]}>
            <Text style={styles.kvLbl}>30-day savings</Text>
            <Text style={[styles.kvVal, TABULAR]}>{Math.round(health.inputs.savings)}% of income</Text>
          </View>
          <View style={[styles.kvRow, styles.hairlineTop]}>
            <Text style={styles.kvLbl}>Upcoming bill cover</Text>
            <Text style={[styles.kvVal, TABULAR]}>{health.inputs.coverage.toFixed(1)}× next 14 days</Text>
          </View>
        </View>
      </View>

      {/* 2. Patterns & Habits */}
      <View style={styles.section}>
        <Text style={styles.kicker}>SPENDING PATTERNS</Text>
        <View style={{ marginTop: 10 }}>
          <View style={styles.kvRow}>
            <Text style={styles.kvLbl}>Heaviest day</Text>
            <Text style={[styles.kvVal, TABULAR]}>
              {habits.topWeekday.avg > 0
                ? `${habits.topWeekday.day}s · ${peso(habits.topWeekday.avg)}/day`
                : 'Not enough data yet'}
            </Text>
          </View>
          <View style={[styles.kvRow, styles.hairlineTop]}>
            <Text style={styles.kvLbl}>Most active hour</Text>
            <Text style={[styles.kvVal, TABULAR]}>
              {habits.peakHour.count > 0
                ? `${habits.peakHour.label} · ${habits.peakHour.count} entries`
                : 'Not enough data yet'}
            </Text>
          </View>
          <View style={[styles.kvRow, styles.hairlineTop]}>
            <Text style={styles.kvLbl}>Month-end forecast</Text>
            <Text style={[styles.kvVal, TABULAR]}>
              {peso(habits.monthForecast)} ({peso(habits.dailyAvg)}/day)
            </Text>
          </View>
          <View style={[styles.kvRow, styles.hairlineTop]}>
            <Text style={styles.kvLbl}>Logging streak</Text>
            <Text style={[styles.kvVal, TABULAR]}>
              {habits.streakDays}d · {habits.noSpendDaysThisMonth} zero-spend days
            </Text>
          </View>
        </View>

        {habits.anomalies.length > 0 && (
          <View style={styles.subBlock}>
            <Text style={styles.kicker}>UNUSUAL ENTRIES</Text>
            <View style={{ marginTop: 8 }}>
              {habits.anomalies.map((a, i) => (
                <View key={a.tx.id} style={[styles.kvRow, i > 0 && styles.hairlineTop]}>
                  <Text style={styles.kvLbl} numberOfLines={1}>
                    {a.tx.merchant || a.tx.category}
                  </Text>
                  <Text style={[styles.kvVal, TABULAR, { color: C.warn }]}>
                    {peso(a.tx.amount)} (avg {peso(a.catMean)})
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {habits.recurringCandidates.length > 0 && (
          <View style={styles.subBlock}>
            <Text style={styles.kicker}>POSSIBLE SUBSCRIPTIONS</Text>
            <View style={{ marginTop: 8 }}>
              {habits.recurringCandidates.map((r, i) => (
                <View key={r.merchant} style={[styles.recRow, i > 0 && styles.hairlineTop]}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.recName}>{r.merchant}</Text>
                    <Text style={styles.meta}>
                      About {peso(r.avgAmount)} every {r.avgGapDays} days
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      if (wallets.length === 0) {
                        onToast('Add a wallet first to track subscriptions.');
                        return;
                      }
                      addSubscription({
                        name: r.merchant,
                        amount: r.avgAmount,
                        cycle: 'monthly',
                        nextDue: addCycle(new Date().toISOString(), 'monthly'),
                        walletId: wallets[0].id,
                        active: true,
                      });
                      onToast(`Tracking ${r.merchant}`);
                    }}
                    style={({ pressed }) => [styles.outlineBtn, pressed && styles.pressed]}
                    accessibilityRole="button"
                    accessibilityLabel={`Track ${r.merchant} as subscription`}
                  >
                    <Text style={styles.outlineBtnTxt}>Track</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>

      {/* 3. Companion Tone */}
      <View style={styles.section}>
        <Text style={styles.kicker}>COMPANION TONE</Text>
        <Text style={styles.body}>Choose how Eggy talks to you about your spending.</Text>
        <View style={styles.toneTabs}>
          {TONES.map((t) => {
            const on = personality === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => {
                  setPersonality(t.id);
                  onToast(`Tone set to ${t.label}`);
                }}
                style={[styles.toneTab, on && styles.toneTabOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text style={[styles.toneLbl, on && styles.toneLblOn]}>{t.label}</Text>
                <Text style={[styles.toneDesc, on && styles.toneDescOn]}>{t.desc}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* 4. Expandable Technical Details (collapsed by default) */}
      <View style={styles.section}>
        <Pressable
          onPress={() => setShowTech((v) => !v)}
          style={({ pressed }) => [styles.techHeader, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityState={{ expanded: showTech }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <ArepIcon name="cpu" size={16} color={C.ink2} />
            <Text style={styles.techHeaderTxt}>
              {showTech ? 'Hide technical details' : 'Show technical details'}
            </Text>
          </View>
          <ArepIcon name={showTech ? 'chevronUp' : 'chevronDown'} size={16} color={C.ink2} />
        </Pressable>

        {showTech && (
          <View style={styles.techBody}>
            <Text style={styles.kicker}>FUZZY LOGIC SCORING</Text>
            <View style={{ marginTop: 8 }}>
              {([
                ['pace', 'Pace', `${Math.round(health.inputs.pace)}%`],
                ['savings', 'Savings', `${Math.round(health.inputs.savings)}%`],
                ['coverage', 'Coverage', `${health.inputs.coverage.toFixed(1)}×`],
              ] as const).map(([key, label, val], i) => {
                const degs = Object.entries(health.fuzzified[key] ?? {})
                  .filter(([, d]) => d > 0)
                  .map(([set, d]) => `${set}: ${d.toFixed(2)}`)
                  .join(' · ');
                return (
                  <View key={key} style={[styles.kvRow, i > 0 && styles.hairlineTop]}>
                    <Text style={styles.kvLbl}>
                      {label} ({val})
                    </Text>
                    <Text style={[styles.meta, { color: C.accent, fontFamily: F.semi }]}>{degs}</Text>
                  </View>
                );
              })}
            </View>

            <Text style={[styles.kicker, { marginTop: 20 }]}>OUTPUT CURVE & CENTROID</Text>
            <View style={{ alignItems: 'center', marginTop: 10 }}>
              <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
                <Rect
                  x={padL}
                  y={padT}
                  width={plotW}
                  height={plotH}
                  fill="none"
                  stroke={C.border}
                  strokeWidth="1"
                />
                <Path d={curvePath} fill={C.accent} opacity={0.22} stroke={C.accent} strokeWidth="1.5" />
                <Line
                  x1={toX(health.crisp)}
                  y1={padT - 2}
                  x2={toX(health.crisp)}
                  y2={padT + plotH}
                  stroke={C.ink}
                  strokeWidth="1.75"
                  strokeDasharray="4,3"
                />
                <SvgText x={padL} y={H - 4} fontSize="11" fill={C.ink2}>
                  0
                </SvgText>
                <SvgText x={W / 2 - 6} y={H - 4} fontSize="11" fill={C.ink2}>
                  50
                </SvgText>
                <SvgText x={W - 28} y={H - 4} fontSize="11" fill={C.ink2}>
                  100
                </SvgText>
              </Svg>
            </View>

            <Text style={[styles.kicker, { marginTop: 20 }]}>
              FIRED RULES ({activeRules.length} OF {health.firings.length})
            </Text>
            <View style={{ marginTop: 8 }}>
              {activeRules.slice(0, 5).map((f, i) => (
                <View key={f.rule.id} style={[styles.ruleRow, i > 0 && styles.hairlineTop]}>
                  <Text style={styles.ruleTxt}>
                    R{f.rule.id}: {f.rule.text}
                  </Text>
                  <Text style={[styles.ruleStr, TABULAR]}>μ={f.strength.toFixed(2)}</Text>
                </View>
              ))}
            </View>

            <Text style={[styles.kicker, { marginTop: 20 }]}>NAIVE BAYES NLP & LEARNED EDITS</Text>
            <View style={styles.statStrip}>
              <View style={styles.statCol}>
                <Text style={[styles.statN, TABULAR]}>{stats.intentVocab}</Text>
                <Text style={styles.statL}>Intent vocab</Text>
              </View>
              <View style={styles.vDivider} />
              <View style={styles.statCol}>
                <Text style={[styles.statN, TABULAR]}>{stats.categoryVocab}</Text>
                <Text style={styles.statL}>Category vocab</Text>
              </View>
              <View style={styles.vDivider} />
              <View style={styles.statCol}>
                <Text style={[styles.statN, TABULAR]}>{corrections.length}</Text>
                <Text style={styles.statL}>Learned edits</Text>
              </View>
            </View>

            {corrections.length > 0 && (
              <View style={{ marginTop: 14, gap: 6 }}>
                <Text style={styles.meta}>Recent category corrections:</Text>
                {corrections.slice(-4).reverse().map((c, idx) => (
                  <Text key={`${c.at}_${idx}`} style={styles.ruleTxt}>
                    “{c.text}” → {c.category}
                  </Text>
                ))}
              </View>
            )}
          </View>
        )}
      </View>
    </Sheet>
  );
};

const styles = themedStyles({
  pressed: { opacity: 0.6 },
  firstSection: { paddingBottom: 20 },
  section: {
    paddingVertical: 20,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  hairlineTop: { borderTopWidth: 1, borderTopColor: C.border },
  kicker: { fontFamily: F.bold, fontSize: 12, color: C.ink2, letterSpacing: 0.7 },
  scoreLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 10 },
  scoreNum: { fontFamily: F.bold, fontSize: 38, color: C.ink, letterSpacing: -1 },
  scoreDenom: { fontFamily: F.medium, fontSize: 16, color: C.ink2 },
  scoreStatus: { fontFamily: F.bold, fontSize: 16 },
  leadBody: { fontFamily: F.regular, fontSize: 15, color: C.ink, marginTop: 10, lineHeight: 22 },
  body: { fontFamily: F.regular, fontSize: 14.5, color: C.ink2, marginTop: 8, lineHeight: 21 },
  metricList: { marginTop: 16, borderTopWidth: 1, borderTopColor: C.border },
  kvRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 12,
  },
  kvLbl: { fontFamily: F.medium, fontSize: 14.5, lineHeight: 20, color: C.ink2 },
  kvVal: { fontFamily: F.semi, fontSize: 14.5, lineHeight: 20, color: C.ink, textAlign: 'right', flexShrink: 1 },
  recName: { fontFamily: F.semi, fontSize: 15, lineHeight: 20, color: C.ink },
  meta: { fontFamily: F.regular, fontSize: 13.5, lineHeight: 19, color: C.ink2 },
  subBlock: { marginTop: 18, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.border },
  recRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  outlineBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.ink,
  },
  outlineBtnTxt: { fontFamily: F.semi, fontSize: 13, color: C.ink },
  toneTabs: {
    flexDirection: 'row',
    marginTop: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  toneTab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  toneTabOn: { borderBottomColor: C.accent },
  toneLbl: { fontFamily: F.semi, fontSize: 14.5, color: C.ink2 },
  toneLblOn: { color: C.ink },
  toneDesc: { fontFamily: F.regular, fontSize: 12.5, color: C.ink2, marginTop: 2 },
  toneDescOn: { color: C.accentDeep, fontFamily: F.medium },
  vDivider: { width: 1, alignSelf: 'stretch', backgroundColor: C.border },
  techHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  techHeaderTxt: { fontFamily: F.semi, fontSize: 15, color: C.ink },
  techBody: { marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.border },
  ruleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10 },
  ruleTxt: { flex: 1, fontFamily: F.regular, fontSize: 13.5, lineHeight: 20, color: C.ink },
  ruleStr: { fontFamily: F.semi, fontSize: 13.5, lineHeight: 20, color: C.accent },
  statStrip: {
    flexDirection: 'row',
    marginTop: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: C.border,
  },
  statCol: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  statN: { fontFamily: F.bold, fontSize: 19, color: C.ink },
  statL: { fontFamily: F.medium, fontSize: 12.5, color: C.ink2, marginTop: 4 },
});
