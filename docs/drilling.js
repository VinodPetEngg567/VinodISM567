/* Exact JS counterpart of petrocalc/drilling/*.py */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PetroDrilling = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const WEIGHTING_AGENTS = {
    barite: { sg: 4.20, ppg: 35.0, factor100bbl: 1470.0, label: 'Barite (SG 4.20)' },
    hematite: { sg: 5.05, ppg: 42.1, factor100bbl: 1768.0, label: 'Hematite (SG 5.05)' },
  };

  function calculateHydraulics({
    mudWeightPpg, tvdFt, mdFt = null, holeIdIn = 8.5, pipeOdIn = 5.0,
    flowRateGpm = 400, pvCp = 20, ypLb100ft2 = 15, poreGradPpg = 9.0, fracGradPpg = 14.5, profilePoints = 12,
  }) {
    if (mudWeightPpg <= 0 || tvdFt <= 0) throw new Error('Mud weight and TVD must be > 0.');
    const effMd = mdFt === null || mdFt === undefined ? tvdFt : mdFt;
    if (effMd < tvdFt) throw new Error('Measured depth (MD) must be >= TVD.');
    if (holeIdIn <= pipeOdIn || pipeOdIn <= 0) throw new Error('Require hole ID > pipe OD > 0.');
    if (flowRateGpm < 0 || pvCp < 0 || ypLb100ft2 < 0) throw new Error('Flow rate, PV, and YP must be >= 0.');

    const gradPsiFt = 0.052 * mudWeightPpg;
    const hydrostaticPsi = gradPsiFt * tvdFt;
    const avFpm = (24.51 * flowRateGpm) / (holeIdIn ** 2 - pipeOdIn ** 2);
    const avFps = avFpm / 60.0;
    const clearance = holeIdIn - pipeOdIn;
    const aplPsi = ((pvCp * avFps) / (1000.0 * clearance ** 2) + ypLb100ft2 / (200.0 * clearance)) * effMd;
    const ecdPpg = mudWeightPpg + aplPsi / (0.052 * tvdFt);
    const bhpCirculatingPsi = hydrostaticPsi + aplPsi;
    const porePressurePsi = 0.052 * poreGradPpg * tvdFt;
    const fracturePressurePsi = 0.052 * fracGradPpg * tvdFt;

    const warnings = [];
    if (ecdPpg > fracGradPpg) warnings.push(`ECD (${ecdPpg.toFixed(2)} ppg) exceeds Fracture Gradient (${fracGradPpg.toFixed(2)} ppg) — lost circulation risk!`);
    if (mudWeightPpg < poreGradPpg) warnings.push(`Static MW (${mudWeightPpg.toFixed(2)} ppg) is below Pore Pressure (${poreGradPpg.toFixed(2)} ppg) — underbalanced!`);
    if (avFpm < 100 && flowRateGpm > 0) warnings.push(`Low annular velocity (${avFpm.toFixed(0)} ft/min) — cuttings transport may be inefficient.`);

    const profile = [];
    for (let i = 0; i <= profilePoints; i++) {
      const f = i / Math.max(1, profilePoints);
      const d = tvdFt * f;
      profile.push({ tvdFt: d, hydrostaticPsi: gradPsiFt * d, circulatingPsi: bhpCirculatingPsi * f, porePsi: porePressurePsi * f, fracPsi: fracturePressurePsi * f });
    }

    return {
      hydrostaticPsi, hydrostaticGradPsiFt: gradPsiFt, annularVelocityFpm: avFpm, annularVelocityFps: avFps,
      aplPsi, ecdPpg, bhpCirculatingPsi, porePressurePsi, fracturePressurePsi,
      overbalanceStaticPsi: hydrostaticPsi - porePressurePsi,
      overbalanceCircPsi: bhpCirculatingPsi - porePressurePsi,
      fracMarginPpg: fracGradPpg - ecdPpg, profile, warning: warnings.length ? warnings.join(' ') : null,
    };
  }

  function calculateKillSheet({
    currentMwPpg, tvdFt, mdFt, shoeTvdFt, sidppPsi, sicpPsi, lotEmwPpg, scrPsi,
    pumpOutputBblStk = 0.117, dsCapacityBblFt = 0.01776, annCapacityBblFt = 0.0459, steps = 10,
  }) {
    if (currentMwPpg <= 0 || tvdFt <= 0 || shoeTvdFt <= 0 || lotEmwPpg <= 0 || pumpOutputBblStk <= 0 || dsCapacityBblFt <= 0 || annCapacityBblFt <= 0) {
      throw new Error('All geometry, density, and pump parameters must be > 0.');
    }
    if (mdFt < tvdFt) throw new Error('MD must be >= TVD.');
    if (sidppPsi < 0 || sicpPsi < 0 || scrPsi < 0) throw new Error('SIDPP, SICP, and SCR must be >= 0.');

    const porePressurePsi = 0.052 * currentMwPpg * tvdFt + sidppPsi;
    const killMudWeightPpg = currentMwPpg + sidppPsi / (0.052 * tvdFt);
    const killMudWeightCeilPpg = Math.ceil(killMudWeightPpg * 10) / 10;
    const maaspPsi = Math.max(0, 0.052 * (lotEmwPpg - currentMwPpg) * shoeTvdFt);
    const icpPsi = scrPsi + sidppPsi;
    const fcpPsi = scrPsi * (killMudWeightPpg / currentMwPpg);
    const strokesToBit = (dsCapacityBblFt * mdFt) / pumpOutputBblStk;
    const annularStrokes = (annCapacityBblFt * mdFt) / pumpOutputBblStk;
    const totalStrokes = strokesToBit + annularStrokes;
    const dpDropPer100Stk = ((icpPsi - fcpPsi) / Math.max(1, strokesToBit)) * 100;

    const stepDown = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / Math.max(1, steps);
      stepDown.push({ strokes: strokesToBit * f, drillpipePsi: icpPsi - (icpPsi - fcpPsi) * f });
    }

    const warnings = [];
    if (sicpPsi > maaspPsi) warnings.push(`SICP (${sicpPsi.toFixed(0)} psi) exceeds MAASP (${maaspPsi.toFixed(0)} psi) — risk of shoe breakdown!`);
    if (killMudWeightPpg > lotEmwPpg) warnings.push(`Required KMW (${killMudWeightPpg.toFixed(2)} ppg) exceeds shoe LOT EMW (${lotEmwPpg.toFixed(2)} ppg).`);

    return {
      porePressurePsi, killMudWeightPpg, killMudWeightCeilPpg, maaspPsi, icpPsi, fcpPsi,
      dpDropPer100Stk, strokesToBit, annularStrokes, totalStrokes, stepDown,
      warning: warnings.length ? warnings.join(' ') : null,
    };
  }

  function weightUpMud(initialVolBbl, initialMwPpg, targetMwPpg, agent = 'barite') {
    if (initialVolBbl <= 0 || initialMwPpg <= 0) throw new Error('Initial volume and mud weight must be > 0.');
    if (targetMwPpg <= initialMwPpg) throw new Error('Target mud weight must exceed initial mud weight.');
    const spec = WEIGHTING_AGENTS[agent];
    if (!spec) throw new Error(`Unsupported weighting agent: ${agent}`);
    if (targetMwPpg >= spec.ppg) throw new Error(`Target MW must be < ${spec.ppg} ppg for ${agent}.`);

    const sacksPer100bbl = (spec.factor100bbl * (targetMwPpg - initialMwPpg)) / (spec.ppg - targetMwPpg);
    const totalSacks100lb = sacksPer100bbl * (initialVolBbl / 100.0);
    const volumeIncreaseBbl = initialVolBbl * (targetMwPpg - initialMwPpg) / (spec.ppg - targetMwPpg);
    return { agent: spec.label, sacksPer100bbl, totalSacks100lb, totalMassLb: totalSacks100lb * 100, volumeIncreaseBbl, finalVolBbl: initialVolBbl + volumeIncreaseBbl };
  }

  function diluteMud(initialVolBbl, initialMwPpg, targetMwPpg, diluentMwPpg = 8.33) {
    if (initialVolBbl <= 0 || diluentMwPpg <= 0) throw new Error('Volume and diluent MW must be > 0.');
    if (!(diluentMwPpg < targetMwPpg && targetMwPpg < initialMwPpg)) throw new Error('Require diluent MW < target MW < initial MW.');
    const addedVolBbl = initialVolBbl * (initialMwPpg - targetMwPpg) / (targetMwPpg - diluentMwPpg);
    return { addedVolBbl, finalVolBbl: initialVolBbl + addedVolBbl, dilutionRatio: addedVolBbl / initialVolBbl };
  }

  function blendTwoMuds(vol1Bbl, mw1Ppg, vol2Bbl, mw2Ppg) {
    if (vol1Bbl < 0 || vol2Bbl < 0 || vol1Bbl + vol2Bbl <= 0) throw new Error('Mud volumes must be >= 0 with positive total.');
    const finalVolBbl = vol1Bbl + vol2Bbl;
    return { finalVolBbl, blendedMwPpg: (vol1Bbl * mw1Ppg + vol2Bbl * mw2Ppg) / finalVolBbl };
  }

  function minimumCurvatureSurvey(stations) {
    if (!Array.isArray(stations) || stations.length < 2) throw new Error('At least 2 survey stations are required.');
    const ordered = [...stations].sort((a, b) => Number(a.mdFt) - Number(b.mdFt));
    const rad = (deg) => (deg * Math.PI) / 180;
    const deg = (r) => (r * 180) / Math.PI;
    let tvd = ordered[0].tvdFt !== undefined ? Number(ordered[0].tvdFt) : Number(ordered[0].mdFt);
    let north = 0, east = 0;
    const out = [{ mdFt: Number(ordered[0].mdFt), incDeg: Number(ordered[0].incDeg), aziDeg: Number(ordered[0].aziDeg), tvdFt: tvd, northFt: 0, eastFt: 0, closureFt: 0, closureAziDeg: 0, dlsDeg100ft: 0 }];

    for (let i = 1; i < ordered.length; i++) {
      const s1 = ordered[i - 1], s2 = ordered[i];
      const dMd = Number(s2.mdFt) - Number(s1.mdFt);
      if (dMd <= 0) throw new Error('Survey MD values must be strictly increasing.');
      const i1 = rad(Number(s1.incDeg)), i2 = rad(Number(s2.incDeg));
      const a1 = rad(Number(s1.aziDeg)), a2 = rad(Number(s2.aziDeg));
      const cosDl = Math.max(-1, Math.min(1, Math.cos(i2 - i1) - Math.sin(i1) * Math.sin(i2) * (1 - Math.cos(a2 - a1))));
      const dl = Math.acos(cosDl);
      const rf = dl < 1e-6 ? 1.0 : (2.0 / dl) * Math.tan(dl / 2.0);
      tvd += 0.5 * dMd * (Math.cos(i1) + Math.cos(i2)) * rf;
      north += 0.5 * dMd * (Math.sin(i1) * Math.cos(a1) + Math.sin(i2) * Math.cos(a2)) * rf;
      east += 0.5 * dMd * (Math.sin(i1) * Math.sin(a1) + Math.sin(i2) * Math.sin(a2)) * rf;
      const closureFt = Math.hypot(north, east);
      const closureAziDeg = (deg(Math.atan2(east, north)) + 360) % 360;
      const dlsDeg100ft = deg(dl) * (100.0 / dMd);
      out.push({ mdFt: Number(s2.mdFt), incDeg: Number(s2.incDeg), aziDeg: Number(s2.aziDeg), tvdFt: tvd, northFt: north, eastFt: east, closureFt, closureAziDeg, dlsDeg100ft });
    }
    return out;
  }

  return { WEIGHTING_AGENTS, calculateHydraulics, calculateKillSheet, weightUpMud, diluteMud, blendTwoMuds, minimumCurvatureSurvey };
});
