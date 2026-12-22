/* Opportunity Radar · 世界地图热力图 */
(function (R) {
  R = R || (window.Radar = window.Radar || {});
  let projection, pathGenerator, svgMap, gCountries, gPoints;
  // 低价=暗蓝, 高价=亮绿/青 (与"绿色=高价值"图例一致)
  const CPP_SCALE = ['#1d2c4a', '#243a63', '#2b4f86', '#2f6ea8', '#2e8bb0', '#2fae9c', '#35d19a'];

  function ensureSvg() {
    if (svgMap) return;
    const wrap = document.getElementById('map');
    svgMap = d3
      .select(wrap)
      .append('svg')
      .attr('viewBox', '0 0 960 440')
      .attr('preserveAspectRatio', 'xMidYMid meet');
    projection = d3.geoNaturalEarth1().scale(190).translate([480, 230]);
    pathGenerator = d3.geoPath().projection(projection);

    const defs = svgMap.append('defs');
    const grad = ['#e8edf7', '#a9c3e8', '#5f97d6', '#2f6fbf', '#1b3f73'];
    const lg = defs.append('linearGradient').attr('id', 'cpp-grad').attr('x1', '0%').attr('x2', '100%');
    grad.forEach((c, i) => lg.append('stop').attr('offset', (i / (grad.length - 1)) * 100 + '%').attr('stop-color', c));

    gCountries = svgMap.append('g');
    gPoints = svgMap.append('g');
  }

  // 用 interpolateRgb 手动插值（d3.scaleSequential 的 t 区间语义在不同版本里有差异）
  function cppColor(iso, byIso) {
    const e = byIso.get(iso);
    if (!e) return '#16233d';
    const t = Math.pow(e.cpp / 100, 0.55);
    const lerp = d3.interpolateRgbBasis(CPP_SCALE);
    return lerp(t);
  }

  /** dataByIso: Map<iso, {volume, keywords, cpp}> */
  function updateMap(dataByIso) {
    ensureSvg();
    const world = R.state.world;
    const feats = topojson.feature(world, world.objects.countries).features;

    gCountries
      .selectAll('path')
      .data(feats, (d) => d.id)
      .join('path')
      .attr('d', pathGenerator)
      .attr('fill', (d) => {
        const iso = isoOfFeature(d);
        if (!iso) return '#1a2740';
        return cppColor(iso, dataByIso);
      })
      .attr('stroke', '#0b1020')
      .attr('stroke-width', 0.7)
      .attr('opacity', (d) => {
        const iso = isoOfFeature(d);
        if (!iso) return 0.6;
        if (!dataByIso.has(iso)) return 0.6;
        // 非焦点关键词的地区淡化, 突出当前关键词的地区
        const kw = R.focusKw();
        const inFocused = kw && kw.regions.some((r) => r.iso === iso);
        return inFocused ? 1 : 0.45;
      })
      .attr('class', 'country')
      .style('cursor', (d) => (isoOfFeature(d) && dataByIso.has(isoOfFeature(d)) ? 'pointer' : 'default'))
      .on('mousemove', (ev, d) => {
        const iso = isoOfFeature(d);
        if (!iso) return;
        const info = dataByIso.get(iso);
        if (!info) return;
        R.showTip(ev, tipHtml(iso, info));
      })
      .on('mouseleave', () => R.hideTip())
      .on('click', (ev, d) => {
        const iso = isoOfFeature(d);
        if (iso && dataByIso.has(iso)) R.onCountryClick && R.onCountryClick(iso);
      });

    // 标注数据: 聚焦关键词时取其地区, 否则取候选池合计
    const kw = R.focusKw();
    let pinData;
    if (kw) {
      pinData = kw.regions
        .filter((r) => r.iso !== 'OTHER' && isoToCoord[r.iso] && r.share >= 0.02)
        .map((r) => ({ iso: r.iso, volume: r.volume, share: r.share, coord: isoToCoord[r.iso], cpp: r.cpp }));
    } else {
      pinData = [];
      dataByIso.forEach((info, iso) => {
        const coord = isoToCoord[iso];
        if (coord && info.volume) pinData.push({ iso, volume: info.volume, coord, cpp: info.cpp });
      });
    }

    // 聚焦关键词: 给有量的国家加亮边
    gCountries
      .selectAll('path')
      .attr('stroke', (d) => {
        const iso = isoOfFeature(d);
        const inFocused = kw && iso && kw.regions.some((r) => r.iso === iso && r.share >= 0.02);
        return inFocused ? '#e8f3ff' : '#0b1020';
      })
      .attr('stroke-width', (d) => {
        const iso = isoOfFeature(d);
        const inFocused = kw && iso && kw.regions.some((r) => r.iso === iso && r.share >= 0.02);
        return inFocused ? 1.2 : 0.7;
      });

    // 标签层：用屏幕坐标绘制气泡与文字（避免 SVG 多级 transform 互相覆盖）
    const wrap = document.getElementById('map');
    let labelLayer = wrap.querySelector('.map-labels');
    if (!labelLayer) {
      labelLayer = document.createElement('div');
      labelLayer.className = 'map-labels';
      wrap.appendChild(labelLayer);
    }
    const svgNode = svgMap.node();
    const ctm = svgNode.getScreenCTM();
    const wrapRect = wrap.getBoundingClientRect();
    labelLayer.innerHTML = '';
    pinData.forEach((d) => {
      const pp = projection(d.coord);
      const sx = ctm.a * pp[0] + ctm.c * pp[1] + ctm.e - wrapRect.left;
      const sy = ctm.b * pp[0] + ctm.d * pp[1] + ctm.f - wrapRect.top;
      // 气泡用 pill 形（宽度自适应文字），避免数字被圆形裁切
      const pad = d.volume >= 20000 ? 9 : 6;
      const fs = d.volume >= 20000 ? 12 : d.volume >= 5000 ? 10 : 9;
      const chip = document.createElement('div');
      chip.className = 'map-pin ' + (kw ? (d.cpp >= 45 ? 'hi' : 'lo') : 'lo');
      chip.style.left = sx + 'px';
      chip.style.top = sy + 'px';
      chip.style.fontSize = fs + 'px';
      chip.style.padding = `0 ${pad}px`;
      chip.style.height = (fs + 12) + 'px';
      chip.style.lineHeight = (fs + 12) + 'px';
      chip.textContent = R.fmt(d.volume);
      chip.title = `${d.iso} · ${d.volume.toLocaleString()}${kw && d.share ? ` · ${(d.share * 100).toFixed(0)}%` : ''}`;
      labelLayer.appendChild(chip);
    });
  }

  function isoOfFeature(d) {
    return R.ISO_BY_WORLD_NAME[d.properties.name] || null;
  }

  function tipHtml(iso, info) {
    const e = R.state.data.economies.find((x) => x.iso === iso);
    return `
      <div class="t-title">${e ? e.zh : iso} <span style="color:var(--dim)">${iso}</span></div>
      <div class="t-row"><span>流量单价指数</span><b>${info.cpp}</b></div>
      <div class="t-row"><span>候选池月搜索量</span><b>${info.volume.toLocaleString()}</b></div>
      <div class="t-row"><span>覆盖关键词</span><b>${info.keywords} 个</b></div>
      <div class="t-row"><span>市场档位</span><b>${e ? e.tierLabel : '—'}</b></div>`;
  }

  R.renderMap = function (dataByIso) {
    ensureSvg();
    updateMap(dataByIso);
    const modeEl = document.getElementById('map-mode');
    const noteEl = document.getElementById('map-note');
    const kw = R.focusKw();
    if (kw && modeEl) {
      modeEl.textContent = `关键词分布 · ${kw.term}`;
      noteEl.textContent = '气泡 = 该国月搜索量｜绿色 = 高价区(CPP≥45)｜蓝色 = 其他地区';
    } else if (modeEl) {
      modeEl.textContent = '候选池全部分布';
      noteEl.textContent = '气泡 = 候选池月搜索量合计';
    }
  };

  // 常见国家/地区的大致经纬度（用于在地图上打点）
  const isoToCoord = {
    US: [-98, 39], GB: [-2, 54], DE: [10, 51], FR: [2, 46], CA: [-100, 57], AU: [134, -25],
    JP: [138, 36], KR: [127.5, 36], CN: [104, 35], IN: [78, 22], BD: [90, 24], PK: [69, 30],
    PH: [122, 12], ID: [115, -3], VN: [106, 16], TH: [101, 15], MY: [102, 4], SG: [104, 1.35],
    HK: [114, 22], TW: [121, 23.5], BR: [-52, -10], MX: [-102, 23], AR: [-64, -34], CL: [-71, -35],
    CO: [-74, 4], PE: [-76, -10], ZA: [24, -29], NG: [8, 9], KE: [37, 0], EG: [30, 27],
    MA: [-7, 32], SA: [45, 24], AE: [54, 24], QA: [51, 25], IL: [35, 31], TR: [33, 39],
    RU: [100, 62], UA: [31, 49], PL: [19, 52], CZ: [15, 49.5], SK: [19, 48.7], HU: [19, 47],
    RO: [25, 46], BG: [25, 42.7], GR: [22, 39], PT: [-8, 39.5], ES: [-4, 40], IT: [12, 42],
    NL: [5, 52], BE: [4, 50.5], CH: [8, 47], AT: [14, 47.5], IE: [-8, 53], DK: [10, 56],
    SE: [15, 62], NO: [8, 61], FI: [26, 64], IS: [-19, 65], NZ: [172, -41], EE: [25, 58.5],
    LV: [24, 56.9], LT: [24, 55.3], HR: [15.5, 45.1], RS: [20, 44.9], BY: [28, 53.5],
    LK: [80.7, 7.9], NP: [84, 28], KH: [105, 12.5], MM: [96, 21], LA: [103, 18], GH: [-1, 7.9],
    TZ: [35, -6], ET: [39, 9], MZ: [35, -18], NA: [17, -22], PA: [-80, 9], CR: [-84, 10],
    UY: [-56, -33], LU: [6, 49.8], MT: [14.5, 35.9], CY: [33, 35.2], KW: [47.5, 29.4],
    OM: [57, 21], BH: [50.5, 26], SI: [14.5, 46.1], JO: [36, 31],
  };

  R.isoToCoord = isoToCoord;
})(window.Radar);
