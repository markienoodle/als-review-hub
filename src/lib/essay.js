// Essay (summary) support: student guidelines, an automatic score estimate, and a draft
// model summary generator for the module uploader.

export const SUMMARY_GUIDELINES = [
  { icon: '👀', title: 'Read first', text: 'Read the whole passage once. Then read it again and underline the most important ideas.' },
  { icon: '🎯', title: 'Find the main idea', text: 'Ask: "Who or what is this about, and what is the big point?" Start your summary with that idea.' },
  { icon: '🔑', title: 'Keep only key details', text: 'Choose 2–4 important facts that support the main idea. Leave out small details, examples and dates that are not needed.' },
  { icon: '✍️', title: 'Use your own words', text: 'Do not copy sentences from the passage. Say the ideas in your own simple words.' },
  { icon: '📏', title: 'Keep it short', text: 'A good summary is about one quarter of the original: usually 3–5 sentences.' },
  { icon: '🔗', title: 'Keep the order', text: 'Tell the ideas in the same order as the passage. Use linking words: first, then, later, finally.' },
  { icon: '🚫', title: 'No opinions', text: 'Write only what the passage says. Do not add your own opinion.' },
  { icon: '✅', title: 'Check', text: 'Read your summary. Does it answer who, what, when/where and why? Fix spelling and punctuation.' },
];

const STOP = new Set(('the a an and or but if then of to in on at for from by with about as is are was were be been being it its this that these those he she they them his her their we you i our your not no yes do does did have has had will would can could should may might also than so such very more most much many some any all each other into out up down over under again further once here there when where why how which who whom whose what while during before after between because until against both few own same too just only s t').split(' '));

const words = (s) => (s.toLowerCase().match(/[a-z0-9’']+/g) || []).map((w) => w.replace(/[’']/g, ''));

export function stem(w) {
  return w
    .replace(/(ies)$/, 'y')
    .replace(/(ing|edly|ed|ly|es|s)$/, '')
    .replace(/(.)\1$/, '$1');
}

const contentStems = (s) => [...new Set(words(s).filter((w) => w.length > 3 && !STOP.has(w)).map(stem).filter((w) => w.length > 2))];

const ngrams = (arr, n) => {
  const out = [];
  for (let i = 0; i + n <= arr.length; i++) out.push(arr.slice(i, i + n).join(' '));
  return out;
};

export const wordCount = (s) => words(s).length;

/**
 * Estimates a score for a student's summary by comparing it with the model summary and the passage.
 * It is an estimate for instant feedback.
 *  - Key ideas (60%): share of the model summary's key words found in the student's text
 *  - Length (20%): close to the model summary's length
 *  - Own words (20%): penalises copying 5-word runs straight from the passage
 */
export function gradeEssay(student, model, passage, maxPoints = 5) {
  const sw = wordCount(student);
  if (sw < 5) {
    return { score: 0, max: maxPoints, breakdown: { ideas: 0, length: 0, ownWords: 0 }, missing: [], tips: ['Your answer is too short. Write at least 2–3 sentences.'], words: sw };
  }
  const modelStems = contentStems(model);
  const studentStems = new Set(contentStems(student));
  const hit = modelStems.filter((m) => studentStems.has(m));
  const coverage = modelStems.length ? hit.length / modelStems.length : 0;
  const ideas = Math.min(1, coverage / 0.5);

  const mw = wordCount(model) || 1;
  const ratio = sw / mw;
  let length;
  if (ratio >= 0.6 && ratio <= 1.6) length = 1;
  else if (ratio < 0.6) length = Math.max(0, (ratio - 0.2) / 0.4);
  else length = Math.max(0, 1 - (ratio - 1.6) / 1.4);

  const sGrams = ngrams(words(student), 5);
  const pGrams = new Set(ngrams(words(passage || ''), 5));
  const copied = sGrams.length ? sGrams.filter((g) => pGrams.has(g)).length / sGrams.length : 0;
  const ownWords = copied <= 0.2 ? 1 : Math.max(0, 1 - (copied - 0.2) / 0.6);

  const raw = (ideas * 0.6 + length * 0.2 + ownWords * 0.2) * maxPoints;
  const score = Math.round(raw * 2) / 2;

  const missing = modelStems.filter((m) => !studentStems.has(m)).slice(0, 6);
  const tips = [];
  if (ideas < 0.7) tips.push('Add more of the key ideas. Compare with the model summary below.');
  if (ratio < 0.6) tips.push('Your summary is shorter than a good summary. Add the main supporting details.');
  if (ratio > 1.6) tips.push('Your summary is too long. Keep only the most important ideas.');
  if (copied > 0.2) tips.push('Many phrases are copied from the passage. Rewrite them in your own words.');
  if (!tips.length) tips.push('Great job! Your summary covers the key ideas in a good length.');
  return { score: Math.min(maxPoints, score), max: maxPoints, breakdown: { ideas, length, ownWords }, missing, tips, words: sw };
}

/** Extractive draft summary for the uploader (top sentences by key-word frequency, in original order). */
export function draftSummary(passage, nSentences = 3) {
  const sentences = (passage.replace(/\n+/g, ' ').match(/[^.!?]+[.!?]+(?:["”’)]*)/g) || [passage]).map((s) => s.trim()).filter((s) => s.length > 20);
  if (sentences.length <= nSentences) return sentences.join(' ');
  const freq = {};
  for (const w of words(passage)) if (w.length > 3 && !STOP.has(w)) freq[stem(w)] = (freq[stem(w)] || 0) + 1;
  const scored = sentences.map((s, i) => {
    const ws = words(s).filter((w) => w.length > 3 && !STOP.has(w));
    const base = ws.reduce((t, w) => t + (freq[stem(w)] || 0), 0) / Math.max(6, ws.length);
    const pos = i === 0 ? 1.3 : i === sentences.length - 1 ? 1.1 : 1;
    return { i, s, score: base * pos };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, nSentences).sort((a, b) => a.i - b.i).map((x) => x.s).join(' ');
}

export const DEFAULT_ESSAY_PROMPT = 'Write a summary of the passage in 3–5 sentences, using your own words.';
