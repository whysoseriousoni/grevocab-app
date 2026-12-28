// Pictures and dictionary entries from the internet, saved on the device after the first look-up.
import { CapacitorHttp } from '@capacitor/core';
import cfg from './config.js';
import { native, S } from './store.js';

const DB = cfg.storageKey + '-cache', LIMIT = 150 * 1024 * 1024;
let dbp;
const db = () => (dbp ||= new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('items', { keyPath: 'key' });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => { const t = d.transaction('items', mode), q = fn(t.objectStore('items')); t.oncomplete = () => res(q?.result); t.onerror = t.onabort = () => rej(t.error); });
}
const get = key => tx('readonly', s => s.get(key)).catch(() => null);
const put = o => tx('readwrite', s => s.put({ ...o, at: Date.now() })).catch(() => {});
export const clearCache = () => tx('readwrite', s => s.clear());
export async function cacheInfo() {
  const all = (await tx('readonly', s => s.getAll()).catch(() => [])) || [];
  return { pics: all.filter(i => i.blob).length, bytes: all.reduce((n, i) => n + (i.blob?.size || 200), 0), all };
}
async function trim() {
  const { bytes, all } = await cacheInfo(); let over = bytes - LIMIT;
  for (const i of all.filter(x => x.blob).sort((a, b) => a.at - b.at)) { if (over <= 0) break; over -= i.blob.size; await tx('readwrite', s => s.delete(i.key)); }
}
const plain = html => { const d = new DOMParser().parseFromString(html || '', 'text/html'); return d.body.textContent.replace(/\s+/g, ' ').trim(); };
const WEEK = 7 * 864e5;

/** What to search for: the word itself in English, or the English meaning for German words. */
function term(w) { return cfg.lang.startsWith('de') ? w.m.replace(/\(.*?\)/g, '').replace(/^to /, '').split(/[,;]/)[0].trim() : w.w; }

async function commons(w, skip) {
  const t = term(w);
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: 6, gsrlimit: 8,
    gsrsearch: `intitle:"${t}" filetype:bitmap`, prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiurlwidth: 640,
    iiextmetadatafilter: 'Artist|LicenseShortName' }).forEach(([k, v]) => u.searchParams.set(k, v));
  const j = await (await fetch(u)).json();
  const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index)
    .filter(p => /jpeg|png|webp/.test(p.imageinfo?.[0]?.mime || '') && p.imageinfo[0].thumburl);
  if (!pages.length) return null;
  const p = pages[skip % pages.length], i = p.imageinfo[0], meta = i.extmetadata || {};
  const r = await fetch(i.thumburl); if (!r.ok) return null;
  return { blob: await r.blob(), n: pages.length, link: i.descriptionurl,
    credit: [plain(meta.Artist?.value).slice(0, 60), meta.LicenseShortName?.value, 'Wikimedia Commons'].filter(Boolean).join(', ') };
}
async function original(w) {
  if (!w.img?.length) return null;
  if (!native) return { url: w.img[0], credit: 'wordinfo.info', link: 'https://www.wordinfo.info' };   // shown directly; the site does not allow a web page to save it
  for (const src of w.img) {
    try {
      const r = await CapacitorHttp.get({ url: src.replace('https://', 'http://'), responseType: 'blob' });
      const type = Object.entries(r.headers || {}).find(([k]) => k.toLowerCase() === 'content-type')?.[1] || 'image/jpeg';
      if (r.status !== 200 || !type.startsWith('image/')) continue;
      const bytes = Uint8Array.from(atob(r.data), c => c.charCodeAt(0));
      return { blob: new Blob([bytes], { type }), credit: 'wordinfo.info', link: 'http://www.wordinfo.info' };
    } catch { /* try the next one */ }
  }
  return null;
}
/** Picture for a word: saved copy first, then an openly licensed one, then the original link. */
export async function picture(w, { next = false } = {}) {
  const key = 'pic:' + w.id, hit = await get(key);
  if (hit && !next && (hit.blob || hit.url || hit.hidden || Date.now() - hit.at < WEEK)) return hit;
  if (!navigator.onLine) return hit || null;
  const skip = next ? (hit?.skip || 0) + 1 : 0;
  let r = null, failed = false;
  try { r = await commons(w, skip); } catch { failed = true; }
  if (!r) r = await original(w);
  if (!r && failed) return hit || null;                 // a network problem is not "no picture"
  const o = { key, skip, ...(r || { none: true }) };
  await put(o); return o;
}
export const hidePicture = w => put({ key: 'pic:' + w.id, hidden: true });

/** Phonetic spelling and an extra example for English words, from the free Wiktionary-based API. */
export async function dictionary(w) {
  if (!cfg.dictionary || w.w.includes(' ')) return null;
  const key = 'dict:' + w.w, hit = await get(key);
  if (hit && (hit.ipa || Date.now() - hit.at < WEEK)) return hit;
  if (!navigator.onLine) return hit || null;
  try {
    const r = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(w.w));
    if (r.status === 404) { const o = { key, ipa: '' }; await put(o); return o; }
    if (!r.ok) return hit || null;
    const e = (await r.json())[0];
    const o = { key, ipa: e.phonetic || e.phonetics?.find(p => p.text)?.text || '', ants: [...new Set((e.meanings || []).flatMap(m => m.antonyms || []))].slice(0, 6) };
    await put(o); return o;
  } catch { return hit || null; }
}
/** Save pictures for a group so that it works offline. Slow on purpose, to be polite to free servers. */
export async function prefetch(list, onStep) {
  let n = 0;
  for (const w of list) {
    if (!S.pics || !navigator.onLine) break;
    if (!(await get('pic:' + w.id))) { await picture(w); await new Promise(r => setTimeout(r, 350)); }
    await dictionary(w); onStep?.(++n, list.length);
  }
  await trim(); return n;
}
