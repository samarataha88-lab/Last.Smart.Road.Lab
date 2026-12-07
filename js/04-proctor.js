// ==================== 3. MODIFIED PROCTOR ====================
function buildProctorTable() {
  const tbody = document.getElementById('proctorTableBody');
  if (!tbody) return;
  tbody.innerHTML = PROCTOR_TRIALS.map((t, idx) => `
    <tr class="hover:bg-slate-50">
      <td class="p-2 text-center font-bold text-slate-700">#${idx + 1}</td>
      <td class="p-2 text-center">
        <input type="number" step="0.1" value="${t.w}" oninput="updateProctorTrial(${idx}, 'w', this.value)" class="w-16 px-2 py-1 rounded-lg border border-slate-300 text-center font-bold eng-term" />
      </td>
      <td class="p-2 text-center">
        <input type="number" step="5" value="${t.wetMass}" oninput="updateProctorTrial(${idx}, 'wetMass', this.value)" class="w-20 px-2 py-1 rounded-lg border border-slate-300 text-center font-bold eng-term" />
      </td>
      <td id="procWet_${idx}" class="p-2 text-center eng-term text-slate-600">0.000</td>
      <td id="procDry_${idx}" class="p-2 text-center eng-term font-extrabold text-slate-900">0.000</td>
      <td id="procZav_${idx}" class="p-2 text-center eng-term text-blue-700">0.000</td>
    </tr>
  `).join('');
}

function updateProctorTrial(idx, field, val) {
  PROCTOR_TRIALS[idx][field] = parseFloat(val) || 0;
  calculateProctor();
  updateDashboard();
}

function calculateProctor() {
  const vol = Math.max(100, parseFloat(document.getElementById('proctorMoldVol').value) || 2124);
  const gs = Math.max(1.5, parseFloat(document.getElementById('proctorGs').value) || 2.68);
  const pts = [];
  const zavPts = [];

  PROCTOR_TRIALS.forEach((t, idx) => {
    const wDec = t.w / 100;
    const wetDens = t.wetMass / vol;
    const dryDens = wetDens / (1 + wDec);
    const zavDens = gs / (1 + wDec * gs);

    const wetEl = document.getElementById(`procWet_${idx}`);
    const dryEl = document.getElementById(`procDry_${idx}`);
    const zavEl = document.getElementById(`procZav_${idx}`);
    if (wetEl) wetEl.textContent = wetDens.toFixed(3);
    if (dryEl) dryEl.textContent = dryDens.toFixed(3);
    if (zavEl) zavEl.textContent = zavDens.toFixed(3);

    pts.push({ x: t.w, y: Number(dryDens.toFixed(4)) });
    zavPts.push({ x: t.w, y: Number(zavDens.toFixed(4)) });
  });

  // Parabolic peak interpolation around maximum dry density point
  let maxIdx = 0;
  pts.forEach((p, i) => { if (p.y > pts[maxIdx].y) maxIdx = i; });
  let mdd = pts[maxIdx].y;
  let omc = pts[maxIdx].x;

  if (maxIdx > 0 && maxIdx < pts.length - 1) {
    const x1 = pts[maxIdx - 1].x, y1 = pts[maxIdx - 1].y;
    const x2 = pts[maxIdx].x, y2 = pts[maxIdx].y;
    const x3 = pts[maxIdx + 1].x, y3 = pts[maxIdx + 1].y;
    const denom = (x1 - x2) * (x1 - x3) * (x2 - x3);
    if (Math.abs(denom) > 1e-6) {
      const a = (x3 * (y2 - y1) + x2 * (y1 - y3) + x1 * (y3 - y2)) / denom;
      const b = (x3 * x3 * (y1 - y2) + x2 * x2 * (y3 - y1) + x1 * x1 * (y2 - y3)) / denom;
      const c = (x2 * x3 * (x2 - x3) * y1 + x3 * x1 * (x3 - x1) * y2 + x1 * x2 * (x1 - x2) * y3) / denom;
      if (a < 0) {
        const xPeak = -b / (2 * a);
        const yPeak = a * xPeak * xPeak + b * xPeak + c;
        if (yPeak >= y2 && xPeak >= x1 && xPeak <= x3) {
          omc = xPeak;
          mdd = yPeak;
        }
      }
    }
  }

  labState.mdd = mdd;
  labState.omc = omc;

  document.getElementById('resMdd').textContent = mdd.toFixed(3);
  document.getElementById('resOmc').textContent = omc.toFixed(1);

  const reqDensity = mdd * (LAYER_SPECS[targetLayer].compactionPct / 100);
  document.getElementById('proctorMathSteps').textContent =
    `1. Wet Bulk Density: γ_wet = W_wet / V_mold (V = ${vol.toFixed(0)} cm³)\n` +
    `2. Dry Density: γ_dry = γ_wet / (1 + w)\n` +
    `3. Zero Air Voids Line: γ_zav = (Gs × γ_w) / (1 + w × Gs) with Gs = ${gs.toFixed(2)}\n` +
    `4. Parabolic Peak Fit → MDD = ${mdd.toFixed(3)} g/cm³ at OMC = ${omc.toFixed(1)}%\n` +
    `5. Minimum Field Dry Density (${LAYER_SPECS[targetLayer].compactionPct}% MDD) = ${reqDensity.toFixed(3)} g/cm³`;

  const ctx = document.getElementById('proctorChart');
  if (ctx) {
    if (charts.proctor) charts.proctor.destroy();
    charts.proctor = new Chart(ctx, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Compaction Curve (Dry Density)',
            data: pts,
            showLine: true,
            borderColor: '#2f6db0',
            backgroundColor: '#2f6db0',
            borderWidth: 3,
            pointRadius: 5,
            tension: 0.35
          },
          {
            label: 'Zero Air Voids (100% Saturation)',
            data: zavPts,
            showLine: true,
            borderColor: '#2563eb',
            backgroundColor: '#2563eb',
            borderDash: [6, 4],
            borderWidth: 2,
            pointRadius: 3,
            tension: 0.25
          },
          {
            label: `Peak (MDD=${mdd.toFixed(3)}, OMC=${omc.toFixed(1)}%)`,
            data: [{ x: Number(omc.toFixed(2)), y: Number(mdd.toFixed(4)) }],
            backgroundColor: '#0f172a',
            borderColor: '#ffffff',
            borderWidth: 2,
            pointRadius: 7
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { title: { display: true, text: 'Moisture Content w (%)' } },
          y: { title: { display: true, text: 'Dry Density γ_dry (g/cm³)' } }
        }
      }
    });
  }
}
