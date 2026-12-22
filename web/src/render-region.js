/* Opportunity Radar · 地区拆解 (右侧列表) */
(function (R) {
  R = R || (window.Radar = window.Radar || {});
  R.renderRegions = function (kw) {
    const box = document.getElementById('region-bars');
    const title = document.getElementById('focus-title');
    title.textContent = kw ? `地区拆解 · ${kw.term}` : '地区拆解';
    if (!kw) { box.innerHTML = ''; return; }

    const total = kw.regions.reduce((s, r) => s + r.volume, 0) || 1;
    const max = Math.max(...kw.regions.map((r) => r.volume));
    const rows = kw.regions
      .slice()
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 8);

    box.innerHTML =
      rows
        .map((r) => {
          const pct = (r.volume / total) * 100;
          const hppShare = Math.min(100, (r.volume / max) * 100);
          const isOther = r.iso === 'OTHER';
          return `
        <div class="region-row" data-iso="${r.iso}">
          <div class="region-top">
            <span class="z">${isOther ? '其他国家' : r.zh} <span style="color:var(--dim)">${r.iso === 'OTHER' ? '' : r.iso}</span></span>
            <span class="v">${R.fmt(r.volume)} · ${pct.toFixed(0)}%</span>
          </div>
          <div class="region-bar"><span class="seg vol" style="width:${hppShare}%"></span></div>
          <div class="region-meta">
            <span style="color:${r.cpp >= 45 ? '#2fbf7f' : r.cpp >= 25 ? '#f0b232' : '#63769a'}">单价指数 ${r.cpp}</span>
            <span>${r.tierLabel}</span>
            ${!isOther && r.gdp ? `<span>人均 $${R.fmt(r.gdp)}</span>` : ''}
          </div>
        </div>`;
        })
        .join('') +
      `<div class="hint" style="margin-top:8px">合计 ${R.fmt(total)} / 月 · 高价区(CPP≥${R.state.rules.highCpp})占比 <b style="color:${kw.coreMarketShare >= R.state.rules.coreMarketShare ? '#2fbf7f' : '#e5484d'}">${(kw.coreMarketShare * 100).toFixed(0)}%</b></div>`;

    box.querySelectorAll('.region-row').forEach((el) => {
      el.addEventListener('click', () => {
        const iso = el.dataset.iso;
        if (iso && iso !== 'OTHER') R.onCountryClick && R.onCountryClick(iso);
      });
    });
  };
})(window.Radar);
