/* Opportunity Radar · 状态与数据层 */
window.Radar = window.Radar || {};

(function (R) {
  const DEFAULT_RULES = {
    minVolume: 1000,
    minCpc: 0.5,
    highCpp: 45,
    coreMarketShare: 0.3,
    dedicatedThreshold: 0.4,
  };

  R.state = {
    data: null,
    world: null, // topojson 对象
    rules: { ...DEFAULT_RULES },
    catalog: [], // 原始关键词（未按 rules 重算）
    focus: null, // 选中的关键词 id
    filter: 'all', // all | worth | watch | not_worth
    sortKey: 'score',
    sortDir: 'desc',
  };
  R.DEFAULT_RULES = DEFAULT_RULES;

  R.WORLD_NAME = {
    US: 'United States of America', GB: 'United Kingdom', DE: 'Germany', FR: 'France',
    CA: 'Canada', AU: 'Australia', JP: 'Japan', KR: 'South Korea', CN: 'China',
    IN: 'India', BD: 'Bangladesh', PK: 'Pakistan', PH: 'Philippines', ID: 'Indonesia',
    VN: 'Vietnam', TH: 'Thailand', MY: 'Malaysia', SG: 'Singapore', HK: 'China',
    TW: 'Taiwan', BR: 'Brazil', MX: 'Mexico', AR: 'Argentina', CL: 'Chile',
    CO: 'Colombia', PE: 'Peru', ZA: 'South Africa', NG: 'Nigeria', KE: 'Kenya',
    EG: 'Egypt', MA: 'Morocco', SA: 'Saudi Arabia', AE: 'United Arab Emirates',
    QA: 'Qatar', KW: 'Kuwait', IL: 'Israel', OM: 'Oman', BH: 'Bahrain',
    TR: 'Turkey', RU: 'Russia', UA: 'Ukraine', BY: 'Belarus', RS: 'Serbia',
    PL: 'Poland', CZ: 'Czechia', SK: 'Slovakia', SI: 'Slovenia', HR: 'Croatia',
    HU: 'Hungary', RO: 'Romania', BG: 'Bulgaria', GR: 'Greece', PT: 'Portugal',
    ES: 'Spain', IT: 'Italy', NL: 'Netherlands', BE: 'Belgium', CH: 'Switzerland',
    AT: 'Austria', IE: 'Ireland', DK: 'Denmark', SE: 'Sweden', NO: 'Norway',
    FI: 'Finland', IS: 'Iceland', LU: 'Luxembourg', EE: 'Estonia', LV: 'Latvia',
    LT: 'Lithuania', NZ: 'New Zealand', MT: 'Malta', CY: 'Cyprus', LK: 'Sri Lanka',
    NP: 'Nepal', KH: 'Cambodia', MM: 'Myanmar', LA: 'Laos', GH: 'Ghana',
    TZ: 'Tanzania', ET: 'Ethiopia', MZ: 'Mozambique', NA: 'Namibia', PA: 'Panama',
    CR: 'Costa Rica', UY: 'Uruguay',
  };

  // 反向索引: 地图上的国家名 -> 我们的 ISO2
  R.ISO_BY_WORLD_NAME = Object.fromEntries(
    Object.entries(R.WORLD_NAME).map(([iso, name]) => [name, iso])
  );
  R.NAME_FIX = { 'Czechia': 'CZ', 'United States of America': 'US', 'United Kingdom': 'GB' };

  R.cppOf = function (iso) {
    const e = (R.state.data.economies || []).find((x) => x.iso === iso);
    return e ? e.cpp : 1;
  };

  /** 依据当前 rules 重算四门、结论与综合分 */
  R.rescreen = function (kw) {
    const rules = R.state.rules;
    const vol = kw.volume || 0;
    const cpc = kw.cpc || 0;
    const kd = kw.kd || 100;
    const ded = kw.dedicatedShare || 0;
    const core = kw.coreMarketShare || 0;

    const gates = [
      { key: 'volume', label: '搜索量', pass: vol >= rules.minVolume, detail: `${vol.toLocaleString()} / 月`, rule: `≥ ${rules.minVolume.toLocaleString()} / 月` },
      { key: 'intent_cpc', label: '意图 & CPC', pass: (kw.intent === 'commercial' || kw.intent === 'transactional') && cpc >= rules.minCpc, detail: `${kw.intentLabel} · CPC $${cpc}`, rule: `非信息/导航 且 CPC ≥ $${rules.minCpc}` },
      { key: 'geo', label: '流量地区', pass: core >= rules.coreMarketShare, detail: `高价区占比 ${(core * 100).toFixed(0)}% · 加权单价 ${kw.weightedCpp}`, rule: `高价区(CPP≥${rules.highCpp})占比 ≥ ${(rules.coreMarketShare * 100).toFixed(0)}%` },
      { key: 'serp', label: '有无专门站', pass: ded >= rules.dedicatedThreshold, detail: `SERP 专门站占比 ${(ded * 100).toFixed(0)}%`, rule: `SERP 前十中专门站占比 ≥ ${(rules.dedicatedThreshold * 100).toFixed(0)}%` },
    ];
    const passed = gates.filter((g) => g.pass).length;

    // 综合分（自创排序指标，不随规则变）
    const sVolume = Math.min(25, (Math.log10(Math.max(1, vol)) / Math.log10(300000)) * 25);
    const sCpc = Math.min(25, (Math.log10(1 + cpc * 10) / Math.log10(1 + 10 * 10)) * 25);
    const sIntent = kw.intent === 'transactional' ? 20 : kw.intent === 'commercial' ? 18 : kw.intent === 'informational' ? 8 : 4;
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

    // 判定: 四门全过=值得做; 3门=可观察; ≤2门=不值得做
    const verdict = passed === 4 ? 'worth' : passed === 3 ? 'watch' : 'not_worth';
    const failed = gates.filter((g) => !g.pass).map((g) => g.detail);
    return {
      ...kw,
      gates,
      gatesPassed: passed,
      score,
      dims,
      verdict,
      verdictLabel: { worth: '值得做', watch: '可观察', not_worth: '不值得做' }[verdict],
      reason: failed.length ? `未过: ${failed.join(' ; ')}` : '四门全过: 量、钱、地区、竞争面都成立，建议优先验证。',
      verdictBasis: `四门通过 ${passed}/4`, 
    };
  };

  R.analyzed = function () {
    if (!R.state.data) return [];
    return R.state.catalog.map(R.rescreen);
  };

  R.activeKeywords = function () {
    let list = R.analyzed();
    if (R.state.filter !== 'all') list = list.filter((k) => k.verdict === R.state.filter);
    const key = R.state.sortKey;
    const dir = R.state.sortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
      const av = a[key] ?? 0;
      const bv = b[key] ?? 0;
      if (typeof av === 'string') return av.localeCompare(bv) * dir;
      return (av - bv) * dir;
    });
    return list;
  };

  R.focusKw = function () {
    const list = R.analyzed();
    if (!list.length) return null;
    let kw = R.state.focus ? list.find((k) => k.id === R.state.focus) : null;
    if (!kw) kw = list[0];
    return kw;
  };

  R.fmt = function (n) {
    if (n == null) return '—';
    if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'K';
    return String(n);
  };
})(window.Radar);
