// ==================== 8. FLEXIBLE PAVEMENT DESIGN (AASHTO 1993) ====================
function syncDesignFromLab(notify = true) {
  const mrVal = Math.round(labState.triaxialMrMpa);
  if (targetLayer === 'base') {
    document.getElementById('desEbase').value = mrVal;
  } else if (targetLayer === 'subbase') {
    document.getElementById('desEsubbase').value = mrVal;
  } else {
    document.getElementById('desMrSubgrade').value = mrVal;
  }
  calculatePavementDesign();
  if (notify) showToast(`Synced ${targetLayer.toUpperCase()} modulus (${mrVal} MPa) into AASHTO 1993 Design`);
}

function solveAashto1993SN(W18, Zr, So, dPsi, MrPsi) {
  const targetLogW = Math.log10(Math.max(1000, W18));
  const psiTerm = Math.log10(Math.max(0.1, dPsi) / (4.2 - 1.5));
  let lo = 0.5, hi = 12.0;

  for (let iter = 0; iter < 50; iter++) {
    const sn = (lo + hi) / 2;
    const denom = 0.40 + (1094 / Math.pow(sn + 1, 5.19));
    const predLogW = Zr * So + 9.36 * Math.log10(sn + 1) - 0.20 + (psiTerm / denom) + 2.32 * Math.log10(MrPsi) - 8.07;
    if (predLogW < targetLogW) lo = sn;
    else hi = sn;
  }
  return (lo + hi) / 2;
}

function calculatePavementDesign() {
  const W18 = Math.max(10000, parseFloat(document.getElementById('desW18').value) || 5000000);
  const rel = parseInt(document.getElementById('desReliability').value, 10) || 95;
  const zrMap = { 85: -1.037, 90: -1.282, 95: -1.645, 99: -2.327 };
  const Zr = zrMap[rel] ?? -1.645;
  const So = parseFloat(document.getElementById('desSo').value) || 0.45;
  const dPsi = parseFloat(document.getElementById('desDeltaPsi').value) || 1.7;

  const eAcMpa = Math.max(500, parseFloat(document.getElementById('desEac').value) || 3100);
  const eBsMpa = Math.max(50, parseFloat(document.getElementById('desEbase').value) || 246);
  const eSbMpa = Math.max(30, parseFloat(document.getElementById('desEsubbase').value) || 125);
  const mrSgMpa = Math.max(15, parseFloat(document.getElementById('desMrSubgrade').value) || 75);

  const m2 = parseFloat(document.getElementById('desM2').value) || 1.0;
  const m3 = parseFloat(document.getElementById('desM3').value) || 1.0;

  const eAcPsi = eAcMpa * 145.038;
  const eBsPsi = eBsMpa * 145.038;
  const eSbPsi = eSbMpa * 145.038;
  const mrSgPsi = mrSgMpa * 145.038;

  // Layer coefficients per AASHTO 1993
  const a1 = Math.min(0.48, Math.max(0.20, 0.171 * Math.log(eAcPsi / 1000) - 0.625));
  const a2 = Math.min(0.20, Math.max(0.06, 0.249 * Math.log10(eBsPsi) - 0.977));
  const a3 = Math.min(0.16, Math.max(0.05, 0.227 * Math.log10(eSbPsi) - 0.839));

  // Required Structural Numbers at each interface
  const SN1 = solveAashto1993SN(W18, Zr, So, dPsi, eBsPsi);
  const SN2 = solveAashto1993SN(W18, Zr, So, dPsi, eSbPsi);
  const SN3 = solveAashto1993SN(W18, Zr, So, dPsi, mrSgPsi);

  // Practical rounded layer thicknesses (nearest 0.5 cm)
  const d1MinIn = SN1 / a1;
  const d1Cm = Math.max(7.5, Math.ceil((d1MinIn * 2.54) * 2) / 2);
  const d1In = d1Cm / 2.54;
  const dSn1 = a1 * d1In;

  const d2MinIn = Math.max(6.0, (SN2 - dSn1) / (a2 * m2));
  const d2Cm = Math.max(15.0, Math.ceil((d2MinIn * 2.54) * 2) / 2);
  const d2In = d2Cm / 2.54;
  const dSn2 = dSn1 + a2 * d2In * m2;

  const d3MinIn = Math.max(6.0, (SN3 - dSn2) / (a3 * m3));
  const d3Cm = Math.max(15.0, Math.ceil((d3MinIn * 2.54) * 2) / 2);
  const d3In = d3Cm / 2.54;
  const dSn3 = dSn2 + a3 * d3In * m3;


  // Final thickness: design thickness rounded to practical whole units (nearest, half rounds up).
  const FINAL_STEP_D1_IN = 0.5, FINAL_STEP_D23_IN = 1;
  const roundNearest = (x, st) => Math.floor(x / st + 0.5 + 1e-9) * st;
  const f1In = roundNearest(d1In, FINAL_STEP_D1_IN), f2In = roundNearest(d2In, FINAL_STEP_D23_IN), f3In = roundNearest(d3In, FINAL_STEP_D23_IN);
  const f1Cm = f1In * 2.54, f2Cm = f2In * 2.54, f3Cm = f3In * 2.54;
  const sn1Star = a1 * f1In;
  const sn2Star = sn1Star + a2 * f2In * m2;
  const sn3Star = sn2Star + a3 * f3In * m3;
  const totalCm = f1Cm + f2Cm + f3Cm;
  const isAdequate = sn3Star >= SN3 - 1e-9 && sn2Star >= SN2 - 1e-9 && sn1Star >= SN1 - 1e-9;

  labState.designReqSN = SN3;
  labState.designProvSN = sn3Star;
  labState.designD1Cm = f1Cm;
  labState.designD2Cm = f2Cm;
  labState.designD3Cm = f3Cm;
  labState.designTotalCm = totalCm;
  labState.designAdequate = isAdequate;

  document.getElementById('desReqSnOut').textContent = SN3.toFixed(2);
  document.getElementById('desProvSnOut').textContent = sn3Star.toFixed(2);

  const badge = document.getElementById('designStatusBadge');
  badge.textContent = isAdequate ? 'ADEQUATE' : 'INADEQUATE';
  badge.className = isAdequate
    ? 'px-3 py-1 rounded-full bg-emerald-100 text-emerald-800'
    : 'px-3 py-1 rounded-full bg-rose-100 text-rose-800';

  const tbody = document.getElementById('designLayersBody');
  if (tbody) {
    tbody.innerHTML = `
      <tr>
        <td class="p-2 text-left text-slate-800">1. Asphalt Concrete (HMA)</td>
        <td class="p-2 text-center eng-term">a1 = ${a1.toFixed(3)}</td>
        <td class="p-2 text-center eng-term text-slate-500">${(d1MinIn * 2.54).toFixed(1)} cm</td>
        <td class="p-2 text-center eng-term text-amber-700 font-black">${d1Cm.toFixed(1)} cm</td>
        <td class="p-2 text-center eng-term">${d1In.toFixed(2)} in</td>
        <td class="p-2 text-center eng-term text-emerald-700 font-black">${f1In.toFixed(1)} in<br>(${(f1In * 2.54).toFixed(1)} cm)</td>
      </tr>
      <tr class="bg-slate-50">
        <td class="p-2 text-left text-slate-800">2. Granular Base Course</td>
        <td class="p-2 text-center eng-term">a2 = ${a2.toFixed(3)}</td>
        <td class="p-2 text-center eng-term text-slate-500">${(d2MinIn * 2.54).toFixed(1)} cm</td>
        <td class="p-2 text-center eng-term text-amber-700 font-black">${d2Cm.toFixed(1)} cm</td>
        <td class="p-2 text-center eng-term">${d2In.toFixed(2)} in</td>
        <td class="p-2 text-center eng-term text-emerald-700 font-black">${f2In.toFixed(1)} in<br>(${(f2In * 2.54).toFixed(1)} cm)</td>
      </tr>
      <tr>
        <td class="p-2 text-left text-slate-800">3. Granular Subbase Course</td>
        <td class="p-2 text-center eng-term">a3 = ${a3.toFixed(3)}</td>
        <td class="p-2 text-center eng-term text-slate-500">${(d3MinIn * 2.54).toFixed(1)} cm</td>
        <td class="p-2 text-center eng-term text-amber-700 font-black">${d3Cm.toFixed(1)} cm</td>
        <td class="p-2 text-center eng-term">${d3In.toFixed(2)} in</td>
        <td class="p-2 text-center eng-term text-emerald-700 font-black">${f3In.toFixed(1)} in<br>(${(f3In * 2.54).toFixed(1)} cm)</td>
      </tr>
      <tr class="bg-slate-900 text-white">
        <td class="p-2 text-left font-black">TOTAL PAVEMENT STRUCTURE</td>
        <td class="p-2 text-center eng-term text-amber-400">SN* = ${sn3Star.toFixed(2)}</td>
        <td class="p-2 text-center eng-term text-slate-300">Req = ${SN3.toFixed(2)}</td>
        <td class="p-2 text-center eng-term text-amber-400 font-black">${(d1Cm + d2Cm + d3Cm).toFixed(1)} cm</td>
        <td class="p-2 text-center eng-term">${((d1Cm + d2Cm + d3Cm) / 2.54).toFixed(2)} in</td>
        <td class="p-2 text-center eng-term text-emerald-400 font-black">${(f1In + f2In + f3In).toFixed(1)} in<br>(${totalCm.toFixed(1)} cm)</td>
      </tr>
    `;
  }

  document.getElementById('designMathSteps').textContent =
    `1. Design Inputs: W18 = ${W18.toLocaleString('en-US')} ESALs | R = ${rel}% (Zr = ${Zr}) | So = ${So} | ΔPSI = ${dPsi}\n` +
    `2. Solved Structural Numbers: SN1 = ${SN1.toFixed(2)} | SN2 = ${SN2.toFixed(2)} | Total SN3 = ${SN3.toFixed(2)}\n` +
    `3. Layer Thicknesses: D1 = ${d1Cm.toFixed(1)} cm (${d1In.toFixed(2)}") | D2 = ${d2Cm.toFixed(1)} cm (${d2In.toFixed(2)}") | D3 = ${d3Cm.toFixed(1)} cm (${d3In.toFixed(2)}")\n` +
    `3b. Final Thickness (nearest ${FINAL_STEP_D1_IN} in asphalt, ${FINAL_STEP_D23_IN} in base/subbase): D1 = ${f1In.toFixed(1)}" | D2 = ${f2In.toFixed(1)}" | D3 = ${f3In.toFixed(1)}"\n` +
    `4. Provided Structural Capacity (final thickness): SN* = a1·D1 + a2·D2·m2 + a3·D3·m3 = ${sn3Star.toFixed(2)} vs required ${SN3.toFixed(2)} (${isAdequate ? 'ADEQUATE' : 'INADEQUATE'})` +
    (isAdequate ? '' : `\n5. Check at interfaces (SN* vs SN): ` + [['SN1', sn1Star, SN1], ['SN2', sn2Star, SN2], ['SN3', sn3Star, SN3]].filter(x => x[1] < x[2] - 1e-9).map(x => `${x[0]}* = ${x[1].toFixed(2)} < ${x[2].toFixed(2)}`).join(' | ') + ' (rounded final thickness is below the required SN at that interface)');

  const ctx = document.getElementById('designChart');
  if (ctx) {
    if (charts.design) charts.design.destroy();
    charts.design = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['SN1 (Above Base)', 'SN2 (Above Subbase)', 'SN3 (Total Pavement)'],
        datasets: [
          {
            label: 'Required SN (AASHTO 1993)',
            data: [Number(SN1.toFixed(2)), Number(SN2.toFixed(2)), Number(SN3.toFixed(2))],
            backgroundColor: '#0f172a',
            borderRadius: 6
          },
          {
            label: 'Provided SN* (Design Section)',
            data: [Number(sn1Star.toFixed(2)), Number(sn2Star.toFixed(2)), Number(sn3Star.toFixed(2))],
            backgroundColor: '#2f6db0',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true, title: { display: true, text: 'Structural Number (SN)' } } }
      }
    });
  }

  updateDashboard();
}
