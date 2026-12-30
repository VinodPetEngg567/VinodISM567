/* Exact JS counterpart of petrocalc/drilling/*.py */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PetroDrilling = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CUFT_PER_BBL = 5.614583333333333;
  const LB_PER_BBL_WATER = 42.0 * 8.3454;

  const WEIGHTING_AGENTS = {
    barite: { sg: 4.20, ppg: 35.0, factor100bbl: 1470.0, sackLb: 100.0, label: 'Barite (SG 4.20)' },
    hematite: { sg: 5.05, ppg: 42.1, factor100bbl: 1768.0, sackLb: 100.0, label: 'Hematite (SG 5.05)' },
    caco3: { sg: 2.70, ppg: 22.5, factor100bbl: 945.0, sackLb: 50.0, label: 'Calcium Carbonate (SG 2.70)' },
  };

  const MUD_ADDITIVES = {
    fresh_water: { label: 'Fresh Water', kind: 'water', sg: 1.00, ppg: 8.34, unit: 'bbl' },
    kcl_brine: { label: 'KCl Brine (10%)', kind: 'water', sg: 1.06, ppg: 8.85, unit: 'bbl' },
    cacl2_brine: { label: 'CaCl₂ Brine (20%)', kind: 'water', sg: 1.18, ppg: 9.85, unit: 'bbl' },
    diesel: { label: 'Diesel / Base Oil', kind: 'oil', sg: 0.84, ppg: 7.01, unit: 'bbl' },
    barite: { label: 'Barite (API)', kind: 'weighting', sg: 4.20, ppg: 35.05, unit: 'lb', sackLb: 100.0 },
    hematite: { label: 'Hematite', kind: 'weighting', sg: 5.05, ppg: 42.14, unit: 'lb', sackLb: 100.0 },
    caco3: { label: 'CaCO₃ (Bridging)', kind: 'solid', sg: 2.70, ppg: 22.53, unit: 'lb', sackLb: 50.0 },
    bentonite: { label: 'Bentonite (Gel)', kind: 'solid', sg: 2.60, ppg: 21.70, unit: 'lb', sackLb: 100.0 },
    nacl: { label: 'Salt (NaCl)', kind: 'solid', sg: 2.16, ppg: 18.03, unit: 'lb', sackLb: 50.0 },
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
    const totalMassLb = totalSacks100lb * 100.0;
    const volumeIncreaseBbl = initialVolBbl * (targetMwPpg - initialMwPpg) / (spec.ppg - targetMwPpg);
    return { agent: spec.label, sacksPer100bbl, totalSacks100lb, actualSacks: totalMassLb / spec.sackLb, sackLb: spec.sackLb, totalMassLb, volumeIncreaseBbl, finalVolBbl: initialVolBbl + volumeIncreaseBbl };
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

  function formulateMudRecipe(components) {
    if (!Array.isArray(components) || !components.length) throw new Error('Add at least one base fluid or additive component.');
    let totalVolBbl = 0, totalMassLb = 0;
    const volByKind = { water: 0, oil: 0, weighting: 0, solid: 0 };
    const breakdown = [];

    for (const row of components) {
      const key = String(row.additive);
      const amount = Number(row.amount);
      const spec = MUD_ADDITIVES[key];
      if (!spec) throw new Error(`Unknown additive: ${key}`);
      if (!Number.isFinite(amount) || amount < 0) throw new Error(`Amount must be >= 0 for ${key}.`);
      if (amount === 0) continue;

      let volBbl, massLb, sacks = 0;
      if (spec.unit === 'bbl') {
        volBbl = amount;
        massLb = amount * 42.0 * spec.ppg;
      } else {
        massLb = amount;
        volBbl = massLb / (spec.sg * LB_PER_BBL_WATER);
        sacks = massLb / (spec.sackLb || 100.0);
      }
      totalVolBbl += volBbl;
      totalMassLb += massLb;
      volByKind[spec.kind] += volBbl;
      breakdown.push({ key, label: spec.label, kind: spec.kind, sg: spec.sg, amount, unit: spec.unit, volBbl, massLb, sacks });
    }

    if (totalVolBbl <= 0) throw new Error('Total formulation volume must be > 0.');
    const finalMwPpg = totalMassLb / (totalVolBbl * 42.0);
    const finalSg = finalMwPpg / 8.3454;
    const liqVol = volByKind.water + volByKind.oil;
    const solVol = volByKind.weighting + volByKind.solid;
    const oilPctLiq = liqVol > 0 ? (volByKind.oil / liqVol) * 100 : 0;
    const waterPctLiq = liqVol > 0 ? (volByKind.water / liqVol) * 100 : 0;

    breakdown.forEach((b) => {
      b.volPct = (b.volBbl / totalVolBbl) * 100;
      b.massPct = (b.massLb / totalMassLb) * 100;
    });

    return {
      finalVolBbl: totalVolBbl, totalMassLb, finalMwPpg, finalSg,
      waterVolPct: (volByKind.water / totalVolBbl) * 100,
      oilVolPct: (volByKind.oil / totalVolBbl) * 100,
      weightingVolPct: (volByKind.weighting / totalVolBbl) * 100,
      otherSolidVolPct: (volByKind.solid / totalVolBbl) * 100,
      totalSolidsVolPct: (solVol / totalVolBbl) * 100,
      totalLiquidVolPct: (liqVol / totalVolBbl) * 100,
      owrLabel: volByKind.oil > 0 ? `${Math.round(oilPctLiq)}/${Math.round(waterPctLiq)}` : '0/100 (WBM)',
      breakdown,
    };
  }

  function annularIntervalBbl(topMd, botMd, prevShoeMd, capCased, capOh, excessFrac) {
    if (botMd <= topMd) return { casedFt: 0, ohFt: 0, volBbl: 0 };
    const casedBot = Math.min(botMd, Math.max(topMd, prevShoeMd));
    const casedFt = Math.max(0, casedBot - topMd);
    const ohTop = Math.max(topMd, prevShoeMd);
    const ohFt = Math.max(0, botMd - ohTop);
    return { casedFt, ohFt, volBbl: casedFt * capCased + ohFt * capOh * (1 + excessFrac) };
  }

  function calculateCementJob({
    mdFt, tvdFt, prevShoeMdFt, tocMdFt, tailLengthFt, shoeTrackFt,
    holeIdIn, prevCsgIdIn, csgOdIn, csgIdIn,
    excessPct = 25, leadYieldFt3Sk = 1.55, leadDensityPpg = 13.5, leadWaterGalSk = 7.5,
    tailYieldFt3Sk = 1.15, tailDensityPpg = 15.8, tailWaterGalSk = 5.0,
    dispFluidPpg = 10.0, pumpRateBpm = 5.0, pumpOutputBblStk = 0.117,
  }) {
    if (mdFt <= 0 || tvdFt <= 0 || tvdFt > mdFt * 1.001) throw new Error('Require 0 < TVD <= MD.');
    if (holeIdIn <= csgOdIn || prevCsgIdIn <= csgOdIn || csgOdIn <= csgIdIn || csgIdIn <= 0) {
      throw new Error('Require hole ID > casing OD, previous casing ID > casing OD, and casing OD > ID > 0.');
    }
    if (tocMdFt < 0 || tocMdFt >= mdFt) throw new Error('Require 0 <= TOC < MD.');
    if (tailLengthFt < 0 || shoeTrackFt < 0 || shoeTrackFt >= mdFt) throw new Error('Invalid tail length or shoe track length.');
    if (leadYieldFt3Sk <= 0 || tailYieldFt3Sk <= 0 || pumpRateBpm <= 0 || pumpOutputBblStk <= 0) {
      throw new Error('Slurry yields, pump rate, and pump output must be > 0.');
    }

    const capOh = (holeIdIn ** 2 - csgOdIn ** 2) / 1029.4;
    const capCased = (prevCsgIdIn ** 2 - csgOdIn ** 2) / 1029.4;
    const capCsg = (csgIdIn ** 2) / 1029.4;
    const excessFrac = Math.max(0, excessPct) / 100.0;

    const tailTopMdFt = Math.max(tocMdFt, mdFt - tailLengthFt);
    const leadSeg = annularIntervalBbl(tocMdFt, tailTopMdFt, prevShoeMdFt, capCased, capOh, excessFrac);
    const tailSeg = annularIntervalBbl(tailTopMdFt, mdFt, prevShoeMdFt, capCased, capOh, excessFrac);

    const shoeTrackBbl = shoeTrackFt * capCsg;
    const leadVolBbl = leadSeg.volBbl;
    const tailVolBbl = tailSeg.volBbl + shoeTrackBbl;
    const leadFt3 = leadVolBbl * CUFT_PER_BBL;
    const tailFt3 = tailVolBbl * CUFT_PER_BBL;
    const leadSacks = leadFt3 / leadYieldFt3Sk;
    const tailSacks = tailFt3 / tailYieldFt3Sk;
    const totalSacks = leadSacks + tailSacks;
    const leadWaterBbl = (leadSacks * leadWaterGalSk) / 42.0;
    const tailWaterBbl = (tailSacks * tailWaterGalSk) / 42.0;
    const totalWaterBbl = leadWaterBbl + tailWaterBbl;

    const dispVolBbl = Math.max(0, mdFt - shoeTrackFt) * capCsg;
    const dispStrokes = dispVolBbl / pumpOutputBblStk;
    const totalSlurryBbl = leadVolBbl + tailVolBbl;
    const totalPumpTimeMin = (totalSlurryBbl + dispVolBbl) / pumpRateBpm;

    const vf = tvdFt / mdFt;
    const leadLenFt = Math.max(0, tailTopMdFt - tocMdFt);
    const tailLenFt = Math.max(0, mdFt - tailTopMdFt);
    const pAnnTdPsi = 0.052 * vf * (tocMdFt * dispFluidPpg + leadLenFt * leadDensityPpg + tailLenFt * tailDensityPpg);
    const pCsgTdPsi = 0.052 * vf * ((mdFt - shoeTrackFt) * dispFluidPpg + shoeTrackFt * tailDensityPpg);

    return {
      capOhBblFt: capOh, capCasedBblFt: capCased, capCsgBblFt: capCsg, tailTopMdFt,
      leadVolBbl, leadFt3, leadSacks, leadWaterBbl,
      tailVolBbl, tailFt3, tailSacks, tailWaterBbl,
      shoeTrackBbl, totalSlurryBbl, totalSacks, totalWaterBbl,
      dispVolBbl, dispStrokes, totalPumpTimeMin,
      pAnnTdPsi, pCsgTdPsi, liftPressurePsi: Math.max(0, pAnnTdPsi - pCsgTdPsi),
    };
  }

  const SURVEY_METHODS = {
    minimum_curvature: 'Minimum Curvature (API)',
    average_angle: 'Average Angle',
    radius_of_curvature: 'Radius of Curvature',
    tangential: 'Tangential',
  };

  function shortestDeltaRad(a1, a2) {
    const twoPi = 2.0 * Math.PI;
    return (((a2 - a1 + Math.PI) % twoPi) + twoPi) % twoPi - Math.PI;
  }

  function computeSurveyMethod(stations, method = 'minimum_curvature') {
    if (!Array.isArray(stations) || stations.length < 2) throw new Error('At least 2 survey stations are required.');
    if (!SURVEY_METHODS[method]) throw new Error(`Unknown directional survey method: ${method}`);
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

      let dTvd, dN, dE;
      if (method === 'tangential') {
        dTvd = dMd * Math.cos(i2);
        dN = dMd * Math.sin(i2) * Math.cos(a2);
        dE = dMd * Math.sin(i2) * Math.sin(a2);
      } else if (method === 'average_angle') {
        const iAvg = 0.5 * (i1 + i2);
        const da = shortestDeltaRad(a1, a2);
        const aAvg = a1 + 0.5 * da;
        dTvd = dMd * Math.cos(iAvg);
        dN = dMd * Math.sin(iAvg) * Math.cos(aAvg);
        dE = dMd * Math.sin(iAvg) * Math.sin(aAvg);
      } else if (method === 'radius_of_curvature') {
        const di = i2 - i1;
        const da = shortestDeltaRad(a1, a2);
        const a2Unwrap = a1 + da;
        let horizFactor;
        if (Math.abs(di) < 1e-7) {
          dTvd = dMd * Math.cos(i1);
          horizFactor = Math.sin(i1);
        } else {
          dTvd = dMd * (Math.sin(i2) - Math.sin(i1)) / di;
          horizFactor = (Math.cos(i1) - Math.cos(i2)) / di;
        }
        let nFactor, eFactor;
        if (Math.abs(da) < 1e-7) {
          nFactor = Math.cos(a1);
          eFactor = Math.sin(a1);
        } else {
          nFactor = (Math.sin(a2Unwrap) - Math.sin(a1)) / da;
          eFactor = (Math.cos(a1) - Math.cos(a2Unwrap)) / da;
        }
        dN = dMd * horizFactor * nFactor;
        dE = dMd * horizFactor * eFactor;
      } else {
        const rf = dl < 1e-6 ? 1.0 : (2.0 / dl) * Math.tan(dl / 2.0);
        dTvd = 0.5 * dMd * (Math.cos(i1) + Math.cos(i2)) * rf;
        dN = 0.5 * dMd * (Math.sin(i1) * Math.cos(a1) + Math.sin(i2) * Math.cos(a2)) * rf;
        dE = 0.5 * dMd * (Math.sin(i1) * Math.sin(a1) + Math.sin(i2) * Math.sin(a2)) * rf;
      }

      tvd += dTvd;
      north += dN;
      east += dE;
      const closureFt = Math.hypot(north, east);
      const closureAziDeg = (deg(Math.atan2(east, north)) + 360) % 360;
      const dlsDeg100ft = deg(dl) * (100.0 / dMd);
      out.push({ mdFt: Number(s2.mdFt), incDeg: Number(s2.incDeg), aziDeg: Number(s2.aziDeg), tvdFt: tvd, northFt: north, eastFt: east, closureFt, closureAziDeg, dlsDeg100ft });
    }
    return out;
  }

  function compareSurveyMethods(stations) {
    const res = {};
    for (const m of Object.keys(SURVEY_METHODS)) res[m] = computeSurveyMethod(stations, m);
    return res;
  }

  function minimumCurvatureSurvey(stations) {
    return computeSurveyMethod(stations, 'minimum_curvature');
  }

  return {
    WEIGHTING_AGENTS, MUD_ADDITIVES, SURVEY_METHODS,
    calculateHydraulics, calculateKillSheet, weightUpMud, diluteMud, blendTwoMuds, formulateMudRecipe,
    calculateCementJob, computeSurveyMethod, compareSurveyMethods, minimumCurvatureSurvey,
  };
});
