/* Drilling & Production Engineering UI Modules — Oil & Gas Technical Calculator v0.4 */
(function () {
  'use strict';

  const D = window.PetroDrilling;
  const P = window.PetroProduction;

  const dpState = {
    hyd: { mwPpg: 10.2, tvdFt: 10000, mdFt: 10600, holeIdIn: 8.5, pipeOdIn: 5.0, flowGpm: 420, pvCp: 20, yp: 15, poreGrad: 9.2, fracGrad: 14.5 },
    wc: { mwPpg: 10.0, tvdFt: 10000, mdFt: 10500, shoeTvdFt: 7000, sidpp: 520, sicp: 680, lotEmw: 14.0, scr: 600, pumpOut: 0.117, dsCap: 0.01776, annCap: 0.0459 },
    mud: {
      mode: 'recipe', // 'weight_up' | 'dilute' | 'blend' | 'recipe'
      agent: 'barite', volBbl: 500, mw1: 10.0, mw2: 12.0, diluentMw: 8.33, vol2Bbl: 200, mwBlend2: 14.5,
      recipe: [
        { additive: 'fresh_water', amount: 380 },
        { additive: 'bentonite', amount: 8000 },
        { additive: 'barite', amount: 68000 },
        { additive: 'caco3', amount: 6500 },
        { additive: 'nacl', amount: 4000 },
      ],
    },
    cem: {
      mdFt: 9500, tvdFt: 9000, prevShoeMdFt: 6000, tocMdFt: 4500, tailLenFt: 1500, shoeTrackFt: 80,
      holeIdIn: 12.25, prevCsgIdIn: 12.415, csgOdIn: 9.625, csgIdIn: 8.681,
      excessPct: 25, leadYield: 1.55, leadMw: 13.5, leadWater: 7.5,
      tailYield: 1.15, tailMw: 15.8, tailWater: 5.0,
      dispMw: 10.0, pumpBpm: 5.0, pumpOut: 0.117,
    },
    dir: [
      { mdFt: 0, incDeg: 0, aziDeg: 0 },
      { mdFt: 1500, incDeg: 0, aziDeg: 0 },
      { mdFt: 2500, incDeg: 18, aziDeg: 65 },
      { mdFt: 3500, incDeg: 36, aziDeg: 70 },
      { mdFt: 5000, incDeg: 45, aziDeg: 72 },
      { mdFt: 6500, incDeg: 45, aziDeg: 72 },
      { mdFt: 8000, incDeg: 60, aziDeg: 75 },
    ],
    dirOpts: { method: 'minimum_curvature', compareAll: true, uploadStatus: '', sheetNames: [], sheetIndex: 0 },
    ipr: {
      fluid: 'oil', iprModel: 'composite', vlpModel: 'beggs_brill', compareVlps: true,
      pRes: 3400, pwfTarget: 1700, testRate: 720, testPwf: 2400, pb: 2600, fe: 0.9, nExp: 0.85,
      useVlp: true, whp: 280, tvdFt: 6600, mdFt: 7100, tubingId: 2.441, glr: 750, wcPct: 15, oilSg: 0.85, gasSg: 0.70,
    },
    choke: { solveFor: 'rate', corr: 'gilbert', whp: 520, qLiq: 850, glr: 650, size64: 32 },
    tub: { oilRate: 850, waterRate: 220, gasRate: 700, api: 34, waterSg: 1.03, whp: 360, tvdFt: 8200, tubingId: 2.441, ff: 0.02 },
    sep: { orientation: 'horizontal', gasMmscf: 12, oilStb: 2500, pPsia: 550, tF: 105, gasSg: 0.70, z: 0.89, api: 35, retMin: 3.0, sr: 3.0, kFps: 0 },
  };

  const cloneDp = (obj) => JSON.parse(JSON.stringify(obj));
  const DEFAULT_DP_SNAPSHOT = cloneDp(dpState);
  const DP_TOOL_KEY = {
    hydraulics: 'hyd',
    'well-control': 'wc',
    'mud-mixing': 'mud',
    cementing: 'cem',
    directional: 'dir',
    ipr: 'ipr',
    choke: 'choke',
    tubing: 'tub',
    separator: 'sep',
  };

  const bblDisp = (v) => (window.PetroApp.isSI() ? v * 0.158987294928 : v);
  const bblFrom = (v) => (window.PetroApp.isSI() ? v / 0.158987294928 : v);
  const lbDisp = (v) => (window.PetroApp.isSI() ? v * 0.45359237 : v);
  const lbFrom = (v) => (window.PetroApp.isSI() ? v / 0.45359237 : v);
  const mwDisp = (ppg) => (window.PetroApp.isSI() ? ppg / 8.3454 : ppg);
  const mwFrom = (v) => (window.PetroApp.isSI() ? v * 8.3454 : v);
  const mwUnit = () => (window.PetroApp.isSI() ? 'g/cc' : 'ppg');
  const volUnit = () => (window.PetroApp.isSI() ? 'm³' : 'bbl');
  const massUnit = () => (window.PetroApp.isSI() ? 'kg' : 'lb');
  const inDisp = (v) => (window.PetroApp.isSI() ? v * 25.4 : v);
  const inFrom = (v) => (window.PetroApp.isSI() ? v / 25.4 : v);
  const idUnit = () => (window.PetroApp.isSI() ? 'mm' : 'in');

  /* ── Drilling 1: Hydraulics & ECD ──────────────────────────────── */
  function renderHydraulics(ws, A) {
    const h = dpState.hyd;
    let resHtml = '';
    try {
      const r = D.calculateHydraulics({
        mudWeightPpg: h.mwPpg, tvdFt: h.tvdFt, mdFt: h.mdFt, holeIdIn: h.holeIdIn, pipeOdIn: h.pipeOdIn,
        flowRateGpm: h.flowGpm, pvCp: h.pvCp, ypLb100ft2: h.yp, poreGradPpg: h.poreGrad, fracGradPpg: h.fracGrad,
      });
      const chart = A.renderLineChart({
        series: [
          { name: 'Pore Pressure', points: r.profile.map((p) => ({ x: A.toDisp.press(p.porePsi), y: A.toDisp.len(p.tvdFt) })), color: '#1b7a54', dash: '5 3' },
          { name: 'Hydrostatic', points: r.profile.map((p) => ({ x: A.toDisp.press(p.hydrostaticPsi), y: A.toDisp.len(p.tvdFt) })), color: '#2563a6' },
          { name: 'Circulating (ECD)', points: r.profile.map((p) => ({ x: A.toDisp.press(p.circulatingPsi), y: A.toDisp.len(p.tvdFt) })), color: '#b2630e' },
          { name: 'Fracture Pressure', points: r.profile.map((p) => ({ x: A.toDisp.press(p.fracPsi), y: A.toDisp.len(p.tvdFt) })), color: '#b42318', dash: '5 3' },
        ],
        invertY: true, xLabel: `Pressure (${A.unitLabel.press()})`, yLabel: `TVD (${A.unitLabel.len()})`,
        xMin: 0, xMax: A.toDisp.press(r.fracturePressurePsi) * 1.05, yMin: 0, yMax: A.toDisp.len(h.tvdFt),
        xFormat: (v) => A.fmt(v, 0), yFormat: (v) => A.fmt(v, 0),
      });
      resHtml = `
        ${r.warning ? `<div class="notice warn">${A.escapeHtml(r.warning)}</div>` : ''}
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">ECD (Circulating)</div><div class="kpi-value">${mwDisp(r.ecdPpg).toFixed(3)}</div><div class="kpi-unit">${mwUnit()} (+${mwDisp(r.ecdPpg - h.mwPpg).toFixed(3)} Δ)</div></div>
          <div class="kpi-card"><div class="kpi-label">Hydrostatic Pressure</div><div class="kpi-value">${A.fmt(A.toDisp.press(r.hydrostaticPsi), 0)}</div><div class="kpi-unit">${A.unitLabel.press()}</div></div>
          <div class="kpi-card"><div class="kpi-label">Annular Pressure Loss</div><div class="kpi-value">${A.fmt(A.toDisp.press(r.aplPsi), 1)}</div><div class="kpi-unit">${A.unitLabel.dp()}</div></div>
          <div class="kpi-card"><div class="kpi-label">Annular Velocity</div><div class="kpi-value">${A.fmt(A.isSI() ? r.annularVelocityFpm * 0.3048 : r.annularVelocityFpm, 1)}</div><div class="kpi-unit">${A.isSI() ? 'm/min' : 'ft/min'}</div></div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Drilling Pressure Window (TVD vs. Pressure)</h2></div>
          <div class="panel-body">
            <div class="chart-wrap">${chart}</div>
            <div class="chart-legend">
              <span class="legend-item"><span class="legend-swatch" style="background:#1b7a54;"></span>Pore</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#2563a6;"></span>Hydrostatic</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#b2630e;"></span>ECD</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#b42318;"></span>Fracture</span>
            </div>
          </div>
        </div>
      `;
    } catch (err) { resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`; }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Hydraulics &amp; Mud Window</h2></div><div class="panel-body"><div class="form-grid">
          ${A.fieldHtml('dh-mw', 'Mud Weight', A.fmtInput(mwDisp(h.mwPpg)), mwUnit())}
          ${A.fieldHtml('dh-q', 'Pump Rate', A.fmtInput(A.isSI() ? h.flowGpm * 3.78541 : h.flowGpm), A.isSI() ? 'L/min' : 'gpm')}
          ${A.fieldHtml('dh-tvd', 'TVD', A.fmtInput(A.toDisp.len(h.tvdFt)), A.unitLabel.len())}
          ${A.fieldHtml('dh-md', 'MD', A.fmtInput(A.toDisp.len(h.mdFt)), A.unitLabel.len())}
          ${A.fieldHtml('dh-id', 'Hole ID', A.fmtInput(inDisp(h.holeIdIn)), idUnit())}
          ${A.fieldHtml('dh-od', 'Drillpipe OD', A.fmtInput(inDisp(h.pipeOdIn)), idUnit())}
          <div class="divider-label">Rheology &amp; Window</div>
          ${A.fieldHtml('dh-pv', 'Plastic Viscosity (PV)', h.pvCp, A.unitLabel.mu())}
          ${A.fieldHtml('dh-yp', 'Yield Point (YP)', h.yp, 'lb/100ft²')}
          ${A.fieldHtml('dh-pg', 'Pore Gradient', A.fmtInput(mwDisp(h.poreGrad)), mwUnit())}
          ${A.fieldHtml('dh-fg', 'Frac Gradient', A.fmtInput(mwDisp(h.fracGrad)), mwUnit())}
        </div></div></div>
        <div class="results-stack">${resHtml}</div>
      </div>
    `;
    A.bindNum('dh-mw', (x) => { h.mwPpg = mwFrom(x); });
    A.bindNum('dh-q', (x) => { h.flowGpm = A.isSI() ? x / 3.78541 : x; });
    A.bindNum('dh-tvd', (x) => { h.tvdFt = A.fromDisp.len(x); });
    A.bindNum('dh-md', (x) => { h.mdFt = A.fromDisp.len(x); });
    A.bindNum('dh-id', (x) => { h.holeIdIn = inFrom(x); });
    A.bindNum('dh-od', (x) => { h.pipeOdIn = inFrom(x); });
    A.bindNum('dh-pv', (x) => { h.pvCp = x; });
    A.bindNum('dh-yp', (x) => { h.yp = x; });
    A.bindNum('dh-pg', (x) => { h.poreGrad = mwFrom(x); });
    A.bindNum('dh-fg', (x) => { h.fracGrad = mwFrom(x); });
  }

  /* ── Drilling 2: Well Control / Kill Sheet ─────────────────────── */
  function renderWellControl(ws, A) {
    const w = dpState.wc;
    let resHtml = '';
    try {
      const r = D.calculateKillSheet({ currentMwPpg: w.mwPpg, tvdFt: w.tvdFt, mdFt: w.mdFt, shoeTvdFt: w.shoeTvdFt, sidppPsi: w.sidpp, sicpPsi: w.sicp, lotEmwPpg: w.lotEmw, scrPsi: w.scr, pumpOutputBblStk: w.pumpOut, dsCapacityBblFt: w.dsCap, annCapacityBblFt: w.annCap });
      const chart = A.renderLineChart({
        series: [{ points: r.stepDown.map((s) => ({ x: s.strokes, y: A.toDisp.press(s.drillpipePsi) })), color: '#b42318' }],
        xLabel: 'Pump Strokes (surface → bit)', yLabel: `Drillpipe Pressure (${A.unitLabel.press()})`,
        xMin: 0, xMax: r.strokesToBit, yMin: Math.max(0, A.toDisp.press(r.fcpPsi) * 0.85), yMax: A.toDisp.press(r.icpPsi) * 1.08,
        xFormat: (v) => A.fmt(v, 0), yFormat: (v) => A.fmt(v, 0),
        marker: { x: 0, y: A.toDisp.press(r.icpPsi), color: A.svgPalette().ink, label: `ICP ${A.fmt(A.toDisp.press(r.icpPsi), 0)}` },
      });
      resHtml = `
        ${r.warning ? `<div class="notice warn">${A.escapeHtml(r.warning)}</div>` : ''}
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">Kill Mud Weight</div><div class="kpi-value">${mwDisp(r.killMudWeightPpg).toFixed(2)}</div><div class="kpi-unit">${mwUnit()} (ceil: ${mwDisp(r.killMudWeightCeilPpg).toFixed(1)})</div></div>
          <div class="kpi-card"><div class="kpi-label">MAASP (at Shoe)</div><div class="kpi-value">${A.fmt(A.toDisp.press(r.maaspPsi), 0)}</div><div class="kpi-unit">${A.unitLabel.dp()}</div></div>
          <div class="kpi-card oil"><div class="kpi-label">ICP / FCP</div><div class="kpi-value">${A.fmt(A.toDisp.press(r.icpPsi), 0)} / ${A.fmt(A.toDisp.press(r.fcpPsi), 0)}</div><div class="kpi-unit">${A.unitLabel.dp()}</div></div>
          <div class="kpi-card"><div class="kpi-label">Strokes to Bit</div><div class="kpi-value">${A.fmt(r.strokesToBit, 0)}</div><div class="kpi-unit">total: ${A.fmt(r.totalStrokes, 0)} stk</div></div>
        </div>
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Wait &amp; Weight Step-Down Schedule</h2></div><div class="panel-body"><div class="chart-wrap">${chart}</div></div></div>
      `;
    } catch (err) { resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`; }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Kick &amp; Well Geometry</h2></div><div class="panel-body"><div class="form-grid">
          ${A.fieldHtml('wc-mw', 'Current MW', A.fmtInput(mwDisp(w.mwPpg)), mwUnit())}
          ${A.fieldHtml('wc-lot', 'Shoe LOT EMW', A.fmtInput(mwDisp(w.lotEmw)), mwUnit())}
          ${A.fieldHtml('wc-tvd', 'Well TVD', A.fmtInput(A.toDisp.len(w.tvdFt)), A.unitLabel.len())}
          ${A.fieldHtml('wc-md', 'Well MD', A.fmtInput(A.toDisp.len(w.mdFt)), A.unitLabel.len())}
          ${A.fieldHtml('wc-shoe', 'Shoe TVD', A.fmtInput(A.toDisp.len(w.shoeTvdFt)), A.unitLabel.len())}
          ${A.fieldHtml('wc-scr', 'Slow Pump (SCR)', A.fmtInput(A.toDisp.press(w.scr)), A.unitLabel.dp())}
          ${A.fieldHtml('wc-sidpp', 'SIDPP', A.fmtInput(A.toDisp.press(w.sidpp)), A.unitLabel.dp())}
          ${A.fieldHtml('wc-sicp', 'SICP', A.fmtInput(A.toDisp.press(w.sicp)), A.unitLabel.dp())}
          <div class="divider-label">Pump &amp; Capacities</div>
          ${A.fieldHtml('wc-po', 'Pump Output', w.pumpOut, 'bbl/stk')}
          ${A.fieldHtml('wc-ds', 'String Cap.', w.dsCap, 'bbl/ft')}
          <div class="field full">${A.fieldHtml('wc-ann', 'Annular Cap.', w.annCap, 'bbl/ft')}</div>
        </div></div></div>
        <div class="results-stack">${resHtml}</div>
      </div>
    `;
    A.bindNum('wc-mw', (x) => { w.mwPpg = mwFrom(x); });
    A.bindNum('wc-lot', (x) => { w.lotEmw = mwFrom(x); });
    A.bindNum('wc-tvd', (x) => { w.tvdFt = A.fromDisp.len(x); });
    A.bindNum('wc-md', (x) => { w.mdFt = A.fromDisp.len(x); });
    A.bindNum('wc-shoe', (x) => { w.shoeTvdFt = A.fromDisp.len(x); });
    A.bindNum('wc-scr', (x) => { w.scr = A.fromDisp.press(x); });
    A.bindNum('wc-sidpp', (x) => { w.sidpp = A.fromDisp.press(x); });
    A.bindNum('wc-sicp', (x) => { w.sicp = A.fromDisp.press(x); });
    A.bindNum('wc-po', (x) => { w.pumpOut = x; });
    A.bindNum('wc-ds', (x) => { w.dsCap = x; });
    A.bindNum('wc-ann', (x) => { w.annCap = x; });
  }

  /* ── Drilling 3: Mud Weight & Multi-Additive Formulation ───────── */
  function renderMudMixing(ws, A) {
    const m = dpState.mud;
    let resHtml = '';
    try {
      if (m.mode === 'recipe') {
        const r = D.formulateMudRecipe(m.recipe);
        const seg = (pct, bg, label) => (pct > 0.2 ? `<div class="drive-seg" style="width:${pct}%;background:${bg};" title="${label}: ${pct.toFixed(1)}%">${pct >= 12 ? `${label} ${pct.toFixed(1)}%` : ''}</div>` : '');
        resHtml = `
          <div class="kpi-grid">
            <div class="kpi-card primary"><div class="kpi-label">Final Mud Weight</div><div class="kpi-value">${mwDisp(r.finalMwPpg).toFixed(2)}</div><div class="kpi-unit">${mwUnit()} (SG ${r.finalSg.toFixed(3)})</div></div>
            <div class="kpi-card"><div class="kpi-label">Total Pit Volume</div><div class="kpi-value">${A.fmt(bblDisp(r.finalVolBbl), 1)}</div><div class="kpi-unit">${volUnit()}</div></div>
            <div class="kpi-card oil"><div class="kpi-label">Solids % (by vol)</div><div class="kpi-value">${r.totalSolidsVolPct.toFixed(1)}%</div><div class="kpi-unit">Weighting: ${r.weightingVolPct.toFixed(1)}%</div></div>
            <div class="kpi-card gas"><div class="kpi-label">Oil / Water Ratio</div><div class="kpi-value" style="font-size:16px;">${r.owrLabel}</div><div class="kpi-unit">${A.fmt(A.isSI() ? r.totalMassLb * 0.453592 / 1000 : r.totalMassLb / 2000, 1)} ${A.isSI() ? 'tonnes' : 'short tons'}</div></div>
          </div>
          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">Fluid Composition (% by Volume)</h2><button class="btn btn-sm" id="btn-mud-csv" type="button">Export CSV</button></div>
            <div class="panel-body">
              <div class="drive-bar">
                ${seg(r.waterVolPct, '#2563a6', 'Water')}
                ${seg(r.oilVolPct, '#b2630e', 'Oil')}
                ${seg(r.weightingVolPct, '#0b5d6b', 'Wt. Agent')}
                ${seg(r.otherSolidVolPct, '#6b7280', 'Solids')}
              </div>
              <div class="chart-legend" style="margin-top:8px;">
                <span class="legend-item"><span class="legend-dot" style="background:#2563a6;"></span>Water/Brine: ${r.waterVolPct.toFixed(1)}%</span>
                <span class="legend-item"><span class="legend-dot" style="background:#b2630e;"></span>Base Oil: ${r.oilVolPct.toFixed(1)}%</span>
                <span class="legend-item"><span class="legend-dot" style="background:#0b5d6b;"></span>Weighting: ${r.weightingVolPct.toFixed(1)}%</span>
                <span class="legend-item"><span class="legend-dot" style="background:#6b7280;"></span>Other Solids: ${r.otherSolidVolPct.toFixed(1)}%</span>
              </div>
              <div class="data-table-wrap" style="margin-top:12px;">
                <table class="data-table">
                  <thead><tr><th>Component</th><th>SG</th><th>Vol (${volUnit()})</th><th>Vol %</th><th>Mass %</th><th>Sacks</th></tr></thead>
                  <tbody>${r.breakdown.map((b) => `<tr><td>${A.escapeHtml(b.label)}</td><td>${b.sg.toFixed(2)}</td><td>${A.fmt(bblDisp(b.volBbl), 2)}</td><td>${b.volPct.toFixed(1)}%</td><td>${b.massPct.toFixed(1)}%</td><td>${b.sacks > 0 ? A.fmt(b.sacks, 0) : '—'}</td></tr>`).join('')}</tbody>
                </table>
              </div>
            </div>
          </div>
          <div class="formula-strip"><div class="formula-eq">MW_mix = Σ(mass_i) / Σ(vol_i) &nbsp;·&nbsp; Exact volumetric displacement for Barite, Hematite, CaCO₃, Bentonite, NaCl &amp; Brines</div><div class="formula-ref">Mirrored by petrocalc/drilling/mud_mixing.py</div></div>
        `;
        ws._mudRecipe = r;
      } else if (m.mode === 'weight_up') {
        const r = D.weightUpMud(m.volBbl, m.mw1, m.mw2, m.agent);
        resHtml = `
          <div class="kpi-grid">
            <div class="kpi-card primary"><div class="kpi-label">Actual Sacks (${r.sackLb} lb/sk)</div><div class="kpi-value">${A.fmt(r.actualSacks, 0)}</div><div class="kpi-unit">${A.fmt(r.sacksPer100bbl, 1)} (100 lb eq./100 bbl)</div></div>
            <div class="kpi-card oil"><div class="kpi-label">Total Mass Required</div><div class="kpi-value">${A.fmt(A.isSI() ? r.totalMassLb * 0.453592 / 1000 : r.totalMassLb / 2000, 1)}</div><div class="kpi-unit">${A.isSI() ? 'metric tonnes' : 'short tons'}</div></div>
            <div class="kpi-card"><div class="kpi-label">Volume Increase</div><div class="kpi-value">${A.fmt(bblDisp(r.volumeIncreaseBbl), 1)}</div><div class="kpi-unit">${volUnit()}</div></div>
            <div class="kpi-card"><div class="kpi-label">Final Pit Volume</div><div class="kpi-value">${A.fmt(bblDisp(r.finalVolBbl), 1)}</div><div class="kpi-unit">${volUnit()}</div></div>
          </div>
        `;
      } else if (m.mode === 'dilute') {
        const r = D.diluteMud(m.volBbl, m.mw1, m.mw2, m.diluentMw);
        resHtml = `
          <div class="kpi-grid">
            <div class="kpi-card primary"><div class="kpi-label">Diluent to Add</div><div class="kpi-value">${A.fmt(bblDisp(r.addedVolBbl), 1)}</div><div class="kpi-unit">${volUnit()}</div></div>
            <div class="kpi-card"><div class="kpi-label">Final Pit Volume</div><div class="kpi-value">${A.fmt(bblDisp(r.finalVolBbl), 1)}</div><div class="kpi-unit">${volUnit()}</div></div>
            <div class="kpi-card"><div class="kpi-label">Dilution Ratio</div><div class="kpi-value">${(r.dilutionRatio * 100).toFixed(1)}%</div><div class="kpi-unit">of initial volume</div></div>
          </div>
        `;
      } else {
        const r = D.blendTwoMuds(m.volBbl, m.mw1, m.vol2Bbl, m.mwBlend2);
        resHtml = `
          <div class="kpi-grid">
            <div class="kpi-card primary"><div class="kpi-label">Resulting Mud Weight</div><div class="kpi-value">${mwDisp(r.blendedMwPpg).toFixed(2)}</div><div class="kpi-unit">${mwUnit()}</div></div>
            <div class="kpi-card"><div class="kpi-label">Total Blended Volume</div><div class="kpi-value">${A.fmt(bblDisp(r.finalVolBbl), 1)}</div><div class="kpi-unit">${volUnit()}</div></div>
          </div>
        `;
      }
    } catch (err) { resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`; }

    const inputHtml = m.mode === 'recipe' ? `
      <div class="btn-row" style="justify-content:space-between;margin-bottom:8px;">
        <span style="font-size:12px;color:var(--text-secondary);">Base fluids &amp; additives</span>
        <div class="btn-row">
          <button class="btn btn-sm" id="btn-obm-preset" type="button">OBM Preset</button>
          <button class="btn btn-sm btn-primary" id="btn-add-add" type="button">+ Additive</button>
        </div>
      </div>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead><tr><th>Additive</th><th>Amount</th><th>Unit</th><th></th></tr></thead>
          <tbody>
            ${m.recipe.map((row, i) => {
              const spec = D.MUD_ADDITIVES[row.additive];
              const dispAmt = spec.unit === 'bbl' ? bblDisp(row.amount) : lbDisp(row.amount);
              const dispUnit = spec.unit === 'bbl' ? volUnit() : massUnit();
              return `
                <tr>
                  <td><select data-rec-sel="${i}" style="font-size:11.5px;padding:3px 4px;border:1px solid var(--border);border-radius:4px;background:var(--bg-input);max-width:140px;">
                    ${Object.entries(D.MUD_ADDITIVES).map(([k, v]) => `<option value="${k}" ${row.additive === k ? 'selected' : ''}>${v.label}</option>`).join('')}
                  </select></td>
                  <td><input type="number" step="any" data-rec-amt="${i}" value="${A.fmtInput(dispAmt)}" /></td>
                  <td style="font-size:11px;color:var(--text-muted);">${dispUnit}</td>
                  <td>${m.recipe.length > 1 ? `<button class="row-del" data-rec-del="${i}" type="button">×</button>` : ''}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    ` : `
      <div class="form-grid">
        ${A.fieldHtml('mm-v1', 'Initial Volume', A.fmtInput(bblDisp(m.volBbl)), volUnit())}
        ${A.fieldHtml('mm-mw1', 'Initial MW', A.fmtInput(mwDisp(m.mw1)), mwUnit())}
        ${m.mode === 'weight_up' ? `
          ${A.fieldHtml('mm-mw2', 'Target MW', A.fmtInput(mwDisp(m.mw2)), mwUnit())}
          <div class="field"><label for="mm-ag">Weighting Agent</label><select id="mm-ag"><option value="barite" ${m.agent === 'barite' ? 'selected' : ''}>Barite (4.20)</option><option value="hematite" ${m.agent === 'hematite' ? 'selected' : ''}>Hematite (5.05)</option><option value="caco3" ${m.agent === 'caco3' ? 'selected' : ''}>CaCO₃ (2.70)</option></select></div>
        ` : m.mode === 'dilute' ? `
          ${A.fieldHtml('mm-mw2', 'Target MW', A.fmtInput(mwDisp(m.mw2)), mwUnit())}
          ${A.fieldHtml('mm-dil', 'Diluent MW', A.fmtInput(mwDisp(m.diluentMw)), mwUnit())}
        ` : `
          ${A.fieldHtml('mm-v2', 'Mud 2 Volume', A.fmtInput(bblDisp(m.vol2Bbl)), volUnit())}
          ${A.fieldHtml('mm-mwb', 'Mud 2 MW', A.fmtInput(mwDisp(m.mwBlend2)), mwUnit())}
        `}
      </div>
    `;

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Mud Weight &amp; Additives</h2></div>
          <div class="panel-body">
            <div class="seg-control">
              <button class="seg-btn ${m.mode === 'recipe' ? 'active' : ''}" data-mm="recipe" type="button">Additives</button>
              <button class="seg-btn ${m.mode === 'weight_up' ? 'active' : ''}" data-mm="weight_up" type="button">Wt Up</button>
              <button class="seg-btn ${m.mode === 'dilute' ? 'active' : ''}" data-mm="dilute" type="button">Dilute</button>
              <button class="seg-btn ${m.mode === 'blend' ? 'active' : ''}" data-mm="blend" type="button">Blend</button>
            </div>
            ${inputHtml}
          </div>
        </div>
        <div class="results-stack">${resHtml}</div>
      </div>
    `;
    ws.querySelectorAll('[data-mm]').forEach((b) => b.onclick = () => {
      m.mode = b.dataset.mm;
      if (m.mode === 'dilute' && m.mw2 >= m.mw1) { m.mw1 = 12.0; m.mw2 = 10.0; }
      if (m.mode === 'weight_up' && m.mw2 <= m.mw1) { m.mw1 = 10.0; m.mw2 = 12.0; }
      A.render();
    });
    if (m.mode === 'recipe') {
      ws.querySelectorAll('[data-rec-sel]').forEach((sel) => sel.onchange = () => { m.recipe[Number(sel.dataset.recSel)].additive = sel.value; A.render(); });
      ws.querySelectorAll('[data-rec-amt]').forEach((inp) => inp.onchange = () => {
        const i = Number(inp.dataset.recAmt), spec = D.MUD_ADDITIVES[m.recipe[i].additive];
        m.recipe[i].amount = spec.unit === 'bbl' ? bblFrom(Number(inp.value)) : lbFrom(Number(inp.value));
        A.render();
      });
      ws.querySelectorAll('[data-rec-del]').forEach((b) => b.onclick = () => { m.recipe.splice(Number(b.dataset.recDel), 1); A.render(); });
      document.getElementById('btn-add-add')?.addEventListener('click', () => { m.recipe.push({ additive: 'barite', amount: 10000 }); A.render(); });
      document.getElementById('btn-obm-preset')?.addEventListener('click', () => {
        m.recipe = [
          { additive: 'diesel', amount: 280 },
          { additive: 'cacl2_brine', amount: 70 },
          { additive: 'barite', amount: 115000 },
          { additive: 'caco3', amount: 8000 },
        ];
        A.showToast('Loaded 80/20 OBM formulation');
        A.render();
      });
      document.getElementById('btn-mud-csv')?.addEventListener('click', () => {
        if (!ws._mudRecipe) return;
        A.downloadCsv('mud_formulation.csv', [['Component', 'SG', 'Vol_bbl', 'Mass_lb', 'Vol_pct', 'Mass_pct', 'Sacks'], ...ws._mudRecipe.breakdown.map((b) => [b.label, b.sg, b.volBbl.toFixed(2), b.massLb.toFixed(1), b.volPct.toFixed(2), b.massPct.toFixed(2), b.sacks.toFixed(1)])]);
      });
    } else {
      A.bindNum('mm-v1', (x) => { m.volBbl = bblFrom(x); });
      A.bindNum('mm-mw1', (x) => { m.mw1 = mwFrom(x); });
      A.bindNum('mm-mw2', (x) => { m.mw2 = mwFrom(x); });
      A.bindNum('mm-dil', (x) => { m.diluentMw = mwFrom(x); });
      A.bindNum('mm-v2', (x) => { m.vol2Bbl = bblFrom(x); });
      A.bindNum('mm-mwb', (x) => { m.mwBlend2 = mwFrom(x); });
      document.getElementById('mm-ag')?.addEventListener('change', (e) => { m.agent = e.target.value; A.render(); });
    }
  }

  /* ── Drilling 4: Primary Cementing Job Designer ────────────────── */
  function renderCementSchematic(c, r, A) {
    const W = 330, H = 310, topY = 22, botY = H - 24;
    const mapY = (md) => topY + (md / Math.max(1, c.mdFt)) * (botY - topY);
    const yShoe = mapY(c.prevShoeMdFt);
    const yToc = mapY(c.tocMdFt);
    const yTail = mapY(r.tailTopMdFt);
    const yFc = mapY(Math.max(0, c.mdFt - c.shoeTrackFt));

    const pal = A.svgPalette ? A.svgPalette() : { canvas: '#fcfbf8', formation: '#e5e0d4', casing: '#d6dce0', mud: '#eef3f7', axis: '#4a5a66', ink: '#13202a', tealText: '#0b5d6b' };
    return `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Primary cementing wellbore schematic">
        <!-- Formation background -->
        <rect x="0" y="0" width="${W}" height="${H}" fill="${pal.canvas}" rx="6" />
        <!-- Open hole walls below prev shoe -->
        <rect x="116" y="${yShoe.toFixed(1)}" width="108" height="${(botY - yShoe).toFixed(1)}" fill="${pal.formation}" stroke="#9e9684" stroke-width="1"/>
        <!-- Previous casing above prev shoe -->
        <rect x="112" y="${topY}" width="116" height="${(yShoe - topY).toFixed(1)}" fill="${pal.casing}" stroke="${pal.axis}" stroke-width="1.5"/>
        <!-- Lead cement in annulus -->
        <rect x="116" y="${yToc.toFixed(1)}" width="108" height="${Math.max(0, yTail - yToc).toFixed(1)}" fill="#0b5d6b" opacity="0.72"><title>Lead Cement: ${A.fmt(bblDisp(r.leadVolBbl), 1)} ${volUnit()} · ${A.fmt(r.leadSacks, 0)} sk (${mwDisp(c.leadMw).toFixed(1)} ${mwUnit()})</title></rect>
        <!-- Tail cement in annulus -->
        <rect x="116" y="${yTail.toFixed(1)}" width="108" height="${Math.max(0, botY - yTail).toFixed(1)}" fill="#b2630e" opacity="0.88"><title>Tail Cement: ${A.fmt(bblDisp(r.tailVolBbl), 1)} ${volUnit()} · ${A.fmt(r.tailSacks, 0)} sk (${mwDisp(c.tailMw).toFixed(1)} ${mwUnit()})</title></rect>
        <!-- Production casing body -->
        <rect x="144" y="${topY}" width="52" height="${(botY - topY).toFixed(1)}" fill="${pal.mud}" stroke="${pal.ink}" stroke-width="2.2"><title>Displacement Mud: ${A.fmt(bblDisp(r.dispVolBbl), 1)} ${volUnit()} · ${A.fmt(r.dispStrokes, 0)} stk (${mwDisp(c.dispMw).toFixed(1)} ${mwUnit()})</title></rect>
        <!-- Shoe track cement inside casing -->
        <rect x="145" y="${yFc.toFixed(1)}" width="50" height="${Math.max(3, botY - yFc).toFixed(1)}" fill="#b2630e" opacity="0.9"><title>Shoe Track: ${A.fmt(bblDisp(r.shoeTrackBbl), 1)} ${volUnit()} (${A.fmt(A.toDisp.len(c.shoeTrackFt), 0)} ${A.unitLabel.len()})</title></rect>
        <!-- Float collar marker -->
        <line x1="142" y1="${yFc.toFixed(1)}" x2="198" y2="${yFc.toFixed(1)}" stroke="${pal.ink}" stroke-width="2"/>
        <!-- Depth labels -->
        <text x="170" y="15" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="9.5" fill="${pal.axis}">Surface · Disp ${mwDisp(c.dispMw).toFixed(1)} ${mwUnit()}</text>
        <line x1="78" y1="${yToc.toFixed(1)}" x2="116" y2="${yToc.toFixed(1)}" stroke="#0b5d6b" stroke-width="1" stroke-dasharray="2 2"/>
        <text x="74" y="${(yToc + 3).toFixed(1)}" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="9" fill="${pal.tealText}">TOC ${A.fmt(A.toDisp.len(c.tocMdFt), 0)}</text>
        <line x1="228" y1="${yShoe.toFixed(1)}" x2="258" y2="${yShoe.toFixed(1)}" stroke="${pal.axis}" stroke-width="1"/>
        <text x="262" y="${(yShoe + 3).toFixed(1)}" text-anchor="start" font-family="Arial, Helvetica, sans-serif" font-size="9" fill="${pal.axis}">Shoe</text>
        <line x1="78" y1="${yTail.toFixed(1)}" x2="116" y2="${yTail.toFixed(1)}" stroke="#b2630e" stroke-width="1" stroke-dasharray="2 2"/>
        <text x="74" y="${(yTail + 3).toFixed(1)}" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="9" fill="#b2630e">Tail ${A.fmt(A.toDisp.len(r.tailTopMdFt), 0)}</text>
        <text x="170" y="${H - 8}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="9.5" font-weight="600" fill="${pal.ink}">TD ${A.fmt(A.toDisp.len(c.mdFt), 0)} ${A.unitLabel.len()}</text>
        <text x="170" y="${((topY + yFc) / 2).toFixed(1)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="8.5" fill="${pal.axis}">Mud</text>
      </svg>
    `;
  }

  function renderCementing(ws, A) {
    const c = dpState.cem;
    let resHtml = '';
    try {
      const r = D.calculateCementJob({
        mdFt: c.mdFt, tvdFt: c.tvdFt, prevShoeMdFt: c.prevShoeMdFt, tocMdFt: c.tocMdFt,
        tailLengthFt: c.tailLenFt, shoeTrackFt: c.shoeTrackFt,
        holeIdIn: c.holeIdIn, prevCsgIdIn: c.prevCsgIdIn, csgOdIn: c.csgOdIn, csgIdIn: c.csgIdIn,
        excessPct: c.excessPct, leadYieldFt3Sk: c.leadYield, leadDensityPpg: c.leadMw, leadWaterGalSk: c.leadWater,
        tailYieldFt3Sk: c.tailYield, tailDensityPpg: c.tailMw, tailWaterGalSk: c.tailWater,
        dispFluidPpg: c.dispMw, pumpRateBpm: c.pumpBpm, pumpOutputBblStk: c.pumpOut,
      });
      resHtml = `
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">Total Cement Sacks</div><div class="kpi-value">${A.fmt(r.totalSacks, 0)}</div><div class="kpi-unit">Lead ${A.fmt(r.leadSacks, 0)} · Tail ${A.fmt(r.tailSacks, 0)} sk</div></div>
          <div class="kpi-card oil"><div class="kpi-label">Total Slurry Volume</div><div class="kpi-value">${A.fmt(bblDisp(r.totalSlurryBbl), 1)}</div><div class="kpi-unit">${volUnit()} (${c.excessPct}% OH excess)</div></div>
          <div class="kpi-card"><div class="kpi-label">Displacement Volume</div><div class="kpi-value">${A.fmt(bblDisp(r.dispVolBbl), 1)}</div><div class="kpi-unit">${volUnit()} (${A.fmt(r.dispStrokes, 0)} stk)</div></div>
          <div class="kpi-card gas"><div class="kpi-label">Lift Pressure (Bump)</div><div class="kpi-value">${A.fmt(A.toDisp.press(r.liftPressurePsi), 0)}</div><div class="kpi-unit">${A.unitLabel.dp()} · ${A.fmt(r.totalPumpTimeMin, 0)} min</div></div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Wellbore Cementing Schematic &amp; Volumes</h2></div>
          <div class="panel-body" style="display:grid;grid-template-columns:260px minmax(0,1fr);gap:18px;align-items:start;">
            <div><div class="chart-wrap">${renderCementSchematic(c, r, A)}</div></div>
            <div class="specs-grid" style="grid-template-columns:1fr;">
              <div class="spec-row"><span class="spec-key">Lead Volume / Sacks</span><span class="spec-val">${A.fmt(bblDisp(r.leadVolBbl), 1)} ${volUnit()} · ${A.fmt(r.leadSacks, 0)} sk</span></div>
              <div class="spec-row"><span class="spec-key">Tail Volume / Sacks</span><span class="spec-val">${A.fmt(bblDisp(r.tailVolBbl), 1)} ${volUnit()} · ${A.fmt(r.tailSacks, 0)} sk</span></div>
              <div class="spec-row"><span class="spec-key">Shoe Track Volume</span><span class="spec-val">${A.fmt(bblDisp(r.shoeTrackBbl), 1)} ${volUnit()}</span></div>
              <div class="spec-row"><span class="spec-key">Total Mix Water</span><span class="spec-val">${A.fmt(bblDisp(r.totalWaterBbl), 1)} ${volUnit()}</span></div>
              <div class="spec-row"><span class="spec-key">Annular Cap. (OH)</span><span class="spec-val">${r.capOhBblFt.toFixed(4)} bbl/ft</span></div>
              <div class="spec-row"><span class="spec-key">Annular Cap. (Cased)</span><span class="spec-val">${r.capCasedBblFt.toFixed(4)} bbl/ft</span></div>
              <div class="spec-row"><span class="spec-key">Casing Internal Cap.</span><span class="spec-val">${r.capCsgBblFt.toFixed(4)} bbl/ft</span></div>
              <div class="spec-row"><span class="spec-key">Est. Total Pump Time</span><span class="spec-val">${A.fmt(r.totalPumpTimeMin, 1)} min</span></div>
            </div>
          </div>
        </div>
      `;
    } catch (err) { resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`; }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Casing &amp; Slurry Design</h2></div><div class="panel-body"><div class="form-grid">
          ${A.fieldHtml('cm-md', 'Casing MD', A.fmtInput(A.toDisp.len(c.mdFt)), A.unitLabel.len())}
          ${A.fieldHtml('cm-tvd', 'Casing TVD', A.fmtInput(A.toDisp.len(c.tvdFt)), A.unitLabel.len())}
          ${A.fieldHtml('cm-shoe', 'Prev. Shoe MD', A.fmtInput(A.toDisp.len(c.prevShoeMdFt)), A.unitLabel.len())}
          ${A.fieldHtml('cm-toc', 'TOC MD', A.fmtInput(A.toDisp.len(c.tocMdFt)), A.unitLabel.len())}
          ${A.fieldHtml('cm-tlen', 'Tail Height', A.fmtInput(A.toDisp.len(c.tailLenFt)), A.unitLabel.len())}
          ${A.fieldHtml('cm-st', 'Shoe Track', A.fmtInput(A.toDisp.len(c.shoeTrackFt)), A.unitLabel.len())}
          ${A.fieldHtml('cm-oh', 'Open-Hole ID', A.fmtInput(inDisp(c.holeIdIn)), idUnit())}
          ${A.fieldHtml('cm-pid', 'Prev. Csg ID', A.fmtInput(inDisp(c.prevCsgIdIn)), idUnit())}
          ${A.fieldHtml('cm-cod', 'Casing OD', A.fmtInput(inDisp(c.csgOdIn)), idUnit())}
          ${A.fieldHtml('cm-cid', 'Casing ID', A.fmtInput(inDisp(c.csgIdIn)), idUnit())}
          ${A.fieldHtml('cm-ex', 'OH Excess', c.excessPct, '%')}
          ${A.fieldHtml('cm-dmw', 'Disp. Fluid', A.fmtInput(mwDisp(c.dispMw)), mwUnit())}
          <div class="divider-label">Lead &amp; Tail Slurry</div>
          ${A.fieldHtml('cm-ly', 'Lead Yield', c.leadYield, 'ft³/sk')}
          ${A.fieldHtml('cm-lmw', 'Lead Density', A.fmtInput(mwDisp(c.leadMw)), mwUnit())}
          ${A.fieldHtml('cm-ty', 'Tail Yield', c.tailYield, 'ft³/sk')}
          ${A.fieldHtml('cm-tmw', 'Tail Density', A.fmtInput(mwDisp(c.tailMw)), mwUnit())}
          ${A.fieldHtml('cm-bpm', 'Pump Rate', c.pumpBpm, 'bbl/min')}
          ${A.fieldHtml('cm-po', 'Pump Output', c.pumpOut, 'bbl/stk')}
        </div></div></div>
        <div class="results-stack">${resHtml}</div>
      </div>
    `;
    A.bindNum('cm-md', (x) => { c.mdFt = A.fromDisp.len(x); });
    A.bindNum('cm-tvd', (x) => { c.tvdFt = A.fromDisp.len(x); });
    A.bindNum('cm-shoe', (x) => { c.prevShoeMdFt = A.fromDisp.len(x); });
    A.bindNum('cm-toc', (x) => { c.tocMdFt = A.fromDisp.len(x); });
    A.bindNum('cm-tlen', (x) => { c.tailLenFt = A.fromDisp.len(x); });
    A.bindNum('cm-st', (x) => { c.shoeTrackFt = A.fromDisp.len(x); });
    A.bindNum('cm-oh', (x) => { c.holeIdIn = inFrom(x); });
    A.bindNum('cm-pid', (x) => { c.prevCsgIdIn = inFrom(x); });
    A.bindNum('cm-cod', (x) => { c.csgOdIn = inFrom(x); });
    A.bindNum('cm-cid', (x) => { c.csgIdIn = inFrom(x); });
    A.bindNum('cm-ex', (x) => { c.excessPct = x; });
    A.bindNum('cm-dmw', (x) => { c.dispMw = mwFrom(x); });
    A.bindNum('cm-ly', (x) => { c.leadYield = x; });
    A.bindNum('cm-lmw', (x) => { c.leadMw = mwFrom(x); });
    A.bindNum('cm-ty', (x) => { c.tailYield = x; });
    A.bindNum('cm-tmw', (x) => { c.tailMw = mwFrom(x); });
    A.bindNum('cm-bpm', (x) => { c.pumpBpm = x; });
    A.bindNum('cm-po', (x) => { c.pumpOut = x; });
  }

  /* ── Drilling 5: Directional Survey ────────────────────────────── */
  let dirImportCache = null;

  function parseDirectionalRows(rawRows, A) {
    if (!rawRows || rawRows.length < 3) {
      throw new Error('File needs a header row plus at least 2 survey stations.');
    }
    const cleanCell = (v) => String(v ?? '').trim();
    const numVal = (v) => {
      const s = cleanCell(v).replace(/,/g, '');
      if (!s) return NaN;
      const n = Number(s);
      return Number.isFinite(n) ? n : NaN;
    };

    const matchCols = (hdrs) => {
      const find = (pats) => {
        for (const p of pats) {
          const idx = hdrs.findIndex((h) => p.test(h));
          if (idx >= 0) return idx;
        }
        return -1;
      };
      const iMd = find([/\bmd\b/, /measured[\s_-]*depth/, /\bmeas[\s_-]*depth\b/, /^depth/]);
      const iInc = find([/\binc\b/, /inclin/, /\bdev\b/, /\bangle\b/]);
      const iAzi = find([/\bazi\b/, /\bazm\b/, /azimuth/, /\bbearing\b/, /\bdir(ection)?\b/]);
      return { iMd, iInc, iAzi };
    };

    let headerRowIdx = -1;
    let cols = { iMd: -1, iInc: -1, iAzi: -1 };
    for (let r = 0; r < Math.min(15, rawRows.length); r++) {
      const hdrs = (rawRows[r] || []).map((c) => cleanCell(c).toLowerCase());
      const c = matchCols(hdrs);
      if (c.iMd >= 0 && c.iInc >= 0 && c.iAzi >= 0 && new Set([c.iMd, c.iInc, c.iAzi]).size === 3) {
        headerRowIdx = r;
        cols = c;
        break;
      }
    }
    if (headerRowIdx < 0) {
      throw new Error('Could not find MD, Inc, and Azi columns in header row.');
    }

    const mdHeader = cleanCell(rawRows[headerRowIdx][cols.iMd]).toLowerCase();
    const subUnit = rawRows[headerRowIdx + 1] ? cleanCell(rawRows[headerRowIdx + 1][cols.iMd]).toLowerCase() : '';
    let unitMode = 'ui';
    if (/\b(m|meter|meters|metre|metres)\b|[([_]m[\])]?$/.test(mdHeader) || /^[([]?\s*(m|meter|meters|metre|metres)\s*[)\]]?$/.test(subUnit)) {
      unitMode = 'm';
    } else if (/\b(ft|feet|foot)\b|[([_]ft[\])]?$/.test(mdHeader) || /^[([]?\s*(ft|feet)\s*[)\]]?$/.test(subUnit)) {
      unitMode = 'ft';
    }

    const stations = [];
    for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
      const row = rawRows[r];
      if (!row || !row.length) continue;
      const mdRaw = numVal(row[cols.iMd]);
      const incRaw = numVal(row[cols.iInc]);
      const aziRaw = numVal(row[cols.iAzi]);
      if (!Number.isFinite(mdRaw) || !Number.isFinite(incRaw) || !Number.isFinite(aziRaw)) continue;
      if (mdRaw < 0 || incRaw < 0 || incRaw > 180) continue;
      const mdFt = unitMode === 'm' ? mdRaw / 0.3048 : (unitMode === 'ft' ? mdRaw : A.fromDisp.len(mdRaw));
      stations.push({ mdFt, incDeg: incRaw, aziDeg: aziRaw });
    }
    if (stations.length < 2) {
      throw new Error('No valid numeric survey rows found (need at least 2 stations with MD, Inc, Azi).');
    }
    stations.sort((a, b) => a.mdFt - b.mdFt);
    for (let i = 1; i < stations.length; i++) {
      if (stations[i].mdFt <= stations[i - 1].mdFt) {
        throw new Error(`Duplicate or non-increasing MD at station ${i + 1} (${stations[i].mdFt.toFixed(2)} ft).`);
      }
    }
    return {
      stations,
      unitUsed: unitMode === 'ui' ? A.unitLabel.len() : unitMode,
    };
  }

  function renderDirectional(ws, A) {
    const opts = dpState.dirOpts || (dpState.dirOpts = { method: 'minimum_curvature', compareAll: true, uploadStatus: '', sheetNames: [], sheetIndex: 0 });
    const methodColors = {
      minimum_curvature: '#1d5a6d',
      radius_of_curvature: '#25694b',
      average_angle: '#9c5319',
      tangential: '#6b7280',
    };
    const methodDash = {
      minimum_curvature: '',
      radius_of_curvature: '6 3',
      average_angle: '3 3',
      tangential: '8 4',
    };
    let resHtml = '';
    try {
      const allMethods = D.compareSurveyMethods(dpState.dir);
      const pts = allMethods[opts.method] || allMethods.minimum_curvature;
      const mcPts = allMethods.minimum_curvature;
      const last = pts[pts.length - 1];
      const mcLast = mcPts[mcPts.length - 1];
      const maxDls = Math.max(...pts.map((p) => p.dlsDeg100ft));
      const methodKeys = Object.keys(D.SURVEY_METHODS);
      const plottedKeys = opts.compareAll ? methodKeys : [opts.method];

      const maxDep = Math.max(100, ...plottedKeys.flatMap((m) => allMethods[m].map((p) => A.toDisp.len(p.closureFt))));
      const maxTvd = Math.max(100, ...plottedKeys.flatMap((m) => allMethods[m].map((p) => A.toDisp.len(p.tvdFt))));

      const series = plottedKeys.map((m) => ({
        name: D.SURVEY_METHODS[m],
        points: allMethods[m].map((p) => ({ x: A.toDisp.len(p.closureFt), y: A.toDisp.len(p.tvdFt) })),
        color: methodColors[m],
        width: m === opts.method ? 2.6 : 1.7,
        dash: m === opts.method ? '' : methodDash[m],
      }));

      const chart = A.renderLineChart({
        series,
        scatter: pts.map((p) => ({ x: A.toDisp.len(p.closureFt), y: A.toDisp.len(p.tvdFt), color: methodColors[opts.method] })),
        invertY: true, xLabel: `Departure (${A.unitLabel.len()})`, yLabel: `TVD (${A.unitLabel.len()})`,
        xMin: 0, xMax: maxDep * 1.12, yMin: 0, yMax: maxTvd * 1.08,
        xFormat: (v) => A.fmt(v, 0), yFormat: (v) => A.fmt(v, 0),
      });

      const compRows = methodKeys.map((m) => {
        const mLast = allMethods[m][allMethods[m].length - 1];
        const dTvd = A.toDisp.len(mLast.tvdFt - mcLast.tvdFt);
        const dDep = A.toDisp.len(mLast.closureFt - mcLast.closureFt);
        const isCur = m === opts.method;
        return `<tr style="${isCur ? 'font-weight:600;background:rgba(29,90,109,0.06);' : ''}">
          <td><span class="legend-swatch" style="display:inline-block;vertical-align:middle;margin-right:6px;background:${methodColors[m]};"></span>${A.escapeHtml(D.SURVEY_METHODS[m])}</td>
          <td>${A.fmt(A.toDisp.len(mLast.tvdFt), 1)}</td>
          <td>${A.fmt(A.toDisp.len(mLast.northFt), 1)}</td>
          <td>${A.fmt(A.toDisp.len(mLast.eastFt), 1)}</td>
          <td>${A.fmt(A.toDisp.len(mLast.closureFt), 1)}</td>
          <td>${m === 'minimum_curvature' ? '0.0' : `${dTvd >= 0 ? '+' : ''}${A.fmt(dTvd, 2)}`}</td>
          <td>${m === 'minimum_curvature' ? '0.0' : `${dDep >= 0 ? '+' : ''}${A.fmt(dDep, 2)}`}</td>
        </tr>`;
      }).join('');

      resHtml = `
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">Final TVD</div><div class="kpi-value">${A.fmt(A.toDisp.len(last.tvdFt), 1)}</div><div class="kpi-unit">${A.unitLabel.len()} · ${A.escapeHtml(D.SURVEY_METHODS[opts.method])}</div></div>
          <div class="kpi-card"><div class="kpi-label">Total Departure</div><div class="kpi-value">${A.fmt(A.toDisp.len(last.closureFt), 1)}</div><div class="kpi-unit">${A.unitLabel.len()} @ ${last.closureAziDeg.toFixed(1)}°</div></div>
          <div class="kpi-card oil"><div class="kpi-label">Max DLS</div><div class="kpi-value">${maxDls.toFixed(2)}</div><div class="kpi-unit">°/100 ft (MD: ${A.fmt(A.toDisp.len(last.mdFt), 0)})</div></div>
          <div class="kpi-card"><div class="kpi-label">N / E Offset</div><div class="kpi-value">${A.fmt(A.toDisp.len(last.northFt), 0)} / ${A.fmt(A.toDisp.len(last.eastFt), 0)}</div><div class="kpi-unit">${A.unitLabel.len()}</div></div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Wellbore Trajectory (Vertical Section)</h2><button class="btn btn-sm" id="btn-dir-csv" type="button">Export CSV</button></div>
          <div class="panel-body">
            <div class="chart-wrap">${chart}</div>
            <div class="chart-legend">${plottedKeys.map((m) => `<span class="legend-item"><span class="legend-swatch" style="background:${methodColors[m]};"></span>${A.escapeHtml(D.SURVEY_METHODS[m])}</span>`).join('')}</div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">4-Method Comparison at TD (MD ${A.fmt(A.toDisp.len(last.mdFt), 0)} ${A.unitLabel.len()})</h2></div>
          <div class="panel-body">
            <div class="data-table-wrap"><table class="data-table"><thead><tr><th>Method</th><th>TVD (${A.unitLabel.len()})</th><th>North</th><th>East</th><th>Closure</th><th>ΔTVD vs MC</th><th>ΔDep vs MC</th></tr></thead><tbody>${compRows}</tbody></table></div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Station Coordinates — ${A.escapeHtml(D.SURVEY_METHODS[opts.method])}</h2></div>
          <div class="panel-body">
            <div class="data-table-wrap"><table class="data-table"><thead><tr><th>MD</th><th>Inc (°)</th><th>Azi (°)</th><th>TVD</th><th>North</th><th>East</th><th>Closure</th><th>DLS</th></tr></thead><tbody>${pts.map((p) => `<tr><td>${A.fmt(A.toDisp.len(p.mdFt), 0)}</td><td>${p.incDeg.toFixed(1)}</td><td>${p.aziDeg.toFixed(1)}</td><td>${A.fmt(A.toDisp.len(p.tvdFt), 1)}</td><td>${A.fmt(A.toDisp.len(p.northFt), 1)}</td><td>${A.fmt(A.toDisp.len(p.eastFt), 1)}</td><td>${A.fmt(A.toDisp.len(p.closureFt), 1)}</td><td>${p.dlsDeg100ft.toFixed(2)}</td></tr>`).join('')}</tbody></table></div>
          </div>
        </div>
      `;
      ws._dirPts = pts;
      ws._dirMethod = opts.method;
    } catch (err) { resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`; }

    const sheetOptionsHtml = (opts.sheetNames && opts.sheetNames.length > 1)
      ? `<div class="field full"><label for="dir-sheet">Worksheet Tab</label><select id="dir-sheet">${opts.sheetNames.map((nm, idx) => `<option value="${idx}" ${idx === (opts.sheetIndex || 0) ? 'selected' : ''}>${A.escapeHtml(nm)}</option>`).join('')}</select></div>`
      : '';

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Survey Method &amp; Stations</h2><button class="btn btn-sm btn-primary" id="btn-dir-add" type="button">+ Station</button></div><div class="panel-body">
          <div class="form-grid" style="margin-bottom:12px;">
            <div class="field full"><label for="dir-method">Calculation Method</label><select id="dir-method">${Object.entries(D.SURVEY_METHODS).map(([k, lbl]) => `<option value="${k}" ${opts.method === k ? 'selected' : ''}>${lbl}</option>`).join('')}</select></div>
            <div class="field full"><label style="display:flex;align-items:center;justify-content:flex-start;gap:8px;cursor:pointer;text-transform:none;letter-spacing:0;font-size:12.5px;"><input type="checkbox" id="dir-compare" ${opts.compareAll ? 'checked' : ''} style="width:auto;flex:0 0 auto;margin:0;" /> Compare all 4 methods on trajectory plot</label></div>
            <div class="field full" style="display:flex;flex-direction:row;gap:6px;flex-wrap:wrap;">
              <button class="btn btn-sm" id="btn-dir-preset-scurve" type="button">Preset: S-Curve</button>
              <button class="btn btn-sm" id="btn-dir-preset-wrap" type="button">Preset: Azimuth Wrap (350°→20°)</button>
              <button class="btn btn-sm" id="btn-dir-tpl-xlsx" type="button">Template (.xlsx)</button>
            </div>
          </div>
          <div id="dir-drop" class="dropzone" tabindex="0">
            <div class="dropzone-title">Drop Excel (.xlsx / .xls) or CSV survey</div>
            <div class="dropzone-sub">Columns: MD (${A.unitLabel.len()}), Inc (°), Azi (°)</div>
            <input id="dir-file" type="file" accept=".xlsx,.xlsm,.xls,.csv,.txt" style="display:none;" />
          </div>
          ${sheetOptionsHtml}
          ${opts.uploadStatus ? `<div class="notice ${opts.uploadStatus.startsWith('Error') ? 'error' : 'info'}" style="margin-bottom:10px;font-size:11.5px;">${A.escapeHtml(opts.uploadStatus)}</div>` : ''}
          <div class="data-table-wrap"><table class="data-table"><thead><tr><th>MD (${A.unitLabel.len()})</th><th>Inc (°)</th><th>Azi (°)</th><th></th></tr></thead><tbody>
            ${dpState.dir.map((s, i) => `<tr><td><input type="number" step="any" data-dir="${i}" data-col="md" value="${A.fmtInput(A.toDisp.len(s.mdFt))}" /></td><td><input type="number" step="0.5" data-dir="${i}" data-col="inc" value="${s.incDeg}" /></td><td><input type="number" step="1" data-dir="${i}" data-col="azi" value="${s.aziDeg}" /></td><td>${dpState.dir.length > 2 ? `<button class="row-del" data-dir-del="${i}" type="button">×</button>` : ''}</td></tr>`).join('')}
          </tbody></table></div>
        </div></div>
        <div class="results-stack">${resHtml}</div>
      </div>
    `;

    async function loadBuffer(buf, filename, sheetIdx = 0) {
      const EX = window.PetroExport;
      if (!EX || !EX.readSpreadsheetBuffer) throw new Error('Spreadsheet reader unavailable.');
      const res = await EX.readSpreadsheetBuffer(buf, filename, sheetIdx);
      const parsed = parseDirectionalRows(res.rows, A);
      dpState.dir = parsed.stations;
      opts.sheetNames = res.sheetNames || [];
      opts.sheetIndex = res.sheetIndex || 0;
      const sheetTag = opts.sheetNames.length > 1 ? ` · ${res.sheetName}` : '';
      opts.uploadStatus = `Loaded ${parsed.stations.length} stations from ${filename} (${parsed.unitUsed}${sheetTag})`;
      A.showToast(opts.uploadStatus);
      A.render();
    }

    async function handleDirFile(file) {
      try {
        const buf = await file.arrayBuffer();
        dirImportCache = { buf, filename: file.name };
        await loadBuffer(buf, file.name, 0);
      } catch (err) {
        opts.uploadStatus = `Error: ${err.message}`;
        A.showToast(err.message);
        A.render();
      }
    }

    const drop = document.getElementById('dir-drop');
    const fileInp = document.getElementById('dir-file');
    drop?.addEventListener('click', () => fileInp?.click());
    drop?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInp?.click(); } });
    drop?.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('dragover'); });
    drop?.addEventListener('dragleave', () => drop.classList.remove('dragover'));
    drop?.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('dragover'); if (e.dataTransfer.files[0]) handleDirFile(e.dataTransfer.files[0]); });
    fileInp?.addEventListener('change', () => { if (fileInp.files[0]) handleDirFile(fileInp.files[0]); });

    document.getElementById('dir-sheet')?.addEventListener('change', async (e) => {
      if (!dirImportCache) return;
      try {
        await loadBuffer(dirImportCache.buf, dirImportCache.filename, Number(e.target.value) || 0);
      } catch (err) {
        opts.uploadStatus = `Error: ${err.message}`;
        A.showToast(err.message);
        A.render();
      }
    });

    document.getElementById('dir-method')?.addEventListener('change', (e) => { opts.method = e.target.value; A.render(); });
    document.getElementById('dir-compare')?.addEventListener('change', (e) => { opts.compareAll = e.target.checked; A.render(); });
    document.getElementById('btn-dir-preset-scurve')?.addEventListener('click', () => {
      dpState.dir = cloneDp(DEFAULT_DP_SNAPSHOT.dir);
      opts.uploadStatus = ''; opts.sheetNames = []; opts.sheetIndex = 0; dirImportCache = null;
      A.render();
    });
    document.getElementById('btn-dir-preset-wrap')?.addEventListener('click', () => {
      dpState.dir = [
        { mdFt: 0, incDeg: 0, aziDeg: 0 },
        { mdFt: 1500, incDeg: 25, aziDeg: 350 },
        { mdFt: 3000, incDeg: 55, aziDeg: 20 },
      ];
      opts.uploadStatus = ''; opts.sheetNames = []; opts.sheetIndex = 0; dirImportCache = null;
      A.render();
    });
    document.getElementById('btn-dir-tpl-xlsx')?.addEventListener('click', () => {
      const EX = window.PetroExport;
      if (!EX || !EX.exportSheetsToXlsx) return;
      const rows = [
        [`MD (${A.unitLabel.len()})`, 'Inc (deg)', 'Azi (deg)'],
        ...dpState.dir.map((s) => [Number(A.toDisp.len(s.mdFt).toFixed(2)), s.incDeg, s.aziDeg]),
      ];
      EX.exportSheetsToXlsx('directional_survey_template.xlsx', [{ name: 'Survey Stations', rows }]);
      A.showToast('Downloaded directional_survey_template.xlsx');
    });
    ws.querySelectorAll('[data-dir]').forEach((inp) => inp.onchange = () => {
      const i = Number(inp.dataset.dir), col = inp.dataset.col, v = Number(inp.value);
      if (col === 'md') dpState.dir[i].mdFt = A.fromDisp.len(v);
      else if (col === 'inc') dpState.dir[i].incDeg = v;
      else if (col === 'azi') dpState.dir[i].aziDeg = v;
      A.render();
    });
    ws.querySelectorAll('[data-dir-del]').forEach((b) => b.onclick = () => { dpState.dir.splice(Number(b.dataset.dirDel), 1); A.render(); });
    document.getElementById('btn-dir-add')?.addEventListener('click', () => { const l = dpState.dir[dpState.dir.length - 1]; dpState.dir.push({ mdFt: l.mdFt + 1000, incDeg: Math.min(90, l.incDeg + 10), aziDeg: l.aziDeg }); A.render(); });
    document.getElementById('btn-dir-csv')?.addEventListener('click', () => {
      if (ws._dirPts) {
        const mName = D.SURVEY_METHODS[ws._dirMethod] || ws._dirMethod;
        A.downloadCsv(`directional_survey_${ws._dirMethod || 'minimum_curvature'}.csv`, [
          ['Method', mName],
          ['MD_ft', 'Inc_deg', 'Azi_deg', 'TVD_ft', 'North_ft', 'East_ft', 'Closure_ft', 'DLS_deg_100ft'],
          ...ws._dirPts.map((p) => [p.mdFt, p.incDeg, p.aziDeg, p.tvdFt.toFixed(2), p.northFt.toFixed(2), p.eastFt.toFixed(2), p.closureFt.toFixed(2), p.dlsDeg100ft.toFixed(2)]),
        ]);
      }
    });
  }

  /* ── Production 1: Multi-Correlation IPR & VLP Nodal Analysis ─── */
  function renderIpr(ws, A) {
    const x = dpState.ipr, isOil = x.fluid === 'oil';
    const rDisp = isOil ? A.toDisp.oilRate : A.toDisp.gasRate;
    const rInv = isOil ? A.fromDisp.oilRate : A.fromDisp.gasRate;
    const rUnit = isOil ? A.unitLabel.oilRate() : A.unitLabel.gasRate();
    const vlpColors = { homogeneous: '#6b7280', poettmann_carpenter: '#0b5d6b', hagedorn_brown: '#1b7a54', beggs_brill: '#2563a6' };
    let resHtml = '';
    try {
      const r = isOil
        ? P.calculateOilIpr({
            pResPsia: x.pRes, pwfTargetPsia: x.pwfTarget, testRateStbD: x.testRate, testPwfPsia: x.testPwf,
            pBubblePsia: x.pb, iprModel: x.iprModel, flowEfficiency: x.fe, nExp: x.nExp,
            whpPsia: x.useVlp ? x.whp : null, tvdFt: x.useVlp ? x.tvdFt : null, mdFt: x.mdFt,
            tubingIdIn: x.tubingId, glrScfStb: x.glr, waterCut: x.wcPct / 100, oilSg: x.oilSg, gasSg: x.gasSg,
            vlpModel: x.vlpModel, compareVlps: x.compareVlps,
          })
        : P.calculateGasIprFetkovich({ pResPsia: x.pRes, pwfTargetPsia: x.pwfTarget, testRateMscfD: x.testRate, testPwfPsia: x.testPwf, nExp: x.nExp });

      const series = [{ name: `IPR (${r.model})`, points: r.iprCurve.map((p) => ({ x: rDisp(p.rate), y: A.toDisp.press(p.pwfPsia) })), color: isOil ? '#b2630e' : '#1b7a54', width: 2.6 }];
      if (r.vlpComparison && x.compareVlps) {
        Object.entries(r.vlpComparison).forEach(([k, curve]) => {
          series.push({ name: P.VLP_MODELS[k], points: curve.map((p) => ({ x: rDisp(p.rate), y: A.toDisp.press(p.pwfPsia) })), color: vlpColors[k], width: k === x.vlpModel ? 2.4 : 1.5, dash: k === x.vlpModel ? '' : '4 3' });
        });
      } else if (r.vlpCurve) {
        series.push({ name: P.VLP_MODELS[x.vlpModel], points: r.vlpCurve.map((p) => ({ x: rDisp(p.rate), y: A.toDisp.press(p.pwfPsia) })), color: vlpColors[x.vlpModel], width: 2.3, dash: '5 3' });
      }
      const marker = r.nodalRate !== null
        ? { x: rDisp(r.nodalRate), y: A.toDisp.press(r.nodalPwfPsia), color: A.svgPalette().ink, label: `Nodal ${A.fmt(rDisp(r.nodalRate), 0)}` }
        : { x: rDisp(r.operatingRate), y: A.toDisp.press(x.pwfTarget), color: '#0b5d6b', label: `q = ${A.fmt(rDisp(r.operatingRate), 0)}` };

      const chart = A.renderLineChart({
        series, marker, xLabel: `Rate (${rUnit})`, yLabel: `Bottomhole Pressure Pwf (${A.unitLabel.press()})`,
        xMin: 0, xMax: rDisp(r.aofRate) * 1.08, yMin: 0, yMax: A.toDisp.press(x.pRes) * 1.06,
        xFormat: (v) => A.fmt(v, 0), yFormat: (v) => A.fmt(v, 0),
      });

      const eqList = (window.PetroWorkspace && window.PetroWorkspace.getEquations)
        ? window.PetroWorkspace.getEquations('ipr')
        : [];
      const activeIprKey = isOil ? x.iprModel : 'fetkovich_oil';
      const activeVlpKey = (isOil && x.useVlp) ? x.vlpModel : null;
      const eqPanelHtml = eqList.length ? `
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Governing Equations — IPR &amp; VLP Correlations</h2></div>
          <div class="panel-body">
            <div class="eq-grid">
              ${eqList.map((eq) => {
                const isAct = eq.key === activeIprKey || eq.key === activeVlpKey;
                return `<div class="eq-card${isAct ? ' is-active' : ''}">
                  <div class="eq-head"><div class="eq-title">${A.escapeHtml(eq.title)}</div>${isAct ? '<span class="eq-badge">Active</span>' : ''}</div>
                  <div class="eq-math">${A.escapeHtml(eq.math)}</div>
                  <div class="eq-ref">${A.escapeHtml(eq.ref)}</div>
                </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      ` : '';

      resHtml = `
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">AOF (qmax)</div><div class="kpi-value">${A.fmt(rDisp(r.aofRate), 0)}</div><div class="kpi-unit">${rUnit} · ${r.model}</div></div>
          <div class="kpi-card ${isOil ? 'oil' : 'gas'}"><div class="kpi-label">Rate at Target Pwf</div><div class="kpi-value">${A.fmt(rDisp(r.operatingRate), 0)}</div><div class="kpi-unit">${rUnit}</div></div>
          ${r.nodalRate !== null ? `<div class="kpi-card"><div class="kpi-label">Nodal Operating Pt</div><div class="kpi-value">${A.fmt(rDisp(r.nodalRate), 0)}</div><div class="kpi-unit">${rUnit} @ ${A.fmt(A.toDisp.press(r.nodalPwfPsia), 0)} ${A.unitLabel.press()}</div></div>` : ''}
          ${r.flowRegime ? `<div class="kpi-card"><div class="kpi-label">VLP Flow Regime</div><div class="kpi-value" style="font-size:15px;">${A.escapeHtml(r.flowRegime)}</div><div class="kpi-unit">${A.escapeHtml(r.vlpModel || '')}</div></div>` : ''}
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">IPR &amp; Multi-Correlation VLP Nodal Plot</h2></div>
          <div class="panel-body">
            <div class="chart-wrap">${chart}</div>
            <div class="chart-legend">
              <span class="legend-item"><span class="legend-swatch" style="background:${isOil ? '#b2630e' : '#1b7a54'};"></span>IPR (${r.model})</span>
              ${isOil && x.useVlp ? Object.entries(P.VLP_MODELS).filter(([k]) => x.compareVlps || k === x.vlpModel).map(([k, lbl]) => `<span class="legend-item"><span class="legend-swatch" style="background:${vlpColors[k]};"></span>${lbl}</span>`).join('') : ''}
            </div>
          </div>
        </div>
        ${eqPanelHtml}
      `;
    } catch (err) { resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`; }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel"><div class="panel-header"><h2 class="panel-title">IPR &amp; VLP Correlations</h2></div><div class="panel-body">
          <div class="seg-control">
            <button class="seg-btn ${isOil ? 'active' : ''}" data-ipr-f="oil" type="button">Oil Well</button>
            <button class="seg-btn ${!isOil ? 'active' : ''}" data-ipr-f="gas" type="button">Gas Well</button>
          </div>
          <div class="form-grid">
            ${isOil ? `
              <div class="field full"><label for="ipr-mod">IPR Correlation</label><select id="ipr-mod">${Object.entries(P.IPR_OIL_MODELS).map(([k, v]) => `<option value="${k}" ${x.iprModel === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
            ` : ''}
            ${A.fieldHtml('ipr-pr', 'Reservoir P̄', A.fmtInput(A.toDisp.press(x.pRes)), A.unitLabel.press())}
            ${A.fieldHtml('ipr-pwf', 'Target Pwf', A.fmtInput(A.toDisp.press(x.pwfTarget)), A.unitLabel.press())}
            ${A.fieldHtml('ipr-qt', 'Test Rate', A.fmtInput(rDisp(x.testRate)), rUnit)}
            ${A.fieldHtml('ipr-pt', 'Test Pwf', A.fmtInput(A.toDisp.press(x.testPwf)), A.unitLabel.press())}
            ${isOil ? `
              ${x.iprModel === 'composite' ? A.fieldHtml('ipr-pb', 'Bubble Point Pb', A.fmtInput(A.toDisp.press(x.pb)), A.unitLabel.press()) : ''}
              ${x.iprModel === 'standing' ? A.fieldHtml('ipr-fe', 'Flow Efficiency (FE)', x.fe, 'dimless') : ''}
              ${x.iprModel === 'fetkovich_oil' ? A.fieldHtml('ipr-n', 'Exponent (n)', x.nExp, '0.5–1.0') : ''}
              <div class="divider-label">VLP Tubing Intake</div>
              <div class="field full"><label for="ipr-vlp">Primary VLP Model</label><select id="ipr-vlp">${Object.entries(P.VLP_MODELS).map(([k, v]) => `<option value="${k}" ${x.vlpModel === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
              <div class="field full"><label for="ipr-cmp">VLP Display</label><select id="ipr-cmp"><option value="all" ${x.compareVlps ? 'selected' : ''}>Compare All 4 VLPs</option><option value="single" ${!x.compareVlps ? 'selected' : ''}>Primary VLP Only</option></select></div>
              ${A.fieldHtml('ipr-whp', 'WHP', A.fmtInput(A.toDisp.press(x.whp)), A.unitLabel.press())}
              ${A.fieldHtml('ipr-glr', 'GLR', A.fmtInput(A.toDisp.gor(x.glr)), A.unitLabel.gor())}
              ${A.fieldHtml('ipr-tvd', 'TVD', A.fmtInput(A.toDisp.len(x.tvdFt)), A.unitLabel.len())}
              ${A.fieldHtml('ipr-md', 'MD', A.fmtInput(A.toDisp.len(x.mdFt)), A.unitLabel.len())}
              ${A.fieldHtml('ipr-tid', 'Tubing ID', A.fmtInput(inDisp(x.tubingId)), idUnit())}
              ${A.fieldHtml('ipr-wc', 'Water Cut', x.wcPct, '%')}
            ` : `<div class="field full">${A.fieldHtml('ipr-n', 'Backpressure Exp. (n)', x.nExp, '0.5–1.0')}</div>`}
          </div>
        </div></div>
        <div class="results-stack">${resHtml}</div>
      </div>
    `;
    ws.querySelectorAll('[data-ipr-f]').forEach((b) => b.onclick = () => { if (b.dataset.iprF !== x.fluid) { x.fluid = b.dataset.iprF; x.testRate = isOil ? 8000 : 720; A.render(); } });
    document.getElementById('ipr-mod')?.addEventListener('change', (e) => { x.iprModel = e.target.value; A.render(); });
    document.getElementById('ipr-vlp')?.addEventListener('change', (e) => { x.vlpModel = e.target.value; A.render(); });
    document.getElementById('ipr-cmp')?.addEventListener('change', (e) => { x.compareVlps = e.target.value === 'all'; A.render(); });
    A.bindNum('ipr-pr', (v) => { x.pRes = A.fromDisp.press(v); });
    A.bindNum('ipr-pwf', (v) => { x.pwfTarget = A.fromDisp.press(v); });
    A.bindNum('ipr-qt', (v) => { x.testRate = rInv(v); });
    A.bindNum('ipr-pt', (v) => { x.testPwf = A.fromDisp.press(v); });
    A.bindNum('ipr-pb', (v) => { x.pb = A.fromDisp.press(v); });
    A.bindNum('ipr-fe', (v) => { x.fe = v; });
    A.bindNum('ipr-n', (v) => { x.nExp = v; });
    A.bindNum('ipr-whp', (v) => { x.whp = A.fromDisp.press(v); });
    A.bindNum('ipr-glr', (v) => { x.glr = A.fromDisp.gor(v); });
    A.bindNum('ipr-tvd', (v) => { x.tvdFt = A.fromDisp.len(v); });
    A.bindNum('ipr-md', (v) => { x.mdFt = A.fromDisp.len(v); });
    A.bindNum('ipr-tid', (v) => { x.tubingId = inFrom(v); });
    A.bindNum('ipr-wc', (v) => { x.wcPct = v; });
  }

  /* ── Production 2: Choke Flow ──────────────────────────────────── */
  function renderChoke(ws, A) {
    const c = dpState.choke;
    let resHtml = '';
    try {
      const r = P.calculateChoke({ solveFor: c.solveFor, correlation: c.corr, whpPsia: c.whp, liquidRateStbD: c.qLiq, glrScfStb: c.glr, choke64ths: c.size64 });
      const chart = A.renderLineChart({
        series: [{ points: r.curve.map((p) => ({ x: p.choke64ths, y: A.toDisp.oilRate(p.rateStbD) })), color: '#0b5d6b' }],
        xLabel: 'Choke Bean Size (1/64 in)', yLabel: `Liquid Rate (${A.unitLabel.oilRate()})`,
        xMin: 8, xMax: 64, yMin: 0, yMax: A.toDisp.oilRate(r.curve[r.curve.length - 1].rateStbD) * 1.08,
        xFormat: (v) => A.fmt(v, 0), yFormat: (v) => A.fmt(v, 0),
        marker: { x: Math.min(64, Math.max(8, r.choke64ths)), y: A.toDisp.oilRate(r.liquidRateStbD), color: '#b2630e', label: `${r.choke64ths.toFixed(1)}/64"` },
      });
      resHtml = `
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">Liquid Rate (qL)</div><div class="kpi-value">${A.fmt(A.toDisp.oilRate(r.liquidRateStbD), 1)}</div><div class="kpi-unit">${A.unitLabel.oilRate()}</div></div>
          <div class="kpi-card oil"><div class="kpi-label">Upstream WHP</div><div class="kpi-value">${A.fmt(A.toDisp.press(r.whpPsia), 1)}</div><div class="kpi-unit">${A.unitLabel.press()}</div></div>
          <div class="kpi-card"><div class="kpi-label">Choke Size</div><div class="kpi-value">${r.choke64ths.toFixed(1)} / 64"</div><div class="kpi-unit">${r.chokeMm.toFixed(2)} mm</div></div>
        </div>
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Rate vs. Choke Size — ${r.correlation}</h2></div><div class="panel-body">
          <div class="chart-wrap">${chart}</div>
          <div class="data-table-wrap" style="margin-top:12px;"><table class="data-table"><thead><tr><th>Correlation</th><th>Rate (${A.unitLabel.oilRate()})</th><th>WHP (${A.unitLabel.press()})</th><th>Size (1/64")</th></tr></thead><tbody>${r.comparison.map((row) => `<tr><td>${row.label}</td><td>${A.fmt(A.toDisp.oilRate(row.rateStbD), 1)}</td><td>${A.fmt(A.toDisp.press(row.whpPsia), 1)}</td><td>${row.choke64ths.toFixed(1)}</td></tr>`).join('')}</tbody></table></div>
        </div></div>
      `;
    } catch (err) { resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`; }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Critical Choke Parameters</h2></div><div class="panel-body">
          <div class="seg-control">
            <button class="seg-btn ${c.solveFor === 'rate' ? 'active' : ''}" data-ck="rate" type="button">Solve Rate</button>
            <button class="seg-btn ${c.solveFor === 'whp' ? 'active' : ''}" data-ck="whp" type="button">Solve WHP</button>
            <button class="seg-btn ${c.solveFor === 'size' ? 'active' : ''}" data-ck="size" type="button">Solve Size</button>
          </div>
          <div class="form-grid">
            <div class="field full"><label for="ck-corr">Correlation</label><select id="ck-corr">${Object.entries(P.CHOKE_CORRELATIONS).map(([k, v]) => `<option value="${k}" ${c.corr === k ? 'selected' : ''}>${v.label}</option>`).join('')}</select></div>
            ${c.solveFor !== 'whp' ? A.fieldHtml('ck-whp', 'Upstream WHP', A.fmtInput(A.toDisp.press(c.whp)), A.unitLabel.press()) : ''}
            ${c.solveFor !== 'rate' ? A.fieldHtml('ck-q', 'Liquid Rate', A.fmtInput(A.toDisp.oilRate(c.qLiq)), A.unitLabel.oilRate()) : ''}
            ${c.solveFor !== 'size' ? A.fieldHtml('ck-s', 'Choke Size', c.size64, '1/64 in') : ''}
            ${A.fieldHtml('ck-glr', 'GLR', A.fmtInput(A.toDisp.gor(c.glr)), A.unitLabel.gor())}
          </div>
        </div></div>
        <div class="results-stack">${resHtml}</div>
      </div>
    `;
    ws.querySelectorAll('[data-ck]').forEach((b) => b.onclick = () => { c.solveFor = b.dataset.ck; A.render(); });
    document.getElementById('ck-corr')?.addEventListener('change', (e) => { c.corr = e.target.value; A.render(); });
    A.bindNum('ck-whp', (v) => { c.whp = A.fromDisp.press(v); });
    A.bindNum('ck-q', (v) => { c.qLiq = A.fromDisp.oilRate(v); });
    A.bindNum('ck-s', (v) => { c.size64 = v; });
    A.bindNum('ck-glr', (v) => { c.glr = A.fromDisp.gor(v); });
  }

  /* ── Production 3: Production Metrics & Tubing Gradient ────────── */
  function renderTubing(ws, A) {
    const t = dpState.tub;
    let resHtml = '';
    try {
      const r = P.calculateProductionAndTubing({ oilRateStbD: t.oilRate, waterRateStbD: t.waterRate, gasRateMscfD: t.gasRate, oilApi: t.api, waterSg: t.waterSg, whpPsia: t.whp, tvdFt: t.tvdFt, tubingIdIn: t.tubingId, frictionFactor: t.ff });
      const chart = A.renderLineChart({
        series: [
          { name: 'Flowing Traverse', points: r.traverse.map((p) => ({ x: A.toDisp.press(p.flowingPsi), y: A.toDisp.len(p.tvdFt) })), color: '#0b5d6b' },
          { name: 'Static Traverse', points: r.traverse.map((p) => ({ x: A.toDisp.press(p.staticPsi), y: A.toDisp.len(p.tvdFt) })), color: '#6b7280', dash: '5 3' },
        ],
        invertY: true, xLabel: `Pressure (${A.unitLabel.press()})`, yLabel: `TVD (${A.unitLabel.len()})`,
        xMin: 0, xMax: A.toDisp.press(r.staticBhpPsi) * 1.08, yMin: 0, yMax: A.toDisp.len(t.tvdFt),
        xFormat: (v) => A.fmt(v, 0), yFormat: (v) => A.fmt(v, 0),
      });
      resHtml = `
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">Flowing BHP</div><div class="kpi-value">${A.fmt(A.toDisp.press(r.flowingBhpPsi), 0)}</div><div class="kpi-unit">${A.unitLabel.press()} (static: ${A.fmt(A.toDisp.press(r.staticBhpPsi), 0)})</div></div>
          <div class="kpi-card"><div class="kpi-label">Water Cut</div><div class="kpi-value">${r.waterCutPct.toFixed(1)}%</div><div class="kpi-unit">WOR: ${Number.isFinite(r.wor) ? r.wor.toFixed(2) : '—'}</div></div>
          <div class="kpi-card oil"><div class="kpi-label">GOR / GLR</div><div class="kpi-value">${A.fmt(A.toDisp.gor(r.gorScfStb), 0)}</div><div class="kpi-unit">GLR: ${A.fmt(A.toDisp.gor(r.glrScfStb), 0)} ${A.unitLabel.gor()}</div></div>
          <div class="kpi-card gas"><div class="kpi-label">BOE / day</div><div class="kpi-value">${A.fmt(r.boeD, 0)}</div><div class="kpi-unit">6 Mscf = 1 BOE</div></div>
        </div>
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Tubing Pressure Traverse</h2></div><div class="panel-body"><div class="chart-wrap">${chart}</div></div></div>
      `;
    } catch (err) { resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`; }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Rates &amp; Tubing Inputs</h2></div><div class="panel-body"><div class="form-grid">
          ${A.fieldHtml('tb-qo', 'Oil Rate', A.fmtInput(A.toDisp.oilRate(t.oilRate)), A.unitLabel.oilRate())}
          ${A.fieldHtml('tb-qw', 'Water Rate', A.fmtInput(A.toDisp.oilRate(t.waterRate)), A.unitLabel.oilRate())}
          ${A.fieldHtml('tb-qg', 'Gas Rate', A.fmtInput(A.toDisp.gasRate(t.gasRate)), A.unitLabel.gasRate())}
          ${A.fieldHtml('tb-api', 'Oil API', t.api, '°API')}
          ${A.fieldHtml('tb-wsg', 'Water SG', t.waterSg, 'g/cc')}
          ${A.fieldHtml('tb-whp', 'WHP', A.fmtInput(A.toDisp.press(t.whp)), A.unitLabel.press())}
          ${A.fieldHtml('tb-tvd', 'Tubing TVD', A.fmtInput(A.toDisp.len(t.tvdFt)), A.unitLabel.len())}
          ${A.fieldHtml('tb-id', 'Tubing ID', A.fmtInput(inDisp(t.tubingId)), idUnit())}
        </div></div></div>
        <div class="results-stack">${resHtml}</div>
      </div>
    `;
    A.bindNum('tb-qo', (v) => { t.oilRate = A.fromDisp.oilRate(v); });
    A.bindNum('tb-qw', (v) => { t.waterRate = A.fromDisp.oilRate(v); });
    A.bindNum('tb-qg', (v) => { t.gasRate = A.fromDisp.gasRate(v); });
    A.bindNum('tb-api', (v) => { t.api = v; });
    A.bindNum('tb-wsg', (v) => { t.waterSg = v; });
    A.bindNum('tb-whp', (v) => { t.whp = A.fromDisp.press(v); });
    A.bindNum('tb-tvd', (v) => { t.tvdFt = A.fromDisp.len(v); });
    A.bindNum('tb-id', (v) => { t.tubingId = inFrom(v); });
  }

  /* ── Production 4: Two-Phase Separator Sizing (API 12J) ────────── */
  function renderSeparator(ws, A) {
    const s = dpState.sep;
    let resHtml = '';
    try {
      const r = P.sizeTwoPhaseSeparator({ orientation: s.orientation, gasRateMmscfD: s.gasMmscf, oilRateStbD: s.oilStb, pressurePsia: s.pPsia, temperatureF: s.tF, gasGravity: s.gasSg, zFactor: s.z, oilApi: s.api, retentionMin: s.retMin, slendernessRatio: s.sr, kFactorFps: s.kFps > 0 ? s.kFps : null });
      resHtml = `
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">Recommended Diameter</div><div class="kpi-value">${A.fmt(inDisp(r.recommendedDiameterIn), 0)}</div><div class="kpi-unit">${idUnit()} (min: ${A.fmt(inDisp(r.minDiameterIn), 1)})</div></div>
          <div class="kpi-card oil"><div class="kpi-label">${s.orientation === 'horizontal' ? 'Seam-to-Seam Length' : 'Vessel Height'}</div><div class="kpi-value">${A.fmt(A.toDisp.len(r.recommendedLengthFt), 1)}</div><div class="kpi-unit">${A.unitLabel.len()} (min: ${A.fmt(A.toDisp.len(r.minLengthFt), 1)})</div></div>
          <div class="kpi-card"><div class="kpi-label">Max Gas Velocity</div><div class="kpi-value">${(A.isSI() ? r.vMaxFps * 0.3048 : r.vMaxFps).toFixed(2)}</div><div class="kpi-unit">${A.isSI() ? 'm/s' : 'ft/s'} (K=${r.kFactorFps})</div></div>
          <div class="kpi-card"><div class="kpi-label">Slenderness (L/D)</div><div class="kpi-value">${r.slendernessRatio.toFixed(2)}</div><div class="kpi-unit">target 3–4 (horiz.)</div></div>
        </div>
        <div class="panel"><div class="panel-header"><h2 class="panel-title">API 12J Design Summary</h2></div><div class="panel-body"><div class="specs-grid">
          <div class="spec-row"><span class="spec-key">Gas Density (ρg)</span><span class="spec-val">${A.fmt(A.toDisp.density(r.rhoGLbFt3), 2)} ${A.unitLabel.density()}</span></div>
          <div class="spec-row"><span class="spec-key">Liquid Density (ρL)</span><span class="spec-val">${A.fmt(A.toDisp.density(r.rhoLLbFt3), 2)} ${A.unitLabel.density()}</span></div>
          <div class="spec-row"><span class="spec-key">Actual Gas Flow</span><span class="spec-val">${r.qGAcfs.toFixed(2)} ft³/s</span></div>
          <div class="spec-row"><span class="spec-key">Liquid Retention Vol.</span><span class="spec-val">${A.fmt(r.liqRetentionFt3, 1)} ft³</span></div>
        </div></div></div>
      `;
    } catch (err) { resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`; }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel"><div class="panel-header"><h2 class="panel-title">Separator Conditions</h2></div><div class="panel-body">
          <div class="seg-control">
            <button class="seg-btn ${s.orientation === 'horizontal' ? 'active' : ''}" data-sep="horizontal" type="button">Horizontal</button>
            <button class="seg-btn ${s.orientation === 'vertical' ? 'active' : ''}" data-sep="vertical" type="button">Vertical</button>
          </div>
          <div class="form-grid">
            ${A.fieldHtml('sp-qg', 'Gas Rate', s.gasMmscf, 'MMscf/d')}
            ${A.fieldHtml('sp-qo', 'Oil Rate', A.fmtInput(A.toDisp.oilRate(s.oilStb)), A.unitLabel.oilRate())}
            ${A.fieldHtml('sp-p', 'Operating P', A.fmtInput(A.toDisp.press(s.pPsia)), A.unitLabel.press())}
            ${A.fieldHtml('sp-t', 'Operating T', A.fmtInput(A.toDisp.temp(s.tF)), A.unitLabel.temp())}
            ${A.fieldHtml('sp-sg', 'Gas Gravity', s.gasSg, 'air=1')}
            ${A.fieldHtml('sp-z', 'Z-Factor', s.z, 'dimless')}
            ${A.fieldHtml('sp-api', 'Oil API', s.api, '°API')}
            ${A.fieldHtml('sp-ret', 'Retention Time', s.retMin, 'min')}
            ${A.fieldHtml('sp-sr', 'L/D Ratio', s.sr, 'horiz.')}
            ${A.fieldHtml('sp-k', 'K-Factor (0=std)', s.kFps, 'ft/s')}
          </div>
        </div></div>
        <div class="results-stack">${resHtml}</div>
      </div>
    `;
    ws.querySelectorAll('[data-sep]').forEach((b) => b.onclick = () => { s.orientation = b.dataset.sep; A.render(); });
    A.bindNum('sp-qg', (v) => { s.gasMmscf = v; });
    A.bindNum('sp-qo', (v) => { s.oilStb = A.fromDisp.oilRate(v); });
    A.bindNum('sp-p', (v) => { s.pPsia = A.fromDisp.press(v); });
    A.bindNum('sp-t', (v) => { s.tF = A.fromDisp.temp(v); });
    A.bindNum('sp-sg', (v) => { s.gasSg = v; });
    A.bindNum('sp-z', (v) => { s.z = v; });
    A.bindNum('sp-api', (v) => { s.api = v; });
    A.bindNum('sp-ret', (v) => { s.retMin = v; });
    A.bindNum('sp-sr', (v) => { s.sr = v; });
    A.bindNum('sp-k', (v) => { s.kFps = v; });
  }

  window.PetroDP = {
    render(disc, tool, ws) {
      const A = window.PetroApp;
      if (disc === 'drilling') {
        if (tool === 'hydraulics') renderHydraulics(ws, A);
        else if (tool === 'well-control') renderWellControl(ws, A);
        else if (tool === 'mud-mixing') renderMudMixing(ws, A);
        else if (tool === 'cementing') renderCementing(ws, A);
        else if (tool === 'directional') renderDirectional(ws, A);
      } else if (disc === 'production') {
        if (tool === 'ipr') renderIpr(ws, A);
        else if (tool === 'choke') renderChoke(ws, A);
        else if (tool === 'tubing') renderTubing(ws, A);
        else if (tool === 'separator') renderSeparator(ws, A);
      }
    },
    getToolState(tool) {
      const k = DP_TOOL_KEY[tool];
      return k ? cloneDp(dpState[k]) : null;
    },
    setToolState(tool, data) {
      const k = DP_TOOL_KEY[tool];
      if (!k || !data) return false;
      dpState[k] = cloneDp(data);
      return true;
    },
    resetTool(tool) {
      const k = DP_TOOL_KEY[tool];
      if (!k || !DEFAULT_DP_SNAPSHOT[k]) return false;
      dpState[k] = cloneDp(DEFAULT_DP_SNAPSHOT[k]);
      if (tool === 'directional') {
        dpState.dirOpts = cloneDp(DEFAULT_DP_SNAPSHOT.dirOpts);
        dirImportCache = null;
      }
      return true;
    },
    getAllState() {
      return cloneDp(dpState);
    },
    setAllState(snap) {
      if (!snap) return;
      Object.keys(DEFAULT_DP_SNAPSHOT).forEach((k) => {
        if (snap[k]) dpState[k] = cloneDp(snap[k]);
      });
    },
  };
})();
