/**
 * STEP 3 OF THE NLP PIPELINE — MULTINOMIAL NAIVE BAYES (FROM SCRATCH)
 * -------------------------------------------------------------------
 * Computes posterior probabilities over classes c ∈ C given a bag of tokens x = (t_1, ..., t_n):
 *
 *   log P(c | x)  ∝  log P(c)  +  Σ_i log P(t_i | c)
 *
 * where:
 *   P(c)        = count(docs in c) / total_docs                      (class prior)
 *   P(t | c)    = (count(t in c) + α) / (total_tokens_in_c + α · |V|) (Laplace smoothing)
 *
 * Why log-probabilities?
 *   Multiplying dozens of small probabilities (< 0.01) underflows to 0 in floating point.
 *   Adding logs is numerically stable; at the end we apply log-sum-exp softmax to convert
 *   log scores back into clean 0..1 confidence percentages.
 *
 * Online learning (`learn`):
 *   Updating a Naive Bayes model with a user correction is O(|tokens|) — we simply increment
 *   the document count, per-class token counts, and vocabulary. No retraining loop needed!
 *
 * Explainability (`explain`):
 *   For each token t in the user's input, we compute its log-likelihood ratio:
 *     weight(t) = log P(t | chosen) - log P(t | runner_up)
 *   Positive weights pushed the prediction toward `chosen`; negative weights favored the
 *   runner-up class. This powers Pip's "Why?" explanation panel.
 */

export interface TrainingDoc<L extends string> {
  tokens: string[];
  label: L;
}

export interface ScoredLabel<L extends string> {
  label: L;
  prob: number;
}

export interface NaiveBayesPrediction<L extends string> {
  label: L;
  confidence: number;
  scores: ScoredLabel<L>[];
}

export interface TokenWeight {
  token: string;
  weight: number;
}

export interface SerializedNaiveBayes<L extends string> {
  alpha: number;
  totalDocs: number;
  vocab: string[];
  classDocCounts: Record<L, number>;
  classTokenTotals: Record<L, number>;
  wordCounts: Record<L, Record<string, number>>;
}

export class NaiveBayes<L extends string> {
  readonly alpha: number;
  private totalDocs = 0;
  private vocab = new Set<string>();
  private classDocCounts = new Map<L, number>();
  private classTokenTotals = new Map<L, number>();
  private wordCounts = new Map<L, Map<string, number>>();

  constructor(alpha = 1) {
    this.alpha = alpha;
  }

  /** Number of unique tokens seen during training + online updates. */
  get vocabSize(): number {
    return this.vocab.size;
  }

  /** Total training documents absorbed so far. */
  get docCount(): number {
    return this.totalDocs;
  }

  /** Copy of per-class document counts. */
  get classCounts(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [k, v] of this.classDocCounts) out[k] = v;
    return out;
  }

  /** Batch-train on a list of labeled token arrays. */
  train(docs: TrainingDoc<L>[]): void {
    for (const d of docs) this.learn(d.tokens, d.label);
  }

  /**
   * Incremental / online learning update.
   * `weight` lets a user correction count slightly more than a single base example (default 1).
   */
  learn(tokens: string[], label: L, weight = 1): void {
    this.totalDocs += weight;
    this.classDocCounts.set(label, (this.classDocCounts.get(label) ?? 0) + weight);
    let counts = this.wordCounts.get(label);
    if (!counts) {
      counts = new Map<string, number>();
      this.wordCounts.set(label, counts);
    }
    let total = this.classTokenTotals.get(label) ?? 0;
    for (const tok of tokens) {
      this.vocab.add(tok);
      counts.set(tok, (counts.get(tok) ?? 0) + weight);
      total += weight;
    }
    this.classTokenTotals.set(label, total);
  }

  /** Smoothed log likelihood: log P(token | label). Handles unseen tokens cleanly. */
  logLikelihood(token: string, label: L): number {
    const counts = this.wordCounts.get(label);
    const c = counts?.get(token) ?? 0;
    const total = this.classTokenTotals.get(label) ?? 0;
    // If token was unseen in training, effective |V| includes it as +1 so denominator stays valid
    const v = Math.max(1, this.vocab.size + (this.vocab.has(token) ? 0 : 1));
    return Math.log((c + this.alpha) / (total + this.alpha * v));
  }

  /** Log prior: log P(label). */
  logPrior(label: L, allowed?: Set<L>): number {
    if (!allowed) {
      const c = this.classDocCounts.get(label) ?? 0;
      return Math.log((c + 1e-9) / Math.max(1, this.totalDocs));
    }
    let sum = 0;
    for (const l of allowed) sum += this.classDocCounts.get(l) ?? 0;
    const c = this.classDocCounts.get(label) ?? 0;
    return Math.log((c + 1e-9) / Math.max(1, sum));
  }

  /**
   * Predicts the most probable class and returns calibrated probabilities via softmax.
   * Optionally restricts candidate labels to `allowedLabels` (e.g. only income categories).
   */
  predict(tokens: string[], allowedLabels?: readonly L[]): NaiveBayesPrediction<L> {
    const labels: L[] = allowedLabels
      ? allowedLabels.filter((l) => this.classDocCounts.has(l))
      : Array.from(this.classDocCounts.keys());

    if (labels.length === 0) {
      throw new Error('NaiveBayes: model has no trained classes matching allowedLabels');
    }

    const allowedSet = allowedLabels ? new Set(labels) : undefined;
    const rawLogs: { label: L; logScore: number }[] = labels.map((label) => {
      let score = this.logPrior(label, allowedSet);
      for (const tok of tokens) {
        // Ignore completely out-of-vocabulary tokens for scoring stability (they add identical constant to every class)
        if (!this.vocab.has(tok)) continue;
        score += this.logLikelihood(tok, label);
      }
      return { label, logScore: score };
    });

    // Log-sum-exp softmax for numerical stability
    const maxLog = Math.max(...rawLogs.map((r) => r.logScore));
    const exps = rawLogs.map((r) => ({ label: r.label, e: Math.exp(r.logScore - maxLog) }));
    const sumExp = exps.reduce((a, b) => a + b.e, 0);

    const scores: ScoredLabel<L>[] = exps
      .map((r) => ({ label: r.label, prob: round4(r.e / sumExp) }))
      .sort((a, b) => b.prob - a.prob);

    return {
      label: scores[0].label,
      confidence: scores[0].prob,
      scores,
    };
  }

  /**
   * Explains why `label` was chosen over the runner-up class (or average of other classes).
   * Weight for each unique token t in input:
   *   weight(t) = log P(t | label) - log P(t | runnerUp)
   * Positive weight => token supported `label`; negative => token pulled toward runnerUp.
   */
  explain(tokens: string[], label: L, topK = 5, allowedLabels?: readonly L[]): TokenWeight[] {
    const pred = this.predict(tokens, allowedLabels);
    const runnerUp = pred.scores.find((s) => s.label !== label)?.label;
    if (!runnerUp) return [];

    const seen = new Set<string>();
    const weights: TokenWeight[] = [];
    for (const tok of tokens) {
      if (seen.has(tok) || !this.vocab.has(tok)) continue;
      seen.add(tok);
      const w = this.logLikelihood(tok, label) - this.logLikelihood(tok, runnerUp);
      if (Math.abs(w) < 0.01) continue;
      weights.push({ token: tok, weight: round4(w) });
    }

    // Sort by absolute impact, favoring positive evidence first
    weights.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));
    return weights.slice(0, topK);
  }

  toJSON(): SerializedNaiveBayes<L> {
    const classDocCounts = {} as Record<L, number>;
    const classTokenTotals = {} as Record<L, number>;
    const wordCounts = {} as Record<L, Record<string, number>>;
    for (const [k, v] of this.classDocCounts) classDocCounts[k] = v;
    for (const [k, v] of this.classTokenTotals) classTokenTotals[k] = v;
    for (const [k, m] of this.wordCounts) {
      const obj: Record<string, number> = {};
      for (const [w, c] of m) obj[w] = c;
      wordCounts[k] = obj;
    }
    return {
      alpha: this.alpha,
      totalDocs: this.totalDocs,
      vocab: Array.from(this.vocab),
      classDocCounts,
      classTokenTotals,
      wordCounts,
    };
  }

  static fromJSON<L extends string>(data: SerializedNaiveBayes<L>): NaiveBayes<L> {
    const nb = new NaiveBayes<L>(data.alpha);
    nb.totalDocs = data.totalDocs;
    nb.vocab = new Set(data.vocab);
    for (const [k, v] of Object.entries(data.classDocCounts) as [L, number][]) nb.classDocCounts.set(k, v);
    for (const [k, v] of Object.entries(data.classTokenTotals) as [L, number][]) nb.classTokenTotals.set(k, v);
    for (const [k, obj] of Object.entries(data.wordCounts) as [L, Record<string, number>][]) {
      const m = new Map<string, number>();
      for (const [w, c] of Object.entries(obj)) m.set(w, c);
      nb.wordCounts.set(k, m);
    }
    return nb;
  }
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}
