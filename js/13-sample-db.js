// ==================== SAMPLE DATABASE (AUTO-SAVE) ====================
const SRL_KEY = 'srl_sample_db_v1', SRL_LAST = 'srl_last_open_v1';
let srlCurrent = null, srlDirty = false, srlRestoring = false, srlTimer = null, srlMem = {};
const srlEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const srlF = (v, d) => (typeof v === 'number' && isFinite(v)) ? v.toFixed(d) : '-';
function srlReadAll() { try { const r = localStorage.getItem(SRL_KEY); return r ? JSON.parse(r) : srlMem; } catch (e) { return srlMem; } }
function srlWriteAll(o) { srlMem = o; try { localStorage.setItem(SRL_KEY, JSON.stringify(o)); return true; } catch (e) { return false; } }
function srlNewUid() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function srlStatus(txt) { const e = document.getElementById('dbStatus'); if (e) e.textContent = txt; }
function srlVal(id) { const e = document.getElementById(id); return e ? e.value : ''; }

function srlCaptureInputs() {
  const o = {};
  document.querySelectorAll('input[id],select[id],textarea[id]').forEach(el => {
    if (el.closest('#tab-samples')) return;
    o[el.id] = (el.type === 'checkbox' || el.type === 'radio') ? el.checked : el.value;
  });
  return o;
}
function srlBuild() {
  const old = srlReadAll()[srlCurrent];
  return {
    uid: srlCurrent, sampleId: srlVal('metaSampleId'), project: srlVal('metaProject'), client: srlVal('metaClient'),
    station: srlVal('metaStation'), source: srlVal('metaSource'), testDate: srlVal('metaDate'), layer: targetLayer, spec: srlVal('metaSpec'),
    createdAt: old ? old.createdAt : Date.now(), savedAt: Date.now(),
    inputs: srlCaptureInputs(),
    data: {
      sieve: SIEVE_DATA.map(s => s.ret),
      proctor: PROCTOR_TRIALS.map(p => ({ w: p.w, wetMass: p.wetMass })),
      cbr: JSON.parse(JSON.stringify(CBR_LOADS)),
      mr: MR_SEQUENCES.map(q => ({ s3: q.s3, sd: q.sd, er: q.er }))
    },
    results: JSON.parse(JSON.stringify(labState))
  };
}
function srlSaveNow(manual) {
  if (srlRestoring || !srlCurrent) return;
  if (!srlDirty && !manual) return;
  const db = srlReadAll();
  db[srlCurrent] = srlBuild();
  const ok = srlWriteAll(db);
  srlDirty = false;
  try { localStorage.setItem(SRL_LAST, srlCurrent); } catch (e) { }
  const tm = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  srlStatus(ok ? ('DB: saved ' + tm) : 'DB: storage blocked');
  if (manual) showToast(ok ? 'Sample saved to database' : 'Browser storage is blocked - use Backup (JSON)');
  if (document.getElementById('tab-samples').classList.contains('active')) srlRender();
}
function srlMarkDirty() {
  if (srlRestoring) return;
  srlDirty = true; srlStatus('DB: saving...');
  clearTimeout(srlTimer); srlTimer = setTimeout(() => srlSaveNow(false), 700);
}
function srlApply(rec) {
  srlRestoring = true;
  try {
    targetLayer = rec.layer || 'base';
    (rec.data.sieve || []).forEach((v, i) => { if (SIEVE_DATA[i]) SIEVE_DATA[i].ret = v; });
    (rec.data.proctor || []).forEach((p, i) => { if (PROCTOR_TRIALS[i]) Object.assign(PROCTOR_TRIALS[i], p); });
    if (rec.data.cbr) ['b10', 'b30', 'b65'].forEach(k => { if (rec.data.cbr[k]) CBR_LOADS[k] = rec.data.cbr[k].slice(); });
    (rec.data.mr || []).forEach((q, i) => { if (MR_SEQUENCES[i]) Object.assign(MR_SEQUENCES[i], q); });
    const setInputs = (filter) => Object.keys(rec.inputs || {}).forEach(id => {
      if (filter && !filter(id)) return;
      const el = document.getElementById(id); if (!el) return;
      if (el.type === 'checkbox' || el.type === 'radio') el.checked = !!rec.inputs[id]; else el.value = rec.inputs[id];
    });
    setInputs();
    ['base', 'subbase', 'subgrade'].forEach(l => {
      const b = document.getElementById('layerBtn-' + l);
      if (b) b.className = l === targetLayer ? 'px-3 py-1.5 rounded-lg text-xs font-extrabold transition bg-amber-500 text-slate-950' : 'px-3 py-1.5 rounded-lg text-xs font-extrabold transition text-slate-300 hover:text-white';
    });
    buildSieveTable(); buildProctorTable(); buildCbrTable(); buildMrTable();
    recalculateAll();
    setInputs(id => /^des/.test(id) || id === 'cbrTargetComp');
    calculateCBR(); calculatePavementDesign(); updateDashboard();
  } finally { srlRestoring = false; }
}
function srlOpen(uid) {
  const rec = srlReadAll()[uid]; if (!rec) return;
  srlSaveNow(false);
  srlCurrent = uid; srlDirty = false; srlApply(rec);
  try { localStorage.setItem(SRL_LAST, uid); } catch (e) { }
  srlStatus('DB: opened ' + (rec.sampleId || ''));
  switchTab('dashboard'); showToast('Opened sample ' + (rec.sampleId || uid));
}
function srlNew() {
  srlSaveNow(false);
  const n = Object.keys(srlReadAll()).length + 1;
  srlCurrent = srlNewUid();
  document.getElementById('metaSampleId').value = 'SRL-' + new Date().getFullYear() + '-' + String(n).padStart(3, '0');
  ['metaStation', 'metaSource'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; });
  srlDirty = true; srlSaveNow(true);
  switchTab('dashboard');
  showToast('New sample created - enter its data and results update automatically');
}
function srlDelete(uid) {
  const db = srlReadAll(); const r = db[uid]; if (!r) return;
  if (!confirm('Delete sample "' + (r.sampleId || uid) + '" permanently?')) return;
  delete db[uid]; srlWriteAll(db);
  if (uid === srlCurrent) { srlCurrent = srlNewUid(); srlDirty = false; }
  srlRender(); document.getElementById('srlDetail').classList.add('hidden');
}
function srlDuplicate(uid) {
  const db = srlReadAll(); const r = db[uid]; if (!r) return;
  const c = JSON.parse(JSON.stringify(r)); c.uid = srlNewUid(); c.sampleId = (r.sampleId || '') + '-copy';
  c.inputs.metaSampleId = c.sampleId; c.createdAt = c.savedAt = Date.now();
  db[c.uid] = c; srlWriteAll(db); srlRender();
}
const srlPassCount = r => { const x = r.results || {}; const f = [x.sievePassFlag, x.laPassFlag, x.cbrPassFlag, x.attPassFlag, x.mrPassFlag, x.designAdequate]; return [f.filter(Boolean).length, f.length]; };
function srlRender() {
  const body = document.getElementById('srlBody'); if (!body) return;
  const q = (document.getElementById('srlSearch').value || '').toLowerCase();
  const rows = Object.values(srlReadAll()).filter(r => [r.sampleId, r.project, r.station, r.source, r.client].join(' ').toLowerCase().includes(q)).sort((a, b) => b.savedAt - a.savedAt);
  body.innerHTML = rows.map(r => {
    const [p, n] = srlPassCount(r); const ok = p === n;
    return `<tr class="${r.uid === srlCurrent ? 'bg-amber-50' : 'hover:bg-slate-50'}">
      <td class="p-2 font-extrabold text-slate-800">${srlEsc(r.sampleId) || '-'}${r.uid === srlCurrent ? ' <span class="text-[10px] text-amber-700">(open)</span>' : ''}</td>
      <td class="p-2">${srlEsc(r.project)}</td><td class="p-2">${srlEsc(r.station)}</td>
      <td class="p-2 text-center capitalize">${srlEsc(r.layer)}<div class="text-[10px] text-slate-400 uppercase">${srlEsc(r.spec)}</div></td>
      <td class="p-2 text-center eng-term">${p} / ${n}</td>
      <td class="p-2 text-center"><span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold ${ok ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}">${ok ? 'ACCEPTED' : 'REVIEW'}</span></td>
      <td class="p-2 text-slate-500 eng-term">${new Date(r.savedAt).toLocaleString('en-GB')}</td>
      <td class="p-2 text-center whitespace-nowrap">
        <button onclick="srlView('${r.uid}')" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200" title="Results"><i class="fa-solid fa-eye"></i></button>
        <button onclick="srlOpen('${r.uid}')" class="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950" title="Open & edit"><i class="fa-solid fa-folder-open"></i></button>
        <button onclick="srlDuplicate('${r.uid}')" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200" title="Duplicate"><i class="fa-solid fa-copy"></i></button>
        <button onclick="srlDelete('${r.uid}')" class="px-2 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700" title="Delete"><i class="fa-solid fa-trash"></i></button>
      </td></tr>`;
  }).join('') || '<tr><td colspan="8" class="p-6 text-center text-slate-400">No saved samples yet. Edit any value or click "New Sample" - it will be saved automatically.</td></tr>';
  document.getElementById('srlCount').textContent = rows.length + ' sample(s) stored in this browser';
}
function srlView(uid) {
  const r = srlReadAll()[uid]; if (!r) return; const x = r.results || {};
  const st = f => f === true ? '<span class="text-emerald-700 font-extrabold">PASS</span>' : f === false ? '<span class="text-rose-700 font-extrabold">FAIL</span>' : '-';
  const rows = [
    ['1. Sieve Analysis', `D10 ${srlF(x.d10, 2)} | D30 ${srlF(x.d30, 2)} | D60 ${srlF(x.d60, 2)} mm, Cu ${srlF(x.cu, 2)}, Cc ${srlF(x.cc, 2)}`, st(x.sievePassFlag)],
    ['2. L.A. Abrasion', `Loss = ${srlF(x.laPercent, 1)} %`, st(x.laPassFlag)],
    ['3. Modified Proctor', `MDD = ${srlF(x.mdd, 3)} g/cm3 | OMC = ${srlF(x.omc, 1)} %`, '-'],
    ['4. Soaked CBR', `Design CBR = ${srlF(x.designCBR, 1)} %`, st(x.cbrPassFlag)],
    ['5. Atterberg', x.isNP ? 'Non-Plastic (NP)' : `LL ${srlF(x.ll, 1)} | PL ${srlF(x.pl, 1)} | PI ${srlF(x.pi, 1)} %`, st(x.attPassFlag)],
    ['6. Classification', `AASHTO ${srlEsc(x.aashtoGroup)} | USCS ${srlEsc(x.uscsSymbol)}`, '-'],
    ['7. Resilient Modulus', `Mr (T307) = ${srlF(x.triaxialMrMpa, 0)} MPa | CBR-corr. ${srlF(x.empiricalMrMpa, 0)} MPa | ${srlEsc(x.layerCoeffLabel)}`, st(x.mrPassFlag)],
    ['8. Pavement Design', `Req SN ${srlF(x.designReqSN, 2)} / Prov SN* ${srlF(x.designProvSN, 2)} | ${srlF(x.designD1Cm, 1)} / ${srlF(x.designD2Cm, 1)} / ${srlF(x.designD3Cm, 1)} cm = ${srlF(x.designTotalCm, 1)} cm`, st(x.designAdequate)],
    ['9. Marshall Mix Design', x.marshall ? `OBC = ${srlF(x.marshall.obc, 2)} % | Stab ${srlF(x.marshall.stab, 1)} kN | Flow ${srlF(x.marshall.flow, 1)} mm | Va ${srlF(x.marshall.va, 1)} % | VMA ${srlF(x.marshall.vma, 1)} % | VFA ${srlF(x.marshall.vfa, 0)} %` : 'No data', x.marshall ? st(x.marshall.pass) : '-']
  ];
  const d = document.getElementById('srlDetail');
  d.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2 mb-3"><h3 class="text-sm font-extrabold text-slate-800">${srlEsc(r.sampleId)} &mdash; ${srlEsc(r.project)} <span class="text-slate-400 font-semibold">(${srlEsc(r.layer)} | ${srlEsc(r.source)})</span></h3><button onclick="document.getElementById('srlDetail').classList.add('hidden')" class="text-xs px-2 py-1 rounded-lg bg-slate-100">Close</button></div>
    <table class="w-full text-xs"><thead class="bg-slate-100 text-slate-600"><tr><th class="p-2 text-left">Test</th><th class="p-2 text-left">Saved Results</th><th class="p-2 text-center">Status</th></tr></thead><tbody class="divide-y divide-slate-200 font-semibold">${rows.map(a => `<tr><td class="p-2">${a[0]}</td><td class="p-2 eng-term">${a[1]}</td><td class="p-2 text-center">${a[2]}</td></tr>`).join('')}</tbody></table>`;
  d.classList.remove('hidden'); d.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function srlDownload(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function srlExportJSON() { srlSaveNow(false); srlDownload('SmartRoadLab_samples_' + new Date().toISOString().slice(0, 10) + '.json', new Blob([JSON.stringify({ app: 'SmartRoadLab', version: 1, samples: srlReadAll() }, null, 1)], { type: 'application/json' })); }
function srlImport(inp) {
  const f = inp.files && inp.files[0]; if (!f) return;
  const fr = new FileReader();
  fr.onload = () => {
    try {
      const j = JSON.parse(fr.result); const s = j.samples || j; const db = srlReadAll(); let n = 0;
      Object.values(s).forEach(r => { if (r && r.inputs && r.data) { db[r.uid || srlNewUid()] = r; n++; } });
      srlWriteAll(db); srlRender(); showToast('Imported ' + n + ' sample(s)');
    } catch (e) { showToast('Invalid backup file'); }
    inp.value = '';
  };
  fr.readAsText(f);
}
function srlExportXLSX() {
  srlSaveNow(false);
  const rows = Object.values(srlReadAll()).sort((a, b) => b.savedAt - a.savedAt).map(r => { const x = r.results || {}; return {
    'Sample ID': r.sampleId, Project: r.project, Client: r.client, Station: r.station, Source: r.source, Date: r.testDate, Layer: r.layer, Specification: r.spec,
    'Cu': x.cu, 'Cc': x.cc, 'L.A. Loss %': x.laPercent, 'MDD g/cm3': x.mdd, 'OMC %': x.omc, 'Design CBR %': x.designCBR,
    'LL %': x.ll, 'PL %': x.pl, 'PI %': x.pi, 'AASHTO': x.aashtoGroup, 'USCS': x.uscsSymbol, 'Mr MPa': x.triaxialMrMpa,
    'Req SN': x.designReqSN, 'Prov SN': x.designProvSN, 'Total cm': x.designTotalCm, 'Marshall OBC %': x.marshall ? x.marshall.obc : '', 'Marshall Stab kN': x.marshall ? x.marshall.stab : '', 'Marshall Va %': x.marshall ? x.marshall.va : '', 'Tests passed': srlPassCount(r)[0] + '/' + srlPassCount(r)[1],
    'Saved': new Date(r.savedAt).toLocaleString('en-GB') }; });
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Samples'); XLSX.writeFile(wb, 'SmartRoadLab_Samples.xlsx');
}

// hooks: presets start a NEW record (never overwrite a saved sample); every edit triggers auto-save
const _srlPreset = loadSamplePreset;
loadSamplePreset = function (p) { srlSaveNow(false); srlCurrent = srlNewUid(); _srlPreset(p); srlDirty = true; srlSaveNow(true); };
const _srlLayer = setTargetLayer;
setTargetLayer = function (l) { _srlLayer(l); srlMarkDirty(); };
['input', 'change'].forEach(ev => document.addEventListener(ev, e => { if (e.target && e.target.closest && !e.target.closest('#tab-samples')) srlMarkDirty(); }, true));
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#tab-mr button, #tab-design button, #tab-atterberg button')) srlMarkDirty(); }, true);
window.addEventListener('beforeunload', () => srlSaveNow(false));
window.addEventListener('DOMContentLoaded', () => {
  let last = null; try { last = localStorage.getItem(SRL_LAST); } catch (e) { }
  const db = srlReadAll();
  if (last && db[last]) { srlCurrent = last; srlApply(db[last]); srlStatus('DB: restored ' + (db[last].sampleId || '')); showToast('Restored last sample: ' + (db[last].sampleId || '')); }
  else { srlCurrent = srlNewUid(); srlStatus('DB: ready (' + Object.keys(db).length + ' samples)'); }
});
