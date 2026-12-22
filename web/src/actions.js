/* Opportunity Radar · 提示、详情、选中逻辑 */
(function (R) {
  R = R || (window.Radar = window.Radar || {});
  // ---------- 小工具 ----------
  R.colorByVerdict = function (v) {
    return { worth: '#2fbf7f', watch: '#f0b232', not_worth: '#e5484d' }[v] || '#8fa2c4';
  };

  R.kwTip = function (k) {
    return `
      <div class="t-title">${k.term}</div>
      <div class="t-row"><span>综合分</span><b>${k.score}</b></div>
      <div class="t-row"><span>月搜索量</span><b>${k.volume.toLocaleString()}</b></div>
      <div class="t-row"><span>CPC</span><b>$${k.cpc}</b></div>
      <div class="t-row"><span>加权流量单价</span><b>${k.weightedCpp}</b></div>
      <div class="t-row"><span>四门通过</span><b>${k.gatesPassed}/4</b></div>
      <div class="t-row"><span>结论</span><b style="color:${R.colorByVerdict(k.verdict)}">${k.verdictLabel}</b></div>`;
  };

  R.showTip = function (ev, html) {
    const tip = document.getElementById('tooltip');
    tip.innerHTML = html;
    tip.classList.remove('hidden');
    const pad = 14;
    let x = ev.clientX + pad;
    let y = ev.clientY + pad;
    const rect = tip.getBoundingClientRect();
    if (x + rect.width > window.innerWidth - 8) x = ev.clientX - rect.width - pad;
    if (y + rect.height > window.innerHeight - 8) y = ev.clientY - rect.height - pad;
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  };
  R.hideTip = function () {
    document.getElementById('tooltip').classList.add('hidden');
  };

  // ---------- 详情卡 ----------
  R.renderDetail = function (kw) {
    const card = document.getElementById('detail-card');
    const box = document.getElementById('detail');
    if (!kw) return;
    card.classList.add('show');
    document.getElementById('detail-title').textContent = `关键词详情 · ${kw.term}`;

    const gateHtml = kw.gates
      .map(
        (g) => `
      <div class="gate-item">
        <span class="icon ${g.pass ? 'pass' : 'fail'}">${g.pass ? '✓' : '✗'}</span>
        <div>
          <div><b>${g.label}</b> <span style="color:${g.pass ? '#2fbf7f' : '#e5484d'}">${g.pass ? '通过' : '未通过'}</span></div>
          <div style="color:var(--muted);font-size:12px">${g.detail}</div>
          <div class="rule">规则: ${g.rule}</div>
        </div>
      </div>`
      )
      .join('');

    const serpHtml = (kw.serp || [])
      .map(
        (s) => `<div class="serp-item ${s.dedicated ? 'ded' : ''}"><span class="site">${s.site}</span><span class="type">${s.type}</span></div>`
      )
      .join('');

    const regHtml = kw.regions
      .slice(0, 6)
      .map(
        (r) => `<div class="dr"><span class="z">${r.zh}</span><span class="v">${r.volume.toLocaleString()} · ${(r.share * 100).toFixed(0)}% · CPP ${r.cpp}</span></div>`
      )
      .join('');

    box.innerHTML = `
      <div class="detail-grid">
        <div class="detail-box">
          <h4>四门体检</h4>
          <div class="gate-list">${gateHtml}</div>
          <div class="note-line">${kw.notes || ''}</div>
        </div>
        <div>
          <div class="detail-box" style="margin-bottom:14px">
            <h4>核心指标</h4>
            <div class="detail-meta">
              <div><span class="m-l">综合分</span><span class="m-v">${kw.score}</span></div>
              <div><span class="m-l">月搜索量</span><span class="m-v">${kw.volume.toLocaleString()}</span></div>
              <div><span class="m-l">CPC</span><span class="m-v">$${kw.cpc}</span></div>
              <div><span class="m-l">KD</span><span class="m-v">${kw.kd}</span></div>
              <div><span class="m-l">加权单价</span><span class="m-v">${kw.weightedCpp}</span></div>
              <div><span class="m-l">意图</span><span class="m-v">${kw.intentLabel}</span></div>
            </div>
          </div>
          <div class="detail-box" style="margin-bottom:14px">
            <h4>主要搜索地区</h4>
            <div class="detail-regions">${regHtml}</div>
          </div>
          <div class="detail-box">
            <h4>SERP 前十里的玩家</h4>
            <div class="serp-list">${serpHtml || '<span class="hint">暂无数据</span>'}</div>
          </div>
        </div>
      </div>`;
  };

  // ---------- 选中关键词 ----------
  R.selectKeyword = function (id) {
    R.state.focus = id;
    R.renderAll();
  };

  R.onCountryClick = function (iso) {
    const all = R.analyzed();
    let best = null;
    let bestVol = 0;
    for (const k of all) {
      const r = k.regions.find((x) => x.iso === iso);
      if (r && r.volume > bestVol) { bestVol = r.volume; best = k; }
    }
    if (best) R.selectKeyword(best.id);
  };
})(window.Radar);
