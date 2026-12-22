/* Opportunity Radar · 入口：加载数据 → 渲染全部视图 */
(function (R) {
  R = R || (window.Radar = window.Radar || {});

  R.renderAll = function () {
    const kw = R.focusKw();
    R.renderKpis();
    R.renderCase();
    R.renderFilters();
    R.renderMap(R.buildCountryStats());
    R.renderRegions(kw);
    R.renderScatter();
    R.renderRadar(kw);
    R.renderTable();
    R.renderDetail(kw);
    R.renderFooter();
    const rc = document.getElementById('btn-clear-focus');
  };

  /** 当前候选池在各经济体的搜索量汇总（用于地图热力） */
  R.buildCountryStats = function () {
    const map = new Map();
    for (const k of R.analyzed()) {
      for (const r of k.regions) {
        if (r.iso === 'OTHER') continue;
        const cur = map.get(r.iso) || { iso: r.iso, cpp: r.cpp, volume: 0, keywords: 0 };
        cur.volume += r.volume;
        cur.keywords += 1;
        cur.cpp = r.cpp;
        map.set(r.iso, cur);
      }
    }
    return map;
  };

  R.renderFooter = function () {
    const m = R.state.data.meta;
    document.getElementById('footer-sources').textContent =
      '数据来源: ' + m.sources.map((s) => `${s.name}（${s.note}）`).join(' · ') + ' ｜ 生成日期: ' + m.generatedAt;
  };

  async function boot() {
    const [data, world] = await Promise.all([
      fetch('data/dataset.json').then((r) => r.json()),
      fetch('vendor/world-110m.json').then((r) => r.json()),
    ]);
    R.state.data = data;
    R.state.world = world;
    R.state.catalog = data.keywords.map((k) => ({ ...k }));
    R.state.rules = { ...data.rules };
    R.DEFAULT_RULES = { ...data.rules };
    // 有一个被看穿的示例故事 -> 默认聚焦到原文案例，用户更容易理解
    R.state.focus = lookupId(R.state.data.meta.caseStudy?.keyword || '') || (R.state.data.keywords[0] && R.state.data.keywords[0].id);

    R.initUI();
    R.renderAll();
  }

  function lookupId(term) {
    const hit = R.state.data.keywords.find((k) => k.term === term);
    return hit ? hit.id : null;
  }

  R.showTip = R.showTip || function () {};
  R.hideTip = R.hideTip || function () {};

  boot().catch((err) => {
    console.error(err);
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div style="padding:24px;color:#e5484d">加载数据失败：${err.message}<br/>请用本地服务器打开（npm run serve），不要直接双击 index.html。</div>`
    );
  });
})(window.Radar);
