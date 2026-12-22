/* Opportunity Radar · 商机散点图 */
(function (R) {
  R = R || (window.Radar = window.Radar || {});
  R.renderScatter = function () {
    const list = R.analyzed();
    const host = document.getElementById('scatter');
    host.innerHTML = '';

    const W = 680, H = 380;
    const M = { top: 26, right: 26, bottom: 44, left: 56 };
    const iw = W - M.left - M.right;
    const ih = H - M.top - M.bottom;

    const svg = d3.select(host).append('svg').attr('viewBox', `0 0 ${W} ${H}`);
    const g = svg.append('g').attr('transform', `translate(${M.left},${M.top})`);

    const maxVol = Math.max(...list.map((k) => k.volume), 10000);
    const x = d3.scaleLog().domain([2000, maxVol * 2.2]).range([0, iw]);
    const minCpp = Math.min(...list.map((k) => k.weightedCpp));
    const maxCpp = Math.max(...list.map((k) => k.weightedCpp));
    const y = d3.scaleLinear().domain([Math.max(0, minCpp - 5), maxCpp + 5]).range([ih, 0]).nice();

    // 网格
    const yTicks = y.ticks(5);
    g.append('g').attr('class', 'grid')
      .selectAll('line')
      .data(yTicks)
      .join('line')
      .attr('x1', 0).attr('x2', iw)
      .attr('y1', (d) => y(d)).attr('y2', (d) => y(d))
      .attr('stroke', 'rgba(255,255,255,.05)');

    // 高价区阈值线
    const hp = R.state.rules.highCpp;
    g.append('line')
      .attr('x1', 0).attr('x2', iw)
      .attr('y1', y(Math.min(hp, maxCpp + 5))).attr('y2', y(Math.min(hp, maxCpp + 5)))
      .attr('stroke', '#2fbf7f').attr('stroke-dasharray', '4 4').attr('opacity', 0.55);
    g.append('text')
      .attr('x', iw - 4).attr('y', y(Math.min(hp, maxCpp + 5)) - 6)
      .attr('text-anchor', 'end').attr('fill', '#2fbf7f').attr('font-size', 10)
      .text(`高价区门槛 CPP ≥ ${hp}`);

    // 轴
    g.append('g').attr('class', 'axis').call(d3.axisBottom(x).ticks(5, '~s')).attr('transform', `translate(0,${ih})`);
    g.append('g').attr('class', 'axis').call(d3.axisLeft(y).ticks(5));
    g.append('text').attr('class', 'axis-label').attr('x', iw).attr('y', ih + 38).attr('text-anchor', 'end')
      .text('月搜索量（对数刻度）');
    g.append('text').attr('class', 'axis-label').attr('x', 0).attr('y', -10)
      .text('流量单价指数（CPP，加权）');

    // 气泡
    const rScale = d3.scaleSqrt().domain([0, Math.max(...list.map((k) => k.cpc), 1)]).range([7, 20]);
    // 标签: 用数据坐标偏移 + 引线，自动避让
    // 标签放置: 先算气泡占位, 再尝试若干候选方位, 选不与其它气泡/标签冲突的位置
    const pts = list.map((d) => ({
      id: d.id,
      term: d.term,
      cx: x(d.volume),
      cy: y(d.weightedCpp),
      r: rScale(d.cpc),
    }));

    const overlaps = (a, b) => !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
    const placed = []; // 已放置的标签盒

    // 先把气泡盒加入障碍
    const obstacles = pts.map((p) => ({ x: p.cx - p.r, y: p.cy - p.r, w: p.r * 2, h: p.r * 2 }));

    const CANDIDATES = [
      { dx: 0, dy: -1, name: 'top' },
      { dx: 0, dy: 1, name: 'bottom' },
      { dx: 1, dy: 0, name: 'right' },
      { dx: -1, dy: 0, name: 'left' },
      { dx: 1, dy: -0.6, name: 'top-right' },
      { dx: -1, dy: -0.6, name: 'top-left' },
      { dx: 1, dy: 0.6, name: 'bottom-right' },
      { dx: -1, dy: 0.6, name: 'bottom-left' },
    ];

    function placeLabel(p) {
      const textW = p.term.length * 5.6 + 6;
      const h = 16;
      let best = null;
      // 距离从近到远
      const dists = [p.r + 10, p.r + 22, p.r + 34, p.r + 46];
      for (const dist of dists) {
        for (const c of CANDIDATES) {
          const len = Math.hypot(c.dx, c.dy);
          const ux = c.dx / len, uy = c.dy / len;
          const lx = p.cx + ux * (dist + textW / 2 * (ux ? 1 : 0));
          const ly = p.cy + uy * (dist + h / 2);
          const ax = ux === 0 ? lx + textW / 2 : lx;
          const ay = ly + h / 2;
          const box = { x: ax - textW / 2, y: ay - h / 2, w: textW, h };
          // 越界跳过
          if (box.x < 2 || box.y < 2 || box.x + box.w > iw - 2 || box.y + box.h > ih - 2) continue;
          let hit = false;
          const M = 2;
          for (const o of obstacles) {
            if (overlaps({ x: box.x - M, y: box.y - M, w: box.w + 2 * M, h: box.h + 2 * M }, o)) { hit = true; break; }
          }
          if (!hit) for (const o of placed) {
            if (overlaps({ x: box.x - M, y: box.y - M, w: box.w + 2 * M, h: box.h + 2 * M }, o)) { hit = true; break; }
          }
          if (!hit) {
            best = { ...box, ax, ay, ux, uy, dist, p };
            break;
          }
        }
        if (best) break;
      }
      if (!best) {
        // 兜底: 放上方
        const ux = 0, uy = -1;
        const lx = p.cx, ly = p.cy - (p.r + 10);
        const ax = lx, ay = ly;
        best = { x: ax - textW / 2, y: ay - h / 2, w: textW, h, ax, ay, ux, uy, dist: p.r + 10, p };
      }
      placed.push({ x: best.x, y: best.y, w: best.w, h: best.h });
      return best;
    }

    // 排序: 从上到下、从左到右, 让顶部区域先占位
    const order = pts.slice().sort((a, b) => a.cy - b.cy || a.cx - b.cx);
    order.forEach((p) => {
      p.__label = placeLabel(p);
    });
    list.forEach((d) => {
      const p = pts.find((q) => q.id === d.id);
      d.__label = p.__label || placeLabel(p);
    });

    const kwSel = g.selectAll('g.bubble').data(list, (d) => d.id).join((enter) => {
      const gg = enter.append('g').attr('class', 'bubble').attr('transform', (d) => `translate(${x(d.volume)},${y(d.weightedCpp)})`);
      gg.append('line').attr('class', 'label-leader').attr('stroke', 'rgba(255,255,255,.18)').attr('stroke-width', 1);
      gg.append('circle').attr('class', 'dot').attr('r', (d) => rScale(d.cpc))
        .attr('fill', (d) => R.colorByVerdict(d.verdict)).attr('fill-opacity', 0.82)
        .attr('stroke', '#0b1020').attr('stroke-width', 1.5);
      gg.append('text').attr('class', 'dot-label').text((d) => d.term);
      return gg;
    });

    kwSel.each(function (d) {
      const g2 = d3.select(this);
      const r = rScale(d.cpc);
      const l = d.__label;
      // 引线从泡泡边缘到标签位置(相对泡泡中心)
      g2.select('line')
        .attr('x1', l.ux * (r + 1)).attr('y1', l.uy * (r + 1))
        .attr('x2', l.ax - x(d.volume)).attr('y2', l.ay - y(d.weightedCpp));
    });

    kwSel
      .attr('transform', (d) => `translate(${x(d.volume)},${y(d.weightedCpp)})`)
      .on('mousemove', (ev, d) => R.showTip(ev, R.kwTip(d)))
      .on('mouseleave', () => R.hideTip())
      .on('click', (ev, d) => R.selectKeyword(d.id));

    kwSel.select('circle')
      .attr('r', (d) => rScale(d.cpc))
      .attr('fill', (d) => R.colorByVerdict(d.verdict))
      .attr('stroke', (d) => (d.id === R.state.focus ? '#fff' : '#0b1020'))
      .attr('stroke-width', (d) => (d.id === R.state.focus ? 2.5 : 1.5));

    kwSel.select('text')
      .attr('x', (d) => d.__label.ax - x(d.volume))
      .attr('y', (d) => d.__label.ay - y(d.weightedCpp) + 4)
      .attr('text-anchor', 'middle')
      .attr('paint-order', 'stroke')
      .attr('stroke', '#0d1526')
      .attr('stroke-width', 3)
      .attr('stroke-linejoin', 'round');

    // 重新计算后排序（保持 DOM 顺序稳定即可）
    kwSel.order();
  };
})(window.Radar);
