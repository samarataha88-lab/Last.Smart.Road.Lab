// ==================== 4. SOAKED CBR ====================
function buildCbrTable() {
  const tbody = document.getElementById('cbrTableBody');
  if (!tbody) return;
  tbody.innerHTML = CBR_PENETRATIONS.map((pen, idx) => `
    <tr class="${(pen === 2.5 || pen === 5.0) ? 'bg-amber-50/70' : 'hover:bg-slate-50'}">
      <td class="p-1.5 text-center font-extrabold eng-term text-slate-800">${pen.toFixed(1)}</td>
      <td class="p-1.5 text-center">
        <input type="number" step="0.1" value="${CBR_LOADS.b10[idx]}" oninput="updateCbrLoad('b10', ${idx}, this.value)" class="w-16 px-1.5 py-0.5 rounded border border-slate-300 text-center font-bold eng-term" />
      </td>
      <td class="p-1.5 text-center">
        <input type="number" step="0.1" value="${CBR_LOADS.b30[idx]}" oninput="updateCbrLoad('b30', ${idx}, this.value)" class="w-16 px-1.5 py-0.5 rounded border border-slate-300 text-center font-bold eng-term" />
      </td>
      <td class="p-1.5 text-center">
        <input type="number" step="0.1" value="${CBR_LOADS.b65[idx]}" oninput="updateCbrLoad('b65', ${idx}, this.value)" class="w-16 px-1.5 py-0.5 rounded border border-slate-300 text-center font-bold eng-term" />
      </td>
    </tr>
  `).join('');
}

function updateCbrLoad(mold, idx, val) {
  CBR_LOADS[mold][idx] = Math.max(0, parseFloat(val) || 0);
  calculateCBR();
  calculateResilientModulus();
  updateDashboard();
}

function stressAtPen(pen, stresses) {
  const xs = [0].concat(CBR_PENETRATIONS), ys = [0].concat(stresses);
  if (pen >= xs[xs.length - 1]) return ys[ys.length - 1];
  for (let i = 1; i < xs.length; i++) {
    if (pen <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (pen - xs[i - 1]) / (xs[i] - xs[i - 1]);
  }
  return ys[ys.length - 1];
}

function computeMoldCBR(loadsArr) {
  // Piston area 1935 mm2 => stress (MPa) = load (kN) * 1000 / 1935
  const stresses = loadsArr.map(kN => (kN * 1000) / 1935);
  const xs = [0].concat(CBR_PENETRATIONS), ys = [0].concat(stresses);
  // ASTM D1883 / T193 concavity correction: tangent at the steepest part of the curve (0-3 mm),
  // extended back to the penetration axis -> corrected zero point (offset).
  let best = 0, bi = 1;
  for (let i = 1; i <= 6; i++) {
    const m = (ys[i] - ys[i - 1]) / (xs[i] - xs[i - 1]);
    if (m > best) { best = m; bi = i; }
  }
  let offset = 0;
  if (best > 0) {
    const p0 = xs[bi] - ys[bi] / best;
    if (p0 > 0.05) offset = Math.min(p0, 2.5);
  }
  const s25 = stressAtPen(2.5 + offset, stresses);
  const s50 = stressAtPen(5.0 + offset, stresses);
  const cbr25 = (s25 / 6.9) * 100;
  const cbr50 = (s50 / 10.3) * 100;
  const basisEl = document.getElementById('cbrBasis');
  const basis = basisEl ? basisEl.value : 'astm';
  const governing = basis === 'p25' ? cbr25 : basis === 'p50' ? cbr50 : Math.max(cbr25, cbr50);
  return { stresses, cbr25, cbr50, governing, corrected: offset > 0, offset };
}

function calculateCBR() {
  const m10 = computeMoldCBR(CBR_LOADS.b10);
  const m30 = computeMoldCBR(CBR_LOADS.b30);
  const m65 = computeMoldCBR(CBR_LOADS.b65);

  const gd10 = parseFloat(document.getElementById('cbrGd10').value) || 2.045;
  const gd30 = parseFloat(document.getElementById('cbrGd30').value) || 2.155;
  const gd65 = parseFloat(document.getElementById('cbrGd65').value) || 2.240;

  const targetPct = parseFloat(document.getElementById('cbrTargetComp').value) || LAYER_SPECS[targetLayer].compactionPct;
  const targetGd = labState.mdd * (targetPct / 100);

  const densityPts = [
    { x: gd10, y: Number(m10.governing.toFixed(1)) },
    { x: gd30, y: Number(m30.governing.toFixed(1)) },
    { x: gd65, y: Number(m65.governing.toFixed(1)) }
  ].sort((a, b) => a.x - b.x);

  // Piecewise linear interpolation / extrapolation at target dry density
  let designCBR = densityPts[1].y;
  if (targetGd <= densityPts[1].x) {
    const dx = Math.max(0.001, densityPts[1].x - densityPts[0].x);
    designCBR = densityPts[0].y + ((targetGd - densityPts[0].x) / dx) * (densityPts[1].y - densityPts[0].y);
  } else {
    const dx = Math.max(0.001, densityPts[2].x - densityPts[1].x);
    designCBR = densityPts[1].y + ((targetGd - densityPts[1].x) / dx) * (densityPts[2].y - densityPts[1].y);
  }
  designCBR = Math.max(1, designCBR);

  const spec = LAYER_SPECS[targetLayer];
  const pass = designCBR >= spec.minCBR;

  labState.designCBR = designCBR;
  labState.cbrPassFlag = pass;

  document.getElementById('resDesignCbr').textContent = designCBR.toFixed(1);
  const badge = document.getElementById('cbrStatusBadge');
  badge.textContent = pass ? 'PASS' : 'FAIL';
  badge.className = pass
    ? 'px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 eng-term'
    : 'px-3 py-1 rounded-full text-xs font-extrabold bg-rose-100 text-rose-800 eng-term';

  const basisV = (document.getElementById('cbrBasis') || {}).value || 'astm';
  const basisLbl = { astm: 'ASTM D1883: higher of 2.5 / 5.0 mm', p25: '2.5 mm only (conservative)', p50: '5.0 mm only' }[basisV];
  document.getElementById('cbrMathSteps').textContent =
    `1. Piston Area = 1,935 mm² | Standard Stress: 6.9 MPa @ 2.5 mm & 10.3 MPa @ 5.0 mm\n` +
    `2. Mold CBR  @2.5 mm | @5.0 mm  ->  reported  [${basisLbl}]\n` +
    `   10 Blows = ${m10.cbr25.toFixed(1)} | ${m10.cbr50.toFixed(1)}  ->  ${m10.governing.toFixed(1)}%\n` +
    `   30 Blows = ${m30.cbr25.toFixed(1)} | ${m30.cbr50.toFixed(1)}  ->  ${m30.governing.toFixed(1)}%\n` +
    `   65 Blows = ${m65.cbr25.toFixed(1)} | ${m65.cbr50.toFixed(1)}  ->  ${m65.governing.toFixed(1)}%\n` +
    `3. Concavity (zero-offset) correction: ${[m10, m30, m65].map(m => m.corrected ? ('+' + m.offset.toFixed(2) + ' mm') : 'none').join(' | ')}\n` +
    `4. Target Dry Density (${targetPct}% of MDD ${labState.mdd.toFixed(3)}) = ${targetGd.toFixed(3)} g/cm³\n` +
    `5. Interpolated Design CBR = ${designCBR.toFixed(1)}% (Spec Min ≥ ${spec.minCBR}% → ${pass ? 'PASS' : 'FAIL'})` +
    ((targetGd < densityPts[0].x - 1e-9 || targetGd > densityPts[2].x + 1e-9) ? '\n   WARNING: target density is outside the tested density range (extrapolated) - add a mold near the target density.' : '');

  // Load-Penetration Chart
  const ctx1 = document.getElementById('cbrLoadChart');
  if (ctx1) {
    if (charts.cbrLoad) charts.cbrLoad.destroy();
    charts.cbrLoad = new Chart(ctx1, {
      type: 'line',
      data: {
        labels: CBR_PENETRATIONS.map(p => p.toFixed(1)),
        datasets: [
          { label: '65 Blows (MPa)', data: m65.stresses.map(v => Number(v.toFixed(2))), borderColor: '#2f6db0', borderWidth: 2.5, pointRadius: 2, tension: 0.25 },
          { label: '30 Blows (MPa)', data: m30.stresses.map(v => Number(v.toFixed(2))), borderColor: '#2563eb', borderWidth: 2.5, pointRadius: 2, tension: 0.25 },
          { label: '10 Blows (MPa)', data: m10.stresses.map(v => Number(v.toFixed(2))), borderColor: '#64748b', borderWidth: 2, pointRadius: 2, tension: 0.25 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { title: { display: true, text: 'Load-Penetration Curves' } },
        scales: {
          x: { title: { display: true, text: 'Penetration (mm)' } },
          y: { beginAtZero: true, title: { display: true, text: 'Stress (MPa)' } }
        }
      }
    });
  }

  // Dry Density vs CBR Chart
  const ctx2 = document.getElementById('cbrDensityChart');
  if (ctx2) {
    if (charts.cbrDens) charts.cbrDens.destroy();
    charts.cbrDens = new Chart(ctx2, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: '3-Mold CBR Curve',
            data: densityPts,
            showLine: true,
            borderColor: '#0f172a',
            backgroundColor: '#0f172a',
            borderWidth: 2.5,
            pointRadius: 5,
            tension: 0.2
          },
          {
            label: `Design CBR (${designCBR.toFixed(1)}%)`,
            data: [{ x: Number(targetGd.toFixed(3)), y: Number(designCBR.toFixed(1)) }],
            backgroundColor: '#10b981',
            borderColor: '#065f46',
            borderWidth: 2,
            pointRadius: 7
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { title: { display: true, text: `Dry Density vs. CBR (@ ${targetPct}% MDD)` } },
        scales: {
          x: { title: { display: true, text: 'Dry Density (g/cm³)' } },
          y: { beginAtZero: true, title: { display: true, text: 'Soaked CBR (%)' } }
        }
      }
    });
  }
}
