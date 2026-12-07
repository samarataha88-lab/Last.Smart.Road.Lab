// ==================== 9. MARSHALL MIX DESIGN (AASHTO T245 / MS-2) ====================
const MAR_CF = [[50.8, 1.47], [52.4, 1.39], [54.0, 1.32], [55.6, 1.25], [57.1, 1.19], [58.7, 1.14], [60.3, 1.09], [61.9, 1.04], [63.5, 1.00], [65.1, 0.96], [66.7, 0.93], [68.3, 0.89], [69.9, 0.86], [71.4, 0.83], [73.0, 0.81], [74.6, 0.78], [76.2, 0.76]];
const MAR_DEMO = [{"pb": 4.0, "wa": 1207, "ws": 1212, "ww": 697, "st": 9.6, "fl": 2.3, "ht": 63.2, "gmm": 2.527}, {"pb": 4.5, "wa": 1214, "ws": 1219, "ww": 704, "st": 10.8, "fl": 2.6, "ht": 63.6, "gmm": 2.508}, {"pb": 5.0, "wa": 1219, "ws": 1224, "ww": 709, "st": 11.7, "fl": 2.9, "ht": 63.4, "gmm": 2.49}, {"pb": 5.5, "wa": 1222, "ws": 1227, "ww": 712, "st": 12.0, "fl": 3.2, "ht": 63.8, "gmm": 2.471}, {"pb": 6.0, "wa": 1221, "ws": 1226, "ww": 711, "st": 11.1, "fl": 3.7, "ht": 63.5, "gmm": 2.453}];
function marCF(h) {
  if (!(h > 0)) return 1;
  if (h <= MAR_CF[0][0]) return MAR_CF[0][1];
  for (let i = 1; i < MAR_CF.length; i++) {
    if (h <= MAR_CF[i][0]) return MAR_CF[i - 1][1] + (MAR_CF[i][1] - MAR_CF[i - 1][1]) * (h - MAR_CF[i - 1][0]) / (MAR_CF[i][0] - MAR_CF[i - 1][0]);
  }
  return MAR_CF[MAR_CF.length - 1][1];
}
function marPoly(xs, ys) {
  const n = xs.length, mx = xs.reduce((a, b) => a + b, 0) / n, u = xs.map(x => x - mx);
  let S1 = 0, S2 = 0, S3 = 0, S4 = 0, T0 = 0, T1 = 0, T2 = 0;
  for (let i = 0; i < n; i++) { const a = u[i], y = ys[i]; S1 += a; S2 += a * a; S3 += a ** 3; S4 += a ** 4; T0 += y; T1 += a * y; T2 += a * a * y; }
  const M = [[S4, S3, S2, T2], [S3, S2, S1, T1], [S2, S1, n, T0]];
  for (let c = 0; c < 3; c++) {
    let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < 3; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k < 4; k++) M[r][k] -= f * M[c][k]; }
  }
  const c0 = M[2][3] / M[2][2], b0 = (M[1][3] - M[1][2] * c0) / M[1][1], a0 = (M[0][3] - M[0][1] * b0 - M[0][2] * c0) / M[0][0];
  return { a: a0, vertex: Math.abs(a0) > 1e-12 ? mx - b0 / (2 * a0) : null, f: x => { const q = x - mx; return a0 * q * q + b0 * q + c0; } };
}
function calculateMarshall() {
  if (!document.getElementById('mPb0')) return;
  const g = id => parseFloat(document.getElementById(id).value);
  const Gsb = g('mGsb') || 2.65, targetVa = g('mTargetVa') || 4;
  const traffic = document.getElementById('mTraffic').value, nmas = document.getElementById('mNmas').value;
  const R = [];
  for (let i = 0; i < 5; i++) {
    const pb = g('mPb' + i), wa = g('mWa' + i), ws = g('mWs' + i), ww = g('mWw' + i), st = g('mSt' + i), fl = g('mFl' + i), ht = g('mHt' + i), gmm = g('mGmm' + i);
    const gmb = wa / (ws - ww), va = (1 - gmb / gmm) * 100, vma = 100 - gmb * (100 - pb) / Gsb, vfa = (vma - va) / vma * 100;
    const cf = marCF(ht), stc = st * cf, mq = stc / fl;
    const ok = [pb, gmb, va, vma, vfa, stc, fl].every(v => isFinite(v)) && ws > ww && pb > 0;
    const set = (k, v, d) => { const e = document.getElementById('m' + k + i); if (e) e.textContent = ok ? v.toFixed(d) : '-'; };
    set('oPb', pb, 1); set('Gmb', gmb, 3); set('Va', va, 2); set('Vma', vma, 2); set('Vfa', vfa, 1); set('Cf', cf, 3); set('StC', stc, 2); set('MQ', mq, 2);
    if (ok) R.push({ pb, gmb, va, vma, vfa, stc, fl, mq });
  }
  const body = document.getElementById('marResBody'), warn = document.getElementById('marWarn');
  Object.values(charts.mar || {}).forEach(c => c.destroy()); charts.mar = {};
  if (R.length < 3) {
    delete labState.marshall;
    document.getElementById('marObc').textContent = '-'; document.getElementById('marObcSub').textContent = '';
    document.getElementById('marOverall').textContent = '-'; body.innerHTML = '';
    warn.textContent = 'Enter at least 3 valid binder contents.'; return;
  }
  R.sort((a, b) => a.pb - b.pb);
  const pbs = R.map(r => r.pb), xmin = pbs[0], xmax = pbs[pbs.length - 1];
  const fit = k => marPoly(pbs, R.map(r => r[k]));
  const F = { stc: fit('stc'), fl: fit('fl'), gmb: fit('gmb'), va: fit('va'), vma: fit('vma'), vfa: fit('vfa') };
  const peak = (ft, k) => { if (ft.a < 0 && ft.vertex >= xmin && ft.vertex <= xmax) return ft.vertex; let bi = 0; R.forEach((r, i) => { if (r[k] > R[bi][k]) bi = i; }); return pbs[bi]; };
  const pbStab = peak(F.stc, 'stc'), pbGmb = peak(F.gmb, 'gmb');
  let pbVa = null, outside = false;
  for (let x = xmin; x < xmax; x += 0.005) { if ((F.va.f(x) - targetVa) * (F.va.f(x + 0.005) - targetVa) <= 0) { pbVa = x; break; } }
  if (pbVa === null) { outside = true; pbVa = Math.abs(F.va.f(xmin) - targetVa) < Math.abs(F.va.f(xmax) - targetVa) ? xmin : xmax; }
  const obc = (pbStab + pbGmb + pbVa) / 3;
  const at = { stab: F.stc.f(obc), flow: F.fl.f(obc), gmb: F.gmb.f(obc), va: F.va.f(obc), vma: F.vma.f(obc), vfa: F.vfa.f(obc) };
  at.mq = at.stab / at.flow;
  const sg = k => parseFloat(document.getElementById('sp_mar_' + traffic + '_' + k).value); const SP = { minStab: sg('minStab'), fMin: sg('fMin'), fMax: sg('fMax'), vfaMin: sg('vfaMin'), vfaMax: sg('vfaMax') };
  const vmaMin = { '37.5': 11, '25': 12, '19': 13, '12.5': 14, '9.5': 15 }[nmas];
  const checks = [
    ['Marshall Stability (corrected)', at.stab.toFixed(2) + ' kN', '\u2265 ' + SP.minStab.toFixed(1) + ' kN', at.stab >= SP.minStab],
    ['Flow', at.flow.toFixed(2) + ' mm', SP.fMin + ' \u2013 ' + SP.fMax + ' mm', at.flow >= SP.fMin && at.flow <= SP.fMax],
    ['Air Voids Va', at.va.toFixed(2) + ' %', '3.0 \u2013 5.0 %', at.va >= 3 && at.va <= 5],
    ['VMA', at.vma.toFixed(2) + ' %', '\u2265 ' + vmaMin + ' % (NMAS ' + nmas + ' mm)', at.vma >= vmaMin],
    ['VFA', at.vfa.toFixed(1) + ' %', SP.vfaMin + ' \u2013 ' + SP.vfaMax + ' %', at.vfa >= SP.vfaMin && at.vfa <= SP.vfaMax],
    ['Bulk Density Gmb', at.gmb.toFixed(3) + ' g/cm\u00b3', 'Info', null],
    ['Marshall Quotient', at.mq.toFixed(2) + ' kN/mm', 'Info (typ. 2 \u2013 5)', null]
  ];
  const pass = checks.every(c => c[3] !== false);
  body.innerHTML = checks.map(c => `<tr><td class="p-2">${c[0]}</td><td class="p-2 text-center eng-term">${c[1]}</td><td class="p-2 text-center eng-term text-slate-500">${c[2]}</td><td class="p-2 text-center">${c[3] === null ? '-' : c[3] ? '<span class="text-emerald-700 font-extrabold">PASS</span>' : '<span class="text-rose-700 font-extrabold">FAIL</span>'}</td></tr>`).join('');
  document.getElementById('marObc').textContent = obc.toFixed(2) + ' %';
  document.getElementById('marObcSub').innerHTML = `Pb @ max stability = ${pbStab.toFixed(2)}%<br>Pb @ max Gmb = ${pbGmb.toFixed(2)}%<br>Pb @ ${targetVa}% Va = ${pbVa.toFixed(2)}%`;
  const ov = document.getElementById('marOverall');
  ov.textContent = pass ? 'MIX DESIGN ACCEPTED' : 'REVIEW REQUIRED';
  ov.className = 'inline-block mt-1 px-3 py-1 rounded-full text-xs font-extrabold ' + (pass ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white');
  warn.textContent = outside ? 'Target Va is outside the tested binder range - add a trial binder content.' : '';
  document.getElementById('marSteps').textContent =
    `1. Gmb = W air / (W SSD - W water)    2. Va = (1 - Gmb/Gmm) x 100\n` +
    `3. VMA = 100 - Gmb x (100 - Pb) / Gsb (Gsb = ${Gsb})    4. VFA = (VMA - Va) / VMA x 100\n` +
    `5. Corrected stability = measured x height correlation factor (ASTM D6927)\n` +
    `6. OBC = average of Pb @ max stability, Pb @ max Gmb, Pb @ ${targetVa}% Va (2nd-order fits) = (${pbStab.toFixed(2)} + ${pbGmb.toFixed(2)} + ${pbVa.toFixed(2)}) / 3 = ${obc.toFixed(2)}%\n` +
    `7. Properties at OBC read from the fitted curves and checked against ${traffic === 'heavy' ? '75-blow (heavy)' : '50-blow (medium)'} limits.`;
  labState.marshall = { obc, pbStab, pbGmb, pbVa, stab: at.stab, flow: at.flow, gmb: at.gmb, va: at.va, vma: at.vma, vfa: at.vfa, mq: at.mq, pass, traffic, nmas };
  // charts
  const mk = (key, canvasId, ft, ysKey, dec) => {
    const cv = document.getElementById(canvasId); if (!cv) return;
    const ys = R.map(r => r[ysKey]); const curve = [];
    for (let x = xmin; x <= xmax + 1e-9; x += (xmax - xmin) / 40) curve.push({ x: +x.toFixed(3), y: ft.f(x) });
    const lo = Math.min(...ys, ...curve.map(p => p.y)), hi = Math.max(...ys, ...curve.map(p => p.y)), pad = (hi - lo) * 0.15 || 0.1;
    charts.mar[key] = new Chart(cv, {
      type: 'scatter',
      data: { datasets: [
        { label: 'Fit', data: curve, showLine: true, pointRadius: 0, borderColor: '#2f6db0', borderWidth: 2, tension: 0.3 },
        { label: 'Test', data: R.map((r, i) => ({ x: r.pb, y: ys[i] })), backgroundColor: '#14305a', pointRadius: 4 },
        { label: 'OBC', data: [{ x: obc, y: lo - pad }, { x: obc, y: hi + pad }], showLine: true, pointRadius: 0, borderColor: '#e11d48', borderDash: [5, 4], borderWidth: 1.5 }
      ] },
      options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { display: false } },
        scales: { x: { type: 'linear', min: xmin - 0.1, max: xmax + 0.1, title: { display: true, text: 'Binder content Pb (%)', font: { size: 10 } }, ticks: { font: { size: 10 } } },
          y: { min: lo - pad, max: hi + pad, ticks: { font: { size: 10 }, callback: v => Number(v).toFixed(dec) } } } }
    });
  };
  mk('stab', 'marCh_stab', F.stc, 'stc', 1); mk('flow', 'marCh_flow', F.fl, 'fl', 1); mk('gmb', 'marCh_gmb', F.gmb, 'gmb', 3);
  mk('va', 'marCh_va', F.va, 'va', 1); mk('vma', 'marCh_vma', F.vma, 'vma', 1); mk('vfa', 'marCh_vfa', F.vfa, 'vfa', 0);
}
function loadMarshallDemo() {
  MAR_DEMO.forEach((d, i) => { [['Pb', 'pb'], ['Wa', 'wa'], ['Ws', 'ws'], ['Ww', 'ww'], ['St', 'st'], ['Fl', 'fl'], ['Ht', 'ht'], ['Gmm', 'gmm']].forEach(([k, f]) => { document.getElementById('m' + k + i).value = d[f]; }); });
  document.getElementById('mGsb').value = 2.650; document.getElementById('mTargetVa').value = 4.0;
  document.getElementById('mTraffic').value = 'heavy'; document.getElementById('mNmas').value = '12.5';
  calculateMarshall(); srlMarkDirty();
}
