import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C, F, themedStyles } from '../theme';
import { ArepLogo } from './BrandMark';
import { Sheet } from './Sheet';

/**
 * About & Credits sheet honoring the CSELEC1 team and Prof. Alain Anuevo.
 */
export const CreditsSheet: React.FC<{ visible: boolean; onClose: () => void }> = ({ visible, onClose }) => (
  <Sheet visible={visible} onClose={onClose} title="About & Credits" subtitle="CSELEC1 · Intelligent Systems" full>
    <View style={styles.brandHeader}>
      <ArepLogo size={30} />
      <Text style={styles.intro}>
        Eggy is an intelligent, local-first money companion built for Filipino e-wallet and cash users. It understands natural Taglish and English, tolerates everyday typos, parses bank and e-wallet SMS alerts, checks affordability before you spend, spots personal habits, and adapts as you use it.
      </Text>
      <View style={styles.courseNote}>
        <Text style={styles.courseTxt}>Final Project for CSELEC1 · Submitted to Prof. Alain Anuevo</Text>
      </View>
    </View>

    <View style={styles.creditRow}>
      <Text style={styles.role}>Lead Developer</Text>
      <Text style={styles.member}>Paul Vaness Ramos</Text>
    </View>

    <View style={styles.creditRow}>
      <Text style={styles.role}>Documentation</Text>
      <Text style={styles.member}>Ishee Margareth Esteleydes</Text>
    </View>

    <View style={styles.creditRow}>
      <Text style={styles.role}>Testers</Text>
      <Text style={styles.member}>John Errol Siervo</Text>
      <Text style={styles.member}>Angelo Ballan</Text>
      <Text style={styles.member}>Mark Anthony Gomez</Text>
    </View>

    <View style={styles.creditRow}>
      <Text style={styles.role}>Quality Assurance</Text>
      <Text style={styles.member}>Ayessa Digno</Text>
      <Text style={styles.member}>Rica Danisse Bautista</Text>
    </View>

    <Text style={styles.ver}>eggy. v1.3.0 · 100% On-Device Intelligence</Text>
  </Sheet>
);

/**
 * Clear, readable Terms of Service & Privacy Policy for local academic financial software.
 */
export const TermsSheet: React.FC<{ visible: boolean; onClose: () => void }> = ({ visible, onClose }) => (
  <Sheet visible={visible} onClose={onClose} title="Terms & Privacy" subtitle="Effective December 2026" full>
    <View style={styles.clauseFirst}>
      <Text style={styles.clauseTitle}>1. Local-First Privacy</Text>
      <Text style={styles.clauseBody}>
        All financial records, balances, custom categories, profile details, and achievements are stored strictly on your device using local storage. Eggy does not transmit your personal financial data to external servers and never requests bank or e-wallet login credentials.
      </Text>
    </View>

    <View style={styles.clause}>
      <Text style={styles.clauseTitle}>2. Informational Purpose</Text>
      <Text style={styles.clauseBody}>
        Eggy provides automated categorization, affordability estimates, spending forecasts, and habit observations to help you organize personal expenses. Outputs are informational only and do not constitute licensed financial, legal, or tax advice.
      </Text>
    </View>

    <View style={styles.clause}>
      <Text style={styles.clauseTitle}>3. SMS & Manual Entries</Text>
      <Text style={styles.clauseBody}>
        When you paste a transaction notification from GCash, Maya, BPI, BDO, or UnionBank, Eggy parses the text locally on your phone to extract amounts, merchants, and reference numbers. Always verify amounts before confirming an entry.
      </Text>
    </View>

    <View style={styles.clause}>
      <Text style={styles.clauseTitle}>4. Academic Project & Open Use</Text>
      <Text style={styles.clauseBody}>
        Eggy was created as a final project for CSELEC1 (Intelligent Systems) under Prof. Alain Anuevo. You may reset or clear all stored data at any time from Settings.
      </Text>
    </View>
  </Sheet>
);

const styles = themedStyles({
  brandHeader: {
    paddingTop: 4,
    paddingBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 10,
  },
  intro: { fontFamily: F.regular, fontSize: 13.5, lineHeight: 21, color: C.ink2 },
  courseNote: {
    borderLeftWidth: 2,
    borderLeftColor: C.accent,
    paddingLeft: 10,
    marginTop: 2,
  },
  courseTxt: { fontFamily: F.semi, fontSize: 12.5, lineHeight: 18, color: C.ink },
  creditRow: {
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    gap: 3,
  },
  role: {
    fontFamily: F.bold,
    fontSize: 10.5,
    color: C.accentDeep,
    textTransform: 'uppercase',
    letterSpacing: 0.9,
    marginBottom: 2,
  },
  member: { fontFamily: F.semi, fontSize: 15.5, lineHeight: 22, color: C.ink },
  ver: { fontFamily: F.medium, fontSize: 12, color: C.ink3, textAlign: 'center', marginTop: 18 },
  clauseFirst: { paddingTop: 4, paddingBottom: 16, gap: 6 },
  clause: {
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: C.border,
    gap: 6,
  },
  clauseTitle: { fontFamily: F.bold, fontSize: 15, color: C.ink, letterSpacing: -0.1 },
  clauseBody: { fontFamily: F.regular, fontSize: 13.5, lineHeight: 21, color: C.ink2 },
});
