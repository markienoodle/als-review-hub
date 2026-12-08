import React, { useState } from 'react';
import { db } from '../lib/db.js';
import { SURVEY_ITEMS, THEMES } from '../lib/content.js';

const SCALE = [
  [5, 'Strongly Agree'],
  [4, 'Agree'],
  [3, 'Neutral'],
  [2, 'Disagree'],
  [1, 'Strongly Disagree'],
];

export default function Survey({ learnerId }) {
  const [ans, setAns] = useState({});
  const [comment, setComment] = useState('');
  const [theme, setTheme] = useState(THEMES[0]);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState('');
  const parts = [...new Set(SURVEY_ITEMS.map((i) => i.part))];

  async function submit(e) {
    e.preventDefault();
    if (Object.keys(ans).length < SURVEY_ITEMS.length) return setErr('Please answer every statement.');
    await db.surveys.add({ learnerId, answers: ans, at: Date.now() });
    if (comment.trim()) await db.qualitative.add({ learnerId, theme, text: comment.trim(), source: 'open-ended', at: Date.now() });
    setSaved(true);
  }

  if (saved) {
    return (
      <div className="card">
        <h1>Thank you!</h1>
        <p>Your feedback was saved on this device. It helps improve the Review Hub.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit}>
      <div className="card">
        <h1>💬 Feedback survey</h1>
        <p className="muted">Answer after you have used the Hub for a while. There are no right or wrong answers.</p>
      </div>
      {parts.map((p) => (
        <div className="card" key={p}>
          <h2>{p}</h2>
          {SURVEY_ITEMS.filter((i) => i.part === p).map((i) => (
            <fieldset key={i.id} style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
              <legend><strong>{i.text}</strong></legend>
              <div className="likert">
                {SCALE.map(([v, l]) => (
                  <label key={v} className={ans[i.id] === v ? 'on' : ''}>
                    <input type="radio" name={i.id} value={v} checked={ans[i.id] === v} onChange={() => setAns((a) => ({ ...a, [i.id]: v }))} />
                    {v}<span className="muted" style={{ fontSize: '.7rem' }}>{l}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      ))}
      <div className="card">
        <h2>Anything else you want to tell us? (optional)</h2>
        <label htmlFor="theme">About</label>
        <select id="theme" value={theme} onChange={(e) => setTheme(e.target.value)}>
          {THEMES.map((t) => <option key={t}>{t}</option>)}
        </select>
        <label htmlFor="cm">Your comment</label>
        <textarea id="cm" rows="3" value={comment} onChange={(e) => setComment(e.target.value)} />
      </div>
      {err && <p style={{ color: 'var(--bad)' }}>{err}</p>}
      <button className="btn" type="submit">Submit feedback</button>
    </form>
  );
}
