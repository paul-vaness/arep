# Eggy: An On-Device NLP and Fuzzy-Logic Personal Finance Companion for Filipino E-Wallet and Cash Users

> **Course:** CSELEC1 — Intelligent Systems (Final Project)  
> **Instructor:** Prof. Alain Anuevo  
> **Primary AI Topic:** Natural Language Processing (NLP)  
> **Supporting AI Component:** Mamdani Fuzzy Logic Expert System  
> **Platform:** Android (React Native / Expo, 100% On-Device)  
> **Lead Developer:** Paul Vaness Ramos  
> **Documentation:** Ishee Margareth Esteleydes  
> **Testers:** John Errol Siervo, Angelo Ballan, Mark Anthony Gomez  
> **Quality Assurance:** Ayessa Digno, Rica Danisse Bautista  
> **Date:** December 2026

---

## 1. Project Title
**Eggy: An On-Device NLP and Fuzzy-Logic Personal Finance Companion for Filipino E-Wallet and Cash Users**

---

## 2. Introduction and Background of the Study
Managing personal finances has become increasingly fragmented for Filipino students and young adults. Everyday spending is split across e-wallets (GCash, Maya, ShopeePay), traditional and digital banks (BPI, BDO, GoTyme, UnionBank), cash, informal friend loans (*utang*), buy-now-pay-later installments (SPayLater, BillEase, Home Credit), and recurring digital subscriptions (Netflix, Spotify, iCloud).

Although many budgeting apps exist, most users abandon them within weeks because manually filling out multi-field forms for every ₱13 jeepney ride or ₱150 lunch is tedious. Furthermore, Philippine banks and e-wallets do not expose open public APIs for personal consumer apps, preventing safe automatic syncing.

**Eggy** addresses this gap by combining **Natural Language Processing (NLP)** as its primary intelligent technique with a supporting **Mamdani Fuzzy Logic** engine inside an offline-first Android companion. Instead of navigating menus and filling forms, users simply talk to Eggy in natural Taglish or English (e.g., *"150 jabee gcash"*, *"lent 500 kay Mark"*, *"cash in 1000 gcash from bpi"*, *"magkano food this month?"*) or paste a GCash/Maya/bank SMS notification. Eggy parses the message, categorizes it, learns from user corrections on-device, evaluates overall financial health using fuzzy rules, and generates a year-end **Spending Wrapped** summary.

---

## 3. Statement of the Problem
Specifically, this study addresses the following problems:
1. **High friction in expense logging:** Form-based budgeting apps discourage consistent daily tracking, especially for micro-transactions common among students.
2. **Code-switched (Taglish) and unstructured financial records:** Users naturally mix English, Tagalog, slang (*"jabee"*, *"mt"*, *"baon"*, *"sahod"*, *"kahapon"*), and SMS notifications from multiple providers without a unified parser.
3. **Static categorization that fails on local merchants:** Generic budget apps cannot recognize personal or neighborhood merchants (e.g., *"Aling Nena's"*, *"Kuya Boy"*, *"Bro Tony Xerox"*) and do not adapt when corrected.
4. **Rigid thresholds for financial health:** Simple percentage cutoffs fail to capture the combined nuance of spending pace, savings rate, and upcoming bill obligations.
5. **Cluttered mobile navigation:** Multi-tab bars, drawers, and nested menus slow down quick lookups and entries.

---

## 4. Objectives of the System
### General Objective
To design, develop, and evaluate an intelligent, offline-first Android money companion that understands natural Taglish/English financial inputs and SMS notifications, adapts to personal spending habits via online learning, and communicates financial health through an explainable, mobile-first interface.

### Specific Objectives
1. Implement an **on-device NLP pipeline from scratch** (normalization, Taglish slang mapping, tokenization with bigrams, Multinomial Naive Bayes intent and category classifiers, rule/gazetteer entity extraction, e-wallet/bank SMS parsing, and natural-language question answering).
2. Enable **incremental online learning** so that correcting a category immediately updates the Naive Bayes counts and improves future predictions on personal merchants.
3. Provide **explainable AI outputs** via a *"Why?"* panel showing per-token log-likelihood ratio weights for NLP predictions and a visual membership/centroid plot for the supporting Fuzzy Logic engine.
4. Implement a supporting **Mamdani Fuzzy Logic Money Health engine** translating spending pace, savings rate, and 14-day due coverage into a 0–100 health score that drives Eggy's companion mood.
5. Deliver complete personal finance tracking (wallets, transfers, budgets, subscriptions, bills, *utang*/installments, savings jars, reminders, habit insights, and **Spending Wrapped**) inside a clean four-tab mobile interface.
6. Quantitatively evaluate the NLP classifiers against a keyword-only baseline using held-out test sets and an online learning curve.

---

## 5. Scope and Limitations
### Scope
- **Platforms:** Android mobile application built with React Native and Expo (standalone APK generated via Expo Application Services, no local Android Studio required).
- **AI Processing:** Runs 100% locally on the device in TypeScript (Hermes JS engine) with persistent local storage (`AsyncStorage`).
- **Financial Modules:** Multi-wallet balances (e-wallets, banks, cash, credit), expenses/income/transfers, category budgets, subscriptions, recurring bills, personal loans (*utang*) & installments, savings goals, smart reminders, habit analytics (weekday/hour patterns, recurring detection, z-score anomalies), and 10-slide year-end **Spending Wrapped** with PNG export.
- **Languages Supported:** English and Philippine Taglish financial expressions, plus SMS formats from GCash, Maya, BPI, BDO, and UnionBank.

### Limitations
- **No direct bank/e-wallet API auto-sync:** Philippine financial institutions do not provide public consumer OAuth APIs; Eggy relies on rapid natural-language entry and SMS notification pasting (with reference-number deduplication).
- **Bag-of-words assumption:** Multinomial Naive Bayes treats unigrams and bigrams as conditionally independent, so deeply nested multi-clause sentences may require simple phrasing.
- **Single-device storage:** Data is stored locally for privacy and offline speed; cloud multi-device sync is left for future work.

---

## 6. Related Concepts and AI Techniques

### 6.1 Natural Language Processing (Primary Topic)
- **Text Normalization & Taglish Slang Canonicalization:** Reduces lexical sparsity by converting currency formats (`₱1,500`, `1.5k`, `p150`), stripping emojis/punctuation, and mapping Taglish/slang terms (`jabee` → `jollibee`, `kahapon` → `yesterday`, `sahod` → `salary`, `pautang` → `lend`).
- **Tokenization, Stopwords & Bigrams:** Splits normalized text into tokens, replaces raw numbers with `<num>`, abstracts wallet names to `<w1>`/`<w2>` (plus `<two_wallets>`) for intent generalization, preserves directional Taglish markers (`kay`, `si`, `to`, `from`, `?`), and generates adjacent bigrams (`how_much`, `cashin_from`).
- **Multinomial Naive Bayes with Laplace Smoothing:** Estimates posterior class probabilities in log space:
  $$\log P(c \mid x) \propto \log P(c) + \sum_{i=1}^{n} \log P(t_i \mid c), \qquad P(t \mid c) = \frac{\text{count}(t, c) + \alpha}{\sum_{w} \text{count}(w, c) + \alpha |V|}$$
  with smoothing parameter $\alpha = 0.5$ and log-sum-exp softmax normalization to obtain calibrated confidences.
- **Online (Incremental) Learning:** When a user corrects a merchant's category, the model increments document and token counts in $O(|x|)$ time (weighted $4\times$) without retraining from scratch, and persists corrections across restarts.
- **Explainability (Log-Likelihood Ratio):** Each token's contribution to the chosen class $c^*$ versus runner-up $c'$ is computed as $w(t) = \log P(t \mid c^*) - \log P(t \mid c')$ and rendered as visual evidence bars in the *"Why?"* panel.
- **Entity Extraction & SMS Parsing:** Rule- and gazetteer-based extractors pull structured slots (amount, source/destination wallet, person, relative/calendar date, billing cycle, query period, merchant) and parse Philippine SMS templates with reference-number deduplication.

### 6.2 Mamdani Fuzzy Logic Expert System (Supporting Component)
- **Inputs:** Spending pace (`Slow`, `OnTrack`, `Fast`), 30-day savings rate (`Negative`, `Low`, `Good`), and 14-day due coverage (`Danger`, `Tight`, `Safe`).
- **Inference:** Triangular and trapezoidal membership functions → 14 Mamdani `IF–THEN` rules (`AND = min`) → implication clipping (`min`) → aggregation (`max`) → **centroid defuzzification**:
  $$z^* = \frac{\sum_x x \cdot \mu_{\text{agg}}(x)}{\sum_x \mu_{\text{agg}}(x)}$$
- **Output:** A crisp 0–100 **Money Health** score (`Critical`, `Poor`, `Fair`, `Good`, `Excellent`) that controls Eggy's animated mood and advice.

---

## 7. System Architecture and Design

```mermaid
flowchart TD
    UI["Eggy App Shell (App.tsx)\nHome Companion • Wallets • Activity • Profile • Sheets"]
    UI -->|"Free text / Pasted SMS"| NLP["Primary AI: NLP Engine (src/ai/nlp/)"]
    NLP --> N1["1. Normalizer + Taglish Slang Dict"]
    N1 --> N2{"2. SMS Template?"}
    N2 -->|"Yes"| SMS["SMS Parser + Ref Deduplication"]
    N2 -->|"No"| TOK["3. Tokenizer + Bigrams + Wallet Abstraction"]
    TOK --> INT["4. Naive Bayes Intent Classifier (10 intents)"]
    TOK --> ENT["5. Rule/Gazetteer Entity Extractor"]
    INT --> CAT["6. Naive Bayes Category Classifier (18 cats)\n+ Why? Log-Likelihood Ratios"]
    INT -->|"question"| QA["7. Natural Language Q&A Engine"]
    UI -->|"User corrects category"| LEARN["Online Learning Update (weight 4x)"]
    LEARN --> CAT
    SMS --> STORE[("Zustand + AsyncStorage\nOn-Device Database")]
    CAT --> STORE
    STORE --> FUZZY["Supporting AI: Mamdani Fuzzy Engine\n(src/ai/fuzzy/) -> 0-100 Money Health & Mood"]
    STORE --> ANALYTICS["Habit Insights, Reminders & Spending Wrapped\n(src/analytics/insights.ts)"]
    FUZZY --> UI
    ANALYTICS --> UI
```

### Interface Design
Eggy uses a clean four-tab shell optimized for quick entry on mobile:
1. **Home:** Total balance, interactive Eggy companion with contextual speech bubbles and health-driven mood, quick actions (Ask Eggy, Log, Income, Transfer), monthly budget strip, smart observations, reminders, recent activity, and a seasonal Wrapped banner.
2. **Wallets:** Accounts and bank logos, transfers, loans/IOUs/installments, and bills/subscriptions with pay, pause, edit, and delete controls.
3. **Activity:** Searchable, filterable transaction timeline with date ranges, sorting, and monthly reports with projections and budget pacing.
4. **Profile:** Customizable virtual card, profile photo, highlights, savings goals, achievements, and pinned badges.

Natural-language entry and SMS parsing live in the **Ask Eggy** sheet. Sheets handle budgets, recurring rules, backup/restore, app lock, settings, Eggy customization, the Brain/inspector view, and Spending Wrapped. Onboarding introduces the companion, profile, starter accounts, and optional app lock before the main shell.

---

## 8. Methodology and Implementation
- **Technology Stack:** React Native 0.88, Expo SDK 58, TypeScript 6, Zustand + AsyncStorage, `react-native-svg`, `expo-linear-gradient`, `react-native-view-shot`, `expo-sharing`. Zero external ML libraries were used; both the NLP engine and Fuzzy engine were implemented from scratch.
- **Datasets Constructed:**
  - `INTENT_TRAIN` (565 labeled Taglish/English utterances) and strictly separate `INTENT_TEST` (120 utterances, 12 per intent).
  - `CATEGORY_TRAIN` (679 labeled PH merchant/expense/income phrases) and strictly separate `CATEGORY_TEST` (129 phrases across 18 categories).
  - `CATEGORY_PERSONAL_TEST` (20 unseen local Philippine merchants × 2 phrasings each = 40 items) to evaluate online learning.
  - Seeded full-year 2026 Filipino student persona (`src/data/seed.ts`) with deterministic PRNG for reproducible demonstrations and Spending Wrapped.
- **Key Source Modules:**
  - `src/ai/nlp/` — `normalize.ts`, `tokenize.ts`, `naiveBayes.ts`, `entities.ts`, `sms.ts`, `qa.ts`, `index.ts`
  - `src/ai/fuzzy/` — `engine.ts`, `moneyHealth.ts`
  - `src/analytics/insights.ts` — smart observations, reminders, weekday/hour habits, recurring detection, z-score anomalies, and Spending Wrapped
  - `src/analytics/achievements.ts` — achievement rules and progress calculations
  - `src/store/usePipStore.ts` — reactive state, balance reconciliation, backup/restore, recurring processing, SMS ref deduplication, and online-learning persistence

---

## 9. System Screenshots and Demonstration Results
*(Insert screenshots captured from your Android phone / Expo Go here during testing:)*
1. **Figure 1:** Home Screen (Eggy companion hero, fuzzy Money Health mood, quick actions, budget strip, observations, reminders)
2. **Figure 2:** Ask Eggy Sheet showing `"150 jabee gcash"` + expanded **"Why? (Naive Bayes)"** token log-likelihood bars
3. **Figure 3:** Pasted GCash SMS auto-extraction with reference number and duplicate protection
4. **Figure 4:** Live online learning — correcting `"Aling Nena's"` to `Food` and retesting
5. **Figure 5:** Wallets Screen with accounts, loans/installments, bills, and subscriptions
6. **Figure 6:** Brain Sheet — fuzzy membership/centroid visualization, fired Mamdani rules, and learned corrections
7. **Figure 7:** Activity timeline, monthly report, and Spending Wrapped slides

---

## 10. Testing and Evaluation

### 10.1 Unit & Integration Testing
All **48 automated assertions** (`npm run test:nlp`) pass, verifying:
- Hand-computed Laplace-smoothed Naive Bayes probabilities ($P(A \mid \text{apple}) = 2/3 \approx 0.6667$, $\text{weight} = \ln 2 \approx 0.6931$).
- Taglish slang normalization, Philippine currency formats (`₱1,500`, `1.5k`, `p250`), transfer direction extraction (`cash in 1000 gcash from bpi`), all 8 GCash/Maya/BPI/BDO/UnionBank SMS templates, 30 end-to-end `understand()` scenarios, online learning, natural-language Q&A, and Mamdani fuzzy extremes.
- On-device training time for both Naive Bayes models combined: **28.92 ms**.

### 10.2 Held-Out Classification Benchmark vs. Keyword Baseline
*(Generated reproducibly via `npm run eval:nlp`, full tables in `docs/eval/results.md`)*

| Task | Keyword-Only Baseline | Eggy Naive Bayes Accuracy | Macro-F1 | Gain over Baseline |
|---|---:|---:|---:|---:|
| **Intent Classification** (120 held-out, 10 classes) | 47.5% | **92.5%** | 92.5% | **+45.0 pp** |
| **Category Classification** (129 held-out, 18 classes) | 64.3% | **93.8%** | 93.6% | **+29.5 pp** |

Notably, abstracting wallet names into `<w1>`/`<w2>` + `<two_wallets>` during intent featurization prevented overfitting to specific wallets (e.g., GCash appearing frequently in transfers) and achieved **100% F1** on `income`, `transfer`, `lend`, and `subscription`.

### 10.3 Online Learning Curve (Personal Philippine Merchants)
Using 20 unseen local merchants (*"Aling Nena's"*, *"Kuya Boy"*, *"Bro Tony Xerox"*, etc.) with 2 distinct phrasings each, phrasing #1 is fed incrementally as user corrections (`weight = 4`) while accuracy is evaluated on unseen phrasing #2:

| User Corrections Fed | Correct / 20 | Held-Out Accuracy |
|---:|---:|---:|
| 0 (base model only) | 6 / 20 | **30.0%** |
| 5 | 9 / 20 | **45.0%** |
| 10 | 12 / 20 | **60.0%** |
| 15 | 13 / 20 | **65.0%** |
| 20 | 16 / 20 | **80.0%** |

Accuracy improved by **+50.0 percentage points** purely from lightweight on-device user corrections, validating Eggy's ability to adapt to individual spending vocabularies.

---

## 11. Conclusion and Recommendations
### Conclusion
Eggy demonstrates that classical, transparent AI methods — specifically an on-device **Multinomial Naive Bayes NLP pipeline** with online learning paired with a supporting **Mamdani Fuzzy Logic** engine — can solve a genuine everyday problem for Filipino students without external cloud LLM APIs, subscriptions, or privacy risks. The system trains in under 30 ms, achieves **92.5%** intent accuracy and **93.8%** category accuracy on held-out Taglish/English tests, adapts rapidly to personal merchants (+50 pp accuracy gain), and makes every AI decision inspectable directly inside a mobile Android experience.

### Recommendations for Future Work
1. Add Android `NotificationListenerService` integration (in a custom native build) to auto-detect incoming GCash/Maya/bank push notifications with user permission.
2. Add voice-to-text input feeding directly into Eggy's NLP pipeline for hands-free logging.
3. Explore TF-IDF weighting or lightweight character n-grams to handle heavier Taglish typos.
4. Support CSV/PDF bank statement imports and optional encrypted cloud backup.

---

## 12. References
1. Jurafsky, D., & Martin, J. H. (2024). *Speech and Language Processing* (3rd ed. draft). Stanford University — Chapter 4: Naive Bayes, Text Classification, and Sentiment.
2. Manning, C. D., Raghavan, P., & Schütze, H. (2008). *Introduction to Information Retrieval*. Cambridge University Press — Chapter 13: Text Classification and Naive Bayes.
3. Mamdani, E. H., & Assilian, S. (1975). An experiment in linguistic synthesis with a fuzzy logic controller. *International Journal of Man-Machine Studies*, 7(1), 1–13.
4. Ross, T. J. (2010). *Fuzzy Logic with Engineering Applications* (3rd ed.). John Wiley & Sons.
5. Russell, S., & Norvig, P. (2021). *Artificial Intelligence: A Modern Approach* (4th ed.). Pearson.
6. Expo & React Native Documentation. https://docs.expo.dev/
