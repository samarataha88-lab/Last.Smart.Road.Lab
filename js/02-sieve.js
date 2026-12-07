// ==================== 1. SIEVE ANALYSIS ====================
function buildSieveTable() {
  const tbody = document.getElementById('sieveTableBody');
  if (!tbody) return;
  tbody.innerHTML = SIEVE_DATA.map((s, idx) => `
    <tr class="hover:bg-slate-50">
      <td class="p-2 font-bold text-slate-800 eng-term">${s.name}</td>
      <td class="p-2 text-center eng-term text-slate-500">${s.size}</td>
      <td class="p-2 text-center">
        <input type="number" min="0" step="1" value="${s.ret}" oninput="updateSieveRet(${idx}, this.value)" class="w-20 px-2 py-1 rounded-lg border border-slate-300 text-center font-bold eng-term" />
      </td>
      <td id="sieveCum_${idx}" class="p-2 text-center eng-term text-slate-600">0.0%</td>
      <td id="sievePass_${idx}" class="p-2 text-center eng-term font-extrabold text-slate-900">100.0%</td>
      <td id="sieveLim_${idx}" class="p-2 text-center eng-term text-slate-500">100–100</td>
      <td id="sieveChk_${idx}" class="p-2 text-center"></td>
    </tr>
  `).join('');
}

function updateSieveRet(idx, val) {
  SIEVE_DATA[idx].ret = Math.max(0, parseFloat(val) || 0);
  calculateSieve();
  classifySoil();
  updateDashboard();
}

// Number formatting helpers: a value that cannot be determined prints as N/A
// instead of a made-up number.
function fmtN(v, d) {
  return (v == null || !isFinite(v)) ? 'N/A' : Number(v).toFixed(d);
}
function fmtDia(v) {
  return (v == null || !isFinite(v)) ? 'N/A' : (v < 1 ? Number(v).toFixed(3) : Number(v).toFixed(2));
}

// Returns the particle size (mm) at which targetPass % of the sample passes, by
// log-linear interpolation between the two sieves that bracket that percentage.
// Returns null when the level is NOT bracketed by the sieves actually tested,
// e.g. when 10% passing lies below the No. 200 sieve (fines > 10%): D10 is then
// undetermined from sieve data and needs a hydrometer (ASTM D422 / AASHTO T88).
// It must never be replaced by the smallest sieve size.
function interpolateDiameter(points, targetPass) {
  const sorted = points.slice().sort((a, b) => b.size - a.size);
  for (let i = 0; i < sorted.length - 1; i++) {
    const p1 = sorted[i];
    const p2 = sorted[i + 1];
    if ((p1.pass >= targetPass && p2.pass <= targetPass) || (p1.pass <= targetPass && p2.pass >= targetPass)) {
      if (Math.abs(p1.pass - p2.pass) < 1e-6) return p1.size;
      const frac = (targetPass - p2.pass) / (p1.pass - p2.pass);
      const logD = Math.log10(p2.size) + frac * (Math.log10(p1.size) - Math.log10(p2.size));
      return Math.pow(10, logD);
    }
  }
  return null;
}

// ==================== 10. HYDROMETER (OPTIONAL, ASTM D422 / AASHTO T88) ====================
let hydroFeed = [];
let hydroState = null;
const HYDRO_CT = [[15,-1.10],[16,-0.90],[17,-0.70],[18,-0.50],[19,-0.30],[20,0],[21,0.20],[22,0.40],[23,0.70],[24,1.00],[25,1.30],[26,1.65],[27,2.00],[28,2.50],[29,3.05],[30,3.80]];
function hydroCt(T) {
  if (T <= 15) return -1.10; if (T >= 30) return 3.80;
  for (let i = 0; i < HYDRO_CT.length - 1; i++) { const a = HYDRO_CT[i], b = HYDRO_CT[i + 1]; if (T >= a[0] && T <= b[0]) return a[1] + (b[1] - a[1]) * (T - a[0]) / (b[0] - a[0]); }
  return 0;
}
function hydroNum(id) { const v = parseFloat(document.getElementById(id).value); return isFinite(v) ? v : null; }
function hydroTakeF200() {
  const v = labState.sievePassMap && labState.sievePassMap['No. 200'];
  if (v != null) { document.getElementById('hF200').value = v.toFixed(1); calculateHydro(); recalculateAll(); srlMarkDirty(); }
}
function calculateHydro() {
  const Gs = hydroNum('hGs') || 2.70, Ws = hydroNum('hWs') || 50, Cz = hydroNum('hCz') || 0, Cm = hydroNum('hCm') || 0;
  const T = hydroNum('hTemp') == null ? 20 : hydroNum('hTemp');
  const ctIn = hydroNum('hCt'); const Ct = ctIn == null ? hydroCt(T) : ctIn;
  const F200 = hydroNum('hF200');
  const a = 1.65 * Gs / ((Gs - 1) * 2.65);
  const eta = 10 * 2.414e-5 * Math.pow(10, 247.8 / (T + 133.15)); // poise
  const pts = [];
  const rows = [];
  for (let i = 0; i < 8; i++) {
    const t = hydroNum('hT' + i), R = hydroNum('hR' + i);
    const set = (id, v, d) => { document.getElementById(id + i).textContent = v == null ? '-' : v.toFixed(d); };
    if (t == null || R == null || t <= 0) { set('hL', null); set('hD', null); set('hN', null); set('hP', null); continue; }
    const L = 16.29 - 0.164 * (R + Cm);
    const D = Math.sqrt(30 * eta / (980 * (Gs - 1)) * L / t) * 1; // mm (L cm, t min)
    const N = a * (R - Cz + Ct) / Ws * 100;
    const P = F200 == null ? null : N * F200 / 100;
    set('hL', L, 2); set('hD', L > 0 ? D : null, 4); set('hN', N, 1); set('hP', P, 1);
    rows.push({ t: t, R: R, L: L, D: (L > 0 && D > 0) ? D : null, N: N, P: P });
    if (L > 0 && D > 0) pts.push({ size: D, N: N, pass: P });
  }
  pts.sort((x, y) => y.size - x.size);
  const msg = document.getElementById('hMsg');
  const warn = [];
  if (F200 == null) warn.push('Enter "% of total sample passing No. 200" (or press Take from Sieve tab) to get % of total.');
  if (pts.length && pts.length < 3) warn.push('Enter at least 3 readings for a usable curve.');
  for (let i = 1; i < pts.length; i++) if (pts[i].N > pts[i - 1].N + 0.01) { warn.push('% finer increases with time at some reading: check readings.'); break; }
  if (pts.some(p => p.N > 100.5)) warn.push('% finer above 100%: check Cz / Ws.');
  msg.textContent = warn.join(' ');
  msg.className = 'text-xs font-bold ' + (warn.length ? 'text-rose-700' : 'text-slate-600');
  const good = (F200 != null && pts.length >= 3) ? pts.filter(p => p.pass != null) : [];
  const hd10 = good.length ? interpolateDiameter(good.map(p => ({ size: p.size, pass: p.pass })).concat([{ size: 0.075, pass: F200 }]), 10) : null;
  document.getElementById('hResD10').textContent = fmtDia(hd10);
  // clay / silt by log interpolation of % passing at 0.002 mm
  let p002 = null;
  if (good.length >= 2) {
    const s = good.slice().sort((x, y) => y.size - x.size);
    for (let i = 0; i < s.length - 1; i++) if (s[i].size >= 0.002 && s[i + 1].size <= 0.002) {
      const f = (Math.log10(0.002) - Math.log10(s[i + 1].size)) / (Math.log10(s[i].size) - Math.log10(s[i + 1].size));
      p002 = s[i + 1].pass + f * (s[i].pass - s[i + 1].pass);
    }
  }
  document.getElementById('hResClay').textContent = p002 == null ? 'N/A' : p002.toFixed(1) + '%';
  document.getElementById('hResSilt').textContent = (p002 == null || F200 == null) ? 'N/A' : Math.max(0, F200 - p002).toFixed(1) + '%';
  hydroState = { Gs: Gs, Ws: Ws, Cz: Cz, Cm: Cm, T: T, Ct: Ct, ctAuto: (ctIn == null), F200: F200, a: a, eta: eta, rows: rows, pts: pts, good: good, hd10: hd10, p002: p002, silt: (p002 == null || F200 == null) ? null : Math.max(0, F200 - p002), warn: warn.slice(), feedOn: !!document.getElementById('hUse').checked };
  hydroFeed = (document.getElementById('hUse').checked && good.length >= 3) ? good.map(p => ({ x: p.size, y: Number(p.pass.toFixed(2)), size: p.size, pass: p.pass, hydro: true })) : [];
  const cv = document.getElementById('hydroChart');
  if (cv && typeof Chart !== 'undefined') {
    if (charts.hydro) charts.hydro.destroy();
    const line = good.map(p => ({ x: p.size, y: Number(p.pass.toFixed(2)) }));
    charts.hydro = new Chart(cv, {
      type: 'line',
      data: { datasets: [{ label: 'Hydrometer (% of total sample)', data: line, borderColor: '#2f6db0', backgroundColor: '#2f6db0', borderWidth: 3, pointRadius: 4, tension: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, animation: false,
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } } },
        scales: { x: { type: 'logarithmic', reverse: true, min: 0.001, max: 0.1, title: { display: true, text: 'Particle diameter (mm) \u2014 log scale' }, afterBuildTicks: ax => { ax.ticks = [0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001].map(v => ({ value: v })); }, ticks: { autoSkip: false, callback: v => String(Number(v)) } },
          y: { min: 0, max: 100, title: { display: true, text: 'Percent passing (%)' }, ticks: { callback: v => v + '%' } } } }
    });
  }
}
function hydroChanged() { calculateHydro(); if (document.getElementById('hUse').checked) recalculateAll(); srlMarkDirty(); }
function loadHydroDemo() {
  const T = [2, 5, 15, 30, 60, 250, 1440], R = [42, 38, 33, 29, 25, 19, 14];
  for (let i = 0; i < 8; i++) { document.getElementById('hT' + i).value = i < 7 ? T[i] : ''; document.getElementById('hR' + i).value = i < 7 ? R[i] : ''; }
  document.getElementById('hGs').value = 2.70; document.getElementById('hWs').value = 50; document.getElementById('hCz').value = 5;
  document.getElementById('hCm').value = 1; document.getElementById('hTemp').value = 20; document.getElementById('hCt').value = '';
  if (!document.getElementById('hF200').value) document.getElementById('hF200').value = 20;
  calculateHydro(); if (document.getElementById('hUse').checked) recalculateAll(); srlMarkDirty();
}
function clearHydro() {
  for (let i = 0; i < 8; i++) { document.getElementById('hT' + i).value = ''; document.getElementById('hR' + i).value = ''; }
  document.getElementById('hF200').value = ''; document.getElementById('hUse').checked = false;
  calculateHydro(); recalculateAll(); srlMarkDirty();
}

function calculateSieve() {
  const totalW = Math.max(1, parseFloat(document.getElementById('sieveTotalWeight').value) || 5000);
  let cumRet = 0;
  let allPass = true;
  const curvePts = [];
  const minLimits = [];
  const maxLimits = [];

  SIEVE_DATA.forEach((s, idx) => {
    cumRet += s.ret;
    const cumPct = Math.min(100, (cumRet / totalW) * 100);
    const passPct = Math.max(0, 100 - cumPct);
    labState.sievePassMap[s.name] = passPct;

    const lo = targetLayer === 'base' ? s.baseMin : (targetLayer === 'subbase' ? s.subMin : s.sgMin);
    const hi = targetLayer === 'base' ? s.baseMax : (targetLayer === 'subbase' ? s.subMax : s.sgMax);
    const noLimit = (lo == null || hi == null);
    const ok = noLimit ? true : (passPct >= lo - 0.05 && passPct <= hi + 0.05);
    if (!ok) allPass = false;

    const cumCell = document.getElementById(`sieveCum_${idx}`);
    const passCell = document.getElementById(`sievePass_${idx}`);
    const limCell = document.getElementById(`sieveLim_${idx}`);
    const chkCell = document.getElementById(`sieveChk_${idx}`);
    if (cumCell) cumCell.textContent = cumPct.toFixed(1) + '%';
    if (passCell) passCell.textContent = passPct.toFixed(1) + '%';
    if (limCell) limCell.textContent = noLimit ? '— (not in spec)' : `${lo}–${hi}%`;
    if (chkCell) {
      chkCell.innerHTML = noLimit ? '<span class="text-slate-400">—</span>' : ok
        ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 eng-term">OK</span>'
        : '<span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 eng-term">OUT</span>';
    }

    curvePts.push({ x: s.size, y: Number(passPct.toFixed(2)), size: s.size, pass: passPct });
    if (!noLimit) minLimits.push({ x: s.size, y: lo });
    if (!noLimit) maxLimits.push({ x: s.size, y: hi });
  });

  if (hydroFeed.length) hydroFeed.forEach(p => curvePts.push(p));
  const d10 = interpolateDiameter(curvePts, 10);
  const d30 = interpolateDiameter(curvePts, 30);
  const d60 = interpolateDiameter(curvePts, 60);
  const cu = (d10 != null && d60 != null) ? d60 / d10 : null;
  const cc = (d10 != null && d30 != null && d60 != null) ? (d30 * d30) / (d60 * d10) : null;

  labState.d10 = d10;
  labState.d30 = d30;
  labState.d60 = d60;
  labState.cu = cu;
  labState.cc = cc;
  labState.sievePassFlag = allPass;

  document.getElementById('resD10').textContent = fmtDia(d10);
  document.getElementById('resD30').textContent = fmtDia(d30);
  document.getElementById('resD60').textContent = fmtDia(d60);
  document.getElementById('resCu').textContent = fmtN(cu, 2);
  document.getElementById('resCc').textContent = fmtN(cc, 2);

  const badge = document.getElementById('sieveStatusBadge');
  badge.textContent = allPass ? 'PASS' : 'FAIL';
  badge.className = allPass
    ? 'px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800 eng-term'
    : 'px-3 py-1 rounded-full text-xs font-extrabold bg-rose-100 text-rose-800 eng-term';

  const pass200 = labState.sievePassMap['No. 200'] || 0;
  const smallestSieve = SIEVE_DATA[SIEVE_DATA.length - 1];
  let gradSteps;
  if (d10 == null) {
    gradSteps =
      `3. D10: 10% passing is not bracketed by the sieves tested — ${pass200.toFixed(1)}% passes the ${smallestSieve.name} (${smallestSieve.size} mm) sieve.\n` +
      `   → D10 is undetermined from sieve analysis; a hydrometer / sedimentation test (ASTM D422 / AASHTO T88) on the fines is required.\n` +
      `4. Cu and Cc: not computable without D10 (left as N/A, not estimated).`;
  } else if (cu == null || cc == null) {
    gradSteps =
      `3. D10 = ${fmtDia(d10)} mm\n` +
      `   → D30 or D60 is not bracketed by the sieves tested; Cu / Cc not computable (left as N/A).`;
  } else {
    gradSteps =
      `3. Uniformity Coefficient: Cu = D60 / D10 = ${fmtDia(d60)} / ${fmtDia(d10)} = ${cu.toFixed(2)}\n` +
      `4. Coefficient of Curvature: Cc = (D30)² / (D60 × D10) = (${fmtDia(d30)})² / (${fmtDia(d60)} × ${fmtDia(d10)}) = ${cc.toFixed(2)}`;
  }
  document.getElementById('sieveMathSteps').textContent =
    `1. % Passing = 100 - (Cumulative Retained Mass / ${totalW.toFixed(0)} g) × 100\n` +
    `2. Fines Passing No. 200 (0.075 mm) = ${pass200.toFixed(1)}% (Spec Max ≤ ${LAYER_SPECS[targetLayer].maxFines}%)\n` +
    gradSteps;

  const gradWarnBox = document.getElementById('sieveGradationWarning');
  if (gradWarnBox) {
    const showGradWarn = (d10 == null || cu == null || cc == null);
    gradWarnBox.classList.toggle('hidden', !showGradWarn);
    const gradWarnTxt = document.getElementById('sieveGradationWarningText');
    if (gradWarnTxt && showGradWarn) {
      gradWarnTxt.textContent = (d10 == null)
        ? `${pass200.toFixed(1)}% passes the ${smallestSieve.name} (${smallestSieve.size} mm) sieve, so 10% passing lies below the smallest sieve. D10, Cu and Cc cannot be obtained from sieve data alone — run a hydrometer (ASTM D422 / AASHTO T88) on the fines. The values are left blank rather than estimated.`
        : `D30 or D60 is not bracketed by the sieves tested; Cu / Cc cannot be computed.`;
    }
  }

  const ctx = document.getElementById('sieveChart');
  if (ctx) {
    if (charts.sieve) charts.sieve.destroy();
    charts.sieve = new Chart(ctx, {
      type: 'line',
      data: {
        datasets: [
          { label: 'Sample gradation', data: curvePts, borderColor: '#2f6db0', backgroundColor: '#2f6db0', borderWidth: 3, pointRadius: 4, tension: 0, order: 1 },
          { label: 'Upper limit', data: maxLimits, borderColor: '#be123c', pointBackgroundColor: '#be123c', borderDash: [6, 4], borderWidth: 2, pointRadius: 2, fill: false, tension: 0, order: 3 },
          { label: 'Lower limit', data: minLimits, borderColor: '#0f766e', pointBackgroundColor: '#0f766e', backgroundColor: 'rgba(106,163,221,0.16)', borderDash: [6, 4], borderWidth: 2, pointRadius: 2, fill: '-1', tension: 0, order: 3 },
          { label: 'D10 / D30 / D60', data: [{ x: d10, y: 10 }, { x: d30, y: 30 }, { x: d60, y: 60 }].filter(pt => pt.x != null), showLine: false, pointStyle: 'triangle', pointRadius: 7, pointBackgroundColor: '#14305a', borderColor: '#14305a', order: 0 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } },
          tooltip: { callbacks: { label: c => `${c.dataset.label}: ${Number(c.parsed.y).toFixed(1)} % @ ${Number(c.parsed.x).toFixed(3)} mm` } }
        },
        scales: {
          x: {
            type: 'logarithmic', reverse: true, min: hydroFeed.length ? 0.001 : 0.05, max: 75,
            title: { display: true, text: 'Sieve opening (mm) \u2014 log scale' },
            afterBuildTicks: axis => { axis.ticks = SIEVE_DATA.map(s => ({ value: s.size })).concat(hydroFeed.length ? [0.01, 0.005, 0.002, 0.001].map(v => ({ value: v })) : []); },
            ticks: { autoSkip: false, minRotation: 0, maxRotation: 0, font: { size: 10 }, callback: function (v) { return (Number(v) === 19 && this.chart.width < 520) ? '' : String(Number(v)); } },
            grid: { color: 'rgba(100,116,139,0.18)' }
          },
          y: { min: 0, max: 100, title: { display: true, text: 'Percent passing (%)' }, ticks: { stepSize: 10, callback: v => v + '%' } }
        }
      }
    });
  }
}
