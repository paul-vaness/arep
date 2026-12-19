# Eggy — Intelligent Money Companion (Android)

> **Final Project for CSELEC1 — Intelligent Systems** · Submitted to **Prof. Alain Anuevo**

Eggy is a local-first personal finance companion powered by an on-device **Natural Language Processing (NLP)** engine (Multinomial Naive Bayes with online learning, Taglish normalization, bounded Damerau-Levenshtein typo tolerance, entity extraction, e-wallet/bank SMS parsing, and affordability Q&A) paired with a supporting **Mamdani Fuzzy Logic** Money Health engine and live habit analytics.

### Team Credits
- **Lead Developer:** Paul Vaness Ramos
- **Documentation:** Ishee Margareth Esteleydes
- **Testers:** John Errol Siervo, Angelo Ballan, Mark Anthony Gomez
- **Quality Assurance:** Ayessa Digno, Rica Danisse Bautista

---

## 1. Run on your Android phone right now (No Android Studio!)

1. Install **Expo Go** on your Android phone from the Google Play Store.
2. Make sure your PC and phone are on the same Wi-Fi (or use `--tunnel` below).
3. In this folder, run:
   ```bash
   npm install
   npx expo start
   ```
   *(If your campus Wi-Fi blocks local connections, run `npx expo start --tunnel` instead.)*
4. Open **Expo Go** on your phone and scan the QR code shown in the terminal.

To run locally in a browser instead:

```bash
npm run web
```

---

## 2. Build an installable Android `.apk` in the cloud (No Android Studio!)

`eas.json` is configured to output a standalone `.apk` file.

1. Create a free account at [expo.dev](https://expo.dev).
2. Run:
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest build -p android --profile preview
   ```
3. When the cloud build finishes (~5–10 mins), Expo gives you a QR code and download link to install `Eggy.apk` directly on any Android phone.

---

## 3. Run Automated Tests & NLP Evaluation Benchmark

```bash
npm run test:nlp   # 48 unit & integration tests (NLP + Fuzzy)
npm run eval:nlp   # Held-out accuracy, Macro-F1, confusion matrix & online learning curve
npx tsc --noEmit   # TypeScript typecheck
```

Evaluation reports are written to `docs/eval/results.md` and `docs/eval/results.json`.

---

## Features

- **Ask Eggy / Tell Eggy Sheet:** Natural-language logging in English and Taglish, `/commands`, pasted GCash/Maya/BPI/BDO/UnionBank SMS parsing, draft review/correction, and an explainable *"Why?"* classifier inspector.
- **Home:** Live total balance, interactive Eggy companion with contextual speech bubbles, health-driven mood, monthly budget strip, smart observations, reminders, recent activity, and quick actions.
- **Wallets:** Banks, e-wallets, cash, savings, and credit accounts with custom logos/colors; transfers with insufficient-balance protection; loans, IOUs, installments; bills and subscriptions with pay, pause, edit, and delete controls.
- **Activity:** Searchable and filterable transaction timeline, date ranges, sorting, and monthly report with category/merchant breakdowns, projections, and budget pacing.
- **Profile:** Customizable virtual membership card, profile photo upload, bio/handle, personal highlights, savings goals with wallet funding/withdrawals, achievements, and pinned badges.
- **Planning & Insights:** Category budgets, recurring rules, smart reminders, habit detection, z-score anomalies, accomplishments, and year-end Spending Wrapped.
- **Privacy & Safety:** 100% on-device storage with AsyncStorage, optional app lock (biometric/device credentials), and JSON backup export/restore.

---

## Project Structure

```
pip/
├── App.tsx                       # Root shell, 4-tab dock, sheet orchestration
├── eas.json                      # Cloud APK build configuration
├── src/
│   ├── ai/
│   │   ├── nlp/                  # Primary AI: from-scratch NLP engine
│   │   │   ├── normalize.ts      # Taglish slang dictionary + PH currency parsing
│   │   │   ├── tokenize.ts       # Unigrams, bigrams, wallet abstraction
│   │   │   ├── naiveBayes.ts     # Multinomial NB + Laplace smoothing + Why? + online learning
│   │   │   ├── entities.ts       # Amount, wallet, transfer, person, date, merchant extraction
│   │   │   ├── sms.ts            # GCash, Maya, BPI, BDO, UnionBank SMS parser + samples
│   │   │   ├── qa.ts             # Natural-language question answering
│   │   │   ├── index.ts          # Public `brain` facade
│   │   │   └── data/             # Training, held-out test, and online-learning datasets
│   │   └── fuzzy/                # Supporting AI: Mamdani Fuzzy Money Health engine
│   │       ├── engine.ts         # Fuzzify -> rules -> clip -> aggregate -> centroid
│   │       └── moneyHealth.ts    # Pace, Savings, Coverage -> 0-100 Money Health & mood
│   ├── analytics/
│   │   ├── insights.ts           # Smart observations, reminders, habits, recurring detection
│   │   └── achievements.ts       # Badge rules and progress calculations
│   ├── components/               # Sheets, modals, brand mark, pet, feedback, pickers
│   ├── screens/                  # Home, Wallets, Activity, Profile
│   ├── store/usePipStore.ts      # Zustand + AsyncStorage persistence, transactions, backup
│   ├── utils/                    # Formatting, budget, clock hook, app lock, notifications
│   └── data/seed.ts              # Wallet catalog and starter configuration
├── scripts/
│   ├── test-nlp.ts               # Automated unit + integration tests
│   └── evaluate-nlp.ts           # Benchmark + online learning curve generator
└── docs/
    ├── PROJECT_DOCUMENTATION.md  # Complete documentation draft
    ├── VIDEO_SCRIPT.md           # Presentation and live demo script
    └── eval/results.md           # Generated metrics, confusion matrix, learning curve
```
