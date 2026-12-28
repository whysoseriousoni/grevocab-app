import { TextToSpeech } from '@capacitor-community/text-to-speech';
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import cfg from './config.js';
import { S, native } from './store.js';

let voice = null;
function pickVoice(lang) {
  const all = speechSynthesis.getVoices(), base = lang.slice(0, 2);
  return all.find(v => v.lang.replace('_', '-') === lang && v.localService) || all.find(v => v.lang.replace('_', '-') === lang) || all.find(v => v.lang.startsWith(base)) || null;
}
/** Say something aloud. Returns false if this device has no speech. */
export async function speak(text, { slow = false, lang = cfg.lang } = {}) {
  const rate = (slow ? 0.55 : 1) * S.rate;
  try {
    if (native) {
      await TextToSpeech.stop().catch(() => {});
      await TextToSpeech.speak({ text, lang, rate, category: 'playback' });
      return true;
    }
    if (!('speechSynthesis' in window)) return false;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    voice = pickVoice(lang); if (voice) u.voice = voice;
    u.lang = lang; u.rate = rate;
    speechSynthesis.speak(u);
    return true;
  } catch { return false; }
}

const Web = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const canListen = () => native || !!Web;
let stopCurrent = null;
export const stopListening = () => stopCurrent?.();

/** Listen once. Resolves to a list of alternatives, best first. Rejects with a sentence for the learner. */
export function listen(onPartial) { return native ? listenNative(onPartial) : listenWeb(onPartial); }

async function listenNative(onPartial) {
  const p = await SpeechRecognition.requestPermissions();
  if (p.speechRecognition !== 'granted') throw new Error('Allow Microphone and Speech Recognition for this app in the iPhone Settings app, then try again.');
  let matches = [], quiet, limit, handle, finish;
  const done = new Promise(r => { finish = r; });
  const stop = async () => { clearTimeout(quiet); clearTimeout(limit); await SpeechRecognition.stop().catch(() => {}); setTimeout(finish, 450); };
  stopCurrent = stop;
  handle = await SpeechRecognition.addListener('partialResults', d => {
    if (d.matches?.length) { matches = d.matches; onPartial?.(matches[0]); }
    clearTimeout(quiet); quiet = setTimeout(stop, 1100);      // stop after a short silence
  });
  try {
    await SpeechRecognition.start({ language: cfg.lang, maxResults: 5, partialResults: true, popup: false });
    limit = setTimeout(stop, 6000);
    await done;
  } finally { clearTimeout(quiet); clearTimeout(limit); stopCurrent = null; await handle.remove(); }
  if (!matches.length) throw new Error('I did not catch anything. Hold the phone a little closer and try again.');
  return matches;
}

function listenWeb(onPartial) {
  return new Promise((resolve, reject) => {
    if (!Web) return reject(new Error('This browser cannot listen. Use the installed app, or open the page in Safari.'));
    const r = new Web(); let got = null, failed = false;
    r.lang = cfg.lang; r.maxAlternatives = 5; r.interimResults = true; r.continuous = false;
    const limit = setTimeout(() => r.stop(), 7000);
    stopCurrent = () => r.stop();
    r.onresult = e => { const res = e.results[e.results.length - 1]; got = [...res].map(a => a.transcript.trim()).filter(Boolean); if (got[0]) onPartial?.(got[0]); };
    r.onerror = e => {
      if (got?.length) return;
      failed = true;
      reject(new Error({
        'not-allowed': 'The browser blocked the microphone. Allow it for this page, then try again.',
        'service-not-allowed': 'Speech recognition is off here. On iPhone, turn on Siri or Dictation, or use the installed app.',
        network: 'Speech recognition needs an internet connection in this browser.',
      }[e.error] || 'I did not catch anything. Try again a little louder.'));
    };
    r.onend = () => { clearTimeout(limit); stopCurrent = null; if (failed) return; got?.length ? resolve(got) : reject(new Error('I did not catch anything. Try again a little louder.')); };
    try { r.start(); } catch { clearTimeout(limit); reject(new Error('The microphone is busy. Try again in a moment.')); }
  });
}
