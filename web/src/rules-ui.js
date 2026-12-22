/* Opportunity Radar · 规则弹窗与导出 */
(function (R) {
  R = R || (window.Radar = window.Radar || {});
  function syncRuleInputs() {
    const r = R.state.rules;
    document.getElementById('rule-min-volume').value = r.minVolume;
    document.getElementById('out-min-volume').textContent = r.minVolume.toLocaleString();
    document.getElementById('rule-min-cpc').value = r.minCpc;
    document.getElementById('out-min-cpc').textContent = '$' + r.minCpc;
    document.getElementById('rule-core').value = Math.round(r.coreMarketShare * 100);
    document.getElementById('out-core').textContent = Math.round(r.coreMarketShare * 100) + '%';
    document.getElementById('rule-ded').value = Math.round(r.dedicatedThreshold * 100);
    document.getElementById('out-ded').textContent = Math.round(r.dedicatedThreshold * 100) + '%';
    document.getElementById('out-highcpp').textContent = r.highCpp;
  }

  R.initUI = function () {
    const modal = document.getElementById('rules-modal');
    const close = () => modal.classList.add('hidden');
    document.getElementById('btn-rules').onclick = () => { syncRuleInputs(); modal.classList.remove('hidden'); };
    document.getElementById('btn-rules-close').onclick = close;
    modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

    const bind = (id, key, toValue) => {
      const input = document.getElementById(id);
      input.addEventListener('input', () => {
        R.state.rules[key] = toValue(input.value);
        R.renderAll();
        syncRuleInputs();
      });
    };
    bind('rule-min-volume', 'minVolume', Number);
    bind('rule-min-cpc', 'minCpc', Number);
    bind('rule-core', 'coreMarketShare', (v) => Number(v) / 100);
    bind('rule-ded', 'dedicatedThreshold', (v) => Number(v) / 100);

    document.getElementById('btn-rules-reset').onclick = () => {
      R.state.rules = { ...R.DEFAULT_RULES };
      R.renderAll();
      syncRuleInputs();
    };

    // 导出
    document.getElementById('btn-export').onclick = () => {
      const payload = {
        exportedAt: new Date().toISOString(),
        rules: R.state.rules,
        keywords: R.analyzed().map((k) => ({
          keyword: k.term,
          verdict: k.verdictLabel,
          gatesPassed: k.gatesPassed,
          score: k.score,
          volume: k.volume,
          cpc: k.cpc,
          weightedCpp: k.weightedCpp,
          kd: k.kd,
          intent: k.intentLabel,
          gates: k.gates.map((g) => ({ label: g.label, pass: g.pass, detail: g.detail })),
        })),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'opportunity-radar-export.json';
      a.click();
      URL.revokeObjectURL(a.href);
    };
  };
})(window.Radar);
