// node tools/list-files.mjs
// Writes the offline file list into site/sw.js, with a new cache name when anything changed.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../site/', import.meta.url));
const walk = d => readdirSync(root + d, { withFileTypes: true }).flatMap(f => (f.isDirectory() ? walk(`${d}/${f.name}`) : [`${d}/${f.name}`]));
const files = ['index.html', 'manifest.json', ...walk('app'), ...walk('assets'), ...walk('engines')].filter(f => !/LICENSE|README|\.txt$/.test(f)).sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(root + f));
const sw = readFileSync(root + 'sw.js', 'utf8')
  .replace(/const CACHE = '.*';/, `const CACHE = 'trickystray-${hash.digest('hex').slice(0, 10)}';`)
  .replace(/const FILES = \[[^]*?\];/, `const FILES = [\n  './',\n${files.map(f => `  '${f}'`).join(',\n')}\n];`);
writeFileSync(root + 'sw.js', sw);
console.log(`${files.length} files`);
