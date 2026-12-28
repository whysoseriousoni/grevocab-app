// Pure text helpers for spelling and pronunciation checks. No browser APIs, so tests can run them in Node.
export const norm = s => s.toLowerCase().normalize('NFC').replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** Letter-by-letter alignment. Returns [{c, ok}] for the target and the edit distance. */
export function align(target, got) {
  const a = [...target], b = [...got], n = a.length, m = b.length;
  const d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  const eq = (x, y) => x.toLowerCase() === y.toLowerCase();
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (eq(a[i - 1], b[j - 1]) ? 0 : 1));
  const out = a.map(c => ({ c, ok: false }));
  let i = n, j = m;
  while (i && j) {
    if (eq(a[i - 1], b[j - 1]) && d[i][j] === d[i - 1][j - 1]) { out[i - 1].ok = true; i--; j--; }
    else if (d[i][j] === d[i - 1][j - 1] + 1) { i--; j--; }
    else if (d[i][j] === d[i - 1][j] + 1) i--;
    else j--;
  }
  return { letters: out, dist: d[n][m] };
}

/** Rough sound key, so homophones the recogniser may write instead ("sorted" / "sordid" stay different) still pass. */
export function soundKey(s, lang) {
  let t = norm(s).replace(/ /g, '');
  if (lang.startsWith('de')) {
    return t.replace(/ß/g, 'ss').replace(/ph/g, 'f').replace(/(.)\1/g, '$1').replace(/äu/g, 'eu').replace(/ai|ey|ay/g, 'ei')
      .replace(/([aeiouäöü])h(?![aeiouäöü])/g, '$1').replace(/ck/g, 'k').replace(/dt$|d$/g, 't').replace(/b$/g, 'p').replace(/g$/g, 'k').replace(/v/g, 'f').replace(/tz/g, 'z').replace(/th/g, 't').replace(/ie/g, 'i');
  }
  return t.replace(/^kn/, 'n').replace(/^wr/, 'r').replace(/^ps/, 's').replace(/ph/g, 'f').replace(/our/g, 'or').replace(/ise/g, 'ize')
    .replace(/c(?=[eiy])/g, 's').replace(/ck/g, 'k').replace(/c(?!h)/g, 'k').replace(/(.)\1/g, '$1').replace(/e$/, '');
}

/** The run of words in a transcript that is closest to the target. */
export function bestWindow(target, heard) {
  const T = norm(target), H = norm(heard).split(' ').filter(Boolean), k = T.split(' ').length;
  let best = { text: H.join(' '), dist: Infinity };
  for (let size = 1; size <= Math.min(H.length, k + 1); size++)
    for (let i = 0; i + size <= H.length; i++) {
      const text = H.slice(i, i + size).join(' '), dist = align(T, text).dist;
      if (dist < best.dist) best = { text, dist };
    }
  return best;
}

/** Judge what the phone heard. level: 'clear' | 'close' | 'miss' */
export function judge(target, alternatives, lang) {
  const key = soundKey(target, lang), T = norm(target);
  let top = null;
  for (let i = 0; i < alternatives.length; i++) {
    const w = bestWindow(target, alternatives[i]);
    if (i === 0) top = w;
    if (w.text === T || soundKey(w.text, lang) === key) return { level: i === 0 ? 'clear' : 'close', heard: alternatives[0], best: i === 0 ? w.text : top.text };
  }
  return { level: 'miss', heard: alternatives[0] || '', best: top ? top.text : '' };
}

const TIPS = {
  en: [
    [/^ps/, 'The p in "ps" is silent: start with s.'], [/^kn/, 'The k in "kn" is silent.'], [/ough/, '"ough" changes from word to word. Listen again and copy it exactly.'],
    [/tion|sion/, '"-tion" and "-sion" sound like "shun" or "zhun".'], [/cious|tious/, '"-cious" and "-tious" sound like "shus".'], [/ious|eous/, 'Say the ending lightly: "ee-us" or "yus".'],
    [/ph/, '"ph" sounds like f.'], [/ous$/, '"-ous" is a light "us".'], [/th/, 'For "th", put your tongue lightly between your teeth and blow.'],
    [/ate$/, 'Verbs in "-ate" end in "ayt". Adjectives in "-ate" often end in a light "it".'], [/[aeiou]que$/, '"-que" sounds like k.'], [/^h/, 'Breathe out clearly on the h.'],
    [/v/, 'For v, touch your top teeth to your lower lip. Keep it apart from w.'], [/w/, 'For w, round your lips. Your teeth should not touch.'],
  ],
  de: [
    [/ü/, 'For ü, say "ee" and round your lips without moving your tongue.'], [/ö/, 'For ö, say "eh" and round your lips without moving your tongue.'],
    [/äu|eu/, '"eu" and "äu" sound like "oy" in boy.'], [/ei/, '"ei" sounds like "eye".'], [/ie/, '"ie" is a long "ee".'], [/sch/, '"sch" sounds like "sh".'],
    [/^sp|^st/, 'At the start, "sp" and "st" sound like "shp" and "sht".'], [/[eiäöüylnr]ch/, 'This "ch" is a soft hiss, like the h in "huge".'], [/[aou]ch/, 'This "ch" is rough, from the back of your throat.'],
    [/z/, 'z sounds like "ts" in cats.'], [/w/, 'w sounds like English v.'], [/^v/, 'v at the start usually sounds like f.'], [/^j/, 'j sounds like y in yes.'], [/^s[aeiouäöü]/, 's before a vowel buzzes like z.'],
    [/r/, 'The r comes from the back of your throat. Do not roll it on your tongue.'], [/e$/, 'Say the final e: a short, light "uh".'],
  ],
};
/** Tips that fit this word, putting the ones that touch the misheard letters first. */
export function tips(target, letters, lang) {
  const t = target.toLowerCase(), wrong = letters.map((l, i) => (l.ok ? -1 : i)).filter(i => i >= 0);
  return TIPS[lang.slice(0, 2)].map(([re, text]) => {
    const m = re.exec(t); if (!m) return null;
    return { text, hit: wrong.some(i => i >= m.index && i < m.index + m[0].length) };
  }).filter(Boolean).sort((a, b) => b.hit - a.hit).slice(0, 2).map(x => x.text);
}

/** Spelling check. For German nouns the article counts too. */
export function checkTyping(w, typed) {
  const got = typed.trim().replace(/\s+/g, ' '), art = w.g;
  if (!art) {
    const target = w.w, ok = norm(got) === norm(target);
    return { ok, ...align(target, got), note: '' };
  }
  const bare = w.w.slice(art.length + 1), m = /^(der|die|das)\s+(.*)$/i.exec(got);
  const word = m ? m[2] : got, okWord = norm(word) === norm(bare), okArt = !!m && m[1].toLowerCase() === art;
  const a = align(bare, word);
  const letters = [...[...art].map(c => ({ c, ok: okArt })), { c: ' ', ok: true }, ...a.letters];
  let note = '';
  if (okWord && !m) note = `The word is right. Add the article: ${art}.`;
  else if (okWord && !okArt) note = `The word is right, but the article is ${art}.`;
  else if (okWord && word[0] !== bare[0]) note = 'Right. Remember that German nouns start with a capital letter.';
  return { ok: okWord && okArt, letters, dist: a.dist, note };
}
