export const $ = (s, r = document) => r.querySelector(s);
export const h = (t, p = {}) => Object.assign(document.createElement(t), p);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const P = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/>',
  peak: '<path d="M3 20h4v-5h5v-5h5V5h4v15z"/>', cards: '<rect x="4" y="7" width="12" height="13" rx="2"/><path d="M8 7V4h12v13h-4"/>',
  book: '<path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v14"/>',
  gear: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
  speak: '<path d="M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>', check: '<path d="m5 12.5 4.5 4.500L19 7.5"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  shuffle: '<path d="M3 7h4l9 10h5M3 17h4l3-3.300M13 10.3 16 7h5M18 4l3 3-3 3M18 14l3 3-3 3"/>', chev: '<path d="m6 9 6 6 6-6"/>', back: '<path d="m14 6-6 6 6 6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', keys: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M12 10h.01M17 10h.01M8 14h8"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>', flame: '<path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.5 1.5 2 2 2 0-3-1-5 1-8z"/>',
};
export const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
let t;
export function toast(msg) { const e = $('#toast'); e.textContent = msg; e.classList.add('on'); clearTimeout(t); t = setTimeout(() => e.classList.remove('on'), 2600); }
