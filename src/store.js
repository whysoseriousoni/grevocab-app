// Progress lives in localStorage. In the installed app it is mirrored to native
// Preferences, because iOS may clear web storage when the phone is short of space.
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import cfg from './config.js';

export const native = Capacitor.isNativePlatform();
const KEY = cfg.storageKey;
const fresh = () => ({
  v: 1, perDay: 30, start: today(), last: '', days: [], st: {}, miss: {}, log: {},
  streak: { cur: 0, best: 0, last: '' }, tracks: cfg.tracks.map(t => t.id),
  remind: { on: false, time: '20:00' }, rate: 1, theme: 'auto', pics: true,
});
export let S = fresh();
export const words = [];
export const byId = new Map();
export const byWord = new Map();

export function today(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const dayBefore = () => { const d = new Date(); d.setDate(d.getDate() - 1); return today(d); };

export async function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (!raw && native) raw = (await Preferences.get({ key: KEY })).value;
  if (raw) { try { S = { ...fresh(), ...JSON.parse(raw) }; } catch { /* unreadable, start fresh */ } }
  const list = await (await fetch('./data/words.json')).json();
  for (const w of list) { words.push(w); byId.set(w.id, w); if (!byWord.has(w.w)) byWord.set(w.w, w); }
}
let timer;
export function save() {
  clearTimeout(timer);
  const raw = JSON.stringify(S);
  try { localStorage.setItem(KEY, raw); } catch { /* full or blocked */ }
  timer = setTimeout(() => { if (native) Preferences.set({ key: KEY, value: raw }); }, 400);
}

// ---- the daily pile -------------------------------------------------------
let plan = null, planKey = '';
function queue() {
  const key = S.tracks.join();
  if (plan && planKey === key) return plan;
  const groups = S.tracks.map(t => words.filter(w => w.t === t));
  // mix: spread every list evenly over the whole plan. Otherwise: one level after another.
  plan = cfg.mix
    ? groups.flatMap(g => g.map((w, i) => [(i + 0.5) / g.length, w])).sort((a, b) => a[0] - b[0]).map(x => x[1])
    : groups.flat();
  planKey = key;
  return plan;
}
export const unlocked = () => S.days.flat().filter(id => byId.has(id));
export function remaining() { const have = new Set(S.days.flat()); return queue().filter(w => !have.has(w.id)); }
export function addBatch() {
  const next = remaining().slice(0, S.perDay).map(w => w.id);
  if (!next.length) return false;
  S.days.push(next); S.last = today(); save();
  return true;
}
/** One new group per calendar day on which the app is opened. Missed days do not pile up. */
export const rollDay = () => (S.last !== today() ? addBatch() : false);

export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const shuffleDay = i => { shuffle(S.days[i]); save(); };
export const isKnown = id => S.st[id] === 1;
export function setKnown(id, yes) { if (yes) S.st[id] = 1; else S.st[id] = 2; save(); }

// ---- answers, mistakes, streak -------------------------------------------
export const GOAL = 10;
export function answer(id, ok, kind) {
  const m = S.miss[id];
  if (!ok) S.miss[id] = { n: (m?.n || 0) + 1, ok: 0, k: kind };
  else if (m && ++m.ok >= 2) delete S.miss[id];      // two right answers clear a mistake
  const t = today();
  S.log[t] = (S.log[t] || 0) + 1;
  if (S.log[t] === GOAL && S.streak.last !== t) {
    S.streak.cur = S.streak.last === dayBefore() ? S.streak.cur + 1 : 1;
    S.streak.best = Math.max(S.streak.best, S.streak.cur);
    S.streak.last = t;
  }
  save();
}
export const streakNow = () => ([today(), dayBefore()].includes(S.streak.last) ? S.streak.cur : 0);

export function importState(txt) {
  const o = JSON.parse(txt);
  if (!o || !Array.isArray(o.days) || typeof o.st !== 'object') throw new Error('not a backup');
  S = { ...fresh(), ...o, tracks: (o.tracks || []).filter(t => cfg.tracks.some(c => c.id === t)) };
  if (!S.tracks.length) S.tracks = cfg.tracks.map(t => t.id);
  save();
}
export function reset() { S = fresh(); save(); }
