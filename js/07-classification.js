// ==================== 6. AASHTO M 145 & USCS CLASSIFICATION ====================
function classifySoil() {
  const p4 = labState.sievePassMap['No. 4'] ?? 42;
  const p10 = labState.sievePassMap['No. 10'] ?? 26.8;
  const p40 = labState.sievePassMap['No. 40'] ?? 13.0;
  const p200 = labState.sievePassMap['No. 200'] ?? 5.2;
  const ll = labState.isNP ? 0 : Math.round(labState.ll);
  const pi = labState.isNP ? 0 : Math.round(labState.pi);

  // AASHTO M 145 Left-to-Right Classification
  let group = 'A-7-6';
  let desc = 'Clayey Soil — Fair to Poor Subgrade';
  let gi = 0;

  if (p200 <= 35) {
    if (p10 <= 50 && p40 <= 30 && p200 <= 15 && pi <= 6) {
      group = 'A-1-a';
      desc = 'Stone Fragments, Gravel & Sand — Excellent Base/Subbase';
      gi = 0;
    } else if (p40 <= 50 && p200 <= 25 && pi <= 6) {
      group = 'A-1-b';
      desc = 'Coarse Sand & Gravel — Excellent Subbase/Subgrade';
      gi = 0;
    } else if (p40 >= 51 && p200 <= 10 && (labState.isNP || pi === 0)) {
      group = 'A-3';
      desc = 'Fine Clean Beach/Dune Sand — Good Subgrade';
      gi = 0;
    } else {
      if (ll <= 40 && pi <= 10) { group = 'A-2-4'; desc = 'Silty or Clayey Gravel & Sand — Good Subbase/Subgrade'; }
      else if (ll >= 41 && pi <= 10) { group = 'A-2-5'; desc = 'Silty Gravel & Sand (High LL) — Good Subgrade'; }
      else if (ll <= 40 && pi >= 11) { group = 'A-2-6'; desc = 'Clayey Gravel & Sand — Fair to Good Subgrade'; }
      else { group = 'A-2-7'; desc = 'Clayey Gravel & Sand (High LL) — Fair Subgrade'; }
      gi = Math.max(0, Math.round(0.01 * (p200 - 15) * (pi - 10)));
    }
  } else {
    if (ll <= 40 && pi <= 10) { group = 'A-4'; desc = 'Non-Plastic to Moderately Plastic Silty Soil'; }
    else if (ll >= 41 && pi <= 10) { group = 'A-5'; desc = 'Elastic Micaceous / Diatomaceous Silty Soil'; }
    else if (ll <= 40 && pi >= 11) { group = 'A-6'; desc = 'Medium Plasticity Clayey Soil'; }
    else {
      if (pi <= ll - 30) { group = 'A-7-5'; desc = 'High Plasticity Elastic Clay'; }
      else { group = 'A-7-6'; desc = 'High Plasticity Fat Clay (High Volume Change)'; }
    }
    const rawGi = (p200 - 35) * (0.2 + 0.005 * (ll - 40)) + 0.01 * (p200 - 15) * (pi - 10);
    gi = Math.max(0, Math.round(rawGi));
  }

  const aashtoFull = `${group} (${gi})`;

  // USCS ASTM D2487 Classification
  let uscs = 'GW';
  let uscsDesc = 'Well-Graded Gravel with Sand';
  const aLine = 0.73 * (ll - 20);
  const isClay = !labState.isNP && pi > 7 && pi >= aLine;

  if (p200 < 50) {
    const gravelPct = 100 - p4;
    const sandPct = p4 - p200;
    const isGravel = gravelPct >= sandPct;
    const prefix = isGravel ? 'G' : 'S';
    const gradationKnown = (labState.cu != null && labState.cc != null);
    const wellGraded = gradationKnown && (isGravel
      ? (labState.cu >= 4 && labState.cc >= 1 && labState.cc <= 3)
      : (labState.cu >= 6 && labState.cc >= 1 && labState.cc <= 3));

    if (p200 < 5) {
      uscs = prefix + (wellGraded ? 'W' : 'P');
    } else if (p200 <= 12) {
      const g1 = prefix + (wellGraded ? 'W' : 'P');
      const g2 = prefix + (isClay ? 'C' : 'M');
      uscs = `${g1}-${g2}`;
    } else {
      uscs = prefix + (isClay ? 'C' : 'M');
    }
  } else {
    if (ll < 50) {
      uscs = isClay ? 'CL' : 'ML';
    } else {
      uscs = isClay ? 'CH' : 'MH';
    }
  }

  const uscsNames = {
    'GW': 'Well-Graded Gravel with Sand',
    'GP': 'Poorly Graded Gravel',
    'GM': 'Silty Gravel with Sand',
    'GC': 'Clayey Gravel with Sand',
    'GW-GM': 'Well-Graded Gravel with Silt & Sand',
    'GW-GC': 'Well-Graded Gravel with Clay & Sand',
    'GP-GM': 'Poorly Graded Gravel with Silt',
    'GP-GC': 'Poorly Graded Gravel with Clay',
    'SW': 'Well-Graded Sand with Gravel',
    'SP': 'Poorly Graded Sand',
    'SM': 'Silty Sand',
    'SC': 'Clayey Sand',
    'SW-SM': 'Well-Graded Sand with Silt',
    'SW-SC': 'Well-Graded Sand with Clay',
    'CL': 'Lean Clay (Low Plasticity)',
    'ML': 'Inorganic Silt (Low Plasticity)',
    'CH': 'Fat Clay (High Plasticity)',
    'MH': 'Elastic Silt (High Plasticity)'
  };
  uscsDesc = uscsNames[uscs] || 'Engineered Soil / Aggregate';

  labState.aashtoGroup = aashtoFull;
  labState.uscsSymbol = uscs;

  document.getElementById('resAashtoGroup').textContent = aashtoFull;
  document.getElementById('resAashtoDesc').textContent = desc;
  document.getElementById('resUscsSymbol').textContent = uscs;
  document.getElementById('resUscsDesc').textContent = uscsDesc;

  const gradationNote = document.getElementById('classifyGradationNote');
  if (gradationNote) {
    const noGradation = (labState.cu == null || labState.cc == null) && p200 < 50;
    gradationNote.classList.toggle('hidden', !noGradation);
    if (noGradation) {
      gradationNote.innerHTML = '<span class="font-extrabold">Note:</span> Cu and Cc could not be computed (D10 is below the smallest sieve), so the well-graded / poorly-graded part of the symbol (GW vs GP, SW vs SP) could not be decided. The symbol above assumes poorly graded; a hydrometer test (ASTM D422) on the fines is needed to confirm.';
    }
  }

  const summaryGrid = document.getElementById('classifyInputsSummary');
  if (summaryGrid) {
    summaryGrid.innerHTML = [
      { k: 'Passing No. 4', v: p4.toFixed(1) + '%' },
      { k: 'Passing No. 10', v: p10.toFixed(1) + '%' },
      { k: 'Passing No. 40', v: p40.toFixed(1) + '%' },
      { k: 'Passing No. 200', v: p200.toFixed(1) + '%' },
      { k: 'Liquid Limit (LL)', v: labState.isNP ? 'NP' : ll.toFixed(1) + '%' },
      { k: 'Plasticity Index (PI)', v: labState.isNP ? 'NP' : pi.toFixed(1) + '%' }
    ].map(item => `
      <div class="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
        <div class="text-[10px] font-bold text-slate-500">${item.k}</div>
        <div class="text-sm font-black text-slate-900 eng-term mt-0.5">${item.v}</div>
      </div>
    `).join('');
  }

  document.getElementById('classifyMathSteps').textContent =
    `1. AASHTO M 145 Evaluation:\n` +
    `   • % Passing No. 200 = ${p200.toFixed(1)}% (${p200 <= 35 ? '≤ 35% → Granular Material' : '> 35% → Silt-Clay Material'})\n` +
    `   • Group Assigned: ${aashtoFull} — ${desc}\n` +
    `   • Group Index Formula: GI = (F200 - 35)[0.2 + 0.005(LL - 40)] + 0.01(F200 - 15)(PI - 10) = ${gi}\n\n` +
    `2. USCS (ASTM D2487) Evaluation:\n` +
    `   • Coarse vs. Fine Split: Passing No. 200 = ${p200.toFixed(1)}% (${p200 < 50 ? 'Coarse-Grained' : 'Fine-Grained'})\n` +
    `   • Gradation Shape: ${(labState.cu == null || labState.cc == null)
      ? 'Cu / Cc not determinable (D10 below the smallest sieve) → symbol assumes poorly graded; hydrometer required to confirm.'
      : `Cu = ${labState.cu.toFixed(2)}, Cc = ${labState.cc.toFixed(2)}`}\n` +
    `   • Unified Symbol: ${uscs} (${uscsDesc})`;
}
