// ==================== 5. ATTERBERG LIMITS ====================
function calculateAtterberg() {
  const isNP = document.getElementById('attNonPlastic').checked;
  const spec = LAYER_SPECS[targetLayer];

  if (isNP) {
    labState.isNP = true;
    labState.ll = 0;
    labState.pl = 0;
    labState.pi = 0;
    labState.attPassFlag = true;

    document.getElementById('resLl').textContent = 'NP';
    document.getElementById('resPl').textContent = 'NP';
    document.getElementById('resPi').textContent = 'NP (0%)';

    const badge = document.getElementById('attStatusBadge');
    badge.textContent = 'PASS (NP)';
    badge.className = 'px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 eng-term';

    document.getElementById('attMathSteps').textContent =
      `1. Sample verified as Non-Plastic (NP) per ASTM D4318 / AASHTO T90.\n` +
      `2. Liquid Limit (LL) = NP | Plastic Limit (PL) = NP | Plasticity Index (PI) = 0%.\n` +
      `3. Specification Check: Non-Plastic granular material satisfies all layer plasticity limits (PASS).`;
    classifySoil();
    updateDashboard();
    return;
  }

  labState.isNP = false;
  const trials = [
    { n: Math.max(5, parseFloat(document.getElementById('llN1').value) || 34), w: parseFloat(document.getElementById('llW1').value) || 18.6 },
    { n: Math.max(5, parseFloat(document.getElementById('llN2').value) || 25), w: parseFloat(document.getElementById('llW2').value) || 19.5 },
    { n: Math.max(5, parseFloat(document.getElementById('llN3').value) || 17), w: parseFloat(document.getElementById('llW3').value) || 20.6 }
  ];

  // Semi-log linear regression: w = m * log10(N) + c
  const xs = trials.map(t => Math.log10(t.n));
  const ys = trials.map(t => t.w);
  const meanX = xs.reduce((a, b) => a + b, 0) / 3;
  const meanY = ys.reduce((a, b) => a + b, 0) / 3;
  let num = 0, den = 0;
  for (let i = 0; i < 3; i++) {
    num += (xs[i] - meanX) * (ys[i] - meanY);
    den += (xs[i] - meanX) * (xs[i] - meanX);
  }
  const slope = Math.abs(den) > 1e-6 ? num / den : 0;
  const intercept = meanY - slope * meanX;
  const ll = slope * Math.log10(25) + intercept;

  const pl1 = parseFloat(document.getElementById('plW1').value) || 15.8;
  const pl2 = parseFloat(document.getElementById('plW2').value) || 16.2;
  const pl = (pl1 + pl2) / 2;
  const pi = Math.max(0, ll - pl);

  const pass = ll <= spec.maxLL && pi <= spec.maxPI;

  labState.ll = ll;
  labState.pl = pl;
  labState.pi = pi;
  labState.attPassFlag = pass;

  document.getElementById('resLl').textContent = ll.toFixed(1) + '%';
  document.getElementById('resPl').textContent = pl.toFixed(1) + '%';
  document.getElementById('resPi').textContent = pi.toFixed(1) + '%';

  const badge = document.getElementById('attStatusBadge');
  badge.textContent = pass ? 'PASS' : 'FAIL';
  badge.className = pass
    ? 'px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 eng-term'
    : 'px-3 py-1 rounded-full text-xs font-extrabold bg-rose-100 text-rose-800 eng-term';

  const aLinePi = Math.max(0, 0.73 * (ll - 20));
  document.getElementById('attMathSteps').textContent =
    `1. Semi-Log Flow Curve: w(%) = ${slope.toFixed(2)}·log10(N) + ${intercept.toFixed(2)}\n` +
    `2. Liquid Limit at N = 25 Blows: LL = ${ll.toFixed(1)}% (Spec Max ≤ ${spec.maxLL}%)\n` +
    `3. Plastic Limit (Average): PL = (${pl1.toFixed(1)} + ${pl2.toFixed(1)}) / 2 = ${pl.toFixed(1)}%\n` +
    `4. Plasticity Index: PI = LL - PL = ${ll.toFixed(1)} - ${pl.toFixed(1)} = ${pi.toFixed(1)}% (Spec Max ≤ ${spec.maxPI}%)\n` +
    `5. Casagrande A-Line Reference at LL=${ll.toFixed(1)}%: PI_A-Line = 0.73×(LL - 20) = ${aLinePi.toFixed(1)}%`;

  // Flow Curve Chart
  const ctxFlow = document.getElementById('flowChart');
  if (ctxFlow) {
    if (charts.flow) charts.flow.destroy();
    charts.flow = new Chart(ctxFlow, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Flow Curve Trials',
            data: trials.map(t => ({ x: t.n, y: t.w })),
            backgroundColor: '#2f6db0',
            pointRadius: 5
          },
          {
            label: 'Best-Fit Flow Line',
            data: [
              { x: 10, y: Number((slope * Math.log10(10) + intercept).toFixed(2)) },
              { x: 45, y: Number((slope * Math.log10(45) + intercept).toFixed(2)) }
            ],
            showLine: true,
            borderColor: '#0f172a',
            borderWidth: 2,
            pointRadius: 0
          },
          {
            label: `LL @ 25 Blows (${ll.toFixed(1)}%)`,
            data: [{ x: 25, y: Number(ll.toFixed(2)) }],
            backgroundColor: '#10b981',
            pointRadius: 7
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { title: { display: true, text: 'Liquid Limit Flow Curve' } },
        scales: {
          x: { type: 'logarithmic', min: 10, max: 50, title: { display: true, text: 'Number of Blows (N)' } },
          y: { title: { display: true, text: 'Moisture Content w (%)' } }
        }
      }
    });
  }

  // Casagrande Plasticity Chart
  const ctxCasa = document.getElementById('casagrandeChart');
  if (ctxCasa) {
    if (charts.casagrande) charts.casagrande.destroy();
    charts.casagrande = new Chart(ctxCasa, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'A-Line: PI = 0.73(LL - 20)',
            data: [{ x: 20, y: 0 }, { x: 80, y: 43.8 }],
            showLine: true,
            borderColor: '#2563eb',
            borderWidth: 2,
            pointRadius: 0
          },
          {
            label: 'U-Line: PI = 0.90(LL - 8)',
            data: [{ x: 8, y: 0 }, { x: 70, y: 55.8 }],
            showLine: true,
            borderColor: '#94a3b8',
            borderDash: [5, 4],
            borderWidth: 1.5,
            pointRadius: 0
          },
          {
            label: `Sample (LL=${ll.toFixed(1)}, PI=${pi.toFixed(1)})`,
            data: [{ x: Number(ll.toFixed(1)), y: Number(pi.toFixed(1)) }],
            backgroundColor: '#2f6db0',
            borderColor: '#0f172a',
            borderWidth: 2,
            pointRadius: 7
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { title: { display: true, text: 'Casagrande Plasticity Chart' } },
        scales: {
          x: { min: 0, max: 80, title: { display: true, text: 'Liquid Limit LL (%)' } },
          y: { min: 0, max: 50, title: { display: true, text: 'Plasticity Index PI (%)' } }
        }
      }
    });
  }

  classifySoil();
  updateDashboard();
}
