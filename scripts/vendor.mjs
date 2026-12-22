#!/usr/bin/env node
/**
 * 把 d3.min.js 从 npm registry 拉下来放��� web/vendor 里，离线可用。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const outDir = path.join(ROOT, 'web', 'vendor');
fs.mkdirSync(outDir, { recursive: true });

const VERSIONS = [
  { name: 'd3.min.js', url: 'https://unpkg.com/d3@7.9.0/dist/d3.min.js' },
  { name: 'world-110m.json', url: 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json' },
];

for (const v of VERSIONS) {
  const target = path.join(outDir, v.name);
  if (fs.existsSync(target) && fs.statSync(target).size > 500) {
    console.log('skip (exists)', v.name);
    continue;
  }
  const res = await fetch(v.url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`${v.name}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(target, buf);
  console.log('downloaded', v.name, (buf.length / 1024).toFixed(0) + 'KB');
}
