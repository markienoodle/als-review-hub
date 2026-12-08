import { db } from './db.js';

// ---- hashing (PBKDF2 when available; SHA-256 fallback for non-secure contexts such as http:// on a LAN)
const enc = new TextEncoder();
const toB64 = (u8) => btoa(String.fromCharCode(...u8));
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function sha256(bytes) {
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const h = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const l = bytes.length;
  const padded = new Uint8Array(((l + 9 + 63) >> 6) << 6);
  padded.set(bytes);
  padded[l] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 4, l * 8, false);
  dv.setUint32(padded.length - 8, Math.floor((l * 8) / 4294967296), false);
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < padded.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  h.forEach((x, i) => odv.setUint32(i * 4, x >>> 0, false));
  return out;
}

export async function hashPassword(password, saltB64) {
  const salt = fromB64(saltB64);
  if (globalThis.crypto?.subtle) {
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
    return `pbkdf2:${toB64(new Uint8Array(bits))}`;
  }
  let cur = new Uint8Array([...salt, ...enc.encode(password)]);
  for (let i = 0; i < 2000; i++) cur = sha256(new Uint8Array([...cur, ...salt]));
  return `sha:${toB64(cur)}`;
}

function newSalt() {
  const s = new Uint8Array(16);
  (globalThis.crypto || {}).getRandomValues ? crypto.getRandomValues(s) : s.forEach((_, i) => (s[i] = Math.floor(Math.random() * 256)));
  return toB64(s);
}

const normUser = (u) => u.trim().toLowerCase();

export async function userCount() {
  return db.users.count();
}

export async function registerUser({ username, password, displayName, role = 'student', profile = {} }) {
  const uname = normUser(username || '');
  if (!/^[a-z0-9._-]{3,24}$/.test(uname)) throw new Error('Username must be 3–24 letters, numbers, dot, dash or underscore.');
  if ((password || '').length < 4) throw new Error('Password must be at least 4 characters.');
  if (await db.users.where('username').equals(uname).first()) throw new Error('That username is already taken.');
  const salt = newSalt();
  const passwordHash = await hashPassword(password, salt);
  const id = await db.users.add({
    username: uname, displayName: (displayName || '').trim() || uname, role, salt, passwordHash,
    createdAt: Date.now(), lastLogin: Date.now(), ...profile,
  });
  return db.users.get(id);
}

export async function loginUser(username, password) {
  const u = await db.users.where('username').equals(normUser(username || '')).first();
  if (!u) throw new Error('Wrong username or password.');
  const h = await hashPassword(password || '', u.salt);
  if (h !== u.passwordHash) throw new Error('Wrong username or password.');
  await db.users.update(u.id, { lastLogin: Date.now() });
  return u;
}

export async function resetPassword(userId, newPassword) {
  if ((newPassword || '').length < 4) throw new Error('Password must be at least 4 characters.');
  const salt = newSalt();
  await db.users.update(userId, { salt, passwordHash: await hashPassword(newPassword, salt) });
}

// ---- session (stay signed in on this device)
const KEY = 'als-hub-session';
export const getSessionId = () => {
  try { return JSON.parse(localStorage.getItem(KEY))?.userId ?? null; } catch { return null; }
};
export const setSession = (userId) => localStorage.setItem(KEY, JSON.stringify({ userId }));
export const clearSession = () => localStorage.removeItem(KEY);
