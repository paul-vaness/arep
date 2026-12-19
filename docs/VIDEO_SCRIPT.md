# Eggy — 10–15 Minute Video Presentation & Demo Script

> **Format:** MP4, screen recording of the live Android app (via Expo Go or APK) + camera/voice of **all group members**.  
> **Target runtime:** ~12–13 minutes (fits comfortably inside 10–15 minutes).  
> **Tip:** Assign Members 1–4 below (if your group has 2 or 3 members, simply merge adjacent parts).

---

## Part 1 — Introduction (0:00 – 1:15) · *Member 1*
- **On screen:** Title slide + Eggy Home Screen on Android.
- **Say:**
  - Introduce all group members.
  - Project title: **Eggy — an AI-powered personal finance companion for Android**.
  - State clearly: *"Our primary Intelligent Systems topic is **Natural Language Processing (NLP)**, implemented completely from scratch on-device, supported by a secondary **Mamdani Fuzzy Logic** engine that computes your Money Health score and controls Eggy's mood."*

## Part 2 — Problem Background (1:15 – 2:30) · *Member 1*
- **Say:**
  - As Filipino students, our money is scattered across GCash, Maya, BPI, cash, *utang* with friends, SPayLater/BillEase installments, and subscriptions like Netflix and Spotify.
  - People quit traditional budget apps because filling out 6 form fields for every ₱13 jeep ride or ₱150 Jollibee meal is tiring.
  - Also, GCash and Philippine banks do not offer public APIs for consumer apps, so auto-syncing isn't possible safely.
  - **Solution:** Put AI right where the friction is — let users talk to Eggy in natural Taglish or paste an SMS, and let Eggy learn their personal habits over time.

## Part 3 — System Overview (2:30 – 4:00) · *Member 2*
- **On screen:** Scroll through Eggy's Home Screen, then briefly show the Wallets, Activity, and Profile tabs.
- **Say:**
  - Point out the **four-tab mobile experience**:
    1. **Home:** Total balance, the interactive Eggy companion with health-driven mood and speech bubbles, quick actions (Ask Eggy, Log, Income, Transfer), monthly budget progress, smart observations, reminders, and recent activity.
    2. **Ask Eggy:** Natural-language entry in English or Taglish, pasted bank/e-wallet SMS parsing, draft review/correction, and the explainable *"Why?"* inspector.
    3. **Wallets & Activity:** Accounts, transfers, loans/IOUs/installments, bills/subscriptions; searchable timeline and monthly report.
    4. **Profile:** Virtual card, photo, highlights, savings goals, achievements, and pinned badges.

## Part 4 — AI Concept & Implementation (4:00 – 7:00) · *Member 2 (NLP) & Member 3 (Online Learning + Fuzzy)*
- **On screen:** Show the architecture diagram from `docs/PROJECT_DOCUMENTATION.md` + quick glimpse of `src/ai/nlp/naiveBayes.ts` and `src/ai/fuzzy/engine.ts`.
- **Member 2 (Primary — NLP pipeline):**
  - Walk through the 6 stages written from scratch (no ML libraries):
    1. **Normalization & Taglish Slang Dictionary:** `"Jabee ₱1,500 kahapon"` → `"jollibee php 1500 yesterday"`.
    2. **Tokenization + Bigrams + Wallet Abstraction:** Numbers become `<num>`, wallet names become `<w1>`/`<w2>` + `<two_wallets>` so the intent model doesn't overfit to GCash vs. Maya.
    3. **Multinomial Naive Bayes (Intent + Category):** Explain log-probabilities + Laplace smoothing ($\alpha = 0.5$) + softmax confidence.
    4. **Rule/Gazetteer Entity Extraction & SMS Parser:** Extracts amount, wallet, transfer direction, person, date, and SMS reference numbers (for duplicate prevention).
    5. **Explainability ("Why?"):** Computes each token's log-likelihood ratio $\log P(t \mid c^*) - \log P(t \mid c')$ so users see *why* Eggy predicted that intent and category.
- **Member 3 (Online Learning + Supporting Fuzzy Logic):**
  - **Online Learning:** Correcting a category updates the Naive Bayes counts immediately in $O(|x|)$ time (weight $4\times$) and saves to AsyncStorage.
  - **Supporting Fuzzy Logic (Money Health):** Three vague inputs — *Spending Pace*, *Savings Rate*, and *14-Day Due Coverage* → triangular/trapezoidal membership functions → 14 Mamdani `IF–THEN` rules → clipped output aggregation → centroid defuzzification → 0–100 score driving Eggy's mood (`party`, `happy`, `okay`, `worried`, `panic`).

## Part 5 — Live System Demonstration (7:00 – 11:00) · *Member 3 & Member 4*
Perform these exact live actions on screen (they showcase every graded criterion):

1. **Natural Taglish Expense + "Why?" Panel:**
   - Tap Eggy → type `150 jabee gcash`.
   - Point out live prediction: `expense`, `Food`, `GCash`, `₱150`.
   - Tap **Why? 🔍** → show the normalized text, tokens, and positive log-likelihood bar for `jollibee`.
   - Tap **Confirm & Save** → show GCash balance automatically decreased.
2. **Transfer (Doesn't Inflate Spending):**
   - Type `cash in 1000 gcash from bpi` → show it detects `transfer` from BPI → GCash → Save.
3. **Utang Tracking:**
   - Type `lent 500 kay Mark` → show it extracts `lend`, `Mark`, `₱500` → Save → open **Utang** card to show Mark's updated balance and SPayLater/BillEase installments.
4. **GCash/Bank SMS Parsing + Deduplication:**
   - Open Tell Eggy → tap **📩 Sample SMS** → show automatic extraction of amount, merchant, wallet, and Ref. No. → Save.
   - Tap Save on the **same SMS again** → show Eggy catches the duplicate Ref. No. and skips it!
5. **Live Online Learning ("Learns Along the Way"):**
   - Type `85 aling nena cash` → show base model isn't sure / picks wrong category → tap **Food** chip → notice *"✨ Eggy will learn this!"* → Save.
   - Immediately open Tell Eggy again and type `90 aling nena cash` → **boom, Eggy now predicts Food with high confidence!**
6. **Natural Language Q&A:**
   - Type `magkano food this month?` → show instant natural-language answer with comparison vs. last month.
   - Type `sino may utang sakin?` → show breakdown of friends who owe you.
7. **Eggy Brain / Inspector (Fuzzy Logic Visual):**
   - Open **Eggy Brain** from the Ask Eggy / inspector controls.
   - Show the live **Mamdani aggregated output curve**, the dashed **centroid line**, the **fired fuzzy rules**, **learned corrections**, **recurring-payment detection**, and switch Eggy's personality in Settings!
8. **Spending Wrapped 2026 🎁:**
   - Tap the **Your Spending Wrapped** banner (or type `/wrapped`) → tap through the animated story slides (Total Spent, Top 5 Merchants, Chickenjoy bucket conversion, Most Expensive Day, Peak Spending Hour, Monthly Chart, and final **Spending Personality Card**)!

## Part 6 — Results & Discussion (11:00 – 12:30) · *Member 4*
- **On screen:** Show the benchmark table from `docs/eval/results.md` (or run `npm run eval:nlp` in terminal!).
- **Say:**
  - **48/48** automated unit and integration tests pass.
  - Both Naive Bayes models train on-device in **~29 ms**.
  - **Intent Accuracy:** **92.5%** on 120 held-out sentences (vs. **47.5%** keyword-only baseline — **+45 pp gain**).
  - **Category Accuracy:** **93.8%** on 129 held-out phrases across 18 categories (vs. **64.3%** baseline — **+29.5 pp gain**).
  - **Online Learning Curve:** On 20 unseen personal Philippine merchants, accuracy rose from **30% → 45% → 60% → 65% → 80%** after 20 corrections.
  - Briefly mention limitations (no public PH bank APIs, bag-of-words simplicity) and future improvements (Android notification listener, voice input).

## Part 7 — Conclusion (12:30 – 13:15) · *Member 1 (or all members)*
- **Say:**
  - Summarize what the group learned: building an AI algorithm from scratch (Naive Bayes + Mamdani Fuzzy Logic) made the math tangible and explainable, and pairing it with thoughtful UX turns theory into an app students would actually use every day.
  - Thank the instructor and viewers.
