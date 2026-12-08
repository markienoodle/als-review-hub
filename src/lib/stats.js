// Statistical tools named in Chapter 3 (Statistics Tools):
// Slovin's Formula, Cronbach's Alpha, Paired Samples T-test, Efficiency.

export const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);

export function variance(a) {
  if (a.length < 2) return NaN;
  const m = mean(a);
  return a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1);
}

export const sd = (a) => Math.sqrt(variance(a));

/** Slovin's formula: n = N / (1 + N e^2). Default 5% margin of error (95% confidence). */
export function slovin(N, e = 0.05) {
  if (!N || N < 1) return 0;
  return Math.ceil(N / (1 + N * e * e));
}

/**
 * Cronbach's alpha. `matrix` is an array of respondents, each an array of item scores.
 * alpha = k/(k-1) * (1 - sum(item variances) / variance(total scores))
 */
export function cronbachAlpha(matrix) {
  const n = matrix.length;
  if (n < 2) return NaN;
  const k = matrix[0].length;
  if (k < 2) return NaN;
  let sumItemVar = 0;
  for (let j = 0; j < k; j++) sumItemVar += variance(matrix.map((r) => r[j]));
  const totalVar = variance(matrix.map((r) => r.reduce((s, x) => s + x, 0)));
  if (!totalVar) return NaN;
  return (k / (k - 1)) * (1 - sumItemVar / totalVar);
}

export function interpretAlpha(a) {
  if (Number.isNaN(a)) return 'Not enough data';
  if (a >= 0.9) return 'Excellent';
  if (a >= 0.8) return 'Good';
  if (a >= 0.7) return 'Acceptable';
  if (a >= 0.6) return 'Questionable';
  if (a >= 0.5) return 'Poor';
  return 'Unacceptable';
}

// ---- Student t distribution (two-tailed p-value) via regularized incomplete beta ----
function logGamma(x) {
  const c = [
    76.18009172947146, -86.50532032941677, 24.01409824083091,
    -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5,
  ];
  let y = x;
  let tmp = x + 5.5;
  tmp -= (x + 0.5) * Math.log(tmp);
  let ser = 1.000000000190015;
  for (let j = 0; j < 6; j++) ser += c[j] / ++y;
  return -tmp + Math.log((2.5066282746310005 * ser) / x);
}

function betacf(a, b, x) {
  const MAXIT = 300;
  const EPS = 3e-12;
  const FPMIN = 1e-300;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

function regIncBeta(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) return (bt * betacf(a, b, x)) / a;
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

export function tTwoTailedP(t, df) {
  if (!Number.isFinite(t) || df < 1) return NaN;
  const x = df / (df + t * t);
  return regIncBeta(x, df / 2, 0.5);
}

/** Paired samples t-test. pre/post are equal-length arrays. */
export function pairedTTest(pre, post) {
  const n = Math.min(pre.length, post.length);
  if (n < 2) return null;
  const diffs = [];
  for (let i = 0; i < n; i++) diffs.push(post[i] - pre[i]);
  const md = mean(diffs);
  const sdd = sd(diffs);
  const se = sdd / Math.sqrt(n);
  const df = n - 1;
  let t;
  if (se === 0) t = md === 0 ? 0 : md > 0 ? Infinity : -Infinity;
  else t = md / se;
  const p = se === 0 ? (md === 0 ? 1 : 0) : tTwoTailedP(t, df);
  const cohensD = sdd === 0 ? (md === 0 ? 0 : Infinity) : md / sdd;
  return {
    n,
    df,
    meanPre: mean(pre.slice(0, n)),
    meanPost: mean(post.slice(0, n)),
    sdPre: sd(pre.slice(0, n)),
    sdPost: sd(post.slice(0, n)),
    meanDiff: md,
    sdDiff: sdd,
    t,
    p,
    cohensD,
    significant: p < 0.05,
  };
}

/** Efficiency = change in quantified proficiency / change in time (Chapter 3, Experimental Design). */
export function efficiency(pre, post, days, unit = 'week') {
  const gain = post - pre;
  if (!days || days <= 0) return NaN;
  const per = unit === 'week' ? days / 7 : days;
  return gain / per;
}

/** Pearson correlation, used to relate features/usage to efficiency. */
export function pearson(x, y) {
  const n = Math.min(x.length, y.length);
  if (n < 3) return NaN;
  const mx = mean(x.slice(0, n));
  const my = mean(y.slice(0, n));
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    num += (x[i] - mx) * (y[i] - my);
    dx += (x[i] - mx) ** 2;
    dy += (y[i] - my) ** 2;
  }
  const den = Math.sqrt(dx * dy);
  return den === 0 ? NaN : num / den;
}

/** Likert verbal interpretation on a 1-5 scale. */
export function likertLabel(m) {
  if (Number.isNaN(m)) return '—';
  if (m >= 4.21) return 'Strongly Agree';
  if (m >= 3.41) return 'Agree';
  if (m >= 2.61) return 'Neutral';
  if (m >= 1.81) return 'Disagree';
  return 'Strongly Disagree';
}

export const fmt = (x, d = 2) =>
  x === undefined || x === null || Number.isNaN(x)
    ? '—'
    : !Number.isFinite(x)
    ? x > 0
      ? '∞'
      : '-∞'
    : x.toFixed(d);

export const fmtP = (p) => (Number.isNaN(p) ? '—' : p < 0.001 ? '< .001' : p.toFixed(3));
