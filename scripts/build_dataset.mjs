#!/usr/bin/env node
/**
 * Opportunity Radar 数据构建脚本
 * 输入: data/economies.json (世界银行 GDP PPP 人均, 见 fetch_worldbank.py)
 *       data/keywords.json  (关键词样本库)
 * 输出: web/data/dataset.json (前端直接消费)
 *
 * 核心: 把「AI 教我做出海」第 46 期的四条筛选标准落成可计算、可视化的模型。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const webData = path.join(ROOT, 'web', 'data');
fs.mkdirSync(webData, { recursive: true });

const econRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'economies.json'), 'utf8'));
const kwRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'keywords.json'), 'utf8'));

const econByIso = new Map(econRaw.economies.map((e) => [e.iso, e]));

const RULES = {
  minVolume: 1000, // 门1: 搜索量门槛
  minCpc: 0.5, // 门2: CPC 门槛
  highCpp: 45, // 门3: 高价区线 (CPP Index >= 45)
  coreMarketShare: 0.3, // 门3: 高价区流量占比门槛
  dedicatedThreshold: 0.4, // 门4: SERP 专门站占比门槛
  maxKdGuard: 70, // 提示线: KD 过高会阻止新站（仅展示用途）
};

const INTENT_ZH = {
  commercial: '商业',
  transactional: '交易',
  informational: '信息',
  navigational: '导航',
};

const VERDICT_ZH = { worth: '值得做', watch: '可观察', not_worth: '不值得做' };

function cppOf(iso) {
  return econByIso.get(iso)?.cpp ?? 1;
}

/** 把 regions 补齐经济体信息 */
function buildRegions(regions) {
  const total = regions.reduce((s, r) => s + r.volume, 0) || 1;
  const list = regions.map((r) => {
    const e = econByIso.get(r.iso);
    return {
      iso: r.iso,
      volume: r.volume,
      share: +(r.volume / total).toFixed(4),
      zh: e ? e.zh : r.iso === 'OTHER' ? '其他国家' : r.iso,
      en: e ? e.en : 'Other',
      tier: e ? e.tier : 'T3',
      tierLabel: e ? e.tierLabel : '走量',
      gdp: e ? e.gdpPppPc : null,
      cpp: e ? e.cpp : 1,
    };
  });
  list.sort((a, b) => b.volume - a.volume);
  return { total, list };
}

function screenKeyword(k) {
  const { total, list } = buildRegions(k.regions);
  const vol = k.volume || 0;
  const cpc = k.cpc || 0;
  const kd = k.kd || 100;
  const wCpp = +(list.reduce((s, r) => s + r.cpp * r.volume, 0) / total).toFixed(1);
  const core = +(list.filter((r) => r.cpp >= RULES.highCpp).reduce((s, r) => s + r.volume, 0) / total).toFixed(4);
  const dedCount = k.serp.filter((s) => s.dedicated).length;
  const ded = +(dedCount / Math.max(1, k.serp.length)).toFixed(2);

  // ---------- 四门（第 46 期原文）----------
  const gates = [
    {
      key: 'volume',
      label: '搜索量',
      pass: vol >= RULES.minVolume,
      detail: `${vol.toLocaleString()} / 月`,
      rule: `≥ ${RULES.minVolume.toLocaleString()} / 月`,
    },
    {
      key: 'intent_cpc',
      label: '意图 & CPC',
      pass: (k.intent === 'commercial' || k.intent === 'transactional') && cpc >= RULES.minCpc,
      detail: `${INTENT_ZH[k.intent] || k.intent} · CPC $${cpc}`,
      rule: `非信息/导航 且 CPC ≥ $${RULES.minCpc}`,
    },
    {
      key: 'geo',
      label: '流量地区',
      pass: core >= RULES.coreMarketShare,
      detail: `高价区占比 ${(core * 100).toFixed(0)}% · 加权单价 ${wCpp}`,
      rule: `高价区(CPP≥${RULES.highCpp})占比 ≥ ${(RULES.coreMarketShare * 100).toFixed(0)}%`,
    },
    {
      key: 'serp',
      label: '有无专门站',
      pass: ded >= RULES.dedicatedThreshold,
      detail: `SERP 专门站占比 ${(ded * 100).toFixed(0)}%`,
      rule: `SERP 前十中专门站占比 ≥ ${(RULES.dedicatedThreshold * 100).toFixed(0)}%`,
    },
  ];
  const passed = gates.filter((g) => g.pass).length;
  const verdict = passed === 4 ? 'worth' : passed === 3 ? 'watch' : 'not_worth';

  // ---------- 0-100 综合分（自创，仅供排序，不是原文指标）----------
  // 五个维度: 流量 25 / 单价 25 / 意图 20 / 难度 15 / 竞争信号 15
  const sVolume = Math.min(25, (Math.log10(Math.max(1, vol)) / Math.log10(300000)) * 25);
  const sCpc = Math.min(25, (Math.log10(1 + cpc * 10) / Math.log10(1 + 10 * 10)) * 25);
  const sIntent = k.intent === 'transactional' ? 20 : k.intent === 'commercial' ? 18 : k.intent === 'informational' ? 8 : 4;
  const sKd = Math.max(0, 15 * (1 - Math.min(1, kd / 100)));
  const sComp = Math.max(0, 15 * (1 - Math.min(1, ded)));
  const score = +(sVolume + sCpc + sIntent + sKd + sComp).toFixed(1);

  const dims = [
    { key: 'volume', label: '搜索量', score: +sVolume.toFixed(1), max: 25 },
    { key: 'cpc', label: '流量单价', score: +sCpc.toFixed(1), max: 25 },
    { key: 'intent', label: '意图质量', score: +sIntent.toFixed(1), max: 20 },
    { key: 'kd', label: '难度', score: +sKd.toFixed(1), max: 15 },
    { key: 'comp', label: '竞争信号', score: +sComp.toFixed(1), max: 15 },
  ];

  const failed = gates.filter((g) => !g.pass).map((g) => g.detail);

  return {
    ...k,
    volume: vol,
    cpc,
    kd,
    intentLabel: INTENT_ZH[k.intent] || k.intent,
    regions: list,
    regionTotal: total,
    weightedCpp: wCpp,
    coreMarketShare: core,
    dedicatedShare: ded,
    gates,
    gatesPassed: passed,
    score,
    dims,
    verdict,
    verdictLabel: VERDICT_ZH[verdict],
    reason: failed.length ? `未过: ${failed.join(' ; ')}` : '四门全过: 量、钱、地区、竞争面都成立，建议优先验证。',
  };
}

const keywords = kwRaw.keywords.map(screenKeyword).sort((a, b) => b.score - a.score);

// ---------- 经济体聚合 ----------
const econList = econRaw.economies.map((e) => ({ ...e, volume: 0, keywords: 0 }));
const econOut = new Map(econList.map((e) => [e.iso, e]));
for (const k of keywords) {
  for (const r of k.regions) {
    const t = econOut.get(r.iso);
    if (t) {
      t.volume += r.volume;
      t.keywords += 1;
    }
  }
}

const dataset = {
  meta: {
    title: 'Opportunity Radar',
    subtitle: '基于「AI 教我做出海」第 46 期四门筛选模型 · 全球关键词商机可视化',
    generatedAt: '2026-12-22',
    rules: RULES,
    sources: [
      { name: '关键词样本', file: 'data/keywords.json', note: '公开关键词数据快照（可替换为 Semrush / Ahrefs 导出）' },
      { name: '经济体购买力', file: 'data/economies.json', note: 'World Bank API · GDP per capita, PPP (2023)' },
    ],
    methodology: '四门: ①搜索量≥1000 ②意图非信息/导航且CPC≥$0.5 ③高价区(CPP≥45)流量占比≥30% ④SERP专门站占比≥40%。四门全过=值得做，过3门=可观察，≤2门=不值得做。0-100 综合分为本次可视化自创排序指标。',
    caseStudy: {
      keyword: 'youtube banner size',
      source: '「AI 教我做出海」第 46 期 · 旺旺',
      conclusion: '四门只过一门（搜索量）→ 不值得做',
      data: { volume: 14800, globalVolume: 128200, cpc: 0.5, kd: 35, indiaShare: 0.471, indiaVolume: 60500 },
    },
  },
  rules: RULES,
  intents: INTENT_ZH,
  economies: econList,
  keywords,
};

fs.writeFileSync(path.join(webData, 'dataset.json'), JSON.stringify(dataset, null, 2), 'utf8');

console.log('✓ web/data/dataset.json 已生成');
console.log(`  关键词 ${keywords.length} 个 · 经济体 ${econList.length} 个`);
for (const k of keywords) {
  console.log(`  [${k.verdictLabel}] ${k.term.padEnd(30)} score=${String(k.score).padStart(5)} gates=${k.gatesPassed}/4 wCPP=${k.weightedCpp}`);
}
