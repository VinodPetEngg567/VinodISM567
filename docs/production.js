/* Exact JS counterpart of petrocalc/production/*.py */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PetroProduction = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CHOKE_CORRELATIONS = {
    gilbert: { label: 'Gilbert (1954)', a: 10.0, b: 0.546, c: 1.89 },
    ros: { label: 'Ros (1960)', a: 17.4, b: 0.500, c: 2.00 },
    baxendell: { label: 'Baxendell (1957)', a: 9.56, b: 0.546, c: 1.93 },
    achong: { label: 'Achong (1961)', a: 3.82, b: 0.650, c: 1.88 },
  };

  const IPR_OIL_MODELS = {
    vogel: 'Vogel (1968)',
    composite: 'Composite (Darcy + Vogel)',
    standing: 'Standing (1970 w/ FE)',
    wiggins: 'Wiggins (1994 3-Phase)',
    fetkovich_oil: 'Fetkovich (Oil)',
  };

  const VLP_MODELS = {
    homogeneous: 'Homogeneous (No-Slip)',
    poettmann_carpenter: 'Poettmann-Carpenter (1952)',
    hagedorn_brown: 'Hagedorn-Brown (1965)',
    beggs_brill: 'Beggs & Brill (1973)',
  };

  function apiToSg(api) { return 141.5 / (api + 131.5); }

  function evalOilIpr(iprModel, pRes, pB, pi, qMaxBase, pwf, fe, fetkC, nExp) {
    if (pwf >= pRes) return 0;
    if (iprModel === 'vogel') {
      const r = pwf / pRes;
      return Math.max(0, qMaxBase * (1 - 0.2 * r - 0.8 * r * r));
    }
    if (iprModel === 'wiggins') {
      const r = pwf / pRes;
      return Math.max(0, qMaxBase * (1 - 0.52 * r - 0.48 * r * r));
    }
    if (iprModel === 'standing') {
      const d = 1 - pwf / pRes;
      const dEff = fe > 1.0 ? Math.min(d, 1.8 / (1.6 * Math.max(0.1, fe))) : d;
      return Math.max(0, qMaxBase * (1.8 * fe * dEff - 0.8 * fe * fe * dEff * dEff));
    }
    if (iprModel === 'fetkovich_oil') {
      return Math.max(0, fetkC * ((pRes * pRes - pwf * pwf) ** nExp));
    }
    if (pB >= pRes) {
      const r = pwf / pRes;
      return Math.max(0, qMaxBase * (1 - 0.2 * r - 0.8 * r * r));
    }
    const qb = pi * (pRes - pB);
    if (pwf >= pB) return Math.max(0, pi * (pRes - pwf));
    const qvMax = (pi * pB) / 1.8;
    const r = pwf / pB;
    return Math.max(0, qb + qvMax * (1 - 0.2 * r - 0.8 * r * r));
  }

  function vlpPwfSingle(vlpModel, qStbD, whpPsia, tvdFt, mdFt, tubingIdIn, glrScfStb, oilSg, waterCut, gasSg, pAvgHint) {
    const dFt = tubingIdIn / 12.0;
    const areaFt2 = (Math.PI * dFt * dFt) / 4.0;
    const mixSg = (1 - waterCut) * oilSg + waterCut * 1.03;
    const rhoL = mixSg * 62.42796;
    const pMid = Math.max(50, 0.5 * (whpPsia + pAvgHint));
    const tMidR = 610.0, zMid = 0.90;
    const rhoG = (pMid * gasSg * 28.967) / (zMid * 10.731577 * tMidR);
    const bgRcfScf = (14.696 / 519.67) * (zMid * tMidR / pMid);

    const vSl = ((qStbD * 5.614583333333333) / 86400.0) / areaFt2;
    const vSg = ((qStbD * glrScfStb * bgRcfScf) / 86400.0) / areaFt2;
    const vM = Math.max(1e-4, vSl + vSg);
    const lamL = Math.max(0.01, Math.min(1.0, vSl / vM));
    const sinTheta = Math.max(0.1, Math.min(1.0, tvdFt / Math.max(tvdFt, mdFt)));
    const thetaDeg = (Math.asin(sinTheta) * 180) / Math.PI;

    if (vlpModel === 'homogeneous') {
      const rhoM = lamL * rhoL + (1 - lamL) * rhoG;
      return { pwf: whpPsia + (rhoM * tvdFt) / 144 + (0.022 * (mdFt / dFt) * rhoM * vM * vM) / (2 * 32.174 * 144), regime: 'No-Slip Homogeneous' };
    }
    if (vlpModel === 'poettmann_carpenter') {
      const massRate = qStbD * (mixSg * 350.5 + glrScfStb * 0.0764 * gasSg);
      const dvRho = Math.max(1e4, massRate / Math.max(0.05, dFt));
      const fPc = Math.max(0.005, Math.min(0.06, 1.45 * (dvRho ** -0.35)));
      const rhoM = lamL * rhoL + (1 - lamL) * rhoG;
      return { pwf: whpPsia + (rhoM * tvdFt) / 144 + (4 * fPc * (mdFt / dFt) * rhoM * vM * vM) / (2 * 32.174 * 144), regime: 'Vertical Empirical' };
    }
    if (vlpModel === 'hagedorn_brown') {
      const nLv = 1.938 * vSl * ((rhoL / 30.0) ** 0.25);
      const nGv = 1.938 * vSg * ((rhoL / 30.0) ** 0.25);
      const slipBoost = 0.14 + 0.30 * Math.exp(-Math.max(0, nGv) / 6.0);
      const hl = Math.max(lamL, Math.min(1.0, lamL + slipBoost * (1 - lamL) * Math.exp(-0.08 * nLv)));
      const rhoS = hl * rhoL + (1 - hl) * rhoG;
      const rhoNs = lamL * rhoL + (1 - lamL) * rhoG;
      const dpFric = (0.021 * (mdFt / dFt) * ((rhoNs * rhoNs) / Math.max(1, rhoS)) * vM * vM) / (2 * 32.174 * 144);
      return { pwf: whpPsia + (rhoS * tvdFt) / 144 + dpFric, regime: `Slip Holdup (HL=${hl.toFixed(2)})` };
    }

    // Beggs & Brill (1973)
    const nFr = (vM * vM) / (32.174 * dFt);
    const l1 = 316.0 * (lamL ** 0.302);
    const l2 = 0.0009252 * (lamL ** -2.4684);
    const l3 = 0.10 * (lamL ** -1.4516);
    const l4 = 0.5 * (lamL ** -6.738);
    let regime, ac, bc, cc;
    if ((lamL < 0.01 && nFr < l1) || (lamL >= 0.01 && nFr < l2)) { regime = 'Segregated'; ac = 0.980; bc = 0.4846; cc = 0.0868; }
    else if ((lamL < 0.4 && nFr > l3 && nFr <= l1) || (lamL >= 0.4 && nFr > l3 && nFr <= l4)) { regime = 'Distributed'; ac = 1.065; bc = 0.5824; cc = 0.0609; }
    else if (lamL >= 0.01 && nFr >= l2 && nFr <= l3) { regime = 'Transition'; ac = 0.845; bc = 0.5351; cc = 0.0173; }
    else { regime = 'Intermittent'; ac = 0.845; bc = 0.5351; cc = 0.0173; }

    const hl0 = Math.max(lamL, Math.min(1.0, (ac * (lamL ** bc)) / Math.max(1e-4, nFr ** cc)));
    const sin18 = Math.sin((1.8 * thetaDeg * Math.PI) / 180);
    const psi = 1.0 + 0.30 * (sin18 - 0.333 * (sin18 ** 3));
    const hlTheta = Math.max(lamL, Math.min(1.0, hl0 * psi));
    const rhoS = hlTheta * rhoL + (1 - hlTheta) * rhoG;
    const rhoNs = lamL * rhoL + (1 - lamL) * rhoG;
    const y = Math.max(1e-3, lamL / Math.max(1e-4, hlTheta * hlTheta));
    const lnY = Math.log(y);
    let sExp = 0;
    if (y > 1.0 && y < 1.2) sExp = Math.log(2.2 * y - 1.2);
    else {
      const den = -0.0523 + 3.182 * lnY - 0.8725 * lnY * lnY + 0.01853 * (lnY ** 4);
      sExp = Math.abs(den) > 0.1 ? lnY / den : 0;
    }
    sExp = Math.max(-0.5, Math.min(2.0, sExp));
    const fTp = 0.020 * Math.exp(sExp);
    const dpFric = (fTp * (mdFt / dFt) * rhoNs * vM * vM) / (2 * 32.174 * 144);
    return { pwf: whpPsia + (rhoS * tvdFt) / 144 + dpFric, regime: `${regime} (HL=${hlTheta.toFixed(2)})` };
  }

  function computeVlpCurve({ vlpModel, qMax, whpPsia, tvdFt, mdFt = null, tubingIdIn = 2.441, glrScfStb = 600, oilSg = 0.85, waterCut = 0.15, gasSg = 0.70, pResHint = 3000, points = 24 }) {
    const effMd = mdFt === null || mdFt === undefined ? tvdFt : Math.max(tvdFt, mdFt);
    const curve = [];
    let lastRegime = '';
    for (let i = 0; i <= points; i++) {
      const q = qMax * (i / Math.max(1, points));
      const res = vlpPwfSingle(vlpModel, q, whpPsia, tvdFt, effMd, tubingIdIn, glrScfStb, oilSg, waterCut, gasSg, pResHint);
      curve.push({ rate: q, pwfPsia: res.pwf });
      if (i === Math.floor(points / 2)) lastRegime = res.regime;
    }
    return { curve, regime: lastRegime };
  }

  function calculateOilIpr({
    pResPsia, pwfTargetPsia, testRateStbD, testPwfPsia, pBubblePsia = null,
    iprModel = 'vogel', flowEfficiency = 1.0, nExp = 0.85,
    whpPsia = null, tvdFt = null, mdFt = null, tubingIdIn = 2.441,
    glrScfStb = 600, waterCut = 0.15, oilSg = 0.85, gasSg = 0.70,
    vlpModel = 'beggs_brill', compareVlps = false, points = 30,
  }) {
    if (pResPsia <= 0 || testRateStbD <= 0) throw new Error('Reservoir pressure and test rate must be > 0.');
    if (testPwfPsia < 0 || testPwfPsia >= pResPsia) throw new Error('Test Pwf must satisfy 0 <= test Pwf < Pres.');
    if (pwfTargetPsia < 0 || pwfTargetPsia > pResPsia) throw new Error('Target Pwf must be between 0 and Pres.');
    if (!IPR_OIL_MODELS[iprModel]) throw new Error(`Unsupported IPR model: ${iprModel}`);
    if (!VLP_MODELS[vlpModel]) throw new Error(`Unsupported VLP model: ${vlpModel}`);

    const pb = pBubblePsia === null ? pResPsia : Math.min(pBubblePsia, pResPsia);
    let pi = null, qMaxBase = 0, fetkC = 0;

    if (iprModel === 'vogel') {
      const rt = testPwfPsia / pResPsia;
      qMaxBase = testRateStbD / (1 - 0.2 * rt - 0.8 * rt * rt);
      pi = (1.8 * qMaxBase) / pResPsia;
    } else if (iprModel === 'wiggins') {
      const rt = testPwfPsia / pResPsia;
      qMaxBase = testRateStbD / (1 - 0.52 * rt - 0.48 * rt * rt);
      pi = (1.48 * qMaxBase) / pResPsia;
    } else if (iprModel === 'standing') {
      const dt = 1 - testPwfPsia / pResPsia;
      const denom = Math.max(1e-6, 1.8 * flowEfficiency * dt - 0.8 * flowEfficiency * flowEfficiency * dt * dt);
      qMaxBase = testRateStbD / denom;
      pi = (1.8 * qMaxBase * flowEfficiency) / pResPsia;
    } else if (iprModel === 'fetkovich_oil') {
      fetkC = testRateStbD / ((pResPsia * pResPsia - testPwfPsia * testPwfPsia) ** nExp);
      qMaxBase = fetkC * ((pResPsia * pResPsia) ** nExp);
    } else {
      if (pb >= pResPsia) {
        const rt = testPwfPsia / pResPsia;
        qMaxBase = testRateStbD / (1 - 0.2 * rt - 0.8 * rt * rt);
        pi = (1.8 * qMaxBase) / pResPsia;
      } else {
        if (testPwfPsia >= pb) pi = testRateStbD / (pResPsia - testPwfPsia);
        else {
          const rt = testPwfPsia / pb;
          pi = testRateStbD / ((pResPsia - pb) + (pb / 1.8) * (1 - 0.2 * rt - 0.8 * rt * rt));
        }
        qMaxBase = evalOilIpr('composite', pResPsia, pb, pi, 0, 0, flowEfficiency, 0, nExp);
      }
    }

    const aofRate = evalOilIpr(iprModel, pResPsia, pb, pi || 0, qMaxBase, 0, flowEfficiency, fetkC, nExp);
    const operatingRate = evalOilIpr(iprModel, pResPsia, pb, pi || 0, qMaxBase, pwfTargetPsia, flowEfficiency, fetkC, nExp);
    const iprCurve = [];
    for (let i = 0; i <= points; i++) {
      const pwf = pResPsia * (1 - i / points);
      iprCurve.push({ pwfPsia: pwf, rate: evalOilIpr(iprModel, pResPsia, pb, pi || 0, qMaxBase, pwf, flowEfficiency, fetkC, nExp) });
    }

    let vlpCurve = null, vlpComparison = null, nodalRate = null, nodalPwfPsia = null, flowRegime = null;
    if (whpPsia !== null && tvdFt !== null && whpPsia >= 0 && tvdFt > 0) {
      const vRes = computeVlpCurve({ vlpModel, qMax: aofRate, whpPsia, tvdFt, mdFt, tubingIdIn, glrScfStb, oilSg, waterCut, gasSg, pResHint: pResPsia, points });
      vlpCurve = vRes.curve;
      flowRegime = vRes.regime;
      if (compareVlps) {
        vlpComparison = {};
        for (const k of Object.keys(VLP_MODELS)) {
          vlpComparison[k] = computeVlpCurve({ vlpModel: k, qMax: aofRate, whpPsia, tvdFt, mdFt, tubingIdIn, glrScfStb, oilSg, waterCut, gasSg, pResHint: pResPsia, points }).curve;
        }
      }
      const effMd = mdFt === null || mdFt === undefined ? tvdFt : Math.max(tvdFt, mdFt);
      const pVlp0 = vlpPwfSingle(vlpModel, 0, whpPsia, tvdFt, effMd, tubingIdIn, glrScfStb, oilSg, waterCut, gasSg, pResPsia).pwf;
      if (pVlp0 < pResPsia) {
        let lo = 0, hi = aofRate;
        for (let iter = 0; iter < 46; iter++) {
          const mid = 0.5 * (lo + hi);
          let pLo = 0, pHi = pResPsia;
          for (let j = 0; j < 32; j++) {
            const pm = 0.5 * (pLo + pHi);
            if (evalOilIpr(iprModel, pResPsia, pb, pi || 0, qMaxBase, pm, flowEfficiency, fetkC, nExp) > mid) pLo = pm;
            else pHi = pm;
          }
          const pIpr = 0.5 * (pLo + pHi);
          const pVlp = vlpPwfSingle(vlpModel, mid, whpPsia, tvdFt, effMd, tubingIdIn, glrScfStb, oilSg, waterCut, gasSg, pResPsia).pwf;
          if (pIpr > pVlp) lo = mid;
          else hi = mid;
        }
        nodalRate = 0.5 * (lo + hi);
        const nr = vlpPwfSingle(vlpModel, nodalRate, whpPsia, tvdFt, effMd, tubingIdIn, glrScfStb, oilSg, waterCut, gasSg, pResPsia);
        nodalPwfPsia = nr.pwf;
        flowRegime = nr.regime;
      }
    }

    return { model: IPR_OIL_MODELS[iprModel], aofRate, operatingRate, productivityIndex: pi, nodalRate, nodalPwfPsia, vlpModel: vlpCurve ? VLP_MODELS[vlpModel] : null, flowRegime, iprCurve, vlpCurve, vlpComparison };
  }

  function calculateGasIprFetkovich({ pResPsia, pwfTargetPsia, testRateMscfD, testPwfPsia, nExp = 0.85, points = 30 }) {
    if (pResPsia <= 0 || testRateMscfD <= 0) throw new Error('Reservoir pressure and test rate must be > 0.');
    if (testPwfPsia < 0 || testPwfPsia >= pResPsia) throw new Error('Test Pwf must satisfy 0 <= test Pwf < Pres.');
    if (nExp < 0.5 || nExp > 1.0) throw new Error('Backpressure exponent n must be between 0.5 and 1.0.');
    const c = testRateMscfD / ((pResPsia ** 2 - testPwfPsia ** 2) ** nExp);
    const aofRate = c * ((pResPsia ** 2) ** nExp);
    const operatingRate = c * (Math.max(0, pResPsia ** 2 - pwfTargetPsia ** 2) ** nExp);
    const iprCurve = [];
    for (let i = 0; i <= points; i++) {
      const pwf = pResPsia * (1 - i / points);
      iprCurve.push({ pwfPsia: pwf, rate: c * (Math.max(0, pResPsia ** 2 - pwf ** 2) ** nExp) });
    }
    return { model: `Fetkovich Gas (n=${nExp.toFixed(2)})`, aofRate, operatingRate, productivityIndex: null, nodalRate: null, nodalPwfPsia: null, vlpModel: null, flowRegime: null, iprCurve, vlpCurve: null, vlpComparison: null };
  }

  function calculateChoke({ solveFor, correlation = 'gilbert', whpPsia = 500, liquidRateStbD = 800, glrScfStb = 600, choke64ths = 32 }) {
    const sp = CHOKE_CORRELATIONS[correlation];
    if (!sp) throw new Error(`Unsupported correlation: ${correlation}`);
    if (glrScfStb <= 0) throw new Error('GLR must be > 0.');
    let pOut = whpPsia, qOut = liquidRateStbD, sOut = choke64ths;
    if (solveFor === 'rate') {
      if (whpPsia <= 0 || choke64ths <= 0) throw new Error('WHP and choke size must be > 0.');
      qOut = (whpPsia * (choke64ths ** sp.c)) / (sp.a * (glrScfStb ** sp.b));
    } else if (solveFor === 'whp') {
      if (liquidRateStbD <= 0 || choke64ths <= 0) throw new Error('Liquid rate and choke size must be > 0.');
      pOut = (sp.a * liquidRateStbD * (glrScfStb ** sp.b)) / (choke64ths ** sp.c);
    } else if (solveFor === 'size') {
      if (whpPsia <= 0 || liquidRateStbD <= 0) throw new Error('WHP and liquid rate must be > 0.');
      sOut = ((sp.a * liquidRateStbD * (glrScfStb ** sp.b)) / whpPsia) ** (1 / sp.c);
    } else throw new Error(`Unsupported solveFor: ${solveFor}`);

    const comparison = Object.entries(CHOKE_CORRELATIONS).map(([key, c]) => ({
      key, label: c.label,
      rateStbD: (pOut * (sOut ** c.c)) / (c.a * (glrScfStb ** c.b)),
      whpPsia: (c.a * qOut * (glrScfStb ** c.b)) / (sOut ** c.c),
      choke64ths: ((c.a * qOut * (glrScfStb ** c.b)) / pOut) ** (1 / c.c),
    }));
    const curve = [];
    for (let s = 8; s <= 64; s += 4) curve.push({ choke64ths: s, rateStbD: (pOut * (s ** sp.c)) / (sp.a * (glrScfStb ** sp.b)) });
    return { solveFor, correlation: sp.label, whpPsia: pOut, liquidRateStbD: qOut, choke64ths: sOut, chokeIn: sOut / 64, chokeMm: (sOut / 64) * 25.4, comparison, curve };
  }

  function calculateProductionAndTubing({ oilRateStbD, waterRateStbD, gasRateMscfD, oilApi = 34, waterSg = 1.03, whpPsia = 350, tvdFt = 8000, tubingIdIn = 2.441, frictionFactor = 0.02, steps = 12 }) {
    if (oilRateStbD < 0 || waterRateStbD < 0 || gasRateMscfD < 0) throw new Error('Rates must be >= 0.');
    const liquidRateStbD = oilRateStbD + waterRateStbD;
    if (liquidRateStbD <= 0) throw new Error('Total liquid rate must be > 0.');
    if (whpPsia < 0 || tvdFt <= 0 || tubingIdIn <= 0) throw new Error('WHP must be >= 0; TVD and tubing ID must be > 0.');

    const wc = waterRateStbD / liquidRateStbD;
    const wor = oilRateStbD > 0 ? waterRateStbD / oilRateStbD : Infinity;
    const gorScfStb = oilRateStbD > 0 ? (gasRateMscfD * 1000) / oilRateStbD : Infinity;
    const glrScfStb = (gasRateMscfD * 1000) / liquidRateStbD;
    const boeD = oilRateStbD + gasRateMscfD / 6.0;
    const oilSg = apiToSg(oilApi);
    const mixtureSg = (1 - wc) * oilSg + wc * waterSg;
    const staticGradPsiFt = 0.4335 * mixtureSg;
    const flowingGradPsiFt = staticGradPsiFt / (1 + glrScfStb / 3500.0);

    const areaFt2 = Math.PI * ((tubingIdIn / 12) ** 2) / 4;
    const velFps = ((liquidRateStbD * 5.614583333333333) / 86400) / areaFt2;
    const dFt = tubingIdIn / 12;
    const rho = mixtureSg * 62.42796;
    const frictionDpPsi = (frictionFactor * (tvdFt / dFt) * (rho * velFps * velFps) / (2 * 32.174)) / 144;
    const pHyd = flowingGradPsiFt * tvdFt;
    const flowingBhpPsi = whpPsia + pHyd + frictionDpPsi;
    const staticBhpPsi = whpPsia + staticGradPsiFt * tvdFt;

    const traverse = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / Math.max(1, steps);
      traverse.push({ tvdFt: tvdFt * f, flowingPsi: whpPsia + (pHyd + frictionDpPsi) * f, staticPsi: whpPsia + staticGradPsiFt * tvdFt * f });
    }
    return { liquidRateStbD, waterCutPct: wc * 100, wor, gorScfStb, glrScfStb, boeD, oilSg, mixtureSg, staticGradPsiFt, flowingGradPsiFt, liquidVelocityFps: velFps, frictionDpPsi, flowingBhpPsi, staticBhpPsi, traverse };
  }

  function sizeTwoPhaseSeparator({ orientation, gasRateMmscfD, oilRateStbD, pressurePsia, temperatureF, gasGravity = 0.70, zFactor = 0.88, oilApi = 35, retentionMin = 3.0, slendernessRatio = 3.0, kFactorFps = null }) {
    if (orientation !== 'horizontal' && orientation !== 'vertical') throw new Error('Orientation must be horizontal or vertical.');
    if (gasRateMmscfD <= 0 || oilRateStbD <= 0 || pressurePsia <= 0 || retentionMin <= 0 || slendernessRatio <= 0) {
      throw new Error('Rates, pressure, retention time, and slenderness ratio must be > 0.');
    }
    const kSb = kFactorFps && kFactorFps > 0 ? kFactorFps : (orientation === 'horizontal' ? 0.35 : 0.25);
    const tempR = temperatureF + 459.67;
    const rhoG = (pressurePsia * gasGravity * 28.967) / (zFactor * 10.731577 * tempR);
    const rhoL = apiToSg(oilApi) * 62.42796;
    if (rhoL <= rhoG) throw new Error('Liquid density must exceed gas density.');
    const vMaxFps = kSb * Math.sqrt((rhoL - rhoG) / rhoG);
    const qGAcfs = (gasRateMmscfD * 1e6 / 86400) * (14.696 / pressurePsia) * (tempR / 519.67) * zFactor;
    const qLCfs = (oilRateStbD * 5.614583333333333) / 86400;
    const liqRetentionFt3 = qLCfs * retentionMin * 60;

    let dFt, lengthFt;
    if (orientation === 'vertical') {
      dFt = Math.max(1.5, Math.sqrt((4 * (qGAcfs / vMaxFps)) / Math.PI));
      const areaFt2 = (Math.PI * dFt * dFt) / 4;
      lengthFt = liqRetentionFt3 / areaFt2 + Math.max(4.0, 1.5 * dFt);
    } else {
      const dGasFt = Math.sqrt((8 * (qGAcfs / vMaxFps)) / Math.PI);
      const dLiqFt = ((8 * liqRetentionFt3) / (Math.PI * slendernessRatio)) ** (1 / 3);
      dFt = Math.max(1.5, dGasFt, dLiqFt);
      const areaLiq = 0.5 * (Math.PI * dFt * dFt / 4);
      lengthFt = Math.max(dFt * slendernessRatio, liqRetentionFt3 / areaLiq);
    }
    const minDiameterIn = dFt * 12;
    return {
      orientation, kFactorFps: kSb, vMaxFps, rhoGLbFt3: rhoG, rhoLLbFt3: rhoL, qGAcfs, liqRetentionFt3,
      minDiameterIn, minLengthFt: lengthFt, slendernessRatio: lengthFt / dFt,
      recommendedDiameterIn: Math.ceil(minDiameterIn / 6) * 6,
      recommendedLengthFt: Math.ceil(lengthFt),
    };
  }

  return {
    CHOKE_CORRELATIONS, IPR_OIL_MODELS, VLP_MODELS,
    calculateOilIpr, calculateGasIprFetkovich, computeVlpCurve,
    calculateChoke, calculateProductionAndTubing, sizeTwoPhaseSeparator,
  };
});
