# Pip NLP Evaluation Results

- **Training time (both Naive Bayes models):** 213.18 ms
- **Intent model:** 573 training docs, 120 held-out test docs, vocab = 1658
- **Category model:** 679 training docs, 129 held-out test docs, vocab = 1158

## 1. Summary vs Keyword-Only Baseline

| Task | Keyword Baseline Acc | Naive Bayes Acc | Naive Bayes Macro-F1 | Improvement |
|---|---:|---:|---:|---:|
| Intent Classification (120 test) | 47.5% | **92.5%** | 92.5% | +45.0 pp |
| Category Classification (129 test) | 64.3% | **93.8%** | 93.6% | +29.5 pp |

## 2. Intent Classification — Per-Class Metrics

| Intent | Support | Precision | Recall | F1 |
|---|---:|---:|---:|---:|
| `expense` | 12 | 75.0% | 100.0% | 85.7% |
| `income` | 12 | 100.0% | 100.0% | 100.0% |
| `transfer` | 12 | 100.0% | 100.0% | 100.0% |
| `lend` | 12 | 100.0% | 100.0% | 100.0% |
| `borrow` | 12 | 92.3% | 100.0% | 96.0% |
| `repay_debt` | 12 | 81.8% | 75.0% | 78.3% |
| `collect_debt` | 12 | 81.8% | 75.0% | 78.3% |
| `subscription` | 12 | 100.0% | 100.0% | 100.0% |
| `question` | 12 | 100.0% | 91.7% | 95.7% |
| `greeting` | 12 | 100.0% | 83.3% | 90.9% |

### Intent Confusion Matrix (rows = actual, cols = predicted)

| Actual \ Pred | expens | income | transf | lend | borrow | repay_ | collec | subscr | questi | greeti |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `expense` | 12 | · | · | · | · | · | · | · | · | · |
| `income` | · | 12 | · | · | · | · | · | · | · | · |
| `transfer` | · | · | 12 | · | · | · | · | · | · | · |
| `lend` | · | · | · | 12 | · | · | · | · | · | · |
| `borrow` | · | · | · | · | 12 | · | · | · | · | · |
| `repay_debt` | 1 | · | · | · | 1 | 9 | 1 | · | · | · |
| `collect_debt` | 1 | · | · | · | · | 2 | 9 | · | · | · |
| `subscription` | · | · | · | · | · | · | · | 12 | · | · |
| `question` | · | · | · | · | · | · | 1 | · | 11 | · |
| `greeting` | 2 | · | · | · | · | · | · | · | · | 10 |

## 3. Category Classification — Per-Class Metrics

| Category | Support | Precision | Recall | F1 |
|---|---:|---:|---:|---:|
| Food | 8 | 100.0% | 100.0% | 100.0% |
| Transport | 8 | 87.5% | 87.5% | 87.5% |
| Groceries | 8 | 100.0% | 100.0% | 100.0% |
| Bills | 8 | 88.9% | 100.0% | 94.1% |
| Shopping | 8 | 87.5% | 87.5% | 87.5% |
| Subscriptions | 8 | 100.0% | 100.0% | 100.0% |
| Load & Data | 8 | 88.9% | 100.0% | 94.1% |
| Health | 8 | 100.0% | 87.5% | 93.3% |
| Education | 8 | 100.0% | 100.0% | 100.0% |
| Entertainment | 8 | 100.0% | 100.0% | 100.0% |
| Personal Care | 8 | 100.0% | 87.5% | 93.3% |
| Gifts & Family | 8 | 100.0% | 87.5% | 93.3% |
| Others | 8 | 77.8% | 87.5% | 82.4% |
| Allowance | 5 | 83.3% | 100.0% | 90.9% |
| Salary | 5 | 100.0% | 100.0% | 100.0% |
| Freelance | 5 | 100.0% | 80.0% | 88.9% |
| Gifts Received | 5 | 83.3% | 100.0% | 90.9% |
| Other Income | 5 | 100.0% | 80.0% | 88.9% |

## 4. Online Learning Curve (Personal Merchants)

Protocol: 20 unseen personal Philippine merchants (e.g., *"Aling Nena's"*, *"Kuya Boy"*, *"Bro Tony Xerox"*), each with 2 distinct phrasings. Phrasing #1 is fed incrementally as user corrections (`weight = 4`); accuracy is measured on the held-out phrasing #2.

| User Corrections Fed | Correct / 20 | Accuracy |
|---:|---:|---:|
| 0 | 6 / 20 | **30.0%** |
| 5 | 9 / 20 | **45.0%** |
| 10 | 12 / 20 | **60.0%** |
| 15 | 13 / 20 | **65.0%** |
| 20 | 16 / 20 | **80.0%** |
