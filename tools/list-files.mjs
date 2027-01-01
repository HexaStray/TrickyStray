// node tools/list-files.mjs
// Writes the offline file list into site/sw.js, with a new cache name when anything changed.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../site/', import.meta.url));
const walk = d => readdirSync(root + d, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? walk(`${d}/${f.name}`) : [`${d}/${f.name}`]));
// The other engines are big and get saved the first time somebody plays them
const files = ['index.html', 'manifest.json', ...walk('app'), ...walk('assets'), ...walk('engines')].filter(f => !/LICENSE|README|\.txt$/.test(f) && !(f.startsWith('engines/') && !f.includes('stockfish-19'))).sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(root + f));
const sw = readFileSync(root + 'sw.js', 'utf8')
  .replace(/const CACHE = '.*';/, `const CACHE = 'trickystray-${hash.digest('hex').slice(0, 10)}';`)
  .replace(/const FILES = \[[^]*?\];/, `const FILES = [\n  './',\n${files.map(f => `  '${f}'`).join(',\n')}\n];`);
writeFileSync(root + 'sw.js', sw);
console.log(`${files.length} files`);
