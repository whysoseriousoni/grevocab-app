import '@fontsource-variable/bricolage-grotesque';
import './style.css';
import cfg from './config.js';
import * as D from './store.js';
import { speak } from './speech.js';
import { picture, hidePicture, dictionary, prefetch, cacheInfo, clearCache } from './media.js';
import { applyReminder, calendarFile } from './remind.js';
import { startSession } from './session.js';
import { mountain } from './mountain.js';
import { h, $, icon, toast, esc } from './ui.js';

const view = $('#view'), tabs = $('#tabs'), sheet = $('#sheet');
const TABS = [['today', 'Today', 'sun'], ['pile', 'Pile', 'peak'], ['practice', 'Practise', 'cards'], ...(cfg.lessons ? [['learn', 'Basics', 'book']] : []), ['settings', 'Settings', 'gear']];
let lessons = null, pileFilter = 'all', openDays = new Set();
const P = { mode: 'flash', scope: 'today', size: 20, dir: 'word' };
const trackName = id => cfg.tracks.find(t => t.id === id)?.name || id;
const get = id => D.byId.get(id);

export const wordHtml = w => (w.g ? `<span class="art ${w.g}">${w.g}</span> ${esc(w.w.slice(4))}` : esc(w.w));
const say = (t, o) => speak(t, o).then(ok => { if (!ok) toast('This device has no voice for this language.'); });

function row(id) {
  const w = get(id); if (!w) return '';
  const k = D.isKnown(id);
  return `<li class="row ${k ? 'known' : ''}" data-id="${esc(id)}">
    <button class="row-main" data-open="${esc(id)}"><span class="rw" lang="${cfg.lang}">${wordHtml(w)}</span><span class="rm">${esc(w.m)}</span></button>
    <button class="ib" data-say="${esc(w.w)}" aria-label="Hear ${esc(w.w)}">${icon('speak')}</button>
    <button class="ib tick" data-known="${esc(id)}" aria-pressed="${k}" aria-label="I know ${esc(w.w)}">${icon('check')}</button></li>`;
}

// ---------------------------------------------------------------- screens
function Today() {
  const i = D.S.days.length - 1, day = D.S.days[i] || [], all = D.unlocked(), known = all.filter(D.isKnown).length;
  const done = D.S.log[D.today()] || 0, left = D.remaining().length, misses = Object.keys(D.S.miss).filter(get).length, st = D.streakNow();
  return `<header class="top"><p class="brand">${esc(cfg.name)}</p><p class="streak">${icon('flame')}<b>${st}</b> day${st === 1 ? '' : 's'} in a row</p></header>
  <section class="hill"><div class="hill-n"><h1>${all.length}</h1><p>words in your pile<br><b>${known}</b> known, ${left} still to come</p></div>${mountain()}
  </section>
  <p class="goal" aria-label="Answers today"><span style="--p:${Math.min(1, done / D.GOAL)}"></span><em>${done >= D.GOAL ? `Goal reached: ${done} answers today` : `${done} of ${D.GOAL} answers today to keep your streak`}</em></p>
  <div class="go"><button class="pri" data-go="today">Practise today's ${day.length}</button>
  ${misses ? `<button class="sec" data-go="miss">Fix ${misses} mistake${misses > 1 ? 's' : ''}</button>` : ''}
  ${i > 0 ? '<button class="sec" data-go="pile">Practise from the whole pile</button>' : ''}</div>
  <section><div class="sh"><h2>Day ${i + 1}</h2><button class="txt" data-shuffle="${i}">${icon('shuffle')}Shuffle</button></div>
  <ul class="rows">${day.map(row).join('')}</ul></section>
  ${left ? `<p class="center"><button class="txt" id="more">Add the next ${Math.min(D.S.perDay, left)} words now</button></p>` : '<p class="center dim">Every word is in your pile.</p>'}`;
}

function Pile() {
  const f = { all: () => true, learning: id => !D.isKnown(id), miss: id => D.S.miss[id] }[pileFilter];
  const total = D.unlocked().length;
  let html = '';
  for (let i = D.S.days.length - 1; i >= 0; i--) {
    const day = D.S.days[i].filter(get), list = day.filter(f), k = day.filter(D.isKnown).length;
    if (!list.length) continue;
    const open = openDays.has(i);
    html += `<section class="day" data-day="${i}"><button class="day-h" data-toggle="${i}" aria-expanded="${open}"><b>Day ${i + 1}</b><span class="bar" style="--p:${k / day.length}"></span><span class="n">${k}/${day.length} known</span>${icon('chev')}</button>
      ${open ? `<div class="day-a"><button class="txt" data-shuffle="${i}">${icon('shuffle')}Shuffle</button><button class="txt" data-go="day:${i}">${icon('cards')}Practise this day</button></div><ul class="rows">${list.map(row).join('')}</ul>` : ''}</section>`;
  }
  return `<header class="top"><h1>Your pile</h1><button class="txt" id="shufall">${icon('shuffle')}Shuffle all days</button></header>
  <label class="search">${icon('search')}<input id="q" type="search" placeholder="Search all ${D.words.length} words" autocomplete="off" autocapitalize="off"></label>
  <div id="found"></div>
  <div id="days"><div class="seg" role="group" aria-label="Show">${[['all', `All ${total}`], ['learning', 'Still learning'], ['miss', 'Mistakes']].map(([k, t]) => `<button data-filter="${k}" aria-pressed="${pileFilter === k}">${t}</button>`).join('')}</div>
  ${html || `<p class="empty">${pileFilter === 'miss' ? 'No mistakes waiting. Words you get wrong show up here until you get them right twice.' : 'Nothing left in this list.'}</p>`}</div>`;
}

function scopeIds(s) {
  const last = D.S.days.length - 1;
  if (s === 'today') return D.S.days[last] || [];
  if (s === 'miss') return Object.keys(D.S.miss);
  if (s === 'learning') return D.unlocked().filter(id => !D.isKnown(id));
  if (s.startsWith('day:')) return D.S.days[+s.slice(4)] || [];
  return D.unlocked();
}
function Practice() {
  const last = D.S.days.length - 1, n = s => scopeIds(s).filter(get).length;
  const opt = (name, list) => `<div class="seg wrap" role="group">${list.map(([v, t, dis]) => `<button data-p="${name}:${v}" aria-pressed="${String(P[name]) === String(v)}" ${dis ? 'disabled' : ''}>${t}</button>`).join('')}</div>`;
  const isDay = P.scope.startsWith('day:');
  return `<header class="top"><h1>Practise</h1></header>
  <div class="modes">${[['flash', 'cards', 'Flashcards', 'Know it or not'], ['type', 'keys', 'Spell it', 'See the meaning, type the word'], ['say', 'mic', 'Say it', 'The phone checks how you sound']].map(([m, ic, t, d]) => `<button class="mode" data-p="mode:${m}" aria-pressed="${P.mode === m}">${icon(ic)}<b>${t}</b><span>${d}</span></button>`).join('')}</div>
  <h2>Which words</h2>
  ${opt('scope', [['today', `Today, ${n('today')}`], ['all', `Whole pile, ${n('all')}`], ['learning', `Still learning, ${n('learning')}`, !n('learning')], ['miss', `Mistakes, ${n('miss')}`, !n('miss')]])}
  <label class="field">Or one day <select id="daysel"><option value="">Choose a day</option>${D.S.days.map((_, i) => `<option value="day:${i}" ${P.scope === 'day:' + i ? 'selected' : ''}>Day ${i + 1}</option>`).reverse().join('')}</select></label>
  <h2>How many</h2>${opt('size', [[10, '10'], [20, '20'], [50, '50'], [0, 'All']])}
  ${P.mode === 'flash' ? `<h2>Show first</h2>${opt('dir', cfg.dirs)}` : ''}
  <button class="pri wide" id="start">Start ${Math.min(P.size || Infinity, n(P.scope))} words${isDay ? ` from day ${+P.scope.slice(4) + 1}` : ''}</button>
  <p class="dim small">Words come in random order. Known words are always included unless you pick Still learning.</p>`;
}

function Learn() {
  const L = lessons; if (!L) return '<p class="boot">Loading lessons</p>';
  const lv = { a1: 'A1: first steps', a2: 'A2: everyday German', b1: 'B1: independent', b2: 'B2: precise' };
  return `<header class="top"><h1>Basics</h1></header>
  <button class="lesson" data-lesson="alphabet"><b>The alphabet</b><span>30 letters with sounds</span></button>
  <button class="lesson" data-lesson="sounds"><b>Letter pairs</b><span>ei, ie, ch, sch and more</span></button>
  ${Object.entries(lv).map(([k, t]) => `<h2>${t}</h2>${L.lessons.filter(x => x.lv === k).map(x => `<button class="lesson" data-lesson="${x.id}"><b>${esc(x.t)}</b><span>${esc(x.rows[0][0])}</span></button>`).join('')}`).join('')}`;
}
const spk = (t, label = t) => `<button class="ib" data-say="${esc(t)}" aria-label="Hear ${esc(label)}">${icon('speak')}</button>`;
function Lesson(id) {
  const back = `<a class="txt" href="#learn">${icon('back')}Basics</a>`;
  if (id === 'alphabet') return `<header class="top">${back}</header><h1>The alphabet</h1><p class="lead">Tap a letter to hear its name. Tap the word to hear it in use.</p><div class="abc">${lessons.alphabet.map(([l, s, w, e]) => `<div class="abc-c"><button class="abc-l" data-say="${l === 'ß' ? 'Eszett' : l}" aria-label="Hear the letter ${l}">${l}</button><small>${esc(s)}</small><button class="abc-w" data-say="${esc(w)}"><b lang="de">${esc(w)}</b><span>${esc(e)}</span></button></div>`).join('')}</div>`;
  if (id === 'sounds') return `<header class="top">${back}</header><h1>Letter pairs</h1><p class="lead">German spelling is regular. Learn these and you can read almost any word aloud.</p><ul class="rows">${lessons.sounds.map(([l, s, w]) => `<li class="row snd"><div><b>${esc(l)}</b><span class="rm">${esc(s)}</span></div><span class="rw" lang="de">${esc(w)}</span>${spk(w)}</li>`).join('')}</ul>`;
  const x = lessons.lessons.find(l => l.id === id); if (!x) return Learn();
  return `<header class="top">${back}<span class="tag">${x.lv.toUpperCase()}</span></header><h1>${esc(x.t)}</h1><p class="lead">${esc(x.p)}</p>
  ${x.table ? `<div class="tw"><table><thead><tr>${x.head.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody lang="de">${x.table.map(r => `<tr>${r.map((c, i) => (i ? `<td>${esc(c)}</td>` : `<th scope="row">${esc(c)}</th>`)).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
  <ul class="rows">${x.rows.map(([d, e]) => `<li class="row"><div class="row-main"><span class="rw s" lang="de">${esc(d)}</span><span class="rm">${esc(e)}</span></div>${spk(d)}</li>`).join('')}</ul>`;
}

function Settings() {
  const s = D.S, sw = (id, on, t, d = '') => `<label class="set"><span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span><input type="checkbox" role="switch" id="${id}" ${on ? 'checked' : ''}></label>`;
  return `<header class="top"><h1>Settings</h1></header>
  <h2>Daily words</h2><div class="seg" role="group" aria-label="New words each day">${[10, 20, 30, 40].map(n => `<button data-per="${n}" aria-pressed="${s.perDay === n}">${n}</button>`).join('')}</div>
  <p class="dim small">Applies from the next group. Days already in your pile keep their words.</p>
  <h2>${cfg.tracksTitle}</h2>${cfg.tracks.map(t => sw('t-' + t.id, s.tracks.includes(t.id), t.name, `${D.words.filter(w => w.t === t.id).length} ${t.unit || 'words'}`)).join('')}
  <h2>Reminder</h2>${sw('rem', s.remind.on, 'Remind me every day', D.native ? '' : 'The web app cannot send reminders while it is closed. Add it to your calendar instead.')}
  <label class="set"><span><b>Time</b></span><input type="time" id="remt" value="${s.remind.time}"></label>
  ${D.native ? '' : '<button class="sec" id="cal">Add to calendar</button>'}
  <h2>Voice and pictures</h2>
  <label class="set"><span><b>Speaking speed</b></span><select id="rate">${[[0.8, 'Slow'], [1, 'Normal'], [1.2, 'Fast']].map(([v, t]) => `<option value="${v}" ${s.rate === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
  ${sw('pics', s.pics, 'Load pictures', 'Fetched once, then kept on this device')}
  <div class="set"><span><b>Saved for offline</b><small id="ci">Counting</small></span><button class="txt" id="cc">Clear</button></div>
  <button class="sec" id="pre">Save pictures for my whole pile</button>
  <h2>Look</h2><div class="seg" role="group" aria-label="Appearance">${[['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']].map(([v, t]) => `<button data-theme-set="${v}" aria-pressed="${s.theme === v}">${t}</button>`).join('')}</div>
  <h2>Backup</h2><p class="dim small">The web app and the installed app keep separate progress. Copy a backup from one and paste it into the other.</p>
  <div class="go"><button class="sec" id="exp">Copy backup</button><button class="sec" id="imp">Restore backup</button></div>
  <button class="txt danger" id="rst">Erase all progress</button>
  <h2>Sources</h2><p class="dim small">${cfg.credits}</p>`;
}

// ---------------------------------------------------------------- word sheet
let sheetId = null, picUrl = null;
function link(name) { const w = D.byWord.get(name); return w ? `<button class="chip" data-open="${esc(w.id)}" lang="${cfg.lang}">${wordHtml(w)}</button>` : `<span class="chip off">${esc(name)}</span>`; }
export function openWord(id) {
  const w = get(id); if (!w) return;
  sheetId = id;
  const mates = cfg.lessons ? D.words.filter(x => x.th === w.th && x.id !== id).slice(0, 8) : [];
  sheet.innerHTML = `<div class="sh-in"><div class="sh-top"><span class="tag">${esc(w.p === 'word' ? trackName(w.t) : w.p)}</span><button class="ib" id="sx" aria-label="Close">${icon('x')}</button></div>
  <h1 lang="${cfg.lang}">${wordHtml(w)}</h1><p class="ipa" id="ipa"></p>
  <div class="say"><button class="pri" data-say="${esc(w.w)}">${icon('speak')}Hear it</button><button class="sec" data-slow="${esc(w.w)}">Slowly</button><button class="sec" id="check">${icon('mic')}Check me</button></div>
  <p class="mean">${esc(w.m)}</p>
  ${w.pl ? `<p class="gram"><b>Plural</b> <span lang="de">${esc(w.pl)}</span></p>` : ''}
  ${w.vf ? `<div class="vf" lang="de"><span><small>he, she, it</small>${esc(w.vf[0])}</span><span><small>simple past</small>${esc(w.vf[1])}</span><span><small>perfect</small>${esc(w.vf[2])}</span></div>` : ''}
  <figure id="pic" hidden></figure>
  <h2>Examples</h2><ul class="ex">${w.x.map((x, i) => `<li><span><span lang="${cfg.lang}">${esc(x)}</span>${w.xe?.[i] ? `<small>${esc(w.xe[i])}</small>` : ''}</span>${spk(x, 'the example')}</li>`).join('')}</ul>
  ${w.syn ? `<h2>Similar words</h2><div class="chips">${w.syn.map(link).join('')}</div>` : ''}
  <div id="ants"></div>
  ${w.opp ? `<h2>Opposite</h2><div class="chips">${w.opp.map(link).join('')}</div>` : ''}
  ${(w.fam || []).map(([r, m, l]) => `<h2>Word family: ${esc(r)}-</h2><p class="dim small">The shared root is about "${esc(m)}".</p><div class="chips">${l.map(link).join('')}</div>`).join('')}
  ${mates.length ? `<h2>Same topic: ${esc(w.th)}</h2><div class="chips">${mates.map(x => link(x.w)).join('')}</div>` : ''}
  ${w.more ? `<details><summary>More dictionary meanings</summary><ul class="more">${w.more.map(m => `<li>${esc(m)}</li>`).join('')}</ul></details>` : ''}
  <div class="kn"><button class="sec" data-setk="0" aria-pressed="${D.S.st[id] === 2}">Still learning</button><button class="sec" data-setk="1" aria-pressed="${D.isKnown(id)}">I know it</button></div></div>`;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  if (D.S.pics) picture(w).then(p => sheetId === id && showPic(p, w)).catch(() => {});
  dictionary(w).then(d => {
    if (!d || sheetId !== id) return;
    if (d.ipa) $('#ipa', sheet).textContent = d.ipa;
    if (d.ants?.length) $('#ants', sheet).innerHTML = `<h2>Opposites</h2><div class="chips">${d.ants.map(link).join('')}</div>`;
  });
}
function showPic(p, w) {
  const f = $('#pic', sheet); if (!f) return;
  if (picUrl) { URL.revokeObjectURL(picUrl); picUrl = null; }
  if (!p || p.hidden || (!p.blob && !p.url)) { f.hidden = true; return; }
  const src = p.blob ? (picUrl = URL.createObjectURL(p.blob)) : p.url;
  f.innerHTML = `<img alt="Picture for ${esc(w.m.split(/[;,]/)[0])}"><figcaption><a target="_blank" rel="noopener">${esc(p.credit || '')}</a><span><button class="txt" id="pn">Another</button><button class="txt" id="ph">Hide</button></span></figcaption>`;
  const img = $('img', f), a = $('a', f);
  if (/^https?:/.test(p.link || '')) a.href = p.link;
  img.onload = () => { f.hidden = false; }; img.onerror = () => { f.hidden = true; }; img.src = src;
  $('#pn', f).onclick = async e => { e.target.disabled = true; showPic(await picture(w, { next: true }), w); };
  $('#ph', f).onclick = () => { hidePicture(w); f.hidden = true; };
}
sheet.addEventListener('click', e => {
  if (e.target === sheet || e.target.closest('#sx')) return sheet.close();
  const k = e.target.closest('[data-setk]');
  if (k) { D.setKnown(sheetId, k.dataset.setk === '1'); $$k(); }
  if (e.target.closest('#check')) { const id = sheetId; sheet.close(); run([id], 'say'); }
});
const $$k = () => sheet.querySelectorAll('[data-setk]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.setk === '1') === D.isKnown(sheetId)));
sheet.addEventListener('close', () => { sheetId = null; draw(true); });

// ---------------------------------------------------------------- routing and events
function draw(keep) {
  const [r, sub] = (location.hash.slice(1) || 'today').split('/'), y = scrollY;
  view.innerHTML = { today: Today, pile: Pile, practice: Practice, learn: () => (sub ? Lesson(sub) : Learn()), settings: Settings }[r]?.() ?? Today();
  tabs.innerHTML = TABS.map(([id, t, ic]) => `<a href="#${id}" ${r === id ? 'aria-current="page"' : ''}>${icon(ic)}<span>${t}</span></a>`).join('');
  scrollTo(0, keep ? y : 0);
  if (r === 'settings') cacheInfo().then(i => { const c = $('#ci'); if (c) c.textContent = `${i.pics} pictures, ${(i.bytes / 1048576).toFixed(1)} MB`; });
  if (r === 'pile') $('#q').addEventListener('input', search);
}
function search(e) {
  const q = e.target.value.trim().toLowerCase(), box = $('#found'); $('#days').hidden = !!q;
  if (!q) { box.innerHTML = ''; return; }
  const hits = D.words.filter(w => w.w.toLowerCase().includes(q)).sort((a, b) => a.w.length - b.w.length);
  const more = D.words.filter(w => !w.w.toLowerCase().includes(q) && w.m.toLowerCase().includes(q));
  const l = [...hits, ...more].slice(0, 40);
  box.innerHTML = l.length ? `<ul class="rows">${l.map(w => row(w.id)).join('')}</ul>` : '<p class="empty">No word matches. Check the spelling or search by meaning.</p>';
}
function theme() { const t = D.S.theme; t === 'auto' ? delete document.documentElement.dataset.theme : (document.documentElement.dataset.theme = t); }
function run(ids, mode, dir = P.dir) {
  const list = ids.map(get).filter(Boolean);
  if (!list.length) return toast('No words here yet.');
  $('#toast').classList.remove('on'); document.body.classList.add('busy');
  startSession({ list, mode, dir, wordHtml, onEnd: next => { document.body.classList.remove('busy'); draw(true); if (next === 'miss') run(D.shuffle(scopeIds('miss')), mode); } });
}

document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || b.closest('#session')) return;
  const d = b.dataset;
  if (d.say) return say(d.say);
  if (d.slow) return say(d.slow, { slow: true });
  if (d.open) return openWord(d.open);
  if (d.known) { D.setKnown(d.known, !D.isKnown(d.known)); const k = D.isKnown(d.known); b.setAttribute('aria-pressed', k); b.closest('.row').classList.toggle('known', k); return; }
  if (d.shuffle) { D.shuffleDay(+d.shuffle); draw(true); return toast(`Day ${+d.shuffle + 1} shuffled`); }
  if (d.toggle) { const i = +d.toggle; openDays.has(i) ? openDays.delete(i) : openDays.add(i); return draw(true); }
  if (d.filter) { pileFilter = d.filter; if (d.filter !== 'all') D.S.days.forEach((_, i) => openDays.add(i)); else openDays.clear(); return draw(true); }
  if (d.go) return run(D.shuffle([...scopeIds(d.go === 'pile' ? 'all' : d.go)]).slice(0, d.go === 'pile' ? 50 : undefined), 'flash');
  if (d.p) { const [k, ...v] = d.p.split(':'); P[k] = k === 'size' ? +v[0] : v.join(':'); return draw(true); }
  if (d.lesson) { location.hash = 'learn/' + d.lesson; return; }
  if (d.per) { D.S.perDay = +d.per; D.save(); return draw(true); }
  if (d.themeSet) { D.S.theme = d.themeSet; D.save(); theme(); return draw(true); }
  switch (b.id) {
    case 'more': D.addBatch(); draw(); warm(); break;
    case 'shufall': D.S.days.forEach((_, i) => D.shuffleDay(i)); draw(true); toast('Every day shuffled'); break;
    case 'start': run(D.shuffle([...scopeIds(P.scope)]).slice(0, P.size || undefined), P.mode); break;
    case 'cc': await clearCache(); draw(true); toast('Saved pictures cleared'); break;
    case 'pre': {
      if (!navigator.onLine) return toast('Connect to the internet first.');
      if (!D.S.pics) return toast('Turn on Load pictures first.');
      b.disabled = true; const l = D.unlocked().map(get); await prefetch(l, (n, t) => { b.textContent = `Saving ${n} of ${t}. Keep the app open.`; }); b.disabled = false; b.textContent = 'Saved'; draw(true); break;
    }
    case 'cal': { const a = h('a', { href: URL.createObjectURL(calendarFile()), download: 'daily-words.ics' }); document.body.append(a); a.click(); a.remove(); break; }
    case 'exp': { const t = JSON.stringify(D.S); try { await navigator.clipboard.writeText(t); toast('Backup copied. Paste it into Notes to keep it.'); } catch { backupBox(t); } break; }
    case 'imp': backupBox(''); break;
    case 'rst': ask('Erase all progress?', 'Your pile, known words, mistakes and streak will be gone. This cannot be undone.', 'Erase', () => { D.reset(); D.rollDay(); openDays.clear(); theme(); applyReminder(); location.hash = 'today'; draw(); }); break;
  }
});
function ask(title, text, yes, fn) {
  const m = h('dialog', { className: 'mini' }); m.innerHTML = `<h2>${title}</h2><p>${text}</p><div class="go"><button class="sec" value="n">Cancel</button><button class="pri danger-b" value="y">${yes}</button></div>`;
  m.onclick = e => { const v = e.target.closest('button')?.value; if (!v) return; m.close(); m.remove(); if (v === 'y') fn(); };
  document.body.append(m); m.showModal();
}
function backupBox(t) {
  const m = h('dialog', { className: 'mini' }); m.innerHTML = `<h2>${t ? 'Copy this backup' : 'Restore a backup'}</h2><p>${t ? 'Select all and copy.' : 'Paste the backup text. It replaces the progress on this device.'}</p><textarea rows="6" aria-label="Backup text"></textarea><p class="err" role="alert"></p><div class="go"><button class="sec" value="n">Close</button>${t ? '' : '<button class="pri" value="y">Restore</button>'}</div>`;
  $('textarea', m).value = t;
  m.onclick = e => { const v = e.target.closest('button')?.value; if (!v) return; if (v === 'y') { try { D.importState($('textarea', m).value); theme(); applyReminder(); draw(); toast('Progress restored'); } catch { $('.err', m).textContent = 'That text is not a complete backup. Copy it again and paste all of it.'; return; } } m.close(); m.remove(); };
  document.body.append(m); m.showModal();
}
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'daysel') { P.scope = t.value || 'today'; draw(true); }
  if (t.id === 'rate') { D.S.rate = +t.value; D.save(); }
  if (t.id === 'pics') { D.S.pics = t.checked; D.save(); }
  if (t.id === 'rem' || t.id === 'remt') {
    if (t.id === 'rem') D.S.remind.on = t.checked; else if (t.value) D.S.remind.time = t.value;
    D.save(); const r = await applyReminder(); if (!r.ok) { D.S.remind.on = false; D.save(); draw(true); toast(r.msg); }
  }
  if (t.id.startsWith('t-')) {
    const id = t.id.slice(2), set = new Set(D.S.tracks); t.checked ? set.add(id) : set.delete(id);
    if (!set.size) { t.checked = true; return toast('Keep at least one list on.'); }
    D.S.tracks = cfg.tracks.map(x => x.id).filter(x => set.has(x)); D.save();
  }
});
addEventListener('hashchange', () => { if (sheet.open) sheet.close(); draw(); });
const warm = () => { if (D.S.pics) prefetch((D.S.days.at(-1) || []).map(get).filter(Boolean)).catch(() => {}); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && $('#session').hidden && D.rollDay()) { draw(); warm(); } });

try {
  await D.load();
  if (cfg.lessons) lessons = await (await fetch('./data/lessons.json')).json();
  D.rollDay(); theme(); draw(); setTimeout(warm, 2500);
  if (D.native) applyReminder();
  else if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js');
  navigator.storage?.persist?.();
} catch (err) { console.error(err); view.innerHTML = '<p class="empty">The word list did not load. Check your connection and open the app again.</p>'; }
