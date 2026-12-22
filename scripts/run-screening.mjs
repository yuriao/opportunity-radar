#!/usr/bin/env node
/**
 * 四门筛选引擎 CLI
 * 用法: node scripts/run-screening.mjs [--min-volume 1000] [--min-cpc 0.5] [--min-core 0.3]
 *
 * 这是第 46 期「判断一个关键词值不值得做」的可计算版本：
 *   门1 搜索量      volume >= minVolume
 *   门2 意图 & CPC  intent ∈ {commercial, transactional} 且 cpc >= minCpc
 *   门3 流量地区    高价区(CPP >= highCpp)的搜索量占比 >= minCore
 *   门4 专门站      SERP 前十中 dedicated 站占比 >= 0.4
 * 四门全过 = worth；过 3 门 = watch；≤2 门 = not_worth。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
function arg(name, def) {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
}
const RULES = {
  minVolume: Number(arg('min-volume', 1000)),
  minCpc: Number(arg('min-cpc', 0.5)),
  affordableKd: Number(arg('max-kd', 60)),
  cheapCpp: 30,
  highCpp: Number(arg('high-cpp', 45)),
  coreMarketShare: Number(arg('min-core', 0.3)),
  dedicatedThreshold: 0.4,
};

const econ = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'economies.json'), 'utf8'));
const kw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'keywords.json'), 'utf8'));
const econByIso = new Map(econ.economies.map((e) => [e.iso, e]));

function cppOf(iso) {
  return econByIso.get(iso)?.cpp ?? 1;
}

function screen(k) {
  const total = k.regions.reduce((s, r) => s + r.volume, 0) || 1;
  const weightedCpp = +(k.regions.reduce((s, r) => s + cppOf(r.iso) * r.volume, 0) / total).toFixed(1);
  const core = +(k.regions.filter((r) => cppOf(r.iso) >= RULES.highCpp).reduce((s, r) => s + r.volume, 0) / total).toFixed(4);
  const dedicated = k.serp.length ? +(k.serp.filter((s) => s.dedicated).length / k.serp.length).toFixed(2) : 0;

  const g1 = k.volume >= RULES.minVolume;
  const g2 = (k.intent === 'commercial' || k.intent === 'transactional') && k.cpc >= RULES.minCpc;
  const g3 = core >= RULES.coreMarketShare;
  const g4 = dedicated >= RULES.dedicatedThreshold && k.serp.some((s) => s.dedicated);
  const passed = [g1, g2, g3, g4].filter(Boolean).length;
  const verdict = passed === 4 ? 'worth' : passed === 3 ? 'watch' : 'not_worth';
  return { ...k, weightedCpp, core, dedicated, gates: [g1, g2, g3, g4], passed, verdict };
}

const rows = kw.keywords.map(screen).sort((a, b) => b.passed - a.passed || b.volume - a.volume);
const mark = (b) => (b ? '✓' : '✗');
const verdictZh = { worth: '值得做', watch: '可观察', not_worth: '不值得做' };

console.log('\n四门筛选结果（规则: volume≥' + RULES.minVolume + ', cpc≥' + RULES.minCpc + ', highCpp≥' + RULES.highCpp + ', core≥' + RULES.coreMarketShare + '）\n');
console.log('关键词'.padEnd(28), '量'.padStart(8), 'CPC'.padStart(6), '意图'.padEnd(6), 'KD'.padStart(4), '高价区'.padStart(7), '专门站'.padStart(6), ' 门1 门2 门3 门4', '  结论');
for (const r of rows) {
  console.log(
    r.term.padEnd(28),
    String(r.volume).padStart(8),
    String(r.cpc).padStart(6),
    r.intent.padEnd(6),
    String(r.kd).padStart(4),
    (r.core * 100).toFixed(0).padStart(6) + '%',
    (r.dedicated * 100).toFixed(0).padStart(5) + '%',
    '  ' + r.gates.map(mark).join('   '),
    '  ' + verdictZh[r.verdict]
  );
}
console.log('\n合计: worth=' + rows.filter((r) => r.verdict === 'worth').length + ', watch=' + rows.filter((r) => r.verdict === 'watch').length + ', not_worth=' + rows.filter((r) => r.verdict === 'not_worth').length);
