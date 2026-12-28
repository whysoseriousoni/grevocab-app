// The pile as a staircase: one step per day, as tall as every word unlocked so far.
import { S, isKnown } from './store.js';
export function mountain() {
  const sizes = S.days.map(d => d.length), n = sizes.length, cols = Math.max(12, n + Math.max(2, Math.round(n * .15)));
  const cum = [], known = []; let c = 0, k = 0;
  S.days.forEach(d => { c += d.length; k += d.filter(isKnown).length; cum.push(c); known.push(k); });
  const ghost = i => c + (i - n + 1) * S.perDay, max = Math.max(ghost(cols - 1), 1), W = 340, H = 150, w = W / cols, y = v => H - (v / max) * (H - 12);
  let g = '';
  for (let i = 0; i < cols; i++) {
    const x = i * w, gap = w > 6 ? 1.5 : 0;
    if (i >= n) { g += `<rect class="mg" x="${x}" y="${y(ghost(i))}" width="${w - gap}" height="${H - y(ghost(i))}"/>`; continue; }
    const top = y(cum[i]), prev = i ? y(cum[i - 1]) : H, kn = y(known[i]);
    g += `<rect class="ml" x="${x}" y="${top}" width="${w - gap}" height="${H - top}"/><rect class="mk" x="${x}" y="${kn}" width="${w - gap}" height="${H - kn}"/>`;
    if (i === n - 1) g += `<rect class="mt" x="${x}" y="${top}" width="${w - gap}" height="${Math.max(3, Math.min(prev, kn) - top)}"/>`;
  }
  return `<svg class="mount" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Staircase of ${n} day${n > 1 ? 's' : ''}, ${c} words, ${k} known">${g}</svg><p class="key"><em><i class="mk"></i>known</em><em><i class="mt"></i>today's step</em><em><i class="ml"></i>still learning</em><em><i class="mg"></i>days ahead</em></p>`;
}
