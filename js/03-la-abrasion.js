// ==================== 2. L.A. ABRASION ====================
function calculateLA() {
  const w1 = Math.max(1, parseFloat(document.getElementById('laW1').value) || 5000);
  const w2 = Math.min(w1, Math.max(0, parseFloat(document.getElementById('laW2').value) || 3880));
  const lossMass = w1 - w2;
  const lossPct = (lossMass / w1) * 100;
  const spec = LAYER_SPECS[targetLayer];
  const pass = !spec.laRequired ? true : lossPct <= spec.maxLA;

  labState.laPercent = lossPct;
  labState.laPassFlag = pass;

  document.getElementById('laResultVal').textContent = lossPct.toFixed(1) + '%';
  document.getElementById('laLimitText').textContent = spec.laRequired
    ? `Maximum Allowable: ≤ ${spec.maxLA}%`
    : 'Optional / Not Required for Natural Subgrade';

  const badge = document.getElementById('laStatusBadge');
  badge.textContent = !spec.laRequired ? 'N/A' : (pass ? 'PASS' : 'FAIL');
  badge.className = !spec.laRequired
    ? 'px-4 py-1.5 rounded-full text-xs font-extrabold bg-slate-200 text-slate-700 eng-term'
    : (pass ? 'px-4 py-1.5 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 eng-term' : 'px-4 py-1.5 rounded-full text-xs font-extrabold bg-rose-100 text-rose-800 eng-term');

  document.getElementById('laMathSteps').textContent =
    `1. Grading Selected: ${document.getElementById('laGrading').value}\n` +
    `2. Abraded Mass Passing No. 12 (1.70 mm) = W1 - W2 = ${w1.toFixed(0)} - ${w2.toFixed(0)} = ${lossMass.toFixed(0)} g\n` +
    `3. L.A. Abrasion Loss (%) = [(W1 - W2) / W1] × 100 = (${lossMass.toFixed(0)} / ${w1.toFixed(0)}) × 100 = ${lossPct.toFixed(2)}%\n` +
    `4. Specification Verification: ${spec.laRequired ? `${lossPct.toFixed(1)}% vs Max ${spec.maxLA}% → ${pass ? 'ACCEPTED (PASS)' : 'REJECTED (FAIL)'}` : 'N/A for Subgrade'}`;

  const ctx = document.getElementById('laChart');
  if (ctx) {
    if (charts.la) charts.la.destroy();
    charts.la = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['Measured L.A. Loss (%)', 'Allowable Max Limit (%)'],
        datasets: [{
          label: 'Abrasion Loss (%)',
          data: [Number(lossPct.toFixed(1)), spec.maxLA],
          backgroundColor: [pass ? '#10b981' : '#f43f5e', '#2f6db0'],
          borderRadius: 6
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: {
          x: { beginAtZero: true, max: 65, ticks: { color: '#cbd5e1' }, grid: { color: 'rgba(148,163,184,0.15)' } },
          y: { ticks: { color: '#f8fafc', font: { weight: 'bold' } }, grid: { display: false } }
        }
      }
    });
  }
  updateDashboard();
}
