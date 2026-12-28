import cfg from './config.js';
import * as D from './store.js';
import { speak, listen, stopListening, canListen } from './speech.js';
import { judge, align, tips, checkTyping, norm } from './compare.js';
import { $, icon, esc, toast } from './ui.js';

const box = $('#session');
/** Hide the word inside its own example, including simple endings. */
function gap(w) {
  const base = (w.g ? w.w.slice(4) : w.w).replace(/^sich /, ''), stem = base.length > 5 ? base.slice(0, -2) : base;
  const re = new RegExp(`(?<!\\p{L})${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\p{L}{0,5}(?!\\p{L})`, 'giu');
  const x = w.x.find(s => { re.lastIndex = 0; return re.test(s); });
  re.lastIndex = 0;
  return x ? { text: x.replace(re, '_____'), tr: w.xe?.[w.x.indexOf(x)] } : null;
}
const paint = letters => letters.map(l => `<i class="${l.ok ? 'ok' : 'no'}">${l.c === ' ' ? '&nbsp;' : esc(l.c)}</i>`).join('');

export function startSession({ list, mode, dir, wordHtml, onEnd }) {
  const queue = [...list], total = list.length, first = new Map(); let done = 0, busy = false, token = 0;
  const lang = cfg.lang;
  const close = next => { token++; stopListening(); box.hidden = true; box.innerHTML = ''; document.removeEventListener('keydown', keys); onEnd(next); };
  const frame = body => { box.innerHTML = `<div class="s-top"><button class="ib" id="quit" aria-label="Stop practising">${icon('x')}</button><span class="bar" style="--p:${done / total}"></span><span class="n">${done}/${total}</span></div><div class="s-body">${body}</div>`; $('#quit', box).onclick = () => (first.size ? summary() : close()); };
  const on = (id, fn) => { const e = $('#' + id, box); if (e) e.onclick = fn; };
  function record(w, ok) { if (!first.has(w.id)) first.set(w.id, ok); D.answer(w.id, ok, mode); }
  function next(ok) { const w = queue.shift(); if (ok) done++; else queue.splice(Math.min(4, queue.length), 0, w); step(); }
  function step() { token++; busy = false; if (!queue.length) return summary(); ({ flash, type, say })[mode](queue[0]); }
  const hear = `<button class="sec" id="hear">${icon('speak')}Hear it</button>`;

  // ---- flashcards
  function flash(w) {
    const wordFirst = dir === 'word', face = `<h1 lang="${lang}">${wordHtml(w)}</h1>`, mean = `<p class="mean">${esc(w.m)}</p>`;
    const ex = `<p class="s-ex" lang="${lang}">${esc(w.x[0])}</p>${w.xe ? `<p class="dim">${esc(w.xe[0])}</p>` : ''}`;
    frame(`<button class="card" id="flip">${wordFirst ? face : mean}<span class="dim">Tap to turn over</span></button><div class="go">${wordFirst ? hear : ''}</div>`);
    on('hear', () => speak(w.w));
    on('flip', () => {
      frame(`<div class="card open">${face}${w.pl ? `<p class="dim" lang="de">${esc(w.pl)}</p>` : ''}${mean}${ex}</div><div class="go">${hear}</div><div class="go big"><button class="sec no-b" id="no">Don't know</button><button class="pri" id="yes">I know it</button></div>`);
      if (!wordFirst) speak(w.w);
      on('hear', () => speak(w.w));
      on('no', () => { D.setKnown(w.id, false); record(w, false); next(false); });
      on('yes', () => { D.setKnown(w.id, true); record(w, true); next(true); });
    });
  }

  // ---- spelling
  function type(w, retry = false) {
    const g = gap(w), marks = lang.startsWith('de') ? ['ä', 'ö', 'ü', 'ß'] : [];
    frame(`<p class="task">${retry ? 'Now type it correctly' : 'Type the word'}</p><p class="mean">${esc(w.m)}</p>${g && !retry ? `<p class="s-ex" lang="${lang}">${esc(g.text)}</p>${g.tr ? `<p class="dim">${esc(g.tr)}</p>` : ''}` : ''}
      ${retry ? `<h1 lang="${lang}">${wordHtml(w)}</h1>` : ''}
      <form id="f"><input id="in" lang="${lang}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" aria-label="Your spelling" placeholder="${w.g ? 'der, die or das + word' : `${[...w.w].length} letters`}">
      ${marks.length ? `<div class="marks">${marks.map(m => `<button type="button" data-m="${m}">${m}</button>`).join('')}</div>` : ''}
      <div class="go big">${hear}<button class="pri">Check</button></div></form><button class="txt" id="skip">${retry ? '' : 'Show me the word'}</button>`);
    const inp = $('#in', box); inp.focus();
    box.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { const p = inp.selectionStart; inp.setRangeText(b.dataset.m, p, inp.selectionEnd, 'end'); inp.focus(); }; });
    on('hear', () => { speak(w.w); inp.focus(); });
    const grade = r => {
      if (retry) { if (r.ok) return next(false); toast('Not yet. Look at the word above and try again.'); return; }
      record(w, r.ok);
      speak(w.w);
      if (r.ok) {
        frame(`<div class="card open good"><p class="verdict">${icon('check')}Correct</p><h1 lang="${lang}">${wordHtml(w)}</h1><p class="mean">${esc(w.m)}</p>${r.note ? `<p class="dim">${esc(r.note)}</p>` : ''}</div><div class="go big"><button class="pri" id="n">Next</button></div>`);
        on('n', () => next(true)); $('#n', box).focus();
      } else {
        const n = r.letters.filter(l => !l.ok).length;
        frame(`<div class="card open bad"><p class="verdict">${icon('x')}${r.typed ? 'Not quite' : 'Here it is'}</p><h1 class="letters" lang="${lang}">${paint(r.typed ? r.letters : r.letters.map(l => ({ ...l, ok: true })))}</h1>${r.typed ? `<p class="dim">You typed: <span lang="${lang}">${esc(r.typed)}</span></p>` : ''}<p>${esc(r.note || (r.typed && n ? 'The marked letters are missing or wrong.' : r.typed ? 'You added letters that are not in the word.' : ''))}</p></div><div class="go big">${hear}<button class="pri" id="n">Type it again</button></div>`);
        on('hear', () => speak(w.w)); on('n', () => type(w, true)); $('#n', box).focus();
      }
    };
    $('#f', box).onsubmit = e => { e.preventDefault(); if (!inp.value.trim()) return inp.focus(); grade({ ...checkTyping(w, inp.value), typed: inp.value.trim() }); };
    if (retry) $('#skip', box).remove(); else on('skip', () => grade({ ...checkTyping(w, ''), ok: false, typed: '', note: '' }));
  }

  // ---- pronunciation
  function say(w, tries = 0) {
    const target = (w.g ? w.w.slice(4) : w.w).replace(/^sich /, '');
    if (!canListen()) { frame(`<h1 lang="${lang}">${wordHtml(w)}</h1><p>This browser cannot listen to you. Use the installed app, or open the page in Safari or Chrome.</p><div class="go">${hear}</div>`); on('hear', () => speak(w.w)); return; }
    const ui = (extra, mic = 'Tap and speak') => {
      frame(`<p class="task">Say the word</p><h1 lang="${lang}">${wordHtml(w)}</h1><p class="mean">${esc(w.m)}</p><div class="go">${hear}<button class="sec" id="slow">Slowly</button></div>
        <button class="mic" id="mic" aria-label="${mic}">${icon('mic')}</button><p class="dim" id="mt">${mic}</p><div id="res" role="status">${extra || ''}</div><button class="txt" id="skip">Skip this word</button>`);
      on('hear', () => speak(target)); on('slow', () => speak(target, { slow: true })); on('mic', go);
      on('skip', () => { queue.shift(); done++; step(); });
    };
    async function go() {
      if (busy) return stopListening();
      busy = true; const t = ++token, m = $('#mic', box); m.classList.add('live'); $('#mt', box).textContent = 'Listening'; $('#res', box).innerHTML = '';
      if ('speechSynthesis' in window) speechSynthesis.cancel();
      let alts;
      try { alts = await listen(p => { if (t === token) $('#mt', box).textContent = p; }); }
      catch (e) { if (t !== token) return; busy = false; ui(`<p class="err">${esc(e.message)}</p>`); return; }
      if (t !== token) return; busy = false;
      const r = judge(target, alts, lang);
      if (r.level !== 'miss') {
        record(w, tries === 0);
        ui(`<div class="res good"><p class="verdict">${icon('check')}${r.level === 'clear' ? 'Clear' : 'Understood'}</p><p>${r.level === 'clear' ? 'The phone heard exactly this word.' : `The phone first thought of "${esc(r.best)}". Listen once more, then move on or try again.`}</p></div><div class="go big"><button class="pri" id="n">Next</button></div>`, 'Try again');
        on('n', () => next(true)); return;
      }
      tries++; if (tries === 1) record(w, false);
      const a = align(target, r.best), tp = tips(target, a.letters, lang);
      ui(`<div class="res bad"><p class="verdict">${icon('x')}<span>The phone heard "<span lang="${lang}">${esc(r.best || r.heard)}</span>"</span></p><p class="letters" lang="${lang}">${paint(a.letters)}</p><p class="dim">The marked letters are where it differs.</p>${tp.map(x => `<p>${esc(x)}</p>`).join('')}</div>${tries >= 3 ? '<div class="go"><button class="sec" id="later">Come back to it later</button></div>' : ''}`, 'Try again');
      on('later', () => { tries = 0; next(false); });
      setTimeout(() => { if (t === token && !busy) speak(target, { slow: true }); }, 500);
    }
    ui();
  }

  function summary() {
    token++; stopListening();
    const right = [...first.values()].filter(Boolean).length, wrong = list.filter(w => first.get(w.id) === false);
    done = total; frame(`<div class="sum"><h1>${right} of ${first.size}</h1><p>right the first time</p>
      ${wrong.length ? `<h2>Worth another look</h2><ul class="rows">${wrong.map(w => `<li class="row"><span class="row-main"><span class="rw" lang="${lang}">${wordHtml(w)}</span><span class="rm">${esc(w.m)}</span></span><button class="ib" data-w="${esc(w.w)}" aria-label="Hear ${esc(w.w)}">${icon('speak')}</button></li>`).join('')}</ul>` : ''}
      <div class="go big">${wrong.length ? '<button class="sec" id="again">Practise my mistakes</button>' : ''}<button class="pri" id="end">Finish</button></div></div>`);
    box.querySelectorAll('[data-w]').forEach(b => { b.onclick = () => speak(b.dataset.w); });
    on('quit', () => close()); on('end', () => close()); on('again', () => close('miss'));
  }
  function keys(e) {
    if (e.key === 'Escape') return $('#quit', box)?.click();
    if (mode !== 'flash' || e.target.closest?.('button') && e.key === ' ') return;
    if (e.key === ' ' || e.key === 'Enter') { const f = $('#flip', box); if (f) { e.preventDefault(); f.click(); } }
    if (e.key === 'ArrowLeft') $('#no', box)?.click(); if (e.key === 'ArrowRight') $('#yes', box)?.click();
  }
  document.addEventListener('keydown', keys); box.hidden = false; step();
}
