// ==================== PDF & EXCEL EXPORTS ====================
async function exportDashboardPDF() {
  showToast('Generating Executive Dashboard PDF...');
  try {
    switchTab('dashboard');
    await new Promise(r => setTimeout(r, 200));
    const area = document.getElementById('dashboardExportArea');
    const prevW = area.style.width, prevMax = area.style.maxWidth;
    area.style.width = '1024px'; area.style.maxWidth = 'none';
    const prevDpr = new Map();
    Object.values(charts).forEach(c => { try { if (c) { prevDpr.set(c, c.options.devicePixelRatio); c.options.devicePixelRatio = 1; c.resize(); } } catch (e) {} });
    await new Promise(r => setTimeout(r, 400));
    let canvas;
    try { canvas = await html2canvas(area, { scale: 2, useCORS: true, windowWidth: 1024, onclone: (doc) => {
      doc.querySelectorAll('#dashboardExportArea input, #dashboardExportArea select').forEach(el => {
        let txt = el.tagName === 'SELECT' ? ((el.options[el.selectedIndex] || {}).text || '') : (el.value || '');
        if (el.type === 'date' && txt) { const d = new Date(txt + 'T00:00:00'); if (!isNaN(d)) txt = d.toLocaleDateString('en-US'); }
        const box = doc.createElement('div');
        box.className = el.className;
        box.textContent = txt;
        box.style.cssText = 'height:auto;min-height:38px;display:flex;align-items:center;white-space:normal;overflow:visible;line-height:1.35;';
        el.replaceWith(box);
      });
      doc.querySelectorAll('#dashboardExportArea canvas').forEach(cv => {
        try {
          const ch = Object.values(charts).find(x => x && x.canvas && x.canvas.id === cv.id);
          const par = cv.parentElement;
          const cw = Math.floor(par.clientWidth), chh = Math.floor(ch.canvas.getBoundingClientRect().height);
          if (!ch || !cw || !chh) return;
          if (Math.abs(cw - Math.floor(ch.canvas.getBoundingClientRect().width)) < 2) return;
          const tmp = document.createElement('canvas'); tmp.width = cw; tmp.height = chh;
          const t = new Chart(tmp, { type: ch.config.type, data: ch.config.data, options: Object.assign({}, ch.config.options, { responsive: false, animation: false, devicePixelRatio: 2 }), plugins: ch.config.plugins });
          const url = tmp.toDataURL('image/png'); t.destroy();
          const img = doc.createElement('img'); img.src = url; img.style.cssText = 'display:block;width:' + cw + 'px;height:' + chh + 'px;';
          cv.replaceWith(img);
        } catch (e) {}
      });
      doc.querySelectorAll('#dashboardExportArea .truncate').forEach(el => { el.style.whiteSpace = 'normal'; el.style.overflow = 'visible'; el.style.textOverflow = 'clip'; });
    } }); } finally {
      area.style.width = prevW; area.style.maxWidth = prevMax;
      Object.values(charts).forEach(c => { try { if (c) { c.options.devicePixelRatio = prevDpr.get(c); c.resize(); } } catch (e) {} });
    }
    const imgData = canvas.toDataURL('image/png');
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: canvas.width / canvas.height >= 1.25 ? 'l' : 'p', unit: 'mm', format: 'a4', compress: true });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const fit = Math.min((pageW - 12) / canvas.width, (pageH - 12) / canvas.height);
    const imgW = canvas.width * fit, imgH = canvas.height * fit;
    pdf.addImage(imgData, 'PNG', (pageW - imgW) / 2, 6, imgW, imgH);
    const sampleId = document.getElementById('metaSampleId').value || 'Sample';
    pdf.save(`Smart_Road_Lab_Dashboard_${sampleId}.pdf`);
    showToast('Dashboard PDF downloaded successfully!');
  } catch (err) {
    console.error(err);
    showToast('Opening print dialog for PDF export...');
    window.print();
  }
}

function exportFullReportPDF() {
  showToast('Generating Official Laboratory Report PDF...');
  try {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true });
    const spec = LAYER_SPECS[targetLayer];
    const sampleId = document.getElementById('metaSampleId').value;

    pdf.setFillColor(15, 23, 42);
    pdf.rect(0, 0, 210, 32, 'F');
    pdf.setTextColor(251, 191, 36);
    pdf.setFontSize(16);
    pdf.setFont('helvetica', 'bold');
    pdf.text('SMART ROAD LAB — OFFICIAL LABORATORY TEST REPORT', 14, 14);
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(9);
    pdf.setFont('helvetica', 'normal');
    pdf.text('Eng./ Samar A.Taha | B.Sc. Civil Eng. (2010), M.Sc. Civil Eng. (2019), Mansoura University', 14, 22);
    pdf.text(`Target Layer: ${spec.nameEn}`, 14, 28);

    pdf.setTextColor(15, 23, 42);
    pdf.setFontSize(10);
    let y = 42;
    const metaLines = [
      `Project: ${document.getElementById('metaProject').value}`,
      `Client: ${document.getElementById('metaClient').value}`,
      `Sample ID: ${sampleId}   |   Date: ${document.getElementById('metaDate').value}`,
      `Station & Depth: ${document.getElementById('metaStation').value}`,
      `Source / Quarry: ${document.getElementById('metaSource').value}`
    ];
    metaLines.forEach(line => { pdf.text(line, 14, y); y += 6; });

    y += 4;
    pdf.setFillColor(241, 245, 249);
    pdf.rect(14, y, 182, 8, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.text('Test / Design Module', 16, y + 5.5);
    pdf.text('Measured Result', 76, y + 5.5);
    pdf.text('Specification Limit', 142, y + 5.5);
    pdf.text('Status', 176, y + 5.5);
    y += 13;

    pdf.setFont('helvetica', 'normal');
    const pass200 = (labState.sievePassMap['No. 200'] || 0).toFixed(1);
    const summaryRows = [
      ['1. Sieve Analysis (T27)', `Pass #200=${pass200}%, Cu=${fmtN(labState.cu, 1)}`, `<= ${spec.maxFines}%`, labState.sievePassFlag ? 'PASS' : 'FAIL'],
      ['2. L.A. Abrasion (T96)', `${labState.laPercent.toFixed(1)}%`, spec.laRequired ? `<= ${spec.maxLA}%` : 'N/A', !spec.laRequired ? 'N/A' : (labState.laPassFlag ? 'PASS' : 'FAIL')],
      ['3. Modified Proctor (T180)', `MDD=${labState.mdd.toFixed(3)} g/cm3, OMC=${labState.omc.toFixed(1)}%`, `>= ${spec.compactionPct}% MDD`, 'VERIFIED'],
      ['4. Soaked CBR (T193)', `${labState.designCBR.toFixed(1)}%`, `>= ${spec.minCBR}%`, labState.cbrPassFlag ? 'PASS' : 'FAIL'],
      ['5. Atterberg Limits (T89/90)', labState.isNP ? 'Non-Plastic (NP)' : `LL=${labState.ll.toFixed(1)}%, PI=${labState.pi.toFixed(1)}%`, `LL<=${spec.maxLL}, PI<=${spec.maxPI}`, labState.attPassFlag ? 'PASS' : 'FAIL'],
      ['6. Soil Classification', `${labState.aashtoGroup} | ${labState.uscsSymbol}`, 'AASHTO M145 / USCS', 'DONE'],
      ['7. Resilient Modulus (T 307)', `${labState.triaxialMrMpa.toFixed(0)} MPa (${labState.layerCoeffLabel})`, `>= ${spec.minMr} MPa`, labState.mrPassFlag ? 'PASS' : 'FAIL'],
      ['8. AASHTO 1993 Design', `SN*=${labState.designProvSN.toFixed(2)}, Total=${labState.designTotalCm.toFixed(1)} cm`, `Req SN >= ${labState.designReqSN.toFixed(2)}`, labState.designAdequate ? 'ADEQUATE' : 'CHECK']
    ];

    summaryRows.forEach(r => {
      pdf.setFontSize(8.5);
      pdf.text(r[0], 16, y);
      pdf.text(r[1], 76, y);
      pdf.text(r[2], 142, y);
      pdf.setFont('helvetica', 'bold');
      pdf.text(r[3], 176, y);
      pdf.setFont('helvetica', 'normal');
      y += 8;
    });

    // ---- Curve pages: one chart per test, re-rendered at a fixed size from the live chart data ----
    const chartImg = (key, w, h) => {
      const ch = charts[key];
      if (!ch || !ch.config) return null;
      try {
        const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
        const white = { id: 'whiteBg', beforeDraw: (c) => { const x = c.ctx; x.save(); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.restore(); } };
        const t = new Chart(tmp, { type: ch.config.type, data: ch.config.data, options: Object.assign({}, ch.config.options, { responsive: false, animation: false, devicePixelRatio: 2 }), plugins: (ch.config.plugins || []).concat([white]) });
        const url = tmp.toDataURL('image/jpeg', 0.92); t.destroy();
        return url;
      } catch (e) { return null; }
    };
    const curveSlots = [
      ['1. Sieve Analysis (AASHTO T27): Gradation Curve', 'sieve'],
      ['2. L.A. Abrasion (AASHTO T96): Result vs. Limit', 'la'],
      ['3. Modified Proctor (AASHTO T180): Compaction Curve', 'proctor'],
      ['4a. Soaked CBR (AASHTO T193): Load-Penetration Curves', 'cbrLoad'],
      ['4b. Soaked CBR (AASHTO T193): CBR vs. Dry Density', 'cbrDens'],
      ['5a. Atterberg Limits (AASHTO T89): Liquid Limit Flow Curve', 'flow'],
      ['5b. Atterberg Limits (AASHTO T89/T90): Casagrande Plasticity Chart', 'casagrande'],
      ['7. Resilient Modulus (AASHTO T 307): Mr vs. Bulk Stress', 'mr'],
      ['8. AASHTO 1993 Design: Required vs. Provided SN', 'design']
    ];
    const CW = 182, CH = 100, PX_W = 1000, PX_H = Math.round(1000 * CH / CW);
    curveSlots.filter(sl => !(labState.isNP && (sl[1] === 'flow' || sl[1] === 'casagrande'))).forEach((slot, i) => {
      if (i % 2 === 0) {
        pdf.addPage();
        pdf.setFillColor(15, 23, 42); pdf.rect(0, 0, 210, 14, 'F');
        pdf.setTextColor(251, 191, 36); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10);
        pdf.text('SMART ROAD LAB: TEST CURVES', 14, 9);
        pdf.setTextColor(255, 255, 255); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8);
        pdf.text(`Sample ${sampleId}  |  Page ${2 + i / 2}`, 196, 9, { align: 'right' });
      }
      const top = 22 + (i % 2) * 133;
      pdf.setTextColor(15, 23, 42); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10);
      pdf.text(slot[0], 14, top);
      if (slot[1] === 'la') {
        const lim = spec.laRequired ? spec.maxLA : null, val = labState.laPercent, mx = Math.max(60, val * 1.1, (lim || 0) * 1.1);
        const x0 = 40, bw = 150, sc = bw / mx;
        const bars = [['Measured loss', val, labState.laPassFlag || !spec.laRequired ? [16, 185, 129] : [220, 38, 38]]];
        if (lim !== null) bars.push(['Spec limit (max)', lim, [245, 158, 11]]);
        bars.forEach((br, k) => {
          const by = top + 14 + k * 26;
          pdf.setFillColor(br[2][0], br[2][1], br[2][2]); pdf.rect(x0, by, br[1] * sc, 14, 'F');
          pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(15, 23, 42);
          pdf.text(br[0], 14, by + 9); pdf.text(br[1].toFixed(1) + '%', x0 + br[1] * sc + 2, by + 9);
        });
        pdf.setDrawColor(148, 163, 184); pdf.line(x0, top + 10, x0, top + 14 + bars.length * 26);
        return;
      }
      const img = chartImg(slot[1], PX_W, PX_H);
      if (img) pdf.addImage(img, 'JPEG', 14, top + 3, CW, CH);
      else { pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.text('Chart not available for the current inputs.', 14, top + 12); }
    });
    pdf.save(`Smart_Road_Lab_Full_Report_${sampleId}.pdf`);
    showToast('Full Laboratory PDF Report downloaded!');
  } catch (err) {
    console.error(err);
    window.print();
  }
}

function exportExcelWorkbook() {
  try {
    const wb = XLSX.utils.book_new();
    const spec = LAYER_SPECS[targetLayer];
    const sampleId = document.getElementById('metaSampleId').value || 'Sample';

    // Sheet 1: Executive Summary
    const summaryData = [
      ['SMART ROAD LAB — PAVEMENT & SOIL MATERIALS ENGINEERING REPORT'],
      ['Developed by: Eng./ Samar A.Taha | B.Sc. Civil Eng. (2010), M.Sc. Civil Eng. (2019), Mansoura University'],
      [],
      ['Project Name', document.getElementById('metaProject').value, 'Sample ID', sampleId],
      ['Client', document.getElementById('metaClient').value, 'Testing Date', document.getElementById('metaDate').value],
      ['Station & Depth', document.getElementById('metaStation').value, 'Target Layer', spec.nameEn],
      [],
      ['Module', 'Standard', 'Measured Result', 'Specification Limit', 'Status'],
      ['1. Gradation / Sieve Analysis', 'ASTM C136 / T27', `Pass #200: ${(labState.sievePassMap['No. 200'] || 0).toFixed(1)}% | Cu=${fmtN(labState.cu, 2)}`, `<= ${spec.maxFines}%`, labState.sievePassFlag ? 'PASS' : 'FAIL'],
      ['2. L.A. Abrasion Loss', 'ASTM C131 / T96', `${labState.laPercent.toFixed(1)}%`, spec.laRequired ? `<= ${spec.maxLA}%` : 'N/A', !spec.laRequired ? 'N/A' : (labState.laPassFlag ? 'PASS' : 'FAIL')],
      ['3. Modified Proctor', 'ASTM D1557 / T180', `MDD=${labState.mdd.toFixed(3)} g/cm3 | OMC=${labState.omc.toFixed(1)}%`, `>= ${spec.compactionPct}% MDD`, 'VERIFIED'],
      ['4. Soaked CBR', 'ASTM D1883 / T193', `${labState.designCBR.toFixed(1)}%`, `>= ${spec.minCBR}%`, labState.cbrPassFlag ? 'PASS' : 'FAIL'],
      ['5. Atterberg Limits', 'ASTM D4318 / T89-T90', labState.isNP ? 'NP' : `LL=${labState.ll.toFixed(1)}% | PI=${labState.pi.toFixed(1)}%`, `LL<=${spec.maxLL}, PI<=${spec.maxPI}`, labState.attPassFlag ? 'PASS' : 'FAIL'],
      ['6. Classification', 'AASHTO M 145 / USCS', `${labState.aashtoGroup} | ${labState.uscsSymbol}`, 'Standard', 'CLASSIFIED'],
      ['7. Resilient Modulus', 'AASHTO T 307 / 1993', `${labState.triaxialMrMpa.toFixed(0)} MPa (${labState.layerCoeffLabel})`, `>= ${spec.minMr} MPa`, labState.mrPassFlag ? 'PASS' : 'FAIL'],
      ['8. Pavement Design', 'AASHTO 1993 Guide', `SN*=${labState.designProvSN.toFixed(2)} | Total=${labState.designTotalCm.toFixed(1)} cm`, `Req SN >= ${labState.designReqSN.toFixed(2)}`, labState.designAdequate ? 'ADEQUATE' : 'INADEQUATE']
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summaryData), 'Executive_Summary');

    // Sheet 2: Sieve Analysis
    const sieveSheet = [['Sieve', 'Size (mm)', 'Retained (g)', '% Passing']];
    SIEVE_DATA.forEach(s => {
      sieveSheet.push([s.name, s.size, s.ret, Number((labState.sievePassMap[s.name] || 0).toFixed(2))]);
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sieveSheet), 'Sieve_Analysis');

    // Sheet 3: Proctor & CBR
    const proctorSheet = [['Trial', 'Moisture (%)', 'Wet Mass (g)']];
    PROCTOR_TRIALS.forEach((t, i) => proctorSheet.push([i + 1, t.w, t.wetMass]));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(proctorSheet), 'Modified_Proctor');

    // Sheet 4: Resilient Modulus & Pavement Design
    const designSheet = [
      ['AASHTO T 307 & 1993 PAVEMENT DESIGN'],
      ['Triaxial Mr (MPa)', labState.triaxialMrMpa.toFixed(1)],
      ['Layer Coefficient', labState.layerCoeffLabel],
      ['Required Structural Number SN', labState.designReqSN.toFixed(2)],
      ['Provided Structural Number SN*', labState.designProvSN.toFixed(2)],
      ['Asphalt Thickness D1 (cm)', labState.designD1Cm.toFixed(1)],
      ['Base Thickness D2 (cm)', labState.designD2Cm.toFixed(1)],
      ['Subbase Thickness D3 (cm)', labState.designD3Cm.toFixed(1)],
      ['Total Pavement Thickness (cm)', labState.designTotalCm.toFixed(1)]
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(designSheet), 'Mr_and_Pavement_Design');

    XLSX.writeFile(wb, `Smart_Road_Lab_${sampleId}.xlsx`);
    showToast('Excel Workbook (.xlsx) exported successfully!');
  } catch (err) {
    console.error(err);
    showToast('Error generating Excel file.');
  }
}

// ==================== HYDROMETER-ONLY EXPORTS (ASTM D422 / AASHTO T88) ====================
// These exports report the hydrometer test alone. They never include or change the sieve,
// Proctor, CBR, Atterberg, Mr or design modules, and they do not touch another tab.
function hydroMetaInfo() {
  const v = id => { const el = document.getElementById(id); return el && el.value ? String(el.value).trim() : ''; };
  const sp = LAYER_SPECS[targetLayer] || {};
  return {
    project: v('metaProject') || '-',
    client: v('metaClient') || '-',
    sampleId: v('metaSampleId') || 'Sample',
    date: v('metaDate') || '-',
    station: v('metaStation') || '-',
    source: v('metaSource') || '-',
    layer: sp.nameEn || targetLayer
  };
}

function hydroReady() {
  calculateHydro();
  if (!hydroState || !hydroState.rows.length) {
    showToast('Enter at least one hydrometer reading (time + reading) before exporting.');
    return null;
  }
  return hydroState;
}

function hydroChartImage(w, h, mime) {
  const ch = charts.hydro;
  if (!ch || !ch.config) return null;
  try {
    const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h;
    const white = { id: 'hydroWhiteBg', beforeDraw: (c) => { const x = c.ctx; x.save(); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, c.width, c.height); x.restore(); } };
    const t = new Chart(tmp, { type: ch.config.type, data: ch.config.data, options: Object.assign({}, ch.config.options, { responsive: false, animation: false, devicePixelRatio: 1, layout: { padding: { top: 8, right: 12, bottom: 20, left: 6 } } }), plugins: (ch.config.plugins || []).concat([white]) });
    const url = tmp.toDataURL(mime || 'image/jpeg', 0.92); t.destroy();
    return url;
  } catch (e) { return null; }
}

// Simple bordered table for the hydrometer PDF. cols: [{w, label, align}]
function hydroPdfTable(pdf, x, y, cols, rows, fontSize) {
  const fs = fontSize || 8;
  const rowH = 6.4;
  const total = cols.reduce((s, c) => s + c.w, 0);
  const alignOf = a => a === 'c' ? 'center' : (a === 'r' ? 'right' : 'left');
  const xOf = (cx, c) => c.align === 'c' ? cx + c.w / 2 : (c.align === 'r' ? cx + c.w - 2 : cx + 2);
  pdf.setFillColor(241, 245, 249); pdf.rect(x, y, total, rowH + 0.8, 'F');
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(fs); pdf.setTextColor(71, 85, 105);
  let cx = x;
  cols.forEach(c => { pdf.text(String(c.label), xOf(cx, c), y + rowH - 1.4, { align: alignOf(c.align) }); cx += c.w; });
  y += rowH + 0.8;
  pdf.setFont('helvetica', 'normal'); pdf.setTextColor(15, 23, 42);
  rows.forEach((r, ri) => {
    if (ri % 2 === 1) { pdf.setFillColor(250, 251, 252); pdf.rect(x, y, total, rowH, 'F'); }
    let cxx = x;
    r.forEach((cell, ci) => {
      const c = cols[ci];
      pdf.text(String(cell), xOf(cxx, c), y + rowH - 1.9, { align: alignOf(c.align) });
      cxx += c.w;
    });
    pdf.setDrawColor(226, 232, 240); pdf.line(x, y + rowH, x + total, y + rowH);
    y += rowH;
  });
  pdf.setDrawColor(203, 213, 225); pdf.line(x, y, x + total, y);
  return y;
}

function exportHydroPDF() {
  const st = hydroReady(); if (!st) return;
  showToast('Generating hydrometer PDF report...');
  try {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true });
    const M = hydroMetaInfo();
    const f = (v, d) => (v == null || !isFinite(v)) ? 'N/A' : Number(v).toFixed(d);
    const pageW = pdf.internal.pageSize.getWidth(), pageH = pdf.internal.pageSize.getHeight();

    const slimHeader = (pageNo) => {
      pdf.setFillColor(15, 23, 42); pdf.rect(0, 0, pageW, 14, 'F');
      pdf.setTextColor(251, 191, 36); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10);
      pdf.text('SMART ROAD LAB: HYDROMETER ANALYSIS (ASTM D422 / AASHTO T88)', 14, 9);
      pdf.setTextColor(255, 255, 255); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8);
      pdf.text(`Sample ${M.sampleId}  |  Page ${pageNo}`, pageW - 14, 9, { align: 'right' });
    };

    // ---- Header ----
    pdf.setFillColor(15, 23, 42); pdf.rect(0, 0, pageW, 34, 'F');
    pdf.setTextColor(251, 191, 36); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(16);
    pdf.text('SMART ROAD LAB', 14, 13);
    pdf.setTextColor(255, 255, 255); pdf.setFontSize(10.5);
    pdf.text('Hydrometer Analysis Report (ASTM D422 / AASHTO T88)', 14, 21.5);
    pdf.setTextColor(203, 213, 225); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7.6);
    pdf.text('Eng./ Samar A.Taha | B.Sc. Civil Eng. (2010), M.Sc. Civil Eng. (2019), Mansoura University', 14, 28);
    pdf.setTextColor(251, 191, 36); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(8);
    pdf.text('HYDROMETER TEST ONLY', pageW - 14, 12, { align: 'right' });
    pdf.setTextColor(203, 213, 225); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7.6);
    pdf.text(`Hydrometer 152H  |  Sample ${M.sampleId}`, pageW - 14, 18, { align: 'right' });
    pdf.text(`Date ${M.date}`, pageW - 14, 24, { align: 'right' });

    // ---- Meta ----
    let y = 42;
    pdf.setTextColor(15, 23, 42); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9);
    [
      `Project: ${M.project}`,
      `Client: ${M.client}`,
      `Sample ID: ${M.sampleId}    |    Testing date: ${M.date}`,
      `Station & Depth: ${M.station}`,
      `Source / Quarry: ${M.source}    |    Target layer: ${M.layer}`
    ].forEach(line => { pdf.text(pdf.splitTextToSize(line, 182)[0], 14, y); y += 5.4; });

    const sectionTitle = (t) => {
      if (y + 14 > pageH - 18) { pdf.addPage(); slimHeader(pdf.getNumberOfPages()); y = 22; }
      pdf.setFillColor(15, 23, 42); pdf.rect(14, y, 182, 7, 'F');
      pdf.setTextColor(251, 191, 36); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(9);
      pdf.text(t, 16, y + 4.9);
      pdf.setTextColor(15, 23, 42); pdf.setFont('helvetica', 'normal');
      y += 10.5;
    };

    // ---- 1. Inputs ----
    y += 3;
    sectionTitle('1. TEST INPUTS');
    y = hydroPdfTable(pdf, 14, y, [
      { w: 48, label: 'Parameter' }, { w: 43, label: 'Value', align: 'c' },
      { w: 48, label: 'Parameter' }, { w: 43, label: 'Value', align: 'c' }
    ], [
      ['Specific gravity Gs', f(st.Gs, 2), 'Dry mass in test Ws (g)', f(st.Ws, 1)],
      ['Zero / dispersant correction Cz', f(st.Cz, 1), 'Meniscus correction Cm', f(st.Cm, 1)],
      ['Temperature T (C)', f(st.T, 1), 'Temperature correction Ct', st.ctAuto ? `${f(st.Ct, 2)} (auto)` : f(st.Ct, 2)],
      ['% of total sample passing No. 200', st.F200 == null ? 'not entered' : f(st.F200, 1), 'Dispersion coefficient a', f(st.a, 3)],
      ['Viscosity of water eta (poise)', st.eta.toFixed(5), 'Hydrometer type', '152H']
    ]);

    // ---- 2. Readings ----
    y += 6;
    sectionTitle('2. HYDROMETER READINGS');
    const readRows = st.rows.map(r => [f(r.t, 0), f(r.R, 1), f(r.L, 2), f(r.D, 4), f(r.N, 1), r.P == null ? '-' : f(r.P, 1)]);
    y = hydroPdfTable(pdf, 14, y, [
      { w: 28, label: 'Elapsed t (min)', align: 'c' }, { w: 28, label: 'Reading R', align: 'c' },
      { w: 30, label: 'Eff. depth L (cm)', align: 'c' }, { w: 32, label: 'Diameter D (mm)', align: 'c' },
      { w: 32, label: '% finer N (fines)', align: 'c' }, { w: 32, label: '% passing (total)', align: 'c' }
    ], readRows);

    // ---- 3. Results ----
    y += 6;
    sectionTitle('3. RESULTS');
    y = hydroPdfTable(pdf, 14, y, [
      { w: 45.5, label: 'D10 (mm)', align: 'c' }, { w: 45.5, label: 'Clay < 0.002 mm (% of total)', align: 'c' },
      { w: 45.5, label: 'Silt 0.002-0.075 mm (% of total)', align: 'c' }, { w: 45.5, label: 'Fed into Sieve tab', align: 'c' }
    ], [[fmtDia(st.hd10), st.p002 == null ? 'N/A' : f(st.p002, 1) + '%', st.silt == null ? 'N/A' : f(st.silt, 1) + '%', st.feedOn ? 'Yes' : 'No']], 8.5);
    if (st.warn && st.warn.length) {
      y += 4;
      pdf.setTextColor(190, 18, 60); pdf.setFont('helvetica', 'bold'); pdf.setFontSize(7.6);
      st.warn.forEach(w => { pdf.text(pdf.splitTextToSize('- ' + w, 182), 14, y); y += 4; });
      pdf.setTextColor(15, 23, 42); pdf.setFont('helvetica', 'normal');
    }

    // ---- 4. Curve ----
    if (y + 140 > pageH - 16) {
      pdf.setFont('helvetica', 'italic'); pdf.setFontSize(7.6); pdf.setTextColor(120, 130, 150);
      pdf.text('The grain-size curve, the formulas and the notes continue on page 2.', 14, pageH - 22);
      pdf.setTextColor(15, 23, 42); pdf.setFont('helvetica', 'normal');
      pdf.addPage(); slimHeader(pdf.getNumberOfPages()); y = 22;
    }
    y += 4;
    sectionTitle('4. GRAIN-SIZE CURVE (hydrometer portion, log scale)');
    const img = hydroChartImage(1200, 780);
    if (img) { pdf.addImage(img, 'JPEG', 14, y, 182, 118.3); y += 122; }
    else {
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8.5);
      pdf.text('Curve not available: enter at least three readings.', 14, y + 8); y += 16;
    }

    // ---- 5. Formulas ----
    y += 4;
    sectionTitle('5. FORMULAS, ASSUMPTIONS AND NOTES');
    pdf.setFont('courier', 'normal'); pdf.setFontSize(7.4); pdf.setTextColor(15, 23, 42);
    [
      'a = 1.65 x Gs / ((Gs - 1) x 2.65)                        dispersion coefficient',
      'L = 16.29 - 0.164 x (R + Cm)                             effective depth, cm',
      'D = sqrt( 30 x eta / (980 x (Gs - 1)) x L / t )          particle diameter, mm',
      'N = a x (R - Cz + Ct) / Ws x 100                         % finer, of the fines',
      '% passing (total) = N x (% passing No. 200) / 100        % of the whole sample',
      'Ct from the D422 temperature table (interpolated) or entered by hand.',
      'eta = viscosity of water at the test temperature, poise.'
    ].forEach(line => { pdf.text(line, 14, y); y += 4.1; });
    y += 2;
    pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7.6); pdf.setTextColor(71, 85, 105);
    [
      'Assumes the hydrometer sample is the portion of the material passing the No. 200 sieve.',
      'This report covers the hydrometer test only. No other module is included, and no other tab is affected',
      'unless the "Use these hydrometer points in the Sieve tab" box is ticked in the app.',
      'Values should be checked against the laboratory sheet before the report is issued.'
    ].forEach(line => { pdf.text(pdf.splitTextToSize(line, 182), 14, y); y += 4; });

    // ---- Footers ----
    const pages = pdf.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      pdf.setPage(p);
      pdf.setDrawColor(203, 213, 225); pdf.line(14, pageH - 14, pageW - 14, pageH - 14);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7.2); pdf.setTextColor(100, 116, 139);
      pdf.text(`Smart Road Lab  |  Hydrometer (ASTM D422 / AASHTO T88)  |  Sample ${M.sampleId}`, 14, pageH - 9);
      pdf.text(`Page ${p} of ${pages}`, pageW - 14, pageH - 9, { align: 'right' });
    }

    pdf.save(`Smart_Road_Lab_Hydrometer_${M.sampleId}.pdf`);
    showToast('Hydrometer PDF report downloaded!');
  } catch (err) {
    console.error(err);
    showToast('Error generating the hydrometer PDF report.');
  }
}

// ---------- minimal zip helpers so the xlsx can carry a native Excel chart ----------
function srlCrc32(u8) {
  let c, crc = 0xFFFFFFFF;
  for (let n = 0; n < u8.length; n++) {
    c = (crc ^ u8[n]) & 0xFF;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function srlZipRead(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let eocd = -1;
  for (let i = u8.length - 22; i >= 0 && i >= u8.length - 66000; i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
  if (eocd < 0) throw new Error('zip: end record not found');
  const count = dv.getUint16(eocd + 10, true), cdOff = dv.getUint32(eocd + 16, true);
  const td = new TextDecoder(); const out = []; let p = cdOff;
  for (let i = 0; i < count; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip: bad central header');
    const method = dv.getUint16(p + 10, true), crc = dv.getUint32(p + 16, true);
    const csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true);
    const elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), lho = dv.getUint32(p + 42, true);
    const name = td.decode(u8.subarray(p + 46, p + 46 + nlen));
    if (method !== 0) throw new Error('zip: compressed entry ' + name);
    const lnlen = dv.getUint16(lho + 26, true), lelen = dv.getUint16(lho + 28, true);
    const ds = lho + 30 + lnlen + lelen;
    out.push({ name, data: u8.subarray(ds, ds + csize), crc });
    p += 46 + nlen + elen + clen;
  }
  return out;
}
function srlZipWrite(entries) {
  const enc = new TextEncoder(); const chunks = []; const central = []; let offset = 0;
  const dt = new Date();
  const dosTime = ((dt.getHours() << 11) | (dt.getMinutes() << 5) | Math.floor(dt.getSeconds() / 2)) & 0xFFFF;
  const dosDate = (((dt.getFullYear() - 1980) << 9) | ((dt.getMonth() + 1) << 5) | dt.getDate()) & 0xFFFF;
  entries.forEach(e => {
    const nameB = enc.encode(e.name);
    const data = e.data;
    const crc = (e.crc == null) ? srlCrc32(data) : e.crc;
    const lh = new Uint8Array(30 + nameB.length); const dv = new DataView(lh.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0, true); dv.setUint16(8, 0, true);
    dv.setUint16(10, dosTime, true); dv.setUint16(12, dosDate, true);
    dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
    dv.setUint16(26, nameB.length, true); dv.setUint16(28, 0, true);
    lh.set(nameB, 30);
    chunks.push(lh, data);
    const ch = new Uint8Array(46 + nameB.length); const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true); cv.setUint16(10, 0, true);
    cv.setUint16(12, dosTime, true); cv.setUint16(14, dosDate, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameB.length, true); cv.setUint16(30, 0, true); cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true); cv.setUint16(36, 0, true); cv.setUint32(38, 0, true); cv.setUint32(42, offset, true);
    ch.set(nameB, 46);
    central.push(ch);
    offset += lh.length + data.length;
  });
  let cdSize = 0; central.forEach(c => { cdSize += c.length; });
  const eocd = new Uint8Array(22); const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, entries.length, true); ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  const out = new Uint8Array(offset + cdSize + 22); let pos = 0;
  chunks.forEach(c => { out.set(c, pos); pos += c.length; });
  central.forEach(c => { out.set(c, pos); pos += c.length; });
  out.set(eocd, pos);
  return out;
}
function srlXmlEsc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
// Injects the curve as a picture part into the xlsx package (SheetJS has no image
// support of its own). The picture is anchored below the sheet content.
function srlHydroInjectImage(u8, png, anchorRow) {
  const entries = srlZipRead(u8);
  const enc = new TextEncoder(), dec = new TextDecoder();
  const find = n => entries.find(e => e.name === n);
  const get = n => { const e = find(n); return e ? dec.decode(e.data) : null; };
  const set = (n, data) => {
    const bytes = (typeof data === 'string') ? enc.encode(data) : data;
    const e = find(n);
    if (e) { e.data = bytes; e.crc = null; } else entries.push({ name: n, data: bytes, crc: null });
  };

  let ct = get('[Content_Types].xml');
  if (!ct) throw new Error('xlsx: no [Content_Types].xml');
  if (ct.indexOf('Extension="png"') === -1) {
    ct = ct.replace(/(<Types[^>]*>)/, '$1<Default Extension="png" ContentType="image/png"/>');
  }
  if (ct.indexOf('drawing1.xml') === -1) {
    ct = ct.replace('</Types>', '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>');
  }
  set('[Content_Types].xml', ct);

  let sheet = get('xl/worksheets/sheet1.xml');
  if (!sheet || sheet.indexOf('HYDROMETER') === -1) throw new Error('xlsx: hydrometer sheet not found');

  const relPath = 'xl/worksheets/_rels/sheet1.xml.rels';
  let rels = get(relPath);
  if (!rels) rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
  let rid = 'rIdDrw1';
  if (rels.indexOf('Id="' + rid + '"') !== -1) rid = 'rIdDrw9';
  rels = rels.replace('</Relationships>', `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>`);
  set(relPath, rels);

  if (sheet.indexOf('<drawing ') === -1) {
    if (sheet.indexOf('xmlns:r=') === -1) sheet = sheet.replace('<worksheet ', '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ');
    sheet = sheet.replace('</worksheet>', `<drawing r:id="${rid}"/></worksheet>`);
    set('xl/worksheets/sheet1.xml', sheet);
  }

  const cx = 6400800, cy = Math.round(cx * 780 / 1200);
  const drawingXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    `<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${anchorRow}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>` +
    `<xdr:ext cx="${cx}" cy="${cy}"/>` +
    '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Hydrometer curve" descr="Hydrometer: % passing vs particle diameter"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>' +
    '<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>' +
    `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>` +
    '<xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>';
  set('xl/drawings/drawing1.xml', drawingXml);
  set('xl/drawings/_rels/drawing1.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/></Relationships>');
  set('xl/media/image1.png', png);
  return srlZipWrite(entries);
}
function srlDownloadBytes(bytes, filename, mime) {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 2000);
}

function exportHydroExcel() {
  const st = hydroReady(); if (!st) return;
  try {
    const M = hydroMetaInfo();
    const f = (v, d) => (v == null || !isFinite(v)) ? 'N/A' : Number(v).toFixed(d);
    const sampleId = M.sampleId;
    const rows = [];
    rows.push(['SMART ROAD LAB - HYDROMETER ANALYSIS (ASTM D422 / AASHTO T88)']);
    rows.push(['Developed by: Eng./ Samar A.Taha | B.Sc. Civil Eng. (2010), M.Sc. Civil Eng. (2019), Mansoura University']);
    rows.push(['Hydrometer test only - other modules are not included in this workbook.']);
    rows.push([]);
    rows.push(['Project', M.project, 'Sample ID', sampleId]);
    rows.push(['Client', M.client, 'Testing Date', M.date]);
    rows.push(['Station & Depth', M.station, 'Target Layer', M.layer]);
    rows.push(['Source / Quarry', M.source, 'Hydrometer type', '152H']);
    rows.push([]);
    rows.push(['1. TEST INPUTS']);
    rows.push(['Parameter', 'Value']);
    rows.push(['Specific gravity Gs', st.Gs]);
    rows.push(['Dry soil mass in test Ws (g)', st.Ws]);
    rows.push(['Zero / dispersant correction Cz', st.Cz]);
    rows.push(['Meniscus correction Cm', st.Cm]);
    rows.push(['Temperature (C)', st.T]);
    rows.push(['Temperature correction Ct', st.ctAuto ? 'auto (' + f(st.Ct, 2) + ')' : f(st.Ct, 2)]);
    rows.push(['% of total sample passing No. 200', st.F200 == null ? 'not entered' : st.F200]);
    rows.push(['Dispersion coefficient a', Number(st.a.toFixed(4))]);
    rows.push(['Viscosity of water eta (poise)', Number(st.eta.toFixed(6))]);
    rows.push([]);
    rows.push(['2. HYDROMETER READINGS']);
    rows.push(['Elapsed time t (min)', 'Hydrometer reading R', 'Eff. depth L (cm)', 'Diameter D (mm)', '% finer N (of fines)', '% passing (of total sample)']);
    st.rows.forEach(r => rows.push([
      r.t, r.R, Number(r.L.toFixed(2)), r.D == null ? 'N/A' : Number(r.D.toFixed(4)),
      Number(r.N.toFixed(2)), r.P == null ? 'N/A' : Number(r.P.toFixed(2))
    ]));
    rows.push([]);
    rows.push(['3. RESULTS']);
    rows.push(['D10 (mm)', fmtDia(st.hd10)]);
    rows.push(['Clay < 0.002 mm (% of total)', st.p002 == null ? 'N/A' : Number(st.p002.toFixed(2))]);
    rows.push(['Silt 0.002 - 0.075 mm (% of total)', st.silt == null ? 'N/A' : Number(st.silt.toFixed(2))]);
    rows.push(['Fed into the Sieve tab', st.feedOn ? 'Yes' : 'No (off by default)']);
    if (st.warn && st.warn.length) {
      rows.push([]);
      rows.push(['WARNINGS']);
      st.warn.forEach(w => rows.push([w]));
    }
    rows.push([]);
    rows.push(['4. FORMULAS']);
    rows.push(['a = 1.65 x Gs / ((Gs - 1) x 2.65)']);
    rows.push(['L = 16.29 - 0.164 x (R + Cm)      [cm]']);
    rows.push(['D = sqrt( 30 x eta / (980 x (Gs - 1)) x L / t )      [mm]']);
    rows.push(['N = a x (R - Cz + Ct) / Ws x 100      [% finer, of the fines]']);
    rows.push(['% passing (total) = N x (% passing No. 200) / 100']);
    rows.push(['Ct from the D422 temperature table (interpolated) or entered by hand.']);
    rows.push([]);
    rows.push(['NOTE: assumes the hydrometer sample is the portion passing No. 200.']);
    rows.push(['NOTE: the curve image is drawn from the Curve_Data sheet (log scale, same curve as the app).']);
    rows.push(['NOTE: check the values against the laboratory sheet before issuing the report.']);

    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws['!cols'] = [{ wch: 36 }, { wch: 24 }, { wch: 20 }, { wch: 20 }, { wch: 20 }, { wch: 22 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Hydrometer');

    const curvePts = [];
    st.rows.forEach(r => { if (r.D != null && r.D > 0 && r.P != null) curvePts.push([Number(r.D.toFixed(5)), Number(r.P.toFixed(2)), 'Hydrometer']); });
    if (st.F200 != null) curvePts.push([0.075, Number(st.F200.toFixed(2)), 'No. 200 sieve']);
    curvePts.sort((a, b) => b[0] - a[0]);
    const curveAoa = [['Particle diameter D (mm)', '% passing of total sample', 'Source']].concat(curvePts);
    const wsCurve = XLSX.utils.aoa_to_sheet(curveAoa);
    wsCurve['!cols'] = [{ wch: 24 }, { wch: 26 }, { wch: 18 }];
    XLSX.utils.book_append_sheet(wb, wsCurve, 'Curve_Data');

    const fname = `Smart_Road_Lab_Hydrometer_${sampleId}.xlsx`;
    const anchorRow = rows.length + 1;
    let done = false;
    try {
      if (curvePts.length < 2) throw new Error('not enough points for a curve');
      const imgUrl = hydroChartImage(1200, 780, 'image/png');
      if (!imgUrl) throw new Error('no chart image');
      const bin = atob(imgUrl.split(',')[1]);
      const png = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) png[i] = bin.charCodeAt(i);
      const u8 = new Uint8Array(XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: false }));
      const withImage = srlHydroInjectImage(u8, png, anchorRow);
      srlDownloadBytes(withImage, fname, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      done = true;
      showToast('Hydrometer Excel exported (with the curve).');
    } catch (e) { console.warn('hydrometer curve image failed', e); }
    if (!done) {
      XLSX.writeFile(wb, fname);
      showToast('Hydrometer Excel exported (data only, curve not embedded).');
    }
  } catch (err) {
    console.error(err);
    showToast('Error generating the hydrometer Excel file.');
  }
}

function recalculateAll() {
  readSpecInputs();
  calculateHydro();
  calculateSieve();
  calculateLA();
  calculateProctor();
  calculateCBR();
  calculateAtterberg();
  classifySoil();
  calculateResilientModulus();
  calculatePavementDesign();
  calculateMarshall();
  updateDashboard();
}

window.addEventListener('DOMContentLoaded', () => {
  (function () { const P = SPEC_PRESETS.aashto; ['base', 'subbase', 'subgrade'].forEach(l => SPEC_KEYS.forEach(k => { document.getElementById(`sp_${l}_${k}`).value = P[l][k]; })); ['heavy', 'medium'].forEach(tr => ['minStab', 'fMin', 'fMax', 'vfaMin', 'vfaMax'].forEach(k => { document.getElementById(`sp_mar_${tr}_${k}`).value = P.mar[tr][k]; })); fillEnvInputs(); })();
  buildSieveTable();
  buildProctorTable();
  buildCbrTable();
  buildMrTable();
  recalculateAll();
});



// ==================== SPECIFICATION SETS (AASHTO / ASTM / Egyptian Code) ====================
const SPEC_KEYS = ['minCBR', 'compactionPct', 'maxLA', 'maxLL', 'maxPI', 'maxFines', 'minMr'];
const MAR_AASHTO = { heavy: { minStab: 8.0, fMin: 2.0, fMax: 3.5, vfaMin: 65, vfaMax: 75 }, medium: { minStab: 5.3, fMin: 2.0, fMax: 4.0, vfaMin: 65, vfaMax: 78 } };
const SPEC_AASHTO = {
  base: { minCBR: 80, compactionPct: 98, maxLA: 40, maxLL: 25, maxPI: 6, maxFines: 10, minMr: 200 },
  subbase: { minCBR: 30, compactionPct: 95, maxLA: 50, maxLL: 35, maxPI: 10, maxFines: 15, minMr: 100 },
  subgrade: { minCBR: 8, compactionPct: 95, maxLA: 55, maxLL: 40, maxPI: 15, maxFines: 35, minMr: 50 }
};
const SPEC_PRESETS = {
  aashto: {
    ref: { base: 'AASHTO M 147 Grading B', subbase: 'AASHTO M 147 Grading C', subgrade: 'AASHTO M 145' },
    ...JSON.parse(JSON.stringify(SPEC_AASHTO)), mar: MAR_AASHTO,
    note: 'AASHTO M 147 (base/subbase) and M 145 (subgrade) limits.'
  },
  astm: {
    ref: { base: 'ASTM D2940 Graded Aggregate Base', subbase: 'ASTM D2940 Subbase', subgrade: 'ASTM D3282 / D2487' },
    base: { ...SPEC_AASHTO.base, maxLL: 25, maxPI: 4, compactionPct: 98 },
    subbase: { ...SPEC_AASHTO.subbase, maxLL: 25, maxPI: 6 },
    subgrade: { ...SPEC_AASHTO.subgrade }, mar: MAR_AASHTO,
    note: 'ASTM D2940: base fraction passing No. 40 has LL \u2264 25 and PI \u2264 4; subbase (below frost depth) PI \u2264 6; 98 % compaction suggested for base. D2940 does not set CBR, L.A. abrasion, Mr or No. 200 limits, so those stay at typical values - edit them to your project specification.'
  },
  egypt: {
    ref: { base: 'Egyptian Code ECP 104 - Base', subbase: 'Egyptian Code ECP 104 - Subbase', subgrade: 'Egyptian Code ECP 104 - Subgrade' },
    ...JSON.parse(JSON.stringify(SPEC_AASHTO)), mar: MAR_AASHTO,
    note: 'WARNING - Egyptian Code (ECP 104-2020, Part 4 \u201cRoad Materials and Tests\u201d): the values shown are AASHTO-based placeholders and have NOT been verified against the Code text. Replace them with the limits from your copy of the Code or the project specification before relying on the results.'
  }
};

const ENV_PRESET = SIEVE_DATA.map(s => ({ base: [s.baseMin, s.baseMax], subbase: [s.subMin, s.subMax], subgrade: [s.sgMin, s.sgMax] }));
function fillEnvInputs() {
  ENV_PRESET.forEach((e, i) => ['base', 'subbase', 'subgrade'].forEach(l => {
    const a = document.getElementById(`sg_${l}_${i}_min`), b = document.getElementById(`sg_${l}_${i}_max`);
    if (a) a.value = e[l][0] == null ? '' : e[l][0]; if (b) b.value = e[l][1] == null ? '' : e[l][1];
  }));
}
function readEnvInputs() {
  SIEVE_DATA.forEach((s, i) => {
    const g = (l, k) => { const el = document.getElementById(`sg_${l}_${i}_${k}`); if (!el) return undefined; const v = parseFloat(el.value); return isFinite(v) ? v : null; };
    if (g('base', 'min') === undefined) return;
    const pair = l => { let lo = g(l, 'min'), hi = g(l, 'max'); if (lo == null && hi == null) return [null, null]; return [lo == null ? 0 : lo, hi == null ? 100 : hi]; };
    [s.baseMin, s.baseMax] = pair('base'); [s.subMin, s.subMax] = pair('subbase'); [s.sgMin, s.sgMax] = pair('subgrade');
  });
}
function readSpecInputs() {
  const sel = document.getElementById('metaSpec'); if (!sel || !document.getElementById('sp_base_minCBR')) return;
  readEnvInputs();
  const P = SPEC_PRESETS[sel.value] || SPEC_PRESETS.aashto;
  const names = { base: 'Base Course', subbase: 'Subbase Course', subgrade: 'Compacted Subgrade Layer' };
  ['base', 'subbase', 'subgrade'].forEach(l => {
    SPEC_KEYS.forEach(k => { const v = parseFloat(document.getElementById(`sp_${l}_${k}`).value); if (isFinite(v)) LAYER_SPECS[l][k] = v; });
    LAYER_SPECS[l].nameEn = `${names[l]} (${P.ref[l]})`;
  });
  const note = document.getElementById('specNote'); if (note) { note.textContent = P.note; note.className = 'text-xs rounded-xl p-3 border ' + (sel.value === 'egypt' ? 'bg-amber-50 border-amber-300 text-amber-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-700'); }
}
function applySpecPreset(std) {
  const P = SPEC_PRESETS[std] || SPEC_PRESETS.aashto;
  ['base', 'subbase', 'subgrade'].forEach(l => SPEC_KEYS.forEach(k => { document.getElementById(`sp_${l}_${k}`).value = P[l][k]; }));
  ['heavy', 'medium'].forEach(tr => ['minStab', 'fMin', 'fMax', 'vfaMin', 'vfaMax'].forEach(k => { document.getElementById(`sp_mar_${tr}_${k}`).value = P.mar[tr][k]; }));
  fillEnvInputs();
  specEdited(true);
  showToast('Specification: ' + ({ aashto: 'AASHTO', astm: 'ASTM', egypt: 'Egyptian Code (ECP 104)' }[std] || std));
}
function specEdited(fromPreset) {
  readSpecInputs();
  const sel = document.getElementById('cbrTargetComp'); if (sel) sel.value = String(LAYER_SPECS[targetLayer].compactionPct);
  recalculateAll();
  if (fromPreset) srlMarkDirty();
}
