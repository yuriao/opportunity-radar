/* Opportunity Radar · 顶部 KPI 与案例卡片 */
(function (R) {
  R = R || (window.Radar = window.Radar || {});
  function renderKpis() {
    const el = document.getElementById('kpis');
    const list = R.activeKeywords();
    const all = R.analyzed();
    const worth = all.filter((k) => k.verdict === 'worth').length;
    const totalVol = all.reduce((s, k) => s + k.volume, 0);
    const avgCpp = all.length ? all.reduce((s, k) => s + k.weightedCpp, 0) / all.length : 0;
    const top = list[0];
    const cards = [
      { label: '候选关键词', val: all.length, sub: `${R.state.data.economies.length} 个经济体 · 全球市场`, cls: '' },
      { label: '值得做', val: worth, sub: `${all.length - worth} 个待观察 / 淘汰`, cls: 'green' },
      { label: '最高综合分', val: top ? top.score.toFixed(1) : '—', sub: top ? top.term : '—', cls: 'accent' },
      { label: '候选池月搜索量', val: R.fmt(totalVol), sub: '全部关键词合计', cls: '' },
      { label: '平均流量单价', val: avgCpp.toFixed(1), sub: 'CPP 加权指数（美国≈54）', cls: 'amber' },
    ];
    el.innerHTML = cards
      .map(
        (c) => `
      <div class="kpi ${c.cls}">
        <div class="k-label">${c.label}</div>
        <div class="k-val">${c.val}</div>
        <div class="k-sub">${c.sub}</div>
      </div>`
      )
      .join('');
  }

  function renderCase() {
    const el = document.getElementById('case-card');
    const c = R.state.data.meta.caseStudy;
    if (!c) { el.classList.add('hidden'); return; }
    el.innerHTML = `
      <div class="case-grid">
        <div>
          <h3>📌 原文示范案例 · <span class="case-kw">${c.keyword}</span></h3>
          <p>${c.source} 拿这个词逐条过了四门筛选：<b>只过了第一门（搜索量）</b>，其余三门全挂。</p>
          <p>这条结论就是本平台四门模型的"回归测试"：模型算出的结果必须与原文一致。</p>
          <p class="case-verdict">→ ${c.conclusion}</p>
        </div>
        <div class="case-nums">
          <div class="case-num"><div class="n">${R.fmt(c.data.volume)}</div><div class="l">美国月搜索量</div></div>
          <div class="case-num"><div class="n">${Math.round(c.data.indiaShare * 100)}%</div><div class="l">印度占比</div></div>
          <div class="case-num"><div class="n">$${c.data.cpc}</div><div class="l">CPC</div></div>
          <div class="case-num"><div class="n">${c.data.kd}</div><div class="l">关键词难度</div></div>
        </div>
      </div>`;
  }

  R.renderKpis = renderKpis;
  R.renderCase = renderCase;
})(window.Radar);
