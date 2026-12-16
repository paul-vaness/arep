/**
 * Generic Mamdani fuzzy inference engine, written from scratch.
 *
 * Pipeline:
 *   1. Fuzzification   – crisp input  -> degree of membership in each fuzzy set (0..1)
 *   2. Rule evaluation – IF A AND B THEN C ; AND = min(), OR = max()  -> firing strength
 *   3. Implication     – each rule's output set is "clipped" at its firing strength (min)
 *   4. Aggregation     – all clipped output sets are combined with max()
 *   5. Defuzzification – centroid (centre of gravity) of the aggregated shape -> crisp output
 */

export type MF =
  | { type: 'tri'; a: number; b: number; c: number } // triangle: feet a,c – peak b
  | { type: 'trap'; a: number; b: number; c: number; d: number }; // trapezoid: feet a,d – shoulders b,c

export interface FuzzySet {
  name: string;
  mf: MF;
}

export interface FuzzyVariable {
  name: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  sets: FuzzySet[];
}

export interface Clause {
  variable: string;
  set: string;
}

export interface Rule {
  id: number;
  if: Clause[];
  op: 'AND' | 'OR';
  then: string; // output set name
  text: string; // human readable
}

/** Membership degree of x in a membership function. */
export function membership(mf: MF, x: number): number {
  if (mf.type === 'tri') {
    const { a, b, c } = mf;
    if (x === b) return 1;
    if (x <= a || x >= c) return 0;
    return x < b ? (x - a) / (b - a) : (c - x) / (c - b);
  }
  const { a, b, c, d } = mf;
  if (x >= b && x <= c) return 1;
  if (x <= a || x >= d) return 0;
  return x < b ? (x - a) / (b - a) : (d - x) / (d - c);
}

/** Step 1: fuzzify a crisp value against every set of a variable. */
export function fuzzify(v: FuzzyVariable, x: number): Record<string, number> {
  const clamped = Math.min(v.max, Math.max(v.min, x));
  const out: Record<string, number> = {};
  for (const s of v.sets) out[s.name] = round(membership(s.mf, clamped));
  return out;
}

export interface RuleFiring {
  rule: Rule;
  strength: number;
  clauseDegrees: number[];
}

export interface InferenceResult {
  inputs: Record<string, number>;
  fuzzified: Record<string, Record<string, number>>;
  firings: RuleFiring[];
  /** Aggregated output membership curve, sampled across the output universe. */
  curve: { x: number; y: number }[];
  /** Strength with which each output set is activated (max over rules). */
  outputActivation: Record<string, number>;
  crisp: number;
  label: string;
}

export function infer(
  inputVars: FuzzyVariable[],
  outputVar: FuzzyVariable,
  rules: Rule[],
  inputs: Record<string, number>,
  step = 1,
): InferenceResult {
  // 1. Fuzzification
  const fuzzified: Record<string, Record<string, number>> = {};
  for (const v of inputVars) fuzzified[v.name] = fuzzify(v, inputs[v.name]);

  // 2. Rule evaluation (AND = min, OR = max)
  const firings: RuleFiring[] = rules.map((rule) => {
    const clauseDegrees = rule.if.map((c) => fuzzified[c.variable]?.[c.set] ?? 0);
    const strength = rule.op === 'AND' ? Math.min(...clauseDegrees) : Math.max(...clauseDegrees);
    return { rule, strength: round(strength), clauseDegrees };
  });

  // Activation level of each output set = strongest rule that points to it
  const outputActivation: Record<string, number> = {};
  for (const s of outputVar.sets) outputActivation[s.name] = 0;
  for (const f of firings) outputActivation[f.rule.then] = Math.max(outputActivation[f.rule.then], f.strength);

  // 3 + 4. Implication (clip with min) and aggregation (max)
  const curve: { x: number; y: number }[] = [];
  let num = 0;
  let den = 0;
  for (let x = outputVar.min; x <= outputVar.max; x += step) {
    let y = 0;
    for (const s of outputVar.sets) {
      const clipped = Math.min(outputActivation[s.name], membership(s.mf, x));
      y = Math.max(y, clipped);
    }
    curve.push({ x, y: round(y) });
    // 5. Centroid: sum(x * mu(x)) / sum(mu(x))
    num += x * y;
    den += y;
  }
  const crisp = den === 0 ? (outputVar.min + outputVar.max) / 2 : num / den;

  // Linguistic label = output set with the highest membership at the crisp value
  let label = outputVar.sets[0].name;
  let best = -1;
  for (const s of outputVar.sets) {
    const m = membership(s.mf, crisp);
    if (m > best) {
      best = m;
      label = s.name;
    }
  }

  return { inputs, fuzzified, firings, curve, outputActivation, crisp: round(crisp, 1), label };
}

function round(n: number, d = 3) {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}
