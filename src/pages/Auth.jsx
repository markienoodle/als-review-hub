import React, { useState } from 'react';
import { registerUser, loginUser, setSession, userCount } from '../lib/auth.js';
import { importAll } from '../lib/db.js';
import { parseBackup } from '../lib/fileSync.js';
import { useLiveQuery } from 'dexie-react-hooks';

export default function Auth({ onLogin }) {
  const count = useLiveQuery(() => userCount(), [], undefined);
  const [mode, setMode] = useState('login');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({
    username: '', password: '', displayName: '', age: '', consent: false, assent: false, guardian: false,
    prior: 'none', ses: 'low', device: 'phone', bullied: 'prefer-not',
  });
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  if (count === undefined) return null;
  const firstRun = count === 0;
  const eff = firstRun ? 'register' : mode; // the very first account is always created, never logged into
  const minor = f.age !== '' && Number(f.age) < 18;

  async function submit(e) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (eff === 'login') {
        const u = await loginUser(f.username, f.password);
        setSession(u.id);
        onLogin(u);
      } else if (firstRun) {
        const u = await registerUser({ username: f.username, password: f.password, displayName: f.displayName, role: 'admin' });
        setSession(u.id);
        onLogin(u);
      } else {
        if (!f.consent) throw new Error('Please tick the box to agree to take part.');
        if (minor && (!f.assent || !f.guardian)) throw new Error('Learners under 18 need their own agreement and a parent/guardian’s consent.');
        const u = await registerUser({
          username: f.username, password: f.password, displayName: f.displayName, role: 'student',
          profile: { age: f.age ? Number(f.age) : null, minor, prior: f.prior, ses: f.ses, device: f.device, bullied: f.bullied, consent: true },
        });
        setSession(u.id);
        onLogin(u);
      }
    } catch (x) {
      setErr(x.message);
    } finally {
      setBusy(false);
    }
  }

  async function loadFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    if (!confirm('Load this data file? It replaces the accounts and progress stored in this browser.')) return;
    try {
      await importAll(parseBackup(await file.text()));
      setErr('');
      setMode('login');
      alert('Data file loaded. You can now log in.');
    } catch {
      setErr('That file could not be read. Choose the .json file saved by the Hub.');
    }
    e.target.value = '';
  }

  return (
    <div className="auth">
      <div className="brand">
        <span className="logo"><span className="mark">🎓</span></span>
        <h1 style={{ marginTop: '.6rem' }}>Empowering ALS Review Hub</h1>
        <p className="muted">Free, safe, self-paced review for English, Math, Science and Filipino.</p>
      </div>

      <div className="card">
        {firstRun ? (
          <>
            <h2>Welcome! Set up the uploader account</h2>
            <p className="muted">This device has no accounts yet. The first account belongs to the person who uploads the modules (tests and readings). Students then create their own accounts.</p>
          </>
        ) : (
          <div className="seg" role="tablist">
            <button type="button" className={mode === 'login' ? 'on' : ''} onClick={() => setMode('login')}>Log in</button>
            <button type="button" className={mode === 'register' ? 'on' : ''} onClick={() => setMode('register')}>New student</button>
          </div>
        )}

        <form onSubmit={submit}>
          {(eff === 'register') && (
            <>
              <label htmlFor="dn">Your name or nickname <span className="field-hint">(you can use a nickname)</span></label>
              <input id="dn" value={f.displayName} onChange={(e) => set('displayName', e.target.value)} autoComplete="nickname" />
            </>
          )}
          <label htmlFor="un">Username</label>
          <input id="un" value={f.username} onChange={(e) => set('username', e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="username" required />
          <label htmlFor="pw">Password</label>
          <input id="pw" type="password" value={f.password} onChange={(e) => set('password', e.target.value)} autoComplete={eff === 'login' ? 'current-password' : 'new-password'} required />

          {eff === 'register' && !firstRun && (
            <details style={{ marginTop: '.8rem' }}>
              <summary style={{ cursor: 'pointer', fontWeight: 700 }}>About you (optional, for the study)</summary>
              <div className="grid cols-2">
                <div><label htmlFor="age">Age</label><input id="age" type="number" min="5" max="99" value={f.age} onChange={(e) => set('age', e.target.value)} /></div>
                <div><label htmlFor="dev">Main device</label>
                  <select id="dev" value={f.device} onChange={(e) => set('device', e.target.value)}>
                    <option value="phone">Smartphone</option><option value="tablet">Tablet</option><option value="laptop">Laptop</option><option value="desktop">Shared / desktop computer</option>
                  </select></div>
                <div><label htmlFor="prior">Schooling so far</label>
                  <select id="prior" value={f.prior} onChange={(e) => set('prior', e.target.value)}>
                    <option value="none">No formal schooling</option><option value="elem-partial">Some elementary</option><option value="elem">Finished elementary</option><option value="jhs-partial">Some high school</option><option value="retaker">Took the A&amp;E before</option>
                  </select></div>
                <div><label htmlFor="ses">Household situation</label>
                  <select id="ses" value={f.ses} onChange={(e) => set('ses', e.target.value)}>
                    <option value="low">Hard to meet daily needs</option><option value="lower-mid">Just enough</option><option value="mid">Comfortable</option>
                  </select></div>
                <div><label htmlFor="bul">Did bullying affect your schooling?</label>
                  <select id="bul" value={f.bullied} onChange={(e) => set('bullied', e.target.value)}>
                    <option value="prefer-not">Prefer not to say</option><option value="yes">Yes</option><option value="no">No</option>
                  </select></div>
              </div>
            </details>
          )}

          {eff === 'register' && !firstRun && (
            <div style={{ marginTop: '.8rem' }}>
              <div className="callout"><strong>Privacy.</strong> Taking part is voluntary. You can stop any time. Your data stays on this device (and the file you choose to save). Reports never show your name.</div>
              <label className="check"><input type="checkbox" checked={f.consent} onChange={(e) => set('consent', e.target.checked)} /> I understand and agree to take part.</label>
              {minor && (
                <>
                  <label className="check"><input type="checkbox" checked={f.assent} onChange={(e) => set('assent', e.target.checked)} /> Student assent: I agree to take part.</label>
                  <label className="check"><input type="checkbox" checked={f.guardian} onChange={(e) => set('guardian', e.target.checked)} /> My parent / guardian has given consent.</label>
                </>
              )}
            </div>
          )}

          {err && <div className="callout bad" role="alert" style={{ marginTop: '.8rem' }}>{err}</div>}
          <button className="btn block" style={{ marginTop: '1rem' }} disabled={busy}>
            {eff === 'login' ? 'Log in' : firstRun ? 'Create uploader account' : 'Create my account'}
          </button>
        </form>
      </div>

      <div className="card flat">
        <h3>Already have a saved data file?</h3>
        <p className="muted">Load the .json file saved by the Hub to restore accounts and progress on this device.</p>
        <input type="file" accept="application/json,.json" onChange={loadFile} />
      </div>
    </div>
  );
}
