// Writes the offline worker with the exact list of built files.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import cfg from '../src/config.js';
const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter(f => f.isFile() && f.name !== 'sw.js')
  .map(f => `${f.parentPath}/${f.name}`.replace(/\\/g, '/').replace(/^dist\//, './')).sort();
const hash = createHash('sha256'); files.forEach(f => hash.update(readFileSync('dist/' + f.slice(2))));
writeFileSync('dist/sw.js', readFileSync('scripts/sw.template.js', 'utf8').replaceAll('__NAME__', cfg.storageKey)
  .replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(files)));
console.log(`sw.js: ${files.length} files kept offline`);
