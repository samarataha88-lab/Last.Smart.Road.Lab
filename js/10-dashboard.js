// ==================== EXECUTIVE DASHBOARD SYNCHRONIZATION ====================
function updateDashboard() {
  const spec = LAYER_SPECS[targetLayer];
  const passNo200 = labState.sievePassMap['No. 200'] || 0;

  // 1. Gradation & Fines Card
  document.getElementById('kpiFinesVal').textContent = `#200: ${passNo200.toFixed(1)}%`;
  document.getElementById('kpiCuCcVal').textContent = `Cu = ${fmtN(labState.cu, 1)} | Cc = ${fmtN(labState.cc, 2)}`;
  document.getElementById('kpiFinesLimit').textContent = `Max #200: ≤ ${spec.maxFines}%`;
  const sieveBadge = document.getElementById('kpiSieveBadge');
  sieveBadge.textContent = labState.sievePassFlag ? 'PASS' : 'FAIL';
  sieveBadge.className = labState.sievePassFlag
    ? 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 eng-term'
    : 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 eng-term';

  // 2. L.A. Abrasion Card
  document.getElementById('kpiLaVal').textContent = `${labState.laPercent.toFixed(1)}%`;
  document.getElementById('kpiLaLimit').textContent = spec.laRequired ? `Max Limit: ≤ ${spec.maxLA}%` : 'Optional / N/A';
  const laBadge = document.getElementById('kpiLaBadge');
  laBadge.textContent = !spec.laRequired ? 'N/A' : (labState.laPassFlag ? 'PASS' : 'FAIL');
  laBadge.className = !spec.laRequired
    ? 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-200 text-slate-700 eng-term'
    : (labState.laPassFlag ? 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 eng-term' : 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 eng-term');

  // 3. Proctor MDD & OMC Card
  document.getElementById('kpiMddVal').textContent = `${labState.mdd.toFixed(3)} g/cm³`;
  document.getElementById('kpiOmcVal').textContent = `OMC = ${labState.omc.toFixed(1)}%`;
  document.getElementById('kpiCompLimit').textContent = `Field Req: ≥ ${spec.compactionPct}% MDD`;

  // 4. Soaked CBR Card
  document.getElementById('kpiCbrVal').textContent = `${labState.designCBR.toFixed(1)}%`;
  document.getElementById('kpiCbrLimit').textContent = `Limit: ≥ ${spec.minCBR}% @ ${spec.compactionPct}% MDD`;
  const cbrBadge = document.getElementById('kpiCbrBadge');
  cbrBadge.textContent = labState.cbrPassFlag ? 'PASS' : 'FAIL';
  cbrBadge.className = labState.cbrPassFlag
    ? 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 eng-term'
    : 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 eng-term';

  // 5. Atterberg & Classification Card
  document.getElementById('kpiAashtoVal').textContent = `${labState.aashtoGroup} | ${labState.uscsSymbol}`;
  document.getElementById('kpiPiLlVal').textContent = labState.isNP
    ? 'Atterberg: Non-Plastic (NP)'
    : `LL = ${labState.ll.toFixed(1)}% | PI = ${labState.pi.toFixed(1)}%`;
  document.getElementById('kpiPiLimit').textContent = `Max: LL≤${spec.maxLL}%, PI≤${spec.maxPI}%`;
  const piBadge = document.getElementById('kpiPiBadge');
  piBadge.textContent = labState.attPassFlag ? 'PASS' : 'FAIL';
  piBadge.className = labState.attPassFlag
    ? 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 eng-term'
    : 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 eng-term';

  // 6. Resilient Modulus Card
  document.getElementById('kpiMrVal').textContent = `${labState.triaxialMrMpa.toFixed(0)} MPa`;
  document.getElementById('kpiMrCoeffVal').textContent = `${labState.triaxialMrPsi.toLocaleString('en-US', { maximumFractionDigits: 0 })} psi | ${labState.layerCoeffLabel}`;
  document.getElementById('kpiMrLimit').textContent = `Min Limit: ≥ ${spec.minMr} MPa`;
  const mrBadge = document.getElementById('kpiMrBadge');
  mrBadge.textContent = labState.mrPassFlag ? 'PASS' : 'FAIL';
  mrBadge.className = labState.mrPassFlag
    ? 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 eng-term'
    : 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 eng-term';

  // 7. AASHTO 1993 Pavement Design Card
  document.getElementById('kpiDesignSnVal').textContent = `SN* = ${labState.designProvSN.toFixed(2)}`;
  document.getElementById('kpiDesignThickVal').textContent = `Total = ${labState.designTotalCm.toFixed(1)} cm (${labState.designD1Cm.toFixed(1)}/${labState.designD2Cm.toFixed(1)}/${labState.designD3Cm.toFixed(1)})`;
  document.getElementById('kpiDesignReqVal').textContent = `Req SN = ${labState.designReqSN.toFixed(2)} (AASHTO 1993)`;
  const desBadge = document.getElementById('kpiDesignBadge');
  desBadge.textContent = labState.designAdequate ? 'SN* ≥ SN' : 'SN* < SN';
  desBadge.className = labState.designAdequate
    ? 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/40 eng-term'
    : 'px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-500/30 text-rose-200 border border-rose-400/50 eng-term';

  // 8. Overall Engineering Verdict Card
  const checks = [
    labState.sievePassFlag,
    labState.laPassFlag,
    labState.cbrPassFlag,
    labState.attPassFlag,
    labState.mrPassFlag,
    labState.designAdequate
  ];
  const passedCount = checks.filter(Boolean).length;
  const overallPass = passedCount === checks.length;

  const verdictCard = document.getElementById('kpiVerdictCard');
  verdictCard.className = overallPass
    ? 'bg-emerald-600 text-white rounded-2xl p-4 shadow-sm flex flex-col justify-between print-card'
    : 'bg-rose-600 text-white rounded-2xl p-4 shadow-sm flex flex-col justify-between print-card';

  document.getElementById('kpiVerdictText').textContent = overallPass ? 'ACCEPTED (PASS)' : 'REVIEW REQUIRED';
  document.getElementById('kpiVerdictSub').textContent = overallPass ? 'All Layer & Design Criteria Met' : 'One or more checks failed';
  document.getElementById('kpiPassRatio').textContent = `${passedCount} / ${checks.length} Passed`;
  document.getElementById('kpiLayerStandard').textContent = spec.nameEn;

  // Master 8-Module Summary Table
  const rows = [
    {
      name: '1. Gradation / Sieve Analysis',
      std: 'ASTM C136 / T27',
      res: `Pass #200: ${passNo200.toFixed(1)}% | Cu=${fmtN(labState.cu, 1)}`,
      lim: `Pass #200 ≤ ${spec.maxFines}%`,
      status: labState.sievePassFlag ? 'PASS' : 'FAIL',
      ok: labState.sievePassFlag
    },
    {
      name: '2. L.A. Abrasion Loss',
      std: 'ASTM C131 / T96',
      res: `${labState.laPercent.toFixed(1)}%`,
      lim: spec.laRequired ? `≤ ${spec.maxLA}%` : 'Optional (N/A)',
      status: !spec.laRequired ? 'N/A' : (labState.laPassFlag ? 'PASS' : 'FAIL'),
      ok: labState.laPassFlag
    },
    {
      name: '3. Modified Proctor Compaction',
      std: 'ASTM D1557 / T180',
      res: `MDD=${labState.mdd.toFixed(3)} g/cm³ | OMC=${labState.omc.toFixed(1)}%`,
      lim: `Field ≥ ${spec.compactionPct}% MDD`,
      status: 'VERIFIED',
      ok: true
    },
    {
      name: '4. Soaked CBR Bearing Ratio',
      std: 'ASTM D1883 / T193',
      res: `${labState.designCBR.toFixed(1)}%`,
      lim: `≥ ${spec.minCBR}% (@ ${spec.compactionPct}% MDD)`,
      status: labState.cbrPassFlag ? 'PASS' : 'FAIL',
      ok: labState.cbrPassFlag
    },
    {
      name: '5. Atterberg Limits (LL & PI)',
      std: 'ASTM D4318 / T89-T90',
      res: labState.isNP ? 'Non-Plastic (NP)' : `LL=${labState.ll.toFixed(1)}% | PI=${labState.pi.toFixed(1)}%`,
      lim: `LL ≤ ${spec.maxLL}%, PI ≤ ${spec.maxPI}%`,
      status: labState.attPassFlag ? 'PASS' : 'FAIL',
      ok: labState.attPassFlag
    },
    {
      name: '6. Soil & Aggregate Classification',
      std: 'AASHTO M 145 / USCS',
      res: `${labState.aashtoGroup} | ${labState.uscsSymbol}`,
      lim: targetLayer === 'base' ? 'A-1-a' : 'A-1 / A-2',
      status: 'CLASSIFIED',
      ok: true
    },
    {
      name: '7. Resilient Modulus (Mr)',
      std: 'AASHTO T 307 / 1993',
      res: `${labState.triaxialMrMpa.toFixed(0)} MPa (${labState.layerCoeffLabel})`,
      lim: `≥ ${spec.minMr} MPa`,
      status: labState.mrPassFlag ? 'PASS' : 'FAIL',
      ok: labState.mrPassFlag
    },
    {
      name: '8. Pavement Thickness Design',
      std: 'AASHTO 1993 Guide',
      res: `SN*=${labState.designProvSN.toFixed(2)} | Total=${labState.designTotalCm.toFixed(1)} cm`,
      lim: `Req SN ≥ ${labState.designReqSN.toFixed(2)}`,
      status: labState.designAdequate ? 'ADEQUATE' : 'INADEQUATE',
      ok: labState.designAdequate
    }
  ];

  document.getElementById('dashboardSummaryBody').innerHTML = rows.map(r => `
    <tr class="hover:bg-slate-50">
      <td class="p-2.5 text-left font-bold text-slate-800">${r.name}</td>
      <td class="p-2.5 text-center eng-term text-slate-500">${r.std}</td>
      <td class="p-2.5 text-center eng-term font-bold text-slate-900">${r.res}</td>
      <td class="p-2.5 text-center eng-term text-slate-600">${r.lim}</td>
      <td class="p-2.5 text-center">
        <span class="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold eng-term ${r.status === 'N/A' ? 'bg-slate-200 text-slate-700' : (r.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800')}">
          ${r.status}
        </span>
      </td>
    </tr>
  `).join('');

  const ctx = document.getElementById('dashboardChart');
  if (ctx) {
    if (charts.dashboard) charts.dashboard.destroy();
    charts.dashboard = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: ['CBR (%)', 'L.A. Loss (%)', 'Liquid Limit (%)', 'Plasticity Index (%)', 'Pass #200 (%)', 'Mr (×10 MPa)'],
        datasets: [
          {
            label: 'Measured Value',
            data: [
              Number(labState.designCBR.toFixed(1)),
              Number(labState.laPercent.toFixed(1)),
              Number(labState.ll.toFixed(1)),
              Number(labState.pi.toFixed(1)),
              Number(passNo200.toFixed(1)),
              Number((labState.triaxialMrMpa / 10).toFixed(1))
            ],
            backgroundColor: '#2f6db0',
            borderRadius: 6
          },
          {
            label: 'Spec Limit',
            data: [
              spec.minCBR,
              spec.maxLA,
              spec.maxLL,
              spec.maxPI,
              spec.maxFines,
              Number((spec.minMr / 10).toFixed(1))
            ],
            backgroundColor: '#0f172a',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true } }
      }
    });
  }
}
