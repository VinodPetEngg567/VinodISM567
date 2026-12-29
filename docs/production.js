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

  function apiToSg(api) {
    return 141.5 / (api + 131.5);
  }

  function vogelRate(pRes, pB, pi, pwf) {
    if (pwf >= pRes) return 0;
    if (pB >= pRes) {
      const qMax = (pi * pRes) / 1.8;
      const r = pwf / pRes;
      return qMax * (1 - 0.2 * r - 0.8 * r * r);
    }
    const qb = pi * (pRes - pB);
    if (pwf >= pB) return pi * (pRes - pwf);
    const qvMax = (pi * pB) / 1.8;
    const r = pwf / pB;
    return qb + qvMax * (1 - 0.2 * r - 0.8 * r * r);
  }

  function calculateOilIpr({ pResPsia, pwfTargetPsia, testRateStbD, testPwfPsia, pBubblePsia = null, whpPsia = null, tvdFt = null, fluidGradPsiFt = 0.35, frictionCoeff = 2e-5, points = 30 }) {
    if (pResPsia <= 0 || testRateStbD <= 0) throw new Error('Reservoir pressure and test rate must be > 0.');
    if (testPwfPsia < 0 || testPwfPsia >= pResPsia) throw new Error('Test Pwf must satisfy 0 <= test Pwf < Pres.');
    if (pwfTargetPsia < 0 || pwfTargetPsia > pResPsia) throw new Error('Target Pwf must be between 0 and Pres.');

    const pb = pBubblePsia === null ? pResPsia : Math.min(pBubblePsia, pResPsia);
    let model, pi, qMax;
    if (pb >= pResPsia) {
      model = 'Vogel (Saturated)';
      const rt = testPwfPsia / pResPsia;
      qMax = testRateStbD / (1 - 0.2 * rt - 0.8 * rt * rt);
      pi = (1.8 * qMax) / pResPsia;
    } else {
      model = 'Composite (Darcy + Vogel)';
      if (testPwfPsia >= pb) pi = testRateStbD / (pResPsia - testPwfPsia);
      else {
        const rt = testPwfPsia / pb;
        pi = testRateStbD / ((pResPsia - pb) + (pb / 1.8) * (1 - 0.2 * rt - 0.8 * rt * rt));
      }
      qMax = vogelRate(pResPsia, pb, pi, 0);
    }

    const operatingRate = vogelRate(pResPsia, pb, pi, pwfTargetPsia);
    const iprCurve = [];
    for (let i = 0; i <= points; i++) {
      const pwf = pResPsia * (1 - i / points);
      iprCurve.push({ pwfPsia: pwf, rate: vogelRate(pResPsia, pb, pi, pwf) });
    }

    let vlpCurve = null, nodalRate = null, nodalPwfPsia = null;
    if (whpPsia !== null && tvdFt !== null && whpPsia >= 0 && tvdFt > 0) {
      const pHyd = whpPsia + fluidGradPsiFt * tvdFt;
      vlpCurve = [];
      for (let i = 0; i <= points; i++) {
        const q = qMax * (i / points);
        vlpCurve.push({ rate: q, pwfPsia: pHyd + frictionCoeff * q * q * (tvdFt / 1000) });
      }
      if (pHyd < pResPsia) {
        let lo = 0, hi = qMax;
        for (let iter = 0; iter < 50; iter++) {
          const mid = 0.5 * (lo + hi);
          let pLo = 0, pHi = pResPsia;
          for (let j = 0; j < 36; j++) {
            const pm = 0.5 * (pLo + pHi);
            if (vogelRate(pResPsia, pb, pi, pm) > mid) pLo = pm;
            else pHi = pm;
          }
          const pIpr = 0.5 * (pLo + pHi);
          const pVlp = pHyd + frictionCoeff * mid * mid * (tvdFt / 1000);
          if (pIpr > pVlp) lo = mid;
          else hi = mid;
        }
        nodalRate = 0.5 * (lo + hi);
        nodalPwfPsia = pHyd + frictionCoeff * nodalRate * nodalRate * (tvdFt / 1000);
      }
    }
    return { model, aofRate: qMax, operatingRate, productivityIndex: pi, nodalRate, nodalPwfPsia, iprCurve, vlpCurve };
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
    return { model: `Fetkovich Gas (n=${nExp.toFixed(2)})`, aofRate, operatingRate, productivityIndex: null, nodalRate: null, nodalPwfPsia: null, iprCurve, vlpCurve: null };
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

  return { CHOKE_CORRELATIONS, calculateOilIpr, calculateGasIprFetkovich, calculateChoke, calculateProductionAndTubing, sizeTwoPhaseSeparator };
});
