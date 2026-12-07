// ==================== 7. RESILIENT MODULUS Mr ====================
function buildMrTable() {
  const tbody = document.getElementById('mrTableBody');
  if (!tbody) return;
  tbody.innerHTML = MR_SEQUENCES.map((q, idx) => `
    <tr class="hover:bg-slate-50">
      <td class="p-1.5 text-center font-bold text-slate-700">#${idx + 1}</td>
      <td class="p-1.5 text-center">
        <input type="number" step="1" value="${q.s3}" oninput="updateMrSeq(${idx}, 's3', this.value)" class="w-16 px-1.5 py-0.5 rounded border border-slate-300 text-center font-bold eng-term" />
      </td>
      <td class="p-1.5 text-center">
        <input type="number" step="1" value="${q.sd}" oninput="updateMrSeq(${idx}, 'sd', this.value)" class="w-16 px-1.5 py-0.5 rounded border border-slate-300 text-center font-bold eng-term" />
      </td>
      <td class="p-1.5 text-center">
        <input type="number" step="5" value="${q.er}" oninput="updateMrSeq(${idx}, 'er', this.value)" class="w-16 px-1.5 py-0.5 rounded border border-slate-300 text-center font-bold eng-term" />
      </td>
      <td id="mrTheta_${idx}" class="p-1.5 text-center eng-term text-slate-600">0.0</td>
      <td id="mrVal_${idx}" class="p-1.5 text-center eng-term font-extrabold text-slate-900">0.0</td>
    </tr>
  `).join('');
}

function updateMrSeq(idx, field, val) {
  MR_SEQUENCES[idx][field] = Math.max(1, parseFloat(val) || 1);
  calculateResilientModulus();
  syncDesignFromLab(false);
  updateDashboard();
}

// Is the material granular (gravel / sand) or fine-grained? Used to pick the
// CBR -> Mr correlation by MATERIAL TYPE instead of by a CBR threshold.
function isGranularMaterial() {
  const sym = labState.uscsSymbol || '';
  if (sym) return /^(GW|GP|GM|GC|SW|SP|SM|SC)/.test(sym);
  return targetLayer === 'base' || targetLayer === 'subbase';
}

// CBR -> Mr. The two published relations belong to two different materials and
// are written in two different units:
//   fine-grained subgrade : Mr (psi) = 1500 * CBR      -> Mr (MPa) = 10.34 * CBR
//   granular base/subbase : Mr (MPa) = 17.6 * CBR^0.64
// The old code converted the fine-grained branch to MPa but left the granular
// branch as it stood, and switched between them at CBR = 10. That mix of units
// and of material types is what made Mr jump (103 MPa just below CBR 10, 77 MPa
// just above it). Now each branch is converted to MPa and the branch is chosen
// by material type, so Mr is continuous in CBR.
function cbrToMr(cbr) {
  const selEl = document.getElementById('mrCbrBasis');
  const sel = selEl ? selEl.value : 'auto';
  const cbrSafe = Math.max(0.01, Number(cbr) || 0);
  const granular = (sel === 'granular') || (sel === 'auto' && isGranularMaterial());
  const fineMpa = (1500 * cbrSafe) / 145.038;
  const granMpa = 17.6 * Math.pow(cbrSafe, 0.64);
  return { mpa: granular ? granMpa : fineMpa, granular: granular, fineMpa: fineMpa, granMpa: granMpa, mode: sel };
}

function calculateResilientModulus() {
  const Pa = 101.325; // kPa atmospheric pressure
  const pts = [];
  const logX = [];
  const logY = [];

  MR_SEQUENCES.forEach((q, idx) => {
    const theta = q.sd + 3 * q.s3; // Bulk stress in kPa
    const mrMpa = (q.sd * 1000) / q.er; // kPa / (10^-6) = MPa * 1000 => (sd kPa) / (er * 1e-6) / 1000 = sd * 1000 / er
    const thEl = document.getElementById(`mrTheta_${idx}`);
    const valEl = document.getElementById(`mrVal_${idx}`);
    if (thEl) thEl.textContent = theta.toFixed(1);
    if (valEl) valEl.textContent = mrMpa.toFixed(1);

    pts.push({ x: Number(theta.toFixed(1)), y: Number(mrMpa.toFixed(1)) });
    logX.push(Math.log10(theta / Pa));
    logY.push(Math.log10(mrMpa));
  });

  // Power model regression: Mr = k1 * (theta / Pa)^k2
  const n = logX.length;
  const mx = logX.reduce((a, b) => a + b, 0) / n;
  const my = logY.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    num += (logX[i] - mx) * (logY[i] - my);
    den += (logX[i] - mx) * (logX[i] - mx);
  }
  const k2 = Math.abs(den) > 1e-6 ? num / den : 0.45;
  const k1 = Math.pow(10, my - k2 * mx);

  const refTheta = Math.max(20, parseFloat(document.getElementById('mrRefTheta').value) || 208);
  const designMrMpa = k1 * Math.pow(refTheta / Pa, k2);
  const designMrPsi = designMrMpa * 145.038;

  // Empirical CBR correlation — chosen by material type, never by a CBR threshold
  const cbr = labState.designCBR;
  const corr = cbrToMr(cbr);
  const empMrMpa = corr.mpa;

  // AASHTO 1993 Structural Layer Coefficient
  let coeffLabel = '';
  if (targetLayer === 'base') {
    const a2 = Math.max(0.05, 0.249 * Math.log10(designMrPsi) - 0.977);
    coeffLabel = `a2 = ${a2.toFixed(3)}`;
  } else if (targetLayer === 'subbase') {
    const a3 = Math.max(0.04, 0.227 * Math.log10(designMrPsi) - 0.839);
    coeffLabel = `a3 = ${a3.toFixed(3)}`;
  } else {
    coeffLabel = `Subgrade Mr`;
  }

  const spec = LAYER_SPECS[targetLayer];
  const pass = designMrMpa >= spec.minMr;

  labState.triaxialMrMpa = designMrMpa;
  labState.triaxialMrPsi = designMrPsi;
  labState.empiricalMrMpa = empMrMpa;
  labState.empiricalMrBasis = corr.granular ? 'granular' : 'fine';
  labState.layerCoeffLabel = coeffLabel;
  labState.mrPassFlag = pass;

  document.getElementById('resMrTriaxial').textContent = `${designMrMpa.toFixed(0)} MPa`;
  document.getElementById('resMrEmpirical').textContent = `${empMrMpa.toFixed(0)} MPa`;
  document.getElementById('resLayerCoeff').textContent = coeffLabel;

  const corrNoteEl = document.getElementById('mrCbrCorrNote');
  if (corrNoteEl) {
    const usedTxt = corr.granular
      ? 'granular correlation M<sub>r</sub> = 17.6 &middot; CBR<sup>0.64</sup>'
      : 'fine-grained correlation M<sub>r</sub> = 1500 &middot; CBR';
    const altTxt = corr.granular
      ? `the fine-grained 1500 &middot; CBR would give ${corr.fineMpa.toFixed(0)} MPa${cbr > 10 ? ' (outside its CBR &le; 10 range)' : ''}`
      : `the granular 17.6 &middot; CBR<sup>0.64</sup> would give ${corr.granMpa.toFixed(0)} MPa${cbr < 10 ? ' (outside its CBR &ge; 10 range)' : ''}`;
    let rangeWarn = '';
    if (corr.granular && cbr < 10) rangeWarn = ' CBR &lt; 10 is outside the usual range of the granular correlation (CBR &ge; 10) — check the material type.';
    if (!corr.granular && cbr > 10) rangeWarn = ' CBR &gt; 10 is outside the usual range of the fine-grained correlation (CBR &le; 10) — check the material type.';
    const howTxt = corr.mode === 'auto'
      ? `picked automatically from the soil type (${isGranularMaterial() ? 'granular' : 'fine-grained'})`
      : 'selected by you';
    corrNoteEl.innerHTML = `CBR = ${cbr.toFixed(1)}% → using the <span class="font-extrabold">${usedTxt}</span> = <span class="font-extrabold">${empMrMpa.toFixed(0)} MPa</span>. For comparison, ${altTxt}. The formula no longer switches at CBR = 10: it follows the material type, ${howTxt}.${rangeWarn}<br><span class="text-slate-400">Units: 1500 &middot; CBR is psi (÷ 145.038 → MPa); 17.6 &middot; CBR<sup>0.64</sup> is already MPa.</span>`;
  }

  const badge = document.getElementById('mrStatusBadge');
  badge.textContent = pass ? 'PASS' : 'FAIL';
  badge.className = pass
    ? 'px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 eng-term'
    : 'px-3 py-1 rounded-full text-xs font-extrabold bg-rose-100 text-rose-800 eng-term';

  document.getElementById('mrMathSteps').textContent =
    `1. Resilient Modulus per Sequence: Mr = σ_d / ε_r\n` +
    `2. Bulk Stress Model: Mr = k1 · (θ / Pa)^k2 → k1 = ${k1.toFixed(1)} MPa, k2 = ${k2.toFixed(3)} (Pa = 101.3 kPa)\n` +
    `3. Design Mr at Reference θ = ${refTheta.toFixed(0)} kPa: Mr = ${designMrMpa.toFixed(1)} MPa (${designMrPsi.toLocaleString('en-US', { maximumFractionDigits: 0 })} psi)\n` +
    `4. Empirical CBR Correlation (CBR = ${cbr.toFixed(1)}%, ${corr.granular ? 'granular 17.6·CBR^0.64' : 'fine-grained 1500·CBR'}): Mr_emp = ${empMrMpa.toFixed(1)} MPa\n` +
    `5. AASHTO 1993 Structural Coefficient: ${coeffLabel} (Spec Min Mr ≥ ${spec.minMr} MPa → ${pass ? 'PASS' : 'FAIL'})`;

  const fitPts = [];
  for (let th = 60; th <= 540; th += 40) {
    fitPts.push({ x: th, y: Number((k1 * Math.pow(th / Pa, k2)).toFixed(1)) });
  }

  const ctx = document.getElementById('mrChart');
  if (ctx) {
    if (charts.mr) charts.mr.destroy();
    charts.mr = new Chart(ctx, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Measured AASHTO T 307 Points',
            data: pts,
            backgroundColor: '#2f6db0',
            pointRadius: 5
          },
          {
            label: `Bulk Stress Fit (k1=${k1.toFixed(0)}, k2=${k2.toFixed(2)})`,
            data: fitPts,
            showLine: true,
            borderColor: '#0f172a',
            borderWidth: 2.5,
            pointRadius: 0
          },
          {
            label: `Design Mr (${designMrMpa.toFixed(0)} MPa @ θ=${refTheta})`,
            data: [{ x: refTheta, y: Number(designMrMpa.toFixed(1)) }],
            backgroundColor: '#10b981',
            pointRadius: 7
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { title: { display: true, text: 'Bulk Stress θ = σd + 3σ3 (kPa)' } },
          y: { beginAtZero: true, title: { display: true, text: 'Resilient Modulus Mr (MPa)' } }
        }
      }
    });
  }
}
