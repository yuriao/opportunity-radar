/* Opportunity Radar · 四门体检雷达 + 结论标签 */
(function (R) {
  R = R || (window.Radar = window.Radar || {});
  R.renderRadar = function (kw) {
    const host = document.getElementById('radar');
    const title = document.getElementById('radar-title');
    const verdictBox = document.getElementById('radar-verdict');
    host.innerHTML = '';
    if (!kw) return;

    title.textContent = `四门体检 · ${kw.term}`;

    const W = 420, H = 330;
    const cx = W / 2, cy = H / 2 + 6;
    const R0 = 105;
    const dims = kw.dims;
    const n = dims.length;
    const angle = (i) => (Math.PI * 2 * i) / n - Math.PI / 2;

    const svg = d3.select(host).append('svg').attr('viewBox', `0 0 ${W} ${H}`);
    const g = svg.append('g');

    // 环形网格
    const levels = 4;
    for (let lv = 1; lv <= levels; lv++) {
      const rr = (R0 * lv) / levels;
      const pts = d3.range(n).map((i) => [cx + Math.cos(angle(i)) * rr, cy + Math.sin(angle(i)) * rr]);
      g.append('polygon').attr('class', 'radar-grid').attr('points', pts.map((p) => p.join(',')).join(' '));
    }

    // 轴线与标签
    dims.forEach((d, i) => {
      const x2 = cx + Math.cos(angle(i)) * R0;
      const y2 = cy + Math.sin(angle(i)) * R0;
      g.append('line').attr('class', 'radar-axis').attr('x1', cx).attr('y1', cy).attr('x2', x2).attr('y2', y2);
      const lx = cx + Math.cos(angle(i)) * (R0 + 30);
      const ly = cy + Math.sin(angle(i)) * (R0 + 26);
      g.append('text').attr('class', 'radar-label').attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .attr('x', lx).attr('y', ly)
        .text(d.label);
      g.append('text').attr('class', 'radar-label').attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .attr('x', lx).attr('y', ly + 14).attr('fill', '#8fa2c4').attr('font-size', 10)
        .text(`${d.score}/${d.max}`);
    });

    // 数据多边形
    const ptFor = (d, i) => {
      const rr = (d.score / d.max) * R0;
      return [cx + Math.cos(angle(i)) * rr, cy + Math.sin(angle(i)) * rr];
    };
    const pts = dims.map(ptFor);
    g.append('polygon').attr('class', 'radar-area').attr('points', pts.map((p) => p.join(',')).join(' '));
    pts.forEach((p) => g.append('circle').attr('class', 'radar-dot').attr('cx', p[0]).attr('cy', p[1]).attr('r', 3.5));

    // 结论
    const verdictCls = kw.verdict;
    verdictBox.innerHTML = `
      <span class="tag ${verdictCls}">${kw.verdictLabel}</span>
      <span style="color:var(--muted)">四门通过 <b style="color:var(--text)">${kw.gatesPassed}/4</b></span>
      <span style="color:var(--dim)">综合分 ${kw.score}</span>
      ${kw.gates
        .map(
          (g2) =>
            `<span class="gate-chip ${g2.pass ? 'pass' : 'fail'}">${g2.pass ? '✓' : '✗'} ${g2.label}</span>`
        )
        .join('')}
    `;
  };
})(window.Radar);
