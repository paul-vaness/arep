# arep. — Intelligent Money Companion (Android)

> **Final Project for CSELEC1 — Intelligent Systems** · Submitted to **Prof. Alain Anuevo**

A local-first Android personal finance companion powered by an on-device **Natural Language Processing (NLP)** engine (Multinomial Naive Bayes with online learning, Taglish normalization, bounded Damerau-Levenshtein typo tolerance, entity extraction, e-wallet/bank SMS parsing, and affordability Q&A) paired with a supporting **Mamdani Fuzzy Logic** Money Health engine and live habit intelligence.

### Team Credits
- **Lead Developer:** Paul Vaness Ramos
- **Documentation:** Ishee Margareth Esteleydes
- **Testers:** John Errol Siervo, Angelo Ballan, Mark Anthony Gomez
- **Quality Assurance:** Ayessa Digno, Rica Mae Bautista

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
4. Open **Expo Go** on your phone and scan the QR code shown in the terminal!

---

## 2. Build an installable Android `.apk` in the cloud (No Android Studio!)

`eas.json` is already configured to output a standalone `.apk` file.

1. Create a free account at [expo.dev](https://expo.dev).
2. Run:
   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest build -p android --profile preview
   ```
3. When the cloud build finishes (~5–10 mins), Expo gives you a QR code and download link to install `Arep.apk` directly on any Android phone.

---

## 3. Run Automated Tests & NLP Evaluation Benchmark

```bash
npm run test:nlp   # 48 unit & integration tests (NLP + Fuzzy)
npm run eval:nlp   # Held-out accuracy, Macro-F1, confusion matrix & online learning curve
npx tsc --noEmit   # TypeScript typecheck
```

Evaluation reports are written to `docs/eval/results.md` and `docs/eval/results.json`.

---

## Project Structure

```
arep/
├── App.tsx                       # Single bar-less living home screen + timeline
├── eas.json                      # Cloud APK build configuration (no Android Studio)
├── src/
│   ├── ai/
│   │   ├── nlp/                  # Primary AI: from-scratch NLP engine
│   │   │   ├── normalize.ts      # Taglish slang dict + PH currency parsing
│   │   │   ├── tokenize.ts       # Unigrams, bigrams, wallet abstraction
│   │   │   ├── naiveBayes.ts     # Multinomial NB + Laplace smoothing + Why? + online learning
│   │   │   ├── entities.ts       # Amount, wallet, transfer, person, date, merchant extractor
│   │   │   ├── sms.ts            # GCash, Maya, BPI, BDO, UnionBank SMS parser + samples
│   │   │   ├── qa.ts             # Natural language question answering
│   │   │   ├── index.ts          # Public `brain` facade
│   │   │   └── data/             # Train / held-out test / personal learning datasets
│   │   └── fuzzy/                # Supporting AI: Mamdani Fuzzy Money Health engine
│   │       ├── engine.ts         # Generic fuzzify -> rules -> clip -> aggregate -> centroid
│   │       └── moneyHealth.ts    # Pace, Savings, Coverage -> 0-100 Money Health & mood
│   ├── analytics/insights.ts     # Reminders, habits, recurring detection, z-score, Wrapped
│   ├── data/seed.ts              # Deterministic full-year 2026 Filipino student demo data
│   ├── store/useArepStore.ts      # Zustand + AsyncStorage persistence + online learning replay
│   └── components/               # ArepAvatar, RadialMenu, TellArepSheet, 6 Bento Sheets, WrappedModal
├── scripts/
│   ├── test-nlp.ts               # Automated unit + integration tests
│   └── evaluate-nlp.ts           # Benchmark + online learning curve generator
└── docs/
    ├── PROJECT_DOCUMENTATION.md  # Complete 12-section documentation draft
    ├── VIDEO_SCRIPT.md           # 10–15 minute presentation & live demo script
    └── eval/results.md           # Generated metrics, confusion matrix & learning curve
```
