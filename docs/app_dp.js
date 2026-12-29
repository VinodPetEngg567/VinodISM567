/* Drilling & Production Engineering UI Modules for Oil & Gas Technical Calculator */
(function () {
  'use strict';

  const D = window.PetroDrilling;
  const P = window.PetroProduction;

  const dpState = {
    // Drilling
    hyd: { mwPpg: 10.2, tvdFt: 10000, mdFt: 10600, holeIdIn: 8.5, pipeOdIn: 5.0, flowGpm: 420, pvCp: 20, yp: 15, poreGrad: 9.2, fracGrad: 14.5 },
    wc: { mwPpg: 10.0, tvdFt: 10000, mdFt: 10500, shoeTvdFt: 7000, sidpp: 520, sicp: 680, lotEmw: 14.0, scr: 600, pumpOut: 0.117, dsCap: 0.01776, annCap: 0.0459 },
    mud: { mode: 'weight_up', agent: 'barite', volBbl: 500, mw1: 10.0, mw2: 12.0, diluentMw: 8.33, vol2Bbl: 200, mwBlend2: 14.5 },
    dir: [
      { mdFt: 0, incDeg: 0, aziDeg: 0 },
      { mdFt: 1500, incDeg: 0, aziDeg: 0 },
      { mdFt: 2500, incDeg: 18, aziDeg: 65 },
      { mdFt: 3500, incDeg: 36, aziDeg: 70 },
      { mdFt: 5000, incDeg: 45, aziDeg: 72 },
      { mdFt: 6500, incDeg: 45, aziDeg: 72 },
      { mdFt: 8000, incDeg: 60, aziDeg: 75 },
    ],

    // Production
    ipr: { fluid: 'oil', pRes: 3200, pwfTarget: 1600, testRate: 650, testPwf: 2200, pb: 2600, useVlp: true, whp: 300, tvdFt: 6800, grad: 0.34, fric: 2e-5, nExp: 0.85 },
    choke: { solveFor: 'rate', corr: 'gilbert', whp: 520, qLiq: 850, glr: 650, size64: 32 },
    tub: { oilRate: 850, waterRate: 220, gasRate: 700, api: 34, waterSg: 1.03, whp: 360, tvdFt: 8200, tubingId: 2.441, ff: 0.02 },
    sep: { orientation: 'horizontal', gasMmscf: 12, oilStb: 2500, pPsia: 550, tF: 105, gasSg: 0.70, z: 0.89, api: 35, retMin: 3.0, sr: 3.0, kFps: 0 },
  };

  const bblToM3 = (v) => (window.PetroApp.isSI() ? v * 0.158987294928 : v);
  const m3ToBbl = (v) => (window.PetroApp.isSI() ? v / 0.158987294928 : v);
  const mwToSg = (ppg) => ppg / 8.3454;
  const sgToMw = (sg) => sg * 8.3454;
  const mwDisp = (ppg) => (window.PetroApp.isSI() ? mwToSg(ppg) : ppg);
  const mwFrom = (v) => (window.PetroApp.isSI() ? sgToMw(v) : v);
  const mwUnit = () => (window.PetroApp.isSI() ? 'g/cc' : 'ppg');
  const volUnit = () => (window.PetroApp.isSI() ? 'm³' : 'bbl');
  const inToMm = (v) => (window.PetroApp.isSI() ? v * 25.4 : v);
  const mmToIn = (v) => (window.PetroApp.isSI() ? v / 25.4 : v);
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
          { points: r.profile.map((p) => ({ x: A.toDisp.press(p.porePsi), y: A.toDisp.len(p.tvdFt) })), color: '#1b7a54', dash: '5 3' },
          { points: r.profile.map((p) => ({ x: A.toDisp.press(p.hydrostaticPsi), y: A.toDisp.len(p.tvdFt) })), color: '#2563a6' },
          { points: r.profile.map((p) => ({ x: A.toDisp.press(p.circulatingPsi), y: A.toDisp.len(p.tvdFt) })), color: '#b2630e' },
          { points: r.profile.map((p) => ({ x: A.toDisp.press(p.fracPsi), y: A.toDisp.len(p.tvdFt) })), color: '#b42318', dash: '5 3' },
        ],
        invertY: true,
        xLabel: `Pressure (${A.unitLabel.press()})`,
        yLabel: `TVD (${A.unitLabel.len()})`,
        xMin: 0, xMax: A.toDisp.press(r.fracturePressurePsi) * 1.05,
        yMin: 0, yMax: A.toDisp.len(h.tvdFt),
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
              <span class="legend-item"><span class="legend-swatch" style="background:#1b7a54;"></span>Pore Pressure</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#2563a6;"></span>Hydrostatic</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#b2630e;"></span>Circulating (ECD)</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#b42318;"></span>Fracture Pressure</span>
            </div>
            <div class="specs-grid" style="margin-top:12px;">
              <div class="spec-row"><span class="spec-key">Static Overbalance</span><span class="spec-val">${A.fmt(A.toDisp.press(r.overbalanceStaticPsi), 0)} ${A.unitLabel.dp()}</span></div>
              <div class="spec-row"><span class="spec-key">Circulating BHP</span><span class="spec-val">${A.fmt(A.toDisp.press(r.bhpCirculatingPsi), 0)} ${A.unitLabel.press()}</span></div>
              <div class="spec-row"><span class="spec-key">Fracture Margin</span><span class="spec-val">${mwDisp(r.fracMarginPpg).toFixed(2)} ${mwUnit()}</span></div>
            </div>
          </div>
        </div>
        <div class="formula-strip"><div class="formula-eq">ECD = MW + APL / (0.052 × TVD) &nbsp;·&nbsp; AV [ft/min] = 24.51 × Q / (IDh² − ODp²)</div><div class="formula-ref">Bingham Plastic laminar slot approximation (API RP 13D) · Mirrored by petrocalc/drilling/hydraulics.py</div></div>
      `;
    } catch (err) {
      resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Hydraulics &amp; Mud Window</h2></div>
          <div class="panel-body">
            <div class="form-grid">
              ${A.fieldHtml('dh-mw', 'Mud Weight', A.fmtInput(mwDisp(h.mwPpg)), mwUnit())}
              ${A.fieldHtml('dh-q', 'Pump Rate', A.fmtInput(A.isSI() ? h.flowGpm * 3.78541 : h.flowGpm), A.isSI() ? 'L/min' : 'gpm')}
              ${A.fieldHtml('dh-tvd', 'TVD', A.fmtInput(A.toDisp.len(h.tvdFt)), A.unitLabel.len())}
              ${A.fieldHtml('dh-md', 'MD', A.fmtInput(A.toDisp.len(h.mdFt)), A.unitLabel.len())}
              ${A.fieldHtml('dh-id', 'Hole ID', A.fmtInput(inToMm(h.holeIdIn)), idUnit())}
              ${A.fieldHtml('dh-od', 'Drillpipe OD', A.fmtInput(inToMm(h.pipeOdIn)), idUnit())}
              <div class="divider-label">Rheology &amp; Window</div>
              ${A.fieldHtml('dh-pv', 'Plastic Viscosity (PV)', h.pvCp, A.unitLabel.mu())}
              ${A.fieldHtml('dh-yp', 'Yield Point (YP)', h.yp, 'lb/100ft²')}
              ${A.fieldHtml('dh-pg', 'Pore Gradient', A.fmtInput(mwDisp(h.poreGrad)), mwUnit())}
              ${A.fieldHtml('dh-fg', 'Frac Gradient', A.fmtInput(mwDisp(h.fracGrad)), mwUnit())}
            </div>
          </div>
        </div>
        <div class="results-stack">${resHtml}</div>
      </div>
    `;
    A.bindNum('dh-mw', (x) => { h.mwPpg = mwFrom(x); });
    A.bindNum('dh-q', (x) => { h.flowGpm = A.isSI() ? x / 3.78541 : x; });
    A.bindNum('dh-tvd', (x) => { h.tvdFt = A.fromDisp.len(x); });
    A.bindNum('dh-md', (x) => { h.mdFt = A.fromDisp.len(x); });
    A.bindNum('dh-id', (x) => { h.holeIdIn = mmToIn(x); });
    A.bindNum('dh-od', (x) => { h.pipeOdIn = mmToIn(x); });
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
      const r = D.calculateKillSheet({
        currentMwPpg: w.mwPpg, tvdFt: w.tvdFt, mdFt: w.mdFt, shoeTvdFt: w.shoeTvdFt,
        sidppPsi: w.sidpp, sicpPsi: w.sicp, lotEmwPpg: w.lotEmw, scrPsi: w.scr,
        pumpOutputBblStk: w.pumpOut, dsCapacityBblFt: w.dsCap, annCapacityBblFt: w.annCap,
      });
      const chart = A.renderLineChart({
        series: [{ points: r.stepDown.map((s) => ({ x: s.strokes, y: A.toDisp.press(s.drillpipePsi) })), color: '#b42318' }],
        xLabel: 'Pump Strokes (surface → bit)', yLabel: `Drillpipe Pressure (${A.unitLabel.press()})`,
        xMin: 0, xMax: r.strokesToBit, yMin: Math.max(0, A.toDisp.press(r.fcpPsi) * 0.85), yMax: A.toDisp.press(r.icpPsi) * 1.08,
        xFormat: (v) => A.fmt(v, 0), yFormat: (v) => A.fmt(v, 0),
        marker: { x: 0, y: A.toDisp.press(r.icpPsi), color: '#13202a', label: `ICP ${A.fmt(A.toDisp.press(r.icpPsi), 0)}` },
      });
      resHtml = `
        ${r.warning ? `<div class="notice warn">${A.escapeHtml(r.warning)}</div>` : ''}
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">Kill Mud Weight</div><div class="kpi-value">${mwDisp(r.killMudWeightPpg).toFixed(2)}</div><div class="kpi-unit">${mwUnit()} (round up: ${mwDisp(r.killMudWeightCeilPpg).toFixed(1)})</div></div>
          <div class="kpi-card"><div class="kpi-label">MAASP (at Shoe)</div><div class="kpi-value">${A.fmt(A.toDisp.press(r.maaspPsi), 0)}</div><div class="kpi-unit">${A.unitLabel.dp()}</div></div>
          <div class="kpi-card oil"><div class="kpi-label">ICP / FCP</div><div class="kpi-value">${A.fmt(A.toDisp.press(r.icpPsi), 0)} / ${A.fmt(A.toDisp.press(r.fcpPsi), 0)}</div><div class="kpi-unit">${A.unitLabel.dp()}</div></div>
          <div class="kpi-card"><div class="kpi-label">Strokes to Bit</div><div class="kpi-value">${A.fmt(r.strokesToBit, 0)}</div><div class="kpi-unit">total: ${A.fmt(r.totalStrokes, 0)} stk</div></div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Wait &amp; Weight Drillpipe Step-Down Schedule</h2></div>
          <div class="panel-body">
            <div class="chart-wrap">${chart}</div>
            <div class="specs-grid" style="margin-top:12px;">
              <div class="spec-row"><span class="spec-key">Formation Pore Pressure</span><span class="spec-val">${A.fmt(A.toDisp.press(r.porePressurePsi), 0)} ${A.unitLabel.press()}</span></div>
              <div class="spec-row"><span class="spec-key">Drop / 100 Strokes</span><span class="spec-val">${A.fmt(A.toDisp.press(r.dpDropPer100Stk), 1)} ${A.unitLabel.dp()}</span></div>
              <div class="spec-row"><span class="spec-key">Annular Strokes</span><span class="spec-val">${A.fmt(r.annularStrokes, 0)} stk</span></div>
            </div>
          </div>
        </div>
        <div class="formula-strip"><div class="formula-eq">KMW = MW + SIDPP/(0.052·TVD) &nbsp;·&nbsp; ICP = SCR + SIDPP &nbsp;·&nbsp; FCP = SCR·(KMW/MW)</div><div class="formula-ref">Mirrored by petrocalc/drilling/well_control.py</div></div>
      `;
    } catch (err) {
      resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Kick &amp; Well Geometry</h2></div>
          <div class="panel-body">
            <div class="form-grid">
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
            </div>
          </div>
        </div>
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

  /* ── Drilling 3: Mud Weight & Mixing ───────────────────────────── */
  function renderMudMixing(ws, A) {
    const m = dpState.mud;
    let resHtml = '';
    try {
      if (m.mode === 'weight_up') {
        const r = D.weightUpMud(m.volBbl, m.mw1, m.mw2, m.agent);
        resHtml = `
          <div class="kpi-grid">
            <div class="kpi-card primary"><div class="kpi-label">Total Sacks (100 lb)</div><div class="kpi-value">${A.fmt(r.totalSacks100lb, 0)}</div><div class="kpi-unit">${A.fmt(r.sacksPer100bbl, 1)} sk / 100 bbl</div></div>
            <div class="kpi-card oil"><div class="kpi-label">Total Mass Required</div><div class="kpi-value">${A.fmt(A.isSI() ? r.totalMassLb * 0.453592 / 1000 : r.totalMassLb / 2000, 1)}</div><div class="kpi-unit">${A.isSI() ? 'metric tonnes' : 'short tons'}</div></div>
            <div class="kpi-card"><div class="kpi-label">Volume Increase</div><div class="kpi-value">${A.fmt(bblToM3(r.volumeIncreaseBbl), 1)}</div><div class="kpi-unit">${volUnit()}</div></div>
            <div class="kpi-card"><div class="kpi-label">Final Pit Volume</div><div class="kpi-value">${A.fmt(bblToM3(r.finalVolBbl), 1)}</div><div class="kpi-unit">${volUnit()}</div></div>
          </div>
          <div class="formula-strip"><div class="formula-eq">Sacks/100 bbl = 1470 × (MW₂ − MW₁) / (35.0 − MW₂) &nbsp; [Barite SG 4.20]</div><div class="formula-ref">Mirrored by petrocalc/drilling/mud_mixing.py</div></div>
        `;
      } else if (m.mode === 'dilute') {
        const r = D.diluteMud(m.volBbl, m.mw1, m.mw2, m.diluentMw);
        resHtml = `
          <div class="kpi-grid">
            <div class="kpi-card primary"><div class="kpi-label">Diluent to Add</div><div class="kpi-value">${A.fmt(bblToM3(r.addedVolBbl), 1)}</div><div class="kpi-unit">${volUnit()}</div></div>
            <div class="kpi-card"><div class="kpi-label">Final Pit Volume</div><div class="kpi-value">${A.fmt(bblToM3(r.finalVolBbl), 1)}</div><div class="kpi-unit">${volUnit()}</div></div>
            <div class="kpi-card"><div class="kpi-label">Dilution Ratio</div><div class="kpi-value">${(r.dilutionRatio * 100).toFixed(1)}%</div><div class="kpi-unit">of initial volume</div></div>
          </div>
          <div class="formula-strip"><div class="formula-eq">V_add = V₁ × (MW₁ − MW₂) / (MW₂ − MW_dil)</div><div class="formula-ref">Mirrored by petrocalc/drilling/mud_mixing.py</div></div>
        `;
      } else {
        const r = D.blendTwoMuds(m.volBbl, m.mw1, m.vol2Bbl, m.mwBlend2);
        resHtml = `
          <div class="kpi-grid">
            <div class="kpi-card primary"><div class="kpi-label">Resulting Mud Weight</div><div class="kpi-value">${mwDisp(r.blendedMwPpg).toFixed(2)}</div><div class="kpi-unit">${mwUnit()}</div></div>
            <div class="kpi-card"><div class="kpi-label">Total Blended Volume</div><div class="kpi-value">${A.fmt(bblToM3(r.finalVolBbl), 1)}</div><div class="kpi-unit">${volUnit()}</div></div>
          </div>
          <div class="formula-strip"><div class="formula-eq">MW_mix = (V₁·MW₁ + V₂·MW₂) / (V₁ + V₂)</div><div class="formula-ref">Mirrored by petrocalc/drilling/mud_mixing.py</div></div>
        `;
      }
    } catch (err) {
      resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Mud Mixing Operation</h2></div>
          <div class="panel-body">
            <div class="seg-control">
              <button class="seg-btn ${m.mode === 'weight_up' ? 'active' : ''}" data-mm="weight_up" type="button">Weight Up</button>
              <button class="seg-btn ${m.mode === 'dilute' ? 'active' : ''}" data-mm="dilute" type="button">Dilute</button>
              <button class="seg-btn ${m.mode === 'blend' ? 'active' : ''}" data-mm="blend" type="button">Blend 2</button>
            </div>
            <div class="form-grid">
              ${A.fieldHtml('mm-v1', 'Initial Volume', A.fmtInput(bblToM3(m.volBbl)), volUnit())}
              ${A.fieldHtml('mm-mw1', 'Initial MW', A.fmtInput(mwDisp(m.mw1)), mwUnit())}
              ${m.mode === 'weight_up' ? `
                ${A.fieldHtml('mm-mw2', 'Target MW', A.fmtInput(mwDisp(m.mw2)), mwUnit())}
                <div class="field"><label for="mm-ag">Weighting Agent</label><select id="mm-ag"><option value="barite" ${m.agent === 'barite' ? 'selected' : ''}>Barite (4.20 SG)</option><option value="hematite" ${m.agent === 'hematite' ? 'selected' : ''}>Hematite (5.05 SG)</option></select></div>
              ` : m.mode === 'dilute' ? `
                ${A.fieldHtml('mm-mw2', 'Target MW', A.fmtInput(mwDisp(m.mw2)), mwUnit())}
                ${A.fieldHtml('mm-dil', 'Diluent MW', A.fmtInput(mwDisp(m.diluentMw)), mwUnit())}
              ` : `
                ${A.fieldHtml('mm-v2', 'Mud 2 Volume', A.fmtInput(bblToM3(m.vol2Bbl)), volUnit())}
                ${A.fieldHtml('mm-mwb', 'Mud 2 MW', A.fmtInput(mwDisp(m.mwBlend2)), mwUnit())}
              `}
            </div>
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
    A.bindNum('mm-v1', (x) => { m.volBbl = m3ToBbl(x); });
    A.bindNum('mm-mw1', (x) => { m.mw1 = mwFrom(x); });
    A.bindNum('mm-mw2', (x) => { m.mw2 = mwFrom(x); });
    A.bindNum('mm-dil', (x) => { m.diluentMw = mwFrom(x); });
    A.bindNum('mm-v2', (x) => { m.vol2Bbl = m3ToBbl(x); });
    A.bindNum('mm-mwb', (x) => { m.mwBlend2 = mwFrom(x); });
    document.getElementById('mm-ag')?.addEventListener('change', (e) => { m.agent = e.target.value; A.render(); });
  }

  /* ── Drilling 4: Directional Survey ────────────────────────────── */
  function renderDirectional(ws, A) {
    let resHtml = '';
    try {
      const pts = D.minimumCurvatureSurvey(dpState.dir);
      const last = pts[pts.length - 1];
      const maxDls = Math.max(...pts.map((p) => p.dlsDeg100ft));
      const chart = A.renderLineChart({
        series: [{ points: pts.map((p) => ({ x: A.toDisp.len(p.closureFt), y: A.toDisp.len(p.tvdFt) })), color: '#0b5d6b', width: 2.6 }],
        scatter: pts.map((p) => ({ x: A.toDisp.len(p.closureFt), y: A.toDisp.len(p.tvdFt), color: '#b2630e', title: `MD ${A.fmt(A.toDisp.len(p.mdFt), 0)} | TVD ${A.fmt(A.toDisp.len(p.tvdFt), 0)}` })),
        invertY: true,
        xLabel: `Horizontal Departure / Closure (${A.unitLabel.len()})`,
        yLabel: `TVD (${A.unitLabel.len()})`,
        xMin: 0, xMax: Math.max(100, A.toDisp.len(last.closureFt) * 1.15),
        yMin: 0, yMax: A.toDisp.len(last.tvdFt) * 1.08,
        xFormat: (v) => A.fmt(v, 0), yFormat: (v) => A.fmt(v, 0),
      });

      resHtml = `
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">Final TVD</div><div class="kpi-value">${A.fmt(A.toDisp.len(last.tvdFt), 1)}</div><div class="kpi-unit">${A.unitLabel.len()} (MD: ${A.fmt(A.toDisp.len(last.mdFt), 0)})</div></div>
          <div class="kpi-card"><div class="kpi-label">Total Departure</div><div class="kpi-value">${A.fmt(A.toDisp.len(last.closureFt), 1)}</div><div class="kpi-unit">${A.unitLabel.len()} @ ${last.closureAziDeg.toFixed(1)}°</div></div>
          <div class="kpi-card oil"><div class="kpi-label">Max Dogleg Severity</div><div class="kpi-value">${maxDls.toFixed(2)}</div><div class="kpi-unit">°/100 ft</div></div>
          <div class="kpi-card"><div class="kpi-label">N / E Offset</div><div class="kpi-value">${A.fmt(A.toDisp.len(last.northFt), 0)} / ${A.fmt(A.toDisp.len(last.eastFt), 0)}</div><div class="kpi-unit">${A.unitLabel.len()}</div></div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Wellbore Trajectory (Vertical Section)</h2><button class="btn btn-sm" id="btn-dir-csv" type="button">Export CSV</button></div>
          <div class="panel-body">
            <div class="chart-wrap">${chart}</div>
            <div class="data-table-wrap" style="margin-top:12px;">
              <table class="data-table">
                <thead><tr><th>MD</th><th>Inc (°)</th><th>Azi (°)</th><th>TVD</th><th>North</th><th>East</th><th>DLS (°/100ft)</th></tr></thead>
                <tbody>${pts.map((p) => `<tr><td>${A.fmt(A.toDisp.len(p.mdFt), 0)}</td><td>${p.incDeg.toFixed(1)}</td><td>${p.aziDeg.toFixed(1)}</td><td>${A.fmt(A.toDisp.len(p.tvdFt), 1)}</td><td>${A.fmt(A.toDisp.len(p.northFt), 1)}</td><td>${A.fmt(A.toDisp.len(p.eastFt), 1)}</td><td>${p.dlsDeg100ft.toFixed(2)}</td></tr>`).join('')}</tbody>
              </table>
            </div>
          </div>
        </div>
      `;
      ws._dirPts = pts;
    } catch (err) {
      resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Survey Stations</h2><button class="btn btn-sm btn-primary" id="btn-dir-add" type="button">+ Station</button></div>
          <div class="panel-body">
            <div class="data-table-wrap">
              <table class="data-table">
                <thead><tr><th>MD (${A.unitLabel.len()})</th><th>Inc (°)</th><th>Azi (°)</th><th></th></tr></thead>
                <tbody>
                  ${dpState.dir.map((s, i) => `
                    <tr>
                      <td><input type="number" step="any" data-dir="${i}" data-col="md" value="${A.fmtInput(A.toDisp.len(s.mdFt))}" /></td>
                      <td><input type="number" step="0.5" data-dir="${i}" data-col="inc" value="${s.incDeg}" /></td>
                      <td><input type="number" step="1" data-dir="${i}" data-col="azi" value="${s.aziDeg}" /></td>
                      <td>${dpState.dir.length > 2 ? `<button class="row-del" data-dir-del="${i}" type="button">×</button>` : ''}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div class="results-stack">${resHtml}</div>
      </div>
    `;
    ws.querySelectorAll('[data-dir]').forEach((inp) => inp.addEventListener('change', () => {
      const i = Number(inp.dataset.dir), col = inp.dataset.col, v = Number(inp.value);
      if (col === 'md') dpState.dir[i].mdFt = A.fromDisp.len(v);
      else if (col === 'inc') dpState.dir[i].incDeg = v;
      else if (col === 'azi') dpState.dir[i].aziDeg = v;
      A.render();
    }));
    ws.querySelectorAll('[data-dir-del]').forEach((b) => b.onclick = () => { dpState.dir.splice(Number(b.dataset.dirDel), 1); A.render(); });
    document.getElementById('btn-dir-add')?.addEventListener('click', () => {
      const l = dpState.dir[dpState.dir.length - 1];
      dpState.dir.push({ mdFt: l.mdFt + 1000, incDeg: Math.min(90, l.incDeg + 10), aziDeg: l.aziDeg });
      A.render();
    });
    document.getElementById('btn-dir-csv')?.addEventListener('click', () => {
      if (!ws._dirPts) return;
      A.downloadCsv('directional_survey.csv', [['MD', 'Inc_deg', 'Azi_deg', 'TVD', 'North', 'East', 'Closure', 'DLS_deg_100ft'], ...ws._dirPts.map((p) => [p.mdFt.toFixed(1), p.incDeg.toFixed(1), p.aziDeg.toFixed(1), p.tvdFt.toFixed(2), p.northFt.toFixed(2), p.eastFt.toFixed(2), p.closureFt.toFixed(2), p.dlsDeg100ft.toFixed(2)])]);
    });
  }

  /* ── Production 1: IPR & Nodal Analysis ────────────────────────── */
  function renderIpr(ws, A) {
    const x = dpState.ipr, isOil = x.fluid === 'oil';
    const rDisp = isOil ? A.toDisp.oilRate : A.toDisp.gasRate;
    const rInv = isOil ? A.fromDisp.oilRate : A.fromDisp.gasRate;
    const rUnit = isOil ? A.unitLabel.oilRate() : A.unitLabel.gasRate();
    let resHtml = '';
    try {
      const r = isOil
        ? P.calculateOilIpr({ pResPsia: x.pRes, pwfTargetPsia: x.pwfTarget, testRateStbD: x.testRate, testPwfPsia: x.testPwf, pBubblePsia: x.pb, whpPsia: x.useVlp ? x.whp : null, tvdFt: x.useVlp ? x.tvdFt : null, fluidGradPsiFt: x.grad, frictionCoeff: x.fric })
        : P.calculateGasIprFetkovich({ pResPsia: x.pRes, pwfTargetPsia: x.pwfTarget, testRateMscfD: x.testRate, testPwfPsia: x.testPwf, nExp: x.nExp });

      const series = [{ points: r.iprCurve.map((p) => ({ x: rDisp(p.rate), y: A.toDisp.press(p.pwfPsia) })), color: isOil ? '#b2630e' : '#1b7a54' }];
      if (r.vlpCurve) series.push({ points: r.vlpCurve.map((p) => ({ x: rDisp(p.rate), y: A.toDisp.press(p.pwfPsia) })), color: '#2563a6', dash: '5 3' });
      const marker = r.nodalRate !== null
        ? { x: rDisp(r.nodalRate), y: A.toDisp.press(r.nodalPwfPsia), color: '#0b5d6b', label: `Nodal ${A.fmt(rDisp(r.nodalRate), 0)}` }
        : { x: rDisp(r.operatingRate), y: A.toDisp.press(x.pwfTarget), color: '#0b5d6b', label: `q = ${A.fmt(rDisp(r.operatingRate), 0)}` };

      const chart = A.renderLineChart({
        series, marker,
        xLabel: `Rate (${rUnit})`, yLabel: `Bottomhole Pressure Pwf (${A.unitLabel.press()})`,
        xMin: 0, xMax: rDisp(r.aofRate) * 1.08, yMin: 0, yMax: A.toDisp.press(x.pRes) * 1.06,
        xFormat: (v) => A.fmt(v, 0), yFormat: (v) => A.fmt(v, 0),
      });

      resHtml = `
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">AOF (qmax)</div><div class="kpi-value">${A.fmt(rDisp(r.aofRate), 0)}</div><div class="kpi-unit">${rUnit} · ${r.model}</div></div>
          <div class="kpi-card ${isOil ? 'oil' : 'gas'}"><div class="kpi-label">Rate at Target Pwf</div><div class="kpi-value">${A.fmt(rDisp(r.operatingRate), 0)}</div><div class="kpi-unit">${rUnit}</div></div>
          ${r.nodalRate !== null ? `<div class="kpi-card"><div class="kpi-label">Nodal Operating Pt</div><div class="kpi-value">${A.fmt(rDisp(r.nodalRate), 0)}</div><div class="kpi-unit">${rUnit} @ ${A.fmt(A.toDisp.press(r.nodalPwfPsia), 0)} ${A.unitLabel.press()}</div></div>` : ''}
          ${r.productivityIndex !== null ? `<div class="kpi-card"><div class="kpi-label">Productivity Index (J)</div><div class="kpi-value">${A.toDisp.pi(r.productivityIndex).toFixed(3)}</div><div class="kpi-unit">${A.unitLabel.pi()}</div></div>` : ''}
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">${r.vlpCurve ? 'IPR & VLP Nodal Analysis' : 'Inflow Performance Relationship (IPR)'}</h2></div>
          <div class="panel-body">
            <div class="chart-wrap">${chart}</div>
            <div class="chart-legend">
              <span class="legend-item"><span class="legend-swatch" style="background:${isOil ? '#b2630e' : '#1b7a54'};"></span>IPR Curve</span>
              ${r.vlpCurve ? `<span class="legend-item"><span class="legend-swatch" style="background:#2563a6;"></span>VLP Tubing Intake</span>` : ''}
            </div>
          </div>
        </div>
      `;
    } catch (err) {
      resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">IPR &amp; Test Inputs</h2></div>
          <div class="panel-body">
            <div class="seg-control">
              <button class="seg-btn ${isOil ? 'active' : ''}" data-ipr-f="oil" type="button">Oil (Vogel / Composite)</button>
              <button class="seg-btn ${!isOil ? 'active' : ''}" data-ipr-f="gas" type="button">Gas (Fetkovich)</button>
            </div>
            <div class="form-grid">
              ${A.fieldHtml('ipr-pr', 'Reservoir P̄', A.fmtInput(A.toDisp.press(x.pRes)), A.unitLabel.press())}
              ${A.fieldHtml('ipr-pwf', 'Target Pwf', A.fmtInput(A.toDisp.press(x.pwfTarget)), A.unitLabel.press())}
              ${A.fieldHtml('ipr-qt', 'Test Rate', A.fmtInput(rDisp(x.testRate)), rUnit)}
              ${A.fieldHtml('ipr-pt', 'Test Pwf', A.fmtInput(A.toDisp.press(x.testPwf)), A.unitLabel.press())}
              ${isOil ? `
                ${A.fieldHtml('ipr-pb', 'Bubble Point Pb', A.fmtInput(A.toDisp.press(x.pb)), A.unitLabel.press())}
                <div class="field"><label for="ipr-vlp">Nodal VLP</label><select id="ipr-vlp"><option value="1" ${x.useVlp ? 'selected' : ''}>Show VLP</option><option value="0" ${!x.useVlp ? 'selected' : ''}>IPR Only</option></select></div>
                ${x.useVlp ? `${A.fieldHtml('ipr-whp', 'WHP', A.fmtInput(A.toDisp.press(x.whp)), A.unitLabel.press())}${A.fieldHtml('ipr-tvd', 'TVD', A.fmtInput(A.toDisp.len(x.tvdFt)), A.unitLabel.len())}` : ''}
              ` : `<div class="field full">${A.fieldHtml('ipr-n', 'Backpressure Exp. (n)', x.nExp, '0.5–1.0')}</div>`}
            </div>
          </div>
        </div>
        <div class="results-stack">${resHtml}</div>
      </div>
    `;
    ws.querySelectorAll('[data-ipr-f]').forEach((b) => b.onclick = () => {
      if (b.dataset.iprF !== x.fluid) { x.fluid = b.dataset.iprF; x.testRate = isOil ? 8000 : 650; A.render(); }
    });
    A.bindNum('ipr-pr', (v) => { x.pRes = A.fromDisp.press(v); });
    A.bindNum('ipr-pwf', (v) => { x.pwfTarget = A.fromDisp.press(v); });
    A.bindNum('ipr-qt', (v) => { x.testRate = rInv(v); });
    A.bindNum('ipr-pt', (v) => { x.testPwf = A.fromDisp.press(v); });
    A.bindNum('ipr-pb', (v) => { x.pb = A.fromDisp.press(v); });
    A.bindNum('ipr-whp', (v) => { x.whp = A.fromDisp.press(v); });
    A.bindNum('ipr-tvd', (v) => { x.tvdFt = A.fromDisp.len(v); });
    A.bindNum('ipr-n', (v) => { x.nExp = v; });
    document.getElementById('ipr-vlp')?.addEventListener('change', (e) => { x.useVlp = e.target.value === '1'; A.render(); });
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
          <div class="kpi-card"><div class="kpi-label">Choke Size</div><div class="kpi-value">${r.choke64ths.toFixed(1)} / 64"</div><div class="kpi-unit">${r.chokeMm.toFixed(2)} mm (${r.chokeIn.toFixed(3)} in)</div></div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Rate vs. Choke Size — ${r.correlation}</h2></div>
          <div class="panel-body">
            <div class="chart-wrap">${chart}</div>
            <div class="data-table-wrap" style="margin-top:12px;">
              <table class="data-table">
                <thead><tr><th>Correlation</th><th>Rate (${A.unitLabel.oilRate()})</th><th>WHP (${A.unitLabel.press()})</th><th>Size (1/64")</th></tr></thead>
                <tbody>${r.comparison.map((row) => `<tr><td>${row.label}</td><td>${A.fmt(A.toDisp.oilRate(row.rateStbD), 1)}</td><td>${A.fmt(A.toDisp.press(row.whpPsia), 1)}</td><td>${row.choke64ths.toFixed(1)}</td></tr>`).join('')}</tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    } catch (err) {
      resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Critical Choke Parameters</h2></div>
          <div class="panel-body">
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
          </div>
        </div>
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
          { points: r.traverse.map((p) => ({ x: A.toDisp.press(p.flowingPsi), y: A.toDisp.len(p.tvdFt) })), color: '#0b5d6b' },
          { points: r.traverse.map((p) => ({ x: A.toDisp.press(p.staticPsi), y: A.toDisp.len(p.tvdFt) })), color: '#6b7280', dash: '5 3' },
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
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Tubing Pressure Traverse</h2></div>
          <div class="panel-body">
            <div class="chart-wrap">${chart}</div>
            <div class="specs-grid" style="margin-top:12px;">
              <div class="spec-row"><span class="spec-key">Liquid Rate</span><span class="spec-val">${A.fmt(A.toDisp.oilRate(r.liquidRateStbD), 1)} ${A.unitLabel.oilRate()}</span></div>
              <div class="spec-row"><span class="spec-key">Mixture SG</span><span class="spec-val">${r.mixtureSg.toFixed(3)}</span></div>
              <div class="spec-row"><span class="spec-key">Flowing Gradient</span><span class="spec-val">${A.toDisp.grad(r.flowingGradPsiFt).toFixed(4)} ${A.unitLabel.grad()}</span></div>
              <div class="spec-row"><span class="spec-key">Tubing Velocity</span><span class="spec-val">${(A.isSI() ? r.liquidVelocityFps * 0.3048 : r.liquidVelocityFps).toFixed(2)} ${A.isSI() ? 'm/s' : 'ft/s'}</span></div>
            </div>
          </div>
        </div>
      `;
    } catch (err) {
      resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Rates &amp; Tubing Inputs</h2></div>
          <div class="panel-body">
            <div class="form-grid">
              ${A.fieldHtml('tb-qo', 'Oil Rate', A.fmtInput(A.toDisp.oilRate(t.oilRate)), A.unitLabel.oilRate())}
              ${A.fieldHtml('tb-qw', 'Water Rate', A.fmtInput(A.toDisp.oilRate(t.waterRate)), A.unitLabel.oilRate())}
              ${A.fieldHtml('tb-qg', 'Gas Rate', A.fmtInput(A.toDisp.gasRate(t.gasRate)), A.unitLabel.gasRate())}
              ${A.fieldHtml('tb-api', 'Oil API', t.api, '°API')}
              ${A.fieldHtml('tb-wsg', 'Water SG', t.waterSg, 'g/cc')}
              ${A.fieldHtml('tb-whp', 'WHP', A.fmtInput(A.toDisp.press(t.whp)), A.unitLabel.press())}
              ${A.fieldHtml('tb-tvd', 'Tubing TVD', A.fmtInput(A.toDisp.len(t.tvdFt)), A.unitLabel.len())}
              ${A.fieldHtml('tb-id', 'Tubing ID', A.fmtInput(inToMm(t.tubingId)), idUnit())}
            </div>
          </div>
        </div>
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
    A.bindNum('tb-id', (v) => { t.tubingId = mmToIn(v); });
  }

  /* ── Production 4: Two-Phase Separator Sizing (API 12J) ────────── */
  function renderSeparator(ws, A) {
    const s = dpState.sep;
    let resHtml = '';
    try {
      const r = P.sizeTwoPhaseSeparator({
        orientation: s.orientation, gasRateMmscfD: s.gasMmscf, oilRateStbD: s.oilStb,
        pressurePsia: s.pPsia, temperatureF: s.tF, gasGravity: s.gasSg, zFactor: s.z,
        oilApi: s.api, retentionMin: s.retMin, slendernessRatio: s.sr, kFactorFps: s.kFps > 0 ? s.kFps : null,
      });
      resHtml = `
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">Recommended Diameter</div><div class="kpi-value">${A.fmt(inToMm(r.recommendedDiameterIn), 0)}</div><div class="kpi-unit">${idUnit()} (min: ${A.fmt(inToMm(r.minDiameterIn), 1)})</div></div>
          <div class="kpi-card oil"><div class="kpi-label">${s.orientation === 'horizontal' ? 'Seam-to-Seam Length' : 'Vessel Height'}</div><div class="kpi-value">${A.fmt(A.toDisp.len(r.recommendedLengthFt), 1)}</div><div class="kpi-unit">${A.unitLabel.len()} (min: ${A.fmt(A.toDisp.len(r.minLengthFt), 1)})</div></div>
          <div class="kpi-card"><div class="kpi-label">Max Gas Velocity</div><div class="kpi-value">${(A.isSI() ? r.vMaxFps * 0.3048 : r.vMaxFps).toFixed(2)}</div><div class="kpi-unit">${A.isSI() ? 'm/s' : 'ft/s'} (K = ${r.kFactorFps})</div></div>
          <div class="kpi-card"><div class="kpi-label">Slenderness (L/D)</div><div class="kpi-value">${r.slendernessRatio.toFixed(2)}</div><div class="kpi-unit">target 3–4 (horiz.)</div></div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">API 12J Design Summary (${s.orientation === 'horizontal' ? 'Horizontal' : 'Vertical'})</h2></div>
          <div class="panel-body">
            <div class="specs-grid">
              <div class="spec-row"><span class="spec-key">Gas Density (ρg)</span><span class="spec-val">${A.fmt(A.toDisp.density(r.rhoGLbFt3), 2)} ${A.unitLabel.density()}</span></div>
              <div class="spec-row"><span class="spec-key">Liquid Density (ρL)</span><span class="spec-val">${A.fmt(A.toDisp.density(r.rhoLLbFt3), 2)} ${A.unitLabel.density()}</span></div>
              <div class="spec-row"><span class="spec-key">Actual Gas Flow</span><span class="spec-val">${r.qGAcfs.toFixed(2)} ft³/s</span></div>
              <div class="spec-row"><span class="spec-key">Liquid Retention Vol.</span><span class="spec-val">${A.fmt(r.liqRetentionFt3, 1)} ft³</span></div>
            </div>
          </div>
        </div>
        <div class="formula-strip"><div class="formula-eq">Souders-Brown: v_max = K · √[(ρL − ρg) / ρg] &nbsp;·&nbsp; Horizontal assumed 50% liquid-full</div><div class="formula-ref">Mirrored by petrocalc/production/separator.py</div></div>
      `;
    } catch (err) {
      resHtml = `<div class="notice error">${A.escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Separator Conditions</h2></div>
          <div class="panel-body">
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
          </div>
        </div>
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
        else if (tool === 'directional') renderDirectional(ws, A);
      } else if (disc === 'production') {
        if (tool === 'ipr') renderIpr(ws, A);
        else if (tool === 'choke') renderChoke(ws, A);
        else if (tool === 'tubing') renderTubing(ws, A);
        else if (tool === 'separator') renderSeparator(ws, A);
      }
    },
  };
})();
