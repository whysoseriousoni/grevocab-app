import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { align, judge, checkTyping, tips, soundKey } from '../src/compare.js';
import cfg from '../src/config.js';

const words = JSON.parse(readFileSync('public/data/words.json', 'utf8'));

test('every word is complete and unique', () => {
  assert.equal(new Set(words.map(w => w.id)).size, words.length);
  for (const w of words) {
    assert.ok(w.w && w.m && w.p && w.x[0], w.id);
    assert.ok(cfg.tracks.some(t => t.id === w.t), w.id);
    if (w.xe) assert.equal(w.xe.length, w.x.length, w.id);
  }
});
test('word links point to real words', () => {
  const all = new Set(words.map(w => w.w));
  for (const w of words) for (const x of [...(w.opp || []), ...(w.fam || []).flatMap(f => f[2])]) assert.ok(all.has(x), `${w.w} -> ${x}`);
});
test('spelling: right answers pass, wrong letters are marked', () => {
  for (const w of words) assert.ok(checkTyping(w, w.w).ok, w.w);
  const r = align('meticulous', 'meticulus');
  assert.equal(r.dist, 1);
  assert.deepEqual(r.letters.filter(l => !l.ok).map(l => l.c), ['o']);
});
test('German articles count', () => {
  const w = { w: 'der Tisch', g: 'der' };
  assert.equal(checkTyping(w, 'die Tisch').ok, false);
  assert.match(checkTyping(w, 'Tisch').note, /Add the article/);
  assert.match(checkTyping(w, 'der tisch').note, /capital/);
});
test('pronunciation: exact, second guess, and miss', () => {
  assert.equal(judge('austere', ['austere'], 'en-US').level, 'clear');
  assert.equal(judge('austere', ['a steer', 'austere'], 'en-US').level, 'close');
  assert.equal(judge('austere', ['oyster'], 'en-US').level, 'miss');
  assert.equal(judge('Tisch', ['der Tisch'], 'de-DE').level, 'clear');
  assert.equal(judge('schön', ['schon'], 'de-DE').level, 'miss');
  assert.equal(soundKey('Rad', 'de'), soundKey('Rat', 'de'));
});
test('tips put the misheard letters first', () => {
  const a = align('schön', 'schon');
  assert.match(tips('schön', a.letters, 'de-DE')[0], /ö/);
});
