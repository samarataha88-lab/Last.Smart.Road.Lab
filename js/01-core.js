// Global State & Layer Specifications
let targetLayer = 'base';
const charts = {};

const LAYER_SPECS = {
  base: {
    nameEn: 'Base Course (AASHTO M 147 Grading B)',
    minCBR: 80,
    compactionPct: 98,
    maxLA: 40,
    laRequired: true,
    maxLL: 25,
    maxPI: 6,
    maxFines: 10,
    minMr: 200
  },
  subbase: {
    nameEn: 'Subbase Course (AASHTO M 147 Grading C)',
    minCBR: 30,
    compactionPct: 95,
    maxLA: 50,
    laRequired: true,
    maxLL: 35,
    maxPI: 10,
    maxFines: 15,
    minMr: 100
  },
  subgrade: {
    nameEn: 'Compacted Subgrade Layer (AASHTO M 145)',
    minCBR: 8,
    compactionPct: 95,
    maxLA: 55,
    laRequired: false,
    maxLL: 40,
    maxPI: 15,
    maxFines: 35,
    minMr: 50
  }
};

const SIEVE_DATA = [
  { name: '2"', size: 50.0, ret: 0, baseMin: 100, baseMax: 100, subMin: 100, subMax: 100, sgMin: 100, sgMax: 100 },
  { name: '1"', size: 25.0, ret: 450, baseMin: 75, baseMax: 95, subMin: 100, subMax: 100, sgMin: 85, sgMax: 100 },
  { name: '3/4"', size: 19.0, ret: 600, baseMin: 60, baseMax: 85, subMin: 80, subMax: 100, sgMin: 75, sgMax: 100 },
  { name: '3/8"', size: 9.5, ret: 1050, baseMin: 40, baseMax: 75, subMin: 50, subMax: 85, sgMin: 60, sgMax: 100 },
  { name: 'No. 4', size: 4.75, ret: 800, baseMin: 30, baseMax: 60, subMin: 35, subMax: 65, sgMin: 45, sgMax: 100 },
  { name: 'No. 10', size: 2.00, ret: 650, baseMin: 20, baseMax: 45, subMin: 25, subMax: 50, sgMin: 30, sgMax: 95 },
  { name: 'No. 40', size: 0.425, ret: 600, baseMin: 15, baseMax: 30, subMin: 15, subMax: 30, sgMin: 15, sgMax: 70 },
  { name: 'No. 200', size: 0.075, ret: 590, baseMin: 0, baseMax: 10, subMin: 5, subMax: 15, sgMin: 0, sgMax: 35 }
];

const PROCTOR_TRIALS = [
  { w: 4.0, wetMass: 4725 },
  { w: 5.1, wetMass: 4920 },
  { w: 6.2, wetMass: 5065 },
  { w: 7.4, wetMass: 5025 },
  { w: 8.6, wetMass: 4930 }
];

const CBR_PENETRATIONS = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0, 7.5, 10.0, 12.5];
const CBR_LOADS = {
  b10: [1.1, 2.2, 3.3, 4.3, 5.2, 6.0, 7.3, 8.4, 10.6, 12.1, 13.4],
  b30: [1.9, 3.8, 5.6, 7.3, 8.8, 10.1, 12.3, 14.1, 17.6, 20.1, 22.0],
  b65: [2.7, 5.4, 7.9, 10.2, 12.2, 14.0, 17.0, 19.5, 24.3, 27.6, 30.2]
};

const MR_SEQUENCES = [
  { s3: 20.7, sd: 20.7, er: 131 },
  { s3: 20.7, sd: 41.4, er: 241 },
  { s3: 34.5, sd: 34.5, er: 170 },
  { s3: 34.5, sd: 68.9, er: 313 },
  { s3: 68.9, sd: 68.9, er: 238 },
  { s3: 68.9, sd: 137.9, er: 439 },
  { s3: 103.4, sd: 103.4, er: 295 },
  { s3: 103.4, sd: 206.8, er: 532 }
];

const labState = {
  sievePassMap: {},
  cu: 30.8,
  cc: 1.93,
  d10: 0.24,
  d30: 1.85,
  d60: 7.40,
  sievePassFlag: true,
  laPercent: 22.4,
  laPassFlag: true,
  mdd: 2.245,
  omc: 6.2,
  designCBR: 88.5,
  cbrPassFlag: true,
  ll: 19.5,
  pl: 16.0,
  pi: 3.5,
  isNP: false,
  attPassFlag: true,
  aashtoGroup: 'A-1-a (0)',
  uscsSymbol: 'GW',
  triaxialMrMpa: 246,
  triaxialMrPsi: 35679,
  empiricalMrMpa: 310,
  empiricalMrBasis: 'granular',
  layerCoeffLabel: 'a2 = 0.157',
  mrPassFlag: true,
  designReqSN: 4.12,
  designProvSN: 4.34,
  designD1Cm: 12.5,
  designD2Cm: 20.0,
  designD3Cm: 20.0,
  designTotalCm: 52.5,
  designAdequate: true
};

function showToast(msg) {
  const box = document.getElementById('toastBox');
  const txt = document.getElementById('toastMsg');
  if (!box || !txt) return;
  txt.textContent = msg;
  box.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => box.classList.add('hidden'), 3200);
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-panel').forEach(el => el.classList.remove('active'));
  const panel = document.getElementById('tab-' + tabId);
  if (panel) panel.classList.add('active');

  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.className = 'nav-tab px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-2 text-slate-300 hover:bg-slate-800 hover:text-white';
  });
  const activeBtn = document.getElementById('nav-' + tabId);
  if (activeBtn) {
    activeBtn.className = 'nav-tab px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap flex items-center gap-2 bg-amber-500 text-slate-950 shadow-sm';
  }
}

function setTargetLayer(layer) {
  targetLayer = layer;
  ['base', 'subbase', 'subgrade'].forEach(l => {
    const btn = document.getElementById('layerBtn-' + l);
    if (btn) {
      btn.className = l === layer
        ? 'px-3 py-1.5 rounded-lg text-xs font-extrabold transition bg-amber-500 text-slate-950'
        : 'px-3 py-1.5 rounded-lg text-xs font-extrabold transition text-slate-300 hover:text-white';
    }
  });
  const sel = document.getElementById('cbrTargetComp');
  if (sel) sel.value = String(LAYER_SPECS[layer].compactionPct);
  recalculateAll();
  showToast('Target layer set to ' + LAYER_SPECS[layer].nameEn);
}

function loadSamplePreset(preset) {
  if (preset === 'base') {
    targetLayer = 'base';
    document.getElementById('metaSampleId').value = 'SRL-2026-BC-01';
    document.getElementById('metaSource').value = 'Crushed Dolomitic Limestone Quarry';
    document.getElementById('sieveTotalWeight').value = 5000;
    const rets = [0, 450, 600, 1050, 800, 650, 600, 590];
    SIEVE_DATA.forEach((s, i) => s.ret = rets[i]);
    document.getElementById('laW1').value = 5000;
    document.getElementById('laW2').value = 3880;
    const pTrials = [{ w: 4.0, wetMass: 4725 }, { w: 5.1, wetMass: 4920 }, { w: 6.2, wetMass: 5065 }, { w: 7.4, wetMass: 5025 }, { w: 8.6, wetMass: 4930 }];
    pTrials.forEach((t, i) => { PROCTOR_TRIALS[i].w = t.w; PROCTOR_TRIALS[i].wetMass = t.wetMass; });
    document.getElementById('cbrGd10').value = 2.045;
    document.getElementById('cbrGd30').value = 2.155;
    document.getElementById('cbrGd65').value = 2.240;
    CBR_LOADS.b10 = [1.1, 2.2, 3.3, 4.3, 5.2, 6.0, 7.3, 8.4, 10.6, 12.1, 13.4];
    CBR_LOADS.b30 = [1.9, 3.8, 5.6, 7.3, 8.8, 10.1, 12.3, 14.1, 17.6, 20.1, 22.0];
    CBR_LOADS.b65 = [2.7, 5.4, 7.9, 10.2, 12.2, 14.0, 17.0, 19.5, 24.3, 27.6, 30.2];
    document.getElementById('attNonPlastic').checked = false;
    document.getElementById('llN1').value = 34; document.getElementById('llW1').value = 18.6;
    document.getElementById('llN2').value = 25; document.getElementById('llW2').value = 19.5;
    document.getElementById('llN3').value = 17; document.getElementById('llW3').value = 20.6;
    document.getElementById('plW1').value = 15.8; document.getElementById('plW2').value = 16.2;
    document.getElementById('mrRefTheta').value = 208;
    const baseSeq = [
      { s3: 20.7, sd: 20.7, er: 131 },
      { s3: 20.7, sd: 41.4, er: 241 },
      { s3: 34.5, sd: 34.5, er: 170 },
      { s3: 34.5, sd: 68.9, er: 313 },
      { s3: 68.9, sd: 68.9, er: 238 },
      { s3: 68.9, sd: 137.9, er: 439 },
      { s3: 103.4, sd: 103.4, er: 295 },
      { s3: 103.4, sd: 206.8, er: 532 }
    ];
    baseSeq.forEach((q, i) => Object.assign(MR_SEQUENCES[i], q));
  } else if (preset === 'subbase') {
    targetLayer = 'subbase';
    document.getElementById('metaSampleId').value = 'SRL-2026-SB-02';
    document.getElementById('metaSource').value = 'Natural Pit-Run Gravelly Sand Borrow';
    document.getElementById('sieveTotalWeight').value = 5000;
    const rets = [0, 0, 280, 920, 950, 820, 880, 620];
    SIEVE_DATA.forEach((s, i) => s.ret = rets[i]);
    document.getElementById('laW1').value = 5000;
    document.getElementById('laW2').value = 3250;
    const pTrials = [{ w: 5.5, wetMass: 4520 }, { w: 6.8, wetMass: 4710 }, { w: 8.1, wetMass: 4845 }, { w: 9.4, wetMass: 4795 }, { w: 10.7, wetMass: 4690 }];
    pTrials.forEach((t, i) => { PROCTOR_TRIALS[i].w = t.w; PROCTOR_TRIALS[i].wetMass = t.wetMass; });
    document.getElementById('cbrGd10').value = 1.930;
    document.getElementById('cbrGd30').value = 2.025;
    document.getElementById('cbrGd65').value = 2.105;
    CBR_LOADS.b10 = [0.6, 1.2, 1.8, 2.3, 2.8, 3.2, 3.9, 4.5, 5.6, 6.4, 7.1];
    CBR_LOADS.b30 = [1.1, 2.2, 3.2, 4.1, 4.9, 5.6, 6.8, 7.8, 9.6, 11.0, 12.2];
    CBR_LOADS.b65 = [1.6, 3.2, 4.7, 6.0, 7.2, 8.2, 9.9, 11.4, 14.0, 16.0, 17.8];
    document.getElementById('attNonPlastic').checked = false;
    document.getElementById('llN1').value = 35; document.getElementById('llW1').value = 24.8;
    document.getElementById('llN2').value = 25; document.getElementById('llW2').value = 26.2;
    document.getElementById('llN3').value = 16; document.getElementById('llW3').value = 27.8;
    document.getElementById('plW1').value = 19.2; document.getElementById('plW2').value = 19.6;
    document.getElementById('mrRefTheta').value = 150;
    const sbSeq = [
      { s3: 20.7, sd: 20.7, er: 219 },
      { s3: 20.7, sd: 41.4, er: 403 },
      { s3: 34.5, sd: 34.5, er: 285 },
      { s3: 34.5, sd: 68.9, er: 525 },
      { s3: 68.9, sd: 68.9, er: 399 },
      { s3: 68.9, sd: 137.9, er: 735 },
      { s3: 103.4, sd: 103.4, er: 493 },
      { s3: 103.4, sd: 206.8, er: 891 }
    ];
    sbSeq.forEach((q, i) => Object.assign(MR_SEQUENCES[i], q));
  } else {
    targetLayer = 'subgrade';
    document.getElementById('metaSampleId').value = 'SRL-2026-SG-03';
    document.getElementById('metaSource').value = 'In-Situ Silty Sand Subgrade Formation';
    document.getElementById('sieveTotalWeight').value = 2000;
    const rets = [0, 0, 0, 80, 160, 320, 860, 420];
    SIEVE_DATA.forEach((s, i) => s.ret = rets[i]);
    document.getElementById('laW1').value = 5000;
    document.getElementById('laW2').value = 2850;
    const pTrials = [{ w: 8.5, wetMass: 4120 }, { w: 10.2, wetMass: 4315 }, { w: 11.8, wetMass: 4440 }, { w: 13.5, wetMass: 4385 }, { w: 15.2, wetMass: 4270 }];
    pTrials.forEach((t, i) => { PROCTOR_TRIALS[i].w = t.w; PROCTOR_TRIALS[i].wetMass = t.wetMass; });
    document.getElementById('cbrGd10').value = 1.710;
    document.getElementById('cbrGd30').value = 1.805;
    document.getElementById('cbrGd65').value = 1.870;
    CBR_LOADS.b10 = [0.22, 0.44, 0.65, 0.85, 1.02, 1.18, 1.44, 1.66, 2.05, 2.35, 2.60];
    CBR_LOADS.b30 = [0.36, 0.72, 1.06, 1.38, 1.66, 1.92, 2.34, 2.70, 3.32, 3.80, 4.20];
    CBR_LOADS.b65 = [0.52, 1.04, 1.54, 2.00, 2.40, 2.76, 3.35, 3.85, 4.72, 5.40, 5.95];
    document.getElementById('attNonPlastic').checked = false;
    document.getElementById('llN1').value = 34; document.getElementById('llW1').value = 31.2;
    document.getElementById('llN2').value = 25; document.getElementById('llW2').value = 32.8;
    document.getElementById('llN3').value = 16; document.getElementById('llW3').value = 34.6;
    document.getElementById('plW1').value = 21.8; document.getElementById('plW2').value = 22.2;
    document.getElementById('mrRefTheta').value = 85;
    const sgSeq = [
      { s3: 41.4, sd: 13.8, er: 175 }, { s3: 41.4, sd: 27.6, er: 365 },
      { s3: 41.4, sd: 41.4, er: 575 }, { s3: 27.6, sd: 13.8, er: 195 },
      { s3: 27.6, sd: 27.6, er: 410 }, { s3: 27.6, sd: 41.4, er: 645 },
      { s3: 13.8, sd: 27.6, er: 455 }, { s3: 13.8, sd: 41.4, er: 720 }
    ];
    sgSeq.forEach((q, i) => Object.assign(MR_SEQUENCES[i], q));
  }

  setTargetLayer(targetLayer);
  buildSieveTable();
  buildProctorTable();
  buildCbrTable();
  buildMrTable();
  recalculateAll();
  showToast('Loaded standard ' + preset.toUpperCase() + ' preset sample');
}
