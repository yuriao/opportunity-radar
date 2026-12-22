/* Opportunity Radar · 候选池表格 */
(function (R) {
  R = R || (window.Radar = window.Radar || {});
  R.renderTable = function () {
    const tbody = document.querySelector('#kw-table tbody');
    const list = R.activeKeywords();
    tbody.innerHTML = list
      .map((k) => {
        const active = k.id === R.state.focus ? 'active' : '';
        const dots = k.gates.map((g) => `<span class="${g.pass ? 'p' : 'f'}">${g.pass ? '●' : '○'}</span>`).join('');
        const verdictCls = k.verdict;
        return `
        <tr class="${active}" data-id="${k.id}">
          <td><span class="kw-term">${k.term}</span><span class="kw-cat">${k.category}</span></td>
          <td>
            <span class="score-bar">
              <span class="score-track"><span class="score-fill" style="width:${k.score}%; background:${R.colorByVerdict(k.verdict)}"></span></span>
              <b>${k.score.toFixed(1)}</b>
            </span>
          </td>
          <td>${k.volume.toLocaleString()}</td>
          <td>$${k.cpc.toFixed(2)}</td>
          <td>${k.weightedCpp}</td>
          <td>${k.kd}</td>
          <td>${k.intentLabel}</td>
          <td><span class="gates-dots">${dots}</span></td>
          <td><span class="tag ${verdictCls}">${k.verdictLabel}</span></td>
        </tr>`;
      })
      .join('');

    tbody.querySelectorAll('tr').forEach((tr) => {
      tr.addEventListener('click', () => R.selectKeyword(tr.dataset.id));
    });

    // 排序表头
    document.querySelectorAll('#kw-table th[data-key]').forEach((th) => {
      th.onclick = () => {
        const key = th.dataset.key;
        if (R.state.sortKey === key) R.state.sortDir = R.state.sortDir === 'asc' ? 'desc' : 'asc';
        else { R.state.sortKey = key; R.state.sortDir = 'desc'; }
        R.renderAll();
      };
    });
  };

  R.renderFilters = function () {
    const box = document.getElementById('filters');
    const all = R.analyzed();
    const defs = [
      { key: 'all', label: `全部 ${all.length}` },
      { key: 'worth', label: `值得做 ${all.filter((k) => k.verdict === 'worth').length}` },
      { key: 'watch', label: `可观察 ${all.filter((k) => k.verdict === 'watch').length}` },
      { key: 'not_worth', label: `不值得做 ${all.filter((k) => k.verdict === 'not_worth').length}` },
    ];
    box.innerHTML = defs
      .map((d) => `<button class="chip ${R.state.filter === d.key ? 'active' : ''}" data-filter="${d.key}">${d.label}</button>`)
      .join('');
    box.querySelectorAll('.chip').forEach((c) => {
      c.onclick = () => {
        R.state.filter = c.dataset.filter;
        R.renderAll();
      };
    });
  };
})(window.Radar);
