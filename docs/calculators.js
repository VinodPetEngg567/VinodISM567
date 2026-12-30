/* Exact JS counterpart of petrocalc/reservoir/*.py */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./units.js'));
  } else {
    root.PetroCalc = factory(root.PetroUnits);
  }
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';

  const VOLUMETRIC_OIL_FACTOR = 7758.0;
  const OIL_DARCY_CONST = 0.00708;
  const GAS_DARCY_DIVISOR = 1422.0;
  const DIFFUSIVITY_CONST = 948.0;
  const EULER_GAMMA = 0.5772156649015329;
  const PSI_FT_PER_GCC = 0.4335275;

  const DAK = {
    A1: 0.3265,
    A2: -1.0700,
    A3: -0.5339,
    A4: 0.01569,
    A5: -0.05165,
    A6: 0.5475,
    A7: -0.7361,
    A8: 0.1844,
    A9: 0.1056,
    A10: 0.6134,
    A11: 0.7210,
  };

  function validatePositive(name, value) {
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`${name} must be > 0 (got ${value})`);
    }
  }

  function validateFraction(name, value, allowZero = true, allowOne = false) {
    const lowOk = allowZero ? value >= 0 : value > 0;
    const highOk = allowOne ? value <= 1 : value < 1;
    if (!Number.isFinite(value) || !(lowOk && highOk)) {
      throw new Error(`${name} must be a valid fraction (got ${value})`);
    }
  }

  /* ── 1. Volumetrics ─────────────────────────────────────────────── */
  function calculateOOIP({ areaAcres, netPayFt, porosity, sw, boRbStb, recoveryFactor = 0.30 }) {
    validatePositive('Area', areaAcres);
    validatePositive('Net pay', netPayFt);
    validateFraction('Porosity', porosity, false, false);
    validateFraction('Water saturation', sw, true, false);
    validatePositive('Oil FVF (Bo)', boRbStb);
    validateFraction('Recovery factor', recoveryFactor, true, true);

    const so = 1 - sw;
    const brv = areaAcres * netPayFt;
    const pv = brv * porosity;
    const hcpvAcft = pv * so;
    const hcpvRb = hcpvAcft * VOLUMETRIC_OIL_FACTOR;
    const ooipStb = hcpvRb / boRbStb;
    const recStb = ooipStb * recoveryFactor;

    return {
      bulkRockVolumeAcft: brv,
      poreVolumeAcft: pv,
      hydrocarbonPoreVolumeAcft: hcpvAcft,
      hydrocarbonPoreVolumeRb: hcpvRb,
      ooipStb,
      ooipMmstb: ooipStb / 1e6,
      recoverableStb: recStb,
      recoverableMmstb: recStb / 1e6,
      stbPerAcft: ooipStb / brv,
      hydrocarbonSaturation: so,
    };
  }

  function ooipSensitivity(params, variation = 0.15) {
    const base = calculateOOIP(params);
    const items = [
      { label: 'Area', val: params.areaAcres, fn: (v) => ({ ...params, areaAcres: v }) },
      { label: 'Net Pay', val: params.netPayFt, fn: (v) => ({ ...params, netPayFt: v }) },
      { label: 'Porosity', val: params.porosity, fn: (v) => ({ ...params, porosity: Math.min(v, 0.99) }) },
      { label: 'Water Saturation', val: params.sw, fn: (v) => ({ ...params, sw: Math.min(Math.max(v, 0), 0.99) }) },
      { label: 'Oil FVF (Bo)', val: params.boRbStb, fn: (v) => ({ ...params, boRbStb: Math.max(v, 0.01) }) },
      { label: 'Recovery Factor', val: params.recoveryFactor, fn: (v) => ({ ...params, recoveryFactor: Math.min(Math.max(v, 0), 1) }) },
    ];
    return items
      .map((it) => {
        const lowEur = calculateOOIP(it.fn(it.val * (1 - variation))).recoverableMmstb;
        const highEur = calculateOOIP(it.fn(it.val * (1 + variation))).recoverableMmstb;
        return {
          parameter: it.label,
          baseMmstb: base.recoverableMmstb,
          lowCaseMmstb: Math.min(lowEur, highEur),
          highCaseMmstb: Math.max(lowEur, highEur),
          swingMmstb: Math.abs(highEur - lowEur),
        };
      })
      .sort((a, b) => b.swingMmstb - a.swingMmstb);
  }

  function calculateOGIP({ areaAcres, netPayFt, porosity, sw, bgRcfScf = null, pressurePsia = null, temperatureF = null, zFactor = null, recoveryFactor = 0.75 }) {
    validatePositive('Area', areaAcres);
    validatePositive('Net pay', netPayFt);
    validateFraction('Porosity', porosity, false, false);
    validateFraction('Water saturation', sw, true, false);
    validateFraction('Recovery factor', recoveryFactor, true, true);

    let bg = bgRcfScf;
    if (bg === null || bg === undefined) {
      validatePositive('Pressure', pressurePsia);
      validatePositive('Z-factor', zFactor);
      const tempR = U.fToR(temperatureF);
      validatePositive('Absolute temperature', tempR);
      bg = (U.P_SC_PSIA / U.T_SC_R) * (zFactor * tempR / pressurePsia);
    } else {
      validatePositive('Gas FVF (Bg)', bg);
    }

    const sg = 1 - sw;
    const brv = areaAcres * netPayFt;
    const pv = brv * porosity;
    const hcpvAcft = pv * sg;
    const ogipScf = (U.ACRE_TO_SQFT * hcpvAcft) / bg;
    const recScf = ogipScf * recoveryFactor;

    return {
      bulkRockVolumeAcft: brv,
      poreVolumeAcft: pv,
      hydrocarbonPoreVolumeAcft: hcpvAcft,
      bgRcfScf: bg,
      bgRbMscf: (bg * 1000.0) / U.CUFT_PER_BBL,
      expansionFactorScfRcf: 1.0 / bg,
      ogipScf,
      ogipBcf: ogipScf / 1e9,
      recoverableScf: recScf,
      recoverableBcf: recScf / 1e9,
      mscfPerAcft: (ogipScf / brv) / 1000.0,
      hydrocarbonSaturation: sg,
    };
  }

  /* ── 2. Core Gas EOS & 6-Fluid PVT Analysis ─────────────────────── */
  function apiToSg(api) {
    if (!Number.isFinite(api) || api <= -10 || api > 120) throw new Error(`API gravity out of range (-10 to 120): ${api}`);
    return 141.5 / (api + 131.5);
  }

  function sgToApi(sg) {
    if (!Number.isFinite(sg) || sg <= 0.4 || sg > 1.5) throw new Error(`Oil SG out of range (0.4 to 1.5): ${sg}`);
    return 141.5 / sg - 131.5;
  }

  function suttonPseudocritical(gasGravity) {
    if (!Number.isFinite(gasGravity) || gasGravity < 0.5 || gasGravity > 2.0) {
      throw new Error(`Gas gravity must be between 0.5 and 2.0 (got ${gasGravity})`);
    }
    return {
      pPc: 756.8 - 131.07 * gasGravity - 3.6 * (gasGravity ** 2),
      tPc: 169.2 + 349.50 * gasGravity - 74.0 * (gasGravity ** 2),
    };
  }

  function wichertAzizCorrection(pPc, tPc, yCo2 = 0, yH2s = 0) {
    if (yCo2 < 0 || yCo2 >= 1 || yH2s < 0 || yH2s >= 1 || yCo2 + yH2s >= 1) {
      throw new Error('CO₂ and H₂S mole fractions must be in [0, 1) with sum < 1.');
    }
    if (yCo2 === 0 && yH2s === 0) return { pPc, tPc };
    const a = yCo2 + yH2s;
    const b = yH2s;
    const eps = 120.0 * (a ** 0.9 - a ** 1.6) + 15.0 * (b ** 0.5 - b ** 4.0);
    const tPcCorr = tPc - eps;
    const pPcCorr = (pPc * tPcCorr) / (tPc + b * (1.0 - b) * eps);
    return { pPc: pPcCorr, tPc: tPcCorr };
  }

  function papayZFactor(pPr, tPr) {
    return 1.0 - (3.52 * pPr) / (10.0 ** (0.9813 * tPr)) + (0.274 * (pPr ** 2)) / (10.0 ** (0.8157 * tPr));
  }

  function dakResidualAndDeriv(rhoR, pPr, tPr) {
    const c1 = DAK.A1 + DAK.A2 / tPr + DAK.A3 / (tPr ** 3) + DAK.A4 / (tPr ** 4) + DAK.A5 / (tPr ** 5);
    const c2 = DAK.A6 + DAK.A7 / tPr + DAK.A8 / (tPr ** 2);
    const c3 = DAK.A9 * (DAK.A7 / tPr + DAK.A8 / (tPr ** 2));
    const c4 = (DAK.A10 / (tPr ** 3)) * (rhoR ** 2);
    const expTerm = Math.exp(-DAK.A11 * (rhoR ** 2));
    const polyExp = 1.0 + DAK.A11 * (rhoR ** 2);
    const zEos = 1.0 + c1 * rhoR + c2 * (rhoR ** 2) - c3 * (rhoR ** 5) + c4 * polyExp * expTerm;
    const g = rhoR * zEos - (0.27 * pPr) / tPr;
    const dc4 = (DAK.A10 / (tPr ** 3)) * 2.0 * rhoR * expTerm * (1.0 + DAK.A11 * (rhoR ** 2) - (DAK.A11 ** 2) * (rhoR ** 4));
    const dzDrho = c1 + 2.0 * c2 * rhoR - 5.0 * c3 * (rhoR ** 4) + dc4;
    return { g, dg: zEos + rhoR * dzDrho };
  }

  function dakZFactor(pPr, tPr, tol = 1e-10, maxIter = 100) {
    if (pPr <= 0) throw new Error(`Ppr must be > 0 (got ${pPr})`);
    if (tPr <= 0.5) throw new Error(`Tpr must be > 0.5 (got ${tPr})`);
    let zInit = Math.max(0.2, Math.min(papayZFactor(pPr, tPr), 3.0));
    let rhoR = Math.max(1e-6, (0.27 * pPr) / (zInit * tPr));
    for (let i = 0; i < maxIter; i++) {
      const { g, dg } = dakResidualAndDeriv(rhoR, pPr, tPr);
      if (Math.abs(g) < tol) break;
      if (Math.abs(dg) < 1e-12) { rhoR *= 0.8; continue; }
      let nextRho = rhoR - g / dg;
      if (nextRho <= 1e-8) nextRho = 0.5 * rhoR;
      else if (nextRho > 3.5) nextRho = 0.5 * (rhoR + 3.5);
      if (Math.abs(nextRho - rhoR) < tol) { rhoR = nextRho; break; }
      rhoR = nextRho;
    }
    return (0.27 * pPr) / (rhoR * tPr);
  }

  function calculateGasProperties({ pressurePsia, temperatureF, gasGravity = 0.70, yCo2 = 0, yH2s = 0 }) {
    validatePositive('Pressure', pressurePsia);
    const tempR = U.fToR(temperatureF);
    validatePositive('Absolute temperature', tempR);
    const raw = suttonPseudocritical(gasGravity);
    const { pPc, tPc } = wichertAzizCorrection(raw.pPc, raw.tPc, yCo2, yH2s);
    const pPr = pressurePsia / pPc;
    const tPr = tempR / tPc;
    const zFactor = dakZFactor(pPr, tPr);
    const zPapay = papayZFactor(pPr, tPr);
    const bgRcfScf = (U.P_SC_PSIA / U.T_SC_R) * ((zFactor * tempR) / pressurePsia);
    const bgRbMscf = (bgRcfScf * 1000.0) / U.CUFT_PER_BBL;
    const expansionFactorScfRcf = 1.0 / bgRcfScf;
    const mwGas = gasGravity * U.MW_AIR;
    const gasDensityLbFt3 = (pressurePsia * mwGas) / (zFactor * U.R_GAS_FIELD * tempR);
    const dp = Math.max(0.01, pressurePsia * 1e-4);
    const pPlus = pressurePsia + dp;
    const pMinus = Math.max(1e-3, pressurePsia - dp);
    const dzDp = (dakZFactor(pPlus / pPc, tPr) - dakZFactor(pMinus / pPc, tPr)) / (pPlus - pMinus);
    const cg1Psi = 1.0 / pressurePsia - (1.0 / zFactor) * dzDp;

    const warnings = [];
    if (tPr < 1.0 || tPr > 3.0) warnings.push(`Tpr = ${tPr.toFixed(2)} is outside DAK range (1.0–3.0).`);
    if (pPr > 30.0) warnings.push(`Ppr = ${pPr.toFixed(2)} exceeds DAK limit (30.0).`);
    if (gasGravity < 0.57 || gasGravity > 1.68) warnings.push(`Gas gravity ${gasGravity.toFixed(2)} is outside Sutton range (0.57–1.68).`);

    return {
      zFactor, zPapay, pPcPsia: pPc, tPcR: tPc, pPr, tPr,
      bgRcfScf, bgRbMscf, expansionFactorScfRcf, gasDensityLbFt3, cg1Psi,
      warning: warnings.length ? warnings.join(' ') : null,
    };
  }

  function leeGonzalezEakinViscosity(pressurePsia, temperatureF, gasGravity, zFactor) {
    const tempR = U.fToR(temperatureF);
    const ma = gasGravity * U.MW_AIR;
    const rhoLbFt3 = (pressurePsia * ma) / (zFactor * U.R_GAS_FIELD * tempR);
    const rhoGCc = rhoLbFt3 * 0.016018463374;
    const k = ((9.379 + 0.01607 * ma) * (tempR ** 1.5)) / (209.2 + 19.26 * ma + tempR);
    const x = 3.448 + 986.4 / tempR + 0.01009 * ma;
    const y = 2.447 - 0.2224 * x;
    return 1e-4 * k * Math.exp(x * (rhoGCc ** y));
  }

  function recombinedWellstreamGravity(sepGasGravity, condensateApi, cgrStbMmscf) {
    if (cgrStbMmscf <= 0) {
      return { gammaW: sepGasGravity, condensateSg: apiToSg(condensateApi), condensateMw: 0, vaporEquivScfStb: 0, gorScfStb: Infinity };
    }
    const gammaO = apiToSg(condensateApi);
    const mwO = 6084.0 / Math.max(10.0, condensateApi - 5.9);
    const vEq = 133000.0 * (gammaO / mwO);
    const rGor = 1e6 / cgrStbMmscf;
    const gammaW = (rGor * sepGasGravity + 4602.0 * gammaO) / (rGor + vEq);
    return { gammaW, condensateSg: gammaO, condensateMw: mwO, vaporEquivScfStb: vEq, gorScfStb: rGor };
  }

  function standingBubblePoint(rs, gasGravity, api, tempF) {
    validatePositive('Solution GOR (Rs)', rs);
    validatePositive('Gas gravity', gasGravity);
    validatePositive('Temperature (°F)', tempF);
    const a = 0.00091 * tempF - 0.0125 * api;
    return Math.max(14.7, 18.2 * (((rs / gasGravity) ** 0.83) * (10.0 ** a) - 1.4));
  }

  function standingRs(p, gasGravity, api, tempF) {
    const exp = 0.0125 * api - 0.00091 * tempF;
    const inner = (p / 18.2 + 1.4) * (10.0 ** exp);
    return gasGravity * (Math.max(0, inner) ** (1.0 / 0.83));
  }

  function standingBo(rs, gasGravity, api, tempF) {
    const gammaO = apiToSg(api);
    const f = rs * ((gasGravity / gammaO) ** 0.5) + 1.25 * tempF;
    return 0.9759 + 0.00012 * (f ** 1.2);
  }

  function vasquezBeggsCo(p, rsb, gasGravity, api, tempF) {
    const num = -1433.0 + 5.0 * rsb + 17.2 * tempF - 1180.0 * gasGravity + 12.61 * api;
    return Math.max(1e-6, num / (1e5 * Math.max(p, 14.7)));
  }

  function beggsRobinsonViscosity(p, pb, rs, api, tempF) {
    const zv = 3.0324 - 0.02023 * api;
    const yv = 10.0 ** zv;
    const xv = yv * (Math.max(tempF, 40.0) ** -1.163);
    const muOd = Math.max(0.05, 10.0 ** xv - 1.0);
    const a = 10.715 * ((rs + 100.0) ** -0.515);
    const b = 5.44 * ((rs + 150.0) ** -0.338);
    const muOb = Math.max(0.02, a * (muOd ** b));
    let muO = muOb;
    if (p > pb) {
      const m = 2.6 * (p ** 1.187) * Math.exp(-11.513 - 8.98e-5 * p);
      muO = muOb * ((p / pb) ** m);
    }
    return { muOdCp: muOd, muObCp: muOb, muOCp: muO };
  }

  function classifyReservoirFluid(gorScfStb, api = null, boRbStb = null) {
    if (gorScfStb >= 100000) return 'Dry Gas';
    if (gorScfStb >= 15000) return 'Wet Gas';
    if (gorScfStb >= 3300) return 'Retrograde Gas Condensate';
    if ((boRbStb !== null && boRbStb >= 2.0) || (gorScfStb >= 2500 && (api || 0) >= 45.0)) return 'Near-Critical Oil';
    if (gorScfStb >= 1750 || (boRbStb !== null && boRbStb >= 1.55)) return 'Volatile Oil';
    return 'Black Oil';
  }

  function analyzeGasFluid({ fluidType, pressurePsia, temperatureF, gasGravity = 0.70, yCo2 = 0, yH2s = 0, cgrStbMmscf = 0, condensateApi = 52, dewPointPsia = 3800, pMaxPsia = 6500, points = 36 }) {
    const effCgr = fluidType === 'dry_gas' ? 0 : cgrStbMmscf;
    const recomb = recombinedWellstreamGravity(gasGravity, condensateApi, effCgr);
    const gammaEval = fluidType !== 'dry_gas' && effCgr > 0 ? recomb.gammaW : gasGravity;
    const gammaClamped = Math.max(0.55, Math.min(gammaEval, 1.95));

    const pvt = calculateGasProperties({ pressurePsia, temperatureF, gasGravity: gammaClamped, yCo2, yH2s });
    const muG = leeGonzalezEakinViscosity(pressurePsia, temperatureF, gammaClamped, pvt.zFactor);

    const pMin = 100.0;
    const sweepMax = Math.max(pMaxPsia, pressurePsia * 1.15);
    const step = (sweepMax - pMin) / Math.max(1, points - 1);
    const curve = [];
    for (let i = 0; i < points; i++) {
      const p = pMin + i * step;
      const pt = calculateGasProperties({ pressurePsia: p, temperatureF, gasGravity: gammaClamped, yCo2, yH2s });
      const row = { pressurePsia: p, zFactor: pt.zFactor };
      if (fluidType === 'retrograde_condensate') {
        if (p >= dewPointPsia || dewPointPsia <= 0) row.liquidDropoutPct = 0;
        else {
          const x = p / dewPointPsia;
          const peak = Math.min(38.0, 0.22 * effCgr);
          row.liquidDropoutPct = Math.max(0, peak * Math.sin(Math.PI * (x ** 0.85)));
        }
      }
      curve.push(row);
    }

    let phaseState = 'Single-Phase Gas';
    let dewMarginPsi = null, maxDropoutPct = null;
    const warnings = [];
    if (pvt.warning) warnings.push(pvt.warning);
    if (fluidType === 'retrograde_condensate') {
      dewMarginPsi = pressurePsia - dewPointPsia;
      phaseState = dewMarginPsi >= 0 ? 'Single-Phase Gas (above Pdew)' : 'Two-Phase Retrograde Region';
      maxDropoutPct = Math.max(...curve.map((c) => c.liquidDropoutPct || 0));
      warnings.push('CVD liquid dropout curve is an indicative correlation scaled by CGR; use laboratory CVD + PR/SRK EOS for reserves booking.');
    }

    return {
      fluidType, ...pvt, gasViscosityCp: muG, wellstreamGravity: gammaClamped,
      cgrStbMmscf: effCgr, gorScfStb: recomb.gorScfStb, vaporEquivScfStb: recomb.vaporEquivScfStb,
      condensateMw: recomb.condensateMw, dewMarginPsi, phaseState, maxDropoutPct, curve,
      warning: warnings.length ? warnings.join(' ') : null,
    };
  }

  function analyzeOilFluid({ fluidType, pressurePsia, temperatureF, api = 35, gasGravity = 0.72, rsInitialScfStb = 650, pMaxPsia = 6000, points = 36 }) {
    validatePositive('Pressure', pressurePsia);
    const pb = standingBubblePoint(rsInitialScfStb, gasGravity, api, temperatureF);
    const coPb = vasquezBeggsCo(Math.max(pressurePsia, pb), rsInitialScfStb, gasGravity, api, temperatureF);
    const boPb = standingBo(rsInitialScfStb, gasGravity, api, temperatureF);

    let rs, bo, phaseState;
    if (pressurePsia >= pb) {
      rs = rsInitialScfStb;
      bo = boPb * Math.exp(-coPb * (pressurePsia - pb));
      phaseState = 'Undersaturated Oil (Single Phase)';
    } else {
      rs = Math.min(rsInitialScfStb, standingRs(pressurePsia, gasGravity, api, temperatureF));
      bo = standingBo(rs, gasGravity, api, temperatureF);
      phaseState = 'Saturated Oil + Free Gas (Two Phase)';
    }

    const visc = beggsRobinsonViscosity(pressurePsia, pb, rs, api, temperatureF);
    const gammaO = apiToSg(api);
    const densityLbFt3 = (62.4 * gammaO + 0.0136 * rs * gasGravity) / bo;
    const shrinkageStbRb = 1.0 / bo;
    const gasPvt = calculateGasProperties({ pressurePsia, temperatureF, gasGravity });
    let rvStbMmscf = 0;
    if (fluidType === 'volatile_oil' || fluidType === 'near_critical_oil') {
      const baseFactor = fluidType === 'near_critical_oil' ? 140.0 : 65.0;
      rvStbMmscf = baseFactor * ((Math.min(pressurePsia, pb) / Math.max(pb, 100.0)) ** 1.6) * (api / 45.0);
    }

    const pMin = 100.0;
    const sweepMax = Math.max(pMaxPsia, pb * 1.35, pressurePsia * 1.1);
    const step = (sweepMax - pMin) / Math.max(1, points - 1);
    const curve = [];
    for (let i = 0; i < points; i++) {
      const p = pMin + i * step;
      let rsI, boI;
      if (p >= pb) {
        rsI = rsInitialScfStb;
        boI = boPb * Math.exp(-vasquezBeggsCo(p, rsInitialScfStb, gasGravity, api, temperatureF) * (p - pb));
      } else {
        rsI = Math.min(rsInitialScfStb, standingRs(p, gasGravity, api, temperatureF));
        boI = standingBo(rsI, gasGravity, api, temperatureF);
      }
      curve.push({ pressurePsia: p, boRbStb: boI, rsScfStb: rsI });
    }

    const screened = classifyReservoirFluid(rsInitialScfStb, api, boPb);
    const warnings = [];
    if (fluidType === 'near_critical_oil') {
      warnings.push('Near-critical fluids exhibit extreme shrinkage and sensitivity to pressure/composition; use a tuned Peng-Robinson or SRK compositional EOS.');
    } else if (fluidType === 'volatile_oil' && boPb > 2.1) {
      warnings.push('Bo at bubble point exceeds 2.1 rb/STB — fluid may behave as Near-Critical Oil.');
    }

    return {
      fluidType, screenedClassification: screened, phaseState, pbPsia: pb,
      rsScfStb: rs, boRbStb: bo, boPbRbStb: boPb, oilDensityLbFt3: densityLbFt3, oilSg: gammaO,
      ...visc, co1Psi: coPb, shrinkageStbRb, freeGasZ: gasPvt.zFactor, freeGasBgRcfScf: gasPvt.bgRcfScf,
      rvStbMmscf, curve, warning: warnings.length ? warnings.join(' ') : null,
    };
  }

  /* ── 3. Arps Decline Curve ──────────────────────────────────────── */
  function baseArpsRate(qi, di, b, t) {
    if (b === 0) return qi * Math.exp(-di * t);
    if (Math.abs(b - 1.0) < 1e-9) return qi / (1.0 + di * t);
    return qi / ((1.0 + b * di * t) ** (1.0 / b));
  }

  function baseArpsCumRy(qi, di, b, t) {
    const q = baseArpsRate(qi, di, b, t);
    if (b === 0) return (qi - q) / di;
    if (Math.abs(b - 1.0) < 1e-9) return (qi / di) * Math.log(1.0 + di * t);
    return ((qi ** b) / ((1.0 - b) * di)) * ((qi ** (1.0 - b)) - (q ** (1.0 - b)));
  }

  function baseArpsTimeToRate(qi, di, b, q) {
    if (q >= qi) return 0.0;
    if (b === 0) return Math.log(qi / q) / di;
    if (Math.abs(b - 1.0) < 1e-9) return (qi / q - 1.0) / di;
    return (((qi / q) ** b) - 1.0) / (b * di);
  }

  function arpsDeclineAnalysis({ qi, diAnnual, b = 0.5, qEcon = 20, tMaxYr = 20, dMinAnnual = 0, steps = 40 }) {
    validatePositive('Initial rate (qi)', qi);
    validatePositive('Initial decline (Di)', diAnnual);
    if (!Number.isFinite(b) || b < 0 || b > 2) throw new Error('b-factor must be between 0 and 2.');
    if (!Number.isFinite(qEcon) || qEcon <= 0 || qEcon >= qi) throw new Error('Economic limit must satisfy 0 < q_el < qi.');
    validatePositive('Forecast horizon', tMaxYr);
    if (!Number.isFinite(dMinAnnual) || dMinAnnual < 0) throw new Error('Terminal decline Dmin must be >= 0.');

    const useMod = b > 0 && dMinAnnual > 0 && dMinAnnual < diAnnual;
    let tSwitch = null, qSwitch = null, cumSwitchRy = null;
    if (useMod) {
      tSwitch = (diAnnual / dMinAnnual - 1.0) / (b * diAnnual);
      qSwitch = baseArpsRate(qi, diAnnual, b, tSwitch);
      cumSwitchRy = baseArpsCumRy(qi, diAnnual, b, tSwitch);
    }

    const regime = b === 0 ? 'Exponential' : useMod ? 'Modified Hyperbolic' : Math.abs(b - 1) < 1e-9 ? 'Harmonic' : 'Hyperbolic';
    const effDecline = b === 0 ? 1 - Math.exp(-diAnnual) : Math.abs(b - 1) < 1e-9 ? 1 - 1 / (1 + diAnnual) : 1 - ((1 + b * diAnnual) ** (-1 / b));

    function evalAt(t) {
      if (useMod && t >= tSwitch) {
        const dt = t - tSwitch;
        const q = qSwitch * Math.exp(-dMinAnnual * dt);
        const cumRy = cumSwitchRy + (qSwitch - q) / dMinAnnual;
        return { tYr: t, rate: q, cumulative: cumRy * U.DAYS_PER_YEAR, nominalDeclineAnnual: dMinAnnual };
      }
      const q = baseArpsRate(qi, diAnnual, b, t);
      const cumRy = baseArpsCumRy(qi, diAnnual, b, t);
      const dInst = b > 0 ? diAnnual / (1.0 + b * diAnnual * t) : diAnnual;
      return { tYr: t, rate: q, cumulative: cumRy * U.DAYS_PER_YEAR, nominalDeclineAnnual: dInst };
    }

    let tEl, eur;
    if (useMod && qEcon < qSwitch) {
      tEl = tSwitch + Math.log(qSwitch / qEcon) / dMinAnnual;
      eur = (cumSwitchRy + (qSwitch - qEcon) / dMinAnnual) * U.DAYS_PER_YEAR;
    } else {
      tEl = baseArpsTimeToRate(qi, diAnnual, b, qEcon);
      eur = baseArpsCumRy(qi, diAnnual, b, tEl) * U.DAYS_PER_YEAR;
    }

    const dt = tMaxYr / steps;
    const points = [];
    for (let i = 0; i <= steps; i++) points.push(evalAt(i * dt));

    const warning = b > 1.0 && !useMod
      ? 'Hyperbolic exponent b > 1 yields infinite ultimate reserves; consider setting a terminal exponential decline (Dmin).'
      : null;

    return { regime, effectiveAnnualDecline: effDecline, switchTimeYr: tSwitch, timeToEconLimitYr: tEl, eur, forecastCumulative: points[points.length - 1].cumulative, points, warning };
  }

  const GL8_NODES = [
    -0.9602898564975363, -0.7966664774136267, -0.5255324099163290, -0.1834346424956498,
    0.1834346424956498, 0.5255324099163290, 0.7966664774136267, 0.9602898564975363,
  ];
  const GL8_WEIGHTS = [
    0.1012285362903763, 0.2223810344533745, 0.3137066458778873, 0.3626837833783620,
    0.3626837833783620, 0.3137066458778873, 0.2223810344533745, 0.1012285362903763,
  ];

  function pleCumSegment(qi, dHat, dInfDay, n, tauA, tauB, panels = 4) {
    if (tauB <= tauA) return 0;
    const halfN = 0.5 * n;
    const invHalfN = 2.0 / n;
    const sA = tauA ** halfN;
    const sB = tauB ** halfN;
    const ds = (sB - sA) / panels;
    let total = 0;
    for (let p = 0; p < panels; p++) {
      const lo = sA + p * ds;
      const hi = lo + ds;
      const mid = 0.5 * (lo + hi);
      const half = 0.5 * (hi - lo);
      let segSum = 0;
      for (let k = 0; k < GL8_NODES.length; k++) {
        const s = mid + half * GL8_NODES[k];
        const tau = s ** invHalfN;
        const exponent = dInfDay * tau + dHat * (s * s);
        const qVal = exponent < 700 ? qi * Math.exp(-exponent) : 0;
        const jac = invHalfN * (s ** (invHalfN - 1.0));
        segSum += GL8_WEIGHTS[k] * qVal * jac;
      }
      total += half * segSum;
    }
    return total;
  }

  function pleDeclineAnalysis({ qi, d1Day, n = 0.35, dInfDay = 0.00015, qEcon = 20, tMaxYr = 20, steps = 40 }) {
    validatePositive('Initial rate (qi)', qi);
    validatePositive('Day-1 decline constant (D1)', d1Day);
    if (!Number.isFinite(n) || n < 0.05 || n > 1.0) throw new Error('PLE time exponent n must be between 0.05 and 1.0.');
    if (!Number.isFinite(dInfDay) || dInfDay < 0) throw new Error('Terminal decline D∞ must be >= 0.');
    if (!Number.isFinite(qEcon) || qEcon <= 0 || qEcon >= qi) throw new Error('Economic limit must satisfy 0 < q_el < qi.');
    validatePositive('Forecast horizon', tMaxYr);

    const dHat = d1Day / n;
    const rateAtTau = (tau) => {
      const expVal = dInfDay * tau + dHat * (tau ** n);
      return expVal < 700 ? qi * Math.exp(-expVal) : 0;
    };

    const dtStep = tMaxYr / steps;
    const points = [];
    let cum = 0;
    let prevTau = 0;
    for (let i = 0; i <= steps; i++) {
      const tYr = i * dtStep;
      const tau = tYr * U.DAYS_PER_YEAR;
      if (i > 0) cum += pleCumSegment(qi, dHat, dInfDay, n, prevTau, tau, 4);
      const q = rateAtTau(tau);
      const dInstYr = U.DAYS_PER_YEAR * (dInfDay + d1Day * (Math.max(tau, 1.0) ** (n - 1.0)));
      points.push({ tYr, rate: q, cumulative: cum, nominalDeclineAnnual: dInstYr });
      prevTau = tau;
    }

    let tLo = 0, tHi = Math.max(1.0, tMaxYr);
    for (let i = 0; i < 40; i++) {
      if (rateAtTau(tHi * U.DAYS_PER_YEAR) <= qEcon) break;
      tHi *= 2.0;
    }
    for (let i = 0; i < 64; i++) {
      const mid = 0.5 * (tLo + tHi);
      if (rateAtTau(mid * U.DAYS_PER_YEAR) > qEcon) tLo = mid;
      else tHi = mid;
    }
    const tEl = 0.5 * (tLo + tHi);
    const eur = pleCumSegment(qi, dHat, dInfDay, n, 0, tEl * U.DAYS_PER_YEAR, 24);
    const effDecline = 1.0 - rateAtTau(U.DAYS_PER_YEAR) / qi;

    return {
      regime: 'Power Law Exponential (PLE)',
      effectiveAnnualDecline: effDecline,
      switchTimeYr: null,
      timeToEconLimitYr: tEl,
      eur,
      forecastCumulative: points[points.length - 1].cumulative,
      points,
      warning: null,
    };
  }

  function duongDeclineAnalysis({ q1, aDay = 1.0, m = 1.18, qEcon = 20, tMaxYr = 20, steps = 40 }) {
    validatePositive('Day-1 rate (q1)', q1);
    validatePositive('Intercept constant (a)', aDay);
    if (!Number.isFinite(m) || m <= 1.0 || m > 2.5) throw new Error('Duong slope m must satisfy 1.0 < m <= 2.5.');
    if (!Number.isFinite(qEcon) || qEcon <= 0 || qEcon >= q1) throw new Error('Economic limit must satisfy 0 < q_el < q1.');
    validatePositive('Forecast horizon', tMaxYr);

    const evalAtYr = (tYr) => {
      const tau = 1.0 + tYr * U.DAYS_PER_YEAR;
      const expArg = (aDay / (1.0 - m)) * ((tau ** (1.0 - m)) - 1.0);
      const expFactor = Math.exp(Math.min(expArg, 700));
      const q = q1 * (tau ** (-m)) * expFactor;
      const cum = (q1 / aDay) * (expFactor - 1.0);
      const dInstYr = U.DAYS_PER_YEAR * (m / tau - aDay * (tau ** (-m)));
      return { q, cum, dInstYr };
    };

    const dtStep = tMaxYr / steps;
    const points = [];
    for (let i = 0; i <= steps; i++) {
      const tYr = i * dtStep;
      const { q, cum, dInstYr } = evalAtYr(tYr);
      points.push({ tYr, rate: q, cumulative: cum, nominalDeclineAnnual: dInstYr });
    }

    const tauPeak = Math.max(1.0, (aDay / m) ** (1.0 / (m - 1.0)));
    const tPeakYr = (tauPeak - 1.0) / U.DAYS_PER_YEAR;

    let tLo = tPeakYr, tHi = Math.max(tPeakYr + 1.0, tMaxYr);
    for (let i = 0; i < 48; i++) {
      if (evalAtYr(tHi).q <= qEcon) break;
      tHi *= 2.0;
    }
    for (let i = 0; i < 64; i++) {
      const mid = 0.5 * (tLo + tHi);
      if (evalAtYr(mid).q > qEcon) tLo = mid;
      else tHi = mid;
    }
    const tEl = 0.5 * (tLo + tHi);
    const eur = evalAtYr(tEl).cum;
    const effDecline = 1.0 - evalAtYr(1.0).q / q1;

    const warning = aDay > m
      ? `With a (${aDay.toFixed(2)}/d) > m (${m.toFixed(2)}), Duong rate rises briefly to a flush peak at ${(tPeakYr * U.DAYS_PER_YEAR).toFixed(1)} days before declining.`
      : null;

    return {
      regime: 'Duong (2011)',
      effectiveAnnualDecline: effDecline,
      switchTimeYr: aDay > m ? tPeakYr : null,
      timeToEconLimitYr: tEl,
      eur,
      forecastCumulative: points[points.length - 1].cumulative,
      points,
      warning,
    };
  }

  /* ── 4. Near-Wellbore Flow Model + Hawkins Skin ─────────────────── */
  function hawkinsSkin(kMd, kSkinMd, rSkinFt, rWFt) {
    validatePositive('Matrix permeability (k)', kMd);
    validatePositive('Altered-zone permeability (ks)', kSkinMd);
    if (!Number.isFinite(rWFt) || rWFt <= 0 || !Number.isFinite(rSkinFt) || rSkinFt < rWFt) {
      throw new Error('Require altered-zone radius rs >= wellbore radius rw > 0.');
    }
    if (rSkinFt === rWFt || Math.abs(kMd - kSkinMd) < 1e-12) return 0;
    return (kMd / kSkinMd - 1.0) * Math.log(rSkinFt / rWFt);
  }

  function negEi(x) {
    if (!Number.isFinite(x) || x <= 0) throw new Error(`Ei argument must be > 0 (got ${x})`);
    if (x < 1e-4) return -EULER_GAMMA - Math.log(x) + x;
    if (x <= 1.0) {
      let total = -EULER_GAMMA - Math.log(x);
      let term = 1.0;
      for (let n = 1; n < 30; n++) {
        term *= -x / n;
        const add = term / n;
        total -= add;
        if (Math.abs(add) < 1e-12) break;
      }
      return Math.max(0, total);
    }
    if (x > 40.0) return 0;
    const num = x ** 4 + 8.5733287401 * (x ** 3) + 18.0590169730 * (x ** 2) + 8.6347608925 * x + 0.2677737343;
    const den = x ** 4 + 9.5733223454 * (x ** 3) + 25.6329561486 * (x ** 2) + 21.0996530827 * x + 3.9584969228;
    return (Math.exp(-x) / x) * (num / den);
  }

  function radiusOfInvestigationFt(kMd, timeHr, porosity, muCp, ct1Psi) {
    return Math.sqrt((kMd * timeHr) / (DIFFUSIVITY_CONST * porosity * muCp * ct1Psi));
  }

  function buildLogRadii(rw, rs, re, nPoints) {
    const set = new Set([rw, re]);
    if (rw < rs && rs < re) set.add(rs);
    const lo = Math.log(rw), hi = Math.log(re);
    for (let i = 0; i < nPoints; i++) set.add(Math.exp(lo + (hi - lo) * (i / Math.max(1, nPoints - 1))));
    return [...set].sort((a, b) => a - b);
  }

  function nearWellboreOilFlow({ kMd, hFt, pResPsia, pwfPsia, muCp, boRbStb, reFt = 1000, rwFt = 0.354, skin = null, kSkinMd = null, rSkinFt = null, regime = 'transient', timeHr = 72, porosity = 0.20, ct1Psi = 1.5e-5, profilePoints = 36 }) {
    validatePositive('Permeability (k)', kMd);
    validatePositive('Net pay (h)', hFt);
    validatePositive('Viscosity (μ)', muCp);
    validatePositive('Oil FVF (Bo)', boRbStb);
    if (reFt <= rwFt || rwFt <= 0) throw new Error('Require re > rw > 0.');
    const dp = pResPsia - pwfPsia;
    if (dp <= 0) throw new Error('Reservoir pressure must exceed bottomhole flowing pressure (Pwf).');

    const useZone = kSkinMd !== null && rSkinFt !== null && kSkinMd > 0 && rSkinFt >= rwFt;
    const s = useZone ? hawkinsSkin(kMd, kSkinMd, rSkinFt, rwFt) : (skin || 0);

    let idealDenom, rInv = null;
    if (regime === 'steady_state') idealDenom = Math.log(reFt / rwFt);
    else if (regime === 'pseudo_steady_state') idealDenom = Math.log(reFt / rwFt) - 0.75;
    else if (regime === 'transient') {
      validatePositive('Flowing time', timeHr);
      validatePositive('Porosity', porosity);
      validatePositive('Total compressibility (ct)', ct1Psi);
      const uRw = (DIFFUSIVITY_CONST * porosity * muCp * ct1Psi * (rwFt ** 2)) / (kMd * timeHr);
      idealDenom = 0.5 * negEi(uRw);
      rInv = radiusOfInvestigationFt(kMd, timeHr, porosity, muCp, ct1Psi);
    } else throw new Error(`Unsupported regime: ${regime}`);

    const denom = idealDenom + s;
    if (denom <= 0) throw new Error(`Total flow denominator (${denom.toFixed(3)}) must be > 0.`);

    const q = (OIL_DARCY_CONST * kMd * hFt * dp) / (muCp * boRbStb * denom);
    const qIdeal = (OIL_DARCY_CONST * kMd * hFt * dp) / (muCp * boRbStb * idealDenom);
    const pi = q / dp;
    const skinDp = (q * muCp * boRbStb * s) / (OIL_DARCY_CONST * kMd * hFt);
    const fe = idealDenom / denom;
    const rWa = rwFt * Math.exp(-s);

    const rsEff = useZone && rSkinFt > rwFt ? Math.min(rSkinFt, reFt) : rwFt;
    const radii = buildLogRadii(rwFt, rsEff, reFt, profilePoints);
    const coeffDp = (q * muCp * boRbStb) / (OIL_DARCY_CONST * kMd * hFt);
    const profile = radii.map((r) => {
      let pR;
      if (regime === 'transient') {
        const uR = (DIFFUSIVITY_CONST * porosity * muCp * ct1Psi * (r ** 2)) / (kMd * timeHr);
        const pBase = pResPsia - coeffDp * (0.5 * negEi(uR));
        if (useZone && r < rsEff) pR = pBase - coeffDp * (kMd / kSkinMd - 1.0) * Math.log(rsEff / r);
        else if (!useZone && r === rwFt) pR = pwfPsia;
        else pR = pBase;
      } else {
        if (useZone && r <= rsEff) pR = pwfPsia + coeffDp * (kMd / kSkinMd) * Math.log(r / rwFt);
        else pR = pwfPsia + skinDp + coeffDp * Math.log(r / rwFt);
        if (r === rwFt) pR = pwfPsia;
      }
      pR = Math.max(0, Math.min(pR, pResPsia));
      return { radiusFt: r, pressurePsia: pR, inSkinZone: useZone && rSkinFt > rwFt && r <= rsEff };
    });

    return { regime, rateStbD: q, idealRateStbD: qIdeal, productivityIndex: pi, drawdownPsi: dp, skin: s, skinDpPsi: skinDp, flowEfficiency: fe, effectiveRwFt: rWa, rInvFt: rInv, profile };
  }

  function nearWellboreGasFlow({ kMd, hFt, pResPsia, pwfPsia, muGCp, zAvg, temperatureF, reFt = 1000, rwFt = 0.354, skin = null, kSkinMd = null, rSkinFt = null, regime = 'transient', timeHr = 72, porosity = 0.16, ct1Psi = 2.5e-4, profilePoints = 36 }) {
    validatePositive('Permeability (k)', kMd);
    validatePositive('Net pay (h)', hFt);
    validatePositive('Gas viscosity (μg)', muGCp);
    validatePositive('Average Z-factor', zAvg);
    const tempR = U.fToR(temperatureF);
    if (reFt <= rwFt || rwFt <= 0 || pResPsia <= pwfPsia || pwfPsia < 0 || tempR <= 0) {
      throw new Error('Invalid geometry, pressure, or temperature inputs.');
    }

    const useZone = kSkinMd !== null && rSkinFt !== null && kSkinMd > 0 && rSkinFt >= rwFt;
    const s = useZone ? hawkinsSkin(kMd, kSkinMd, rSkinFt, rwFt) : (skin || 0);

    let idealDenom, rInv = null;
    if (regime === 'steady_state') idealDenom = Math.log(reFt / rwFt);
    else if (regime === 'pseudo_steady_state') idealDenom = Math.log(reFt / rwFt) - 0.75;
    else if (regime === 'transient') {
      const uRw = (DIFFUSIVITY_CONST * porosity * muGCp * ct1Psi * (rwFt ** 2)) / (kMd * timeHr);
      idealDenom = 0.5 * negEi(uRw);
      rInv = radiusOfInvestigationFt(kMd, timeHr, porosity, muGCp, ct1Psi);
    } else throw new Error(`Unsupported regime: ${regime}`);

    const denom = idealDenom + s;
    if (denom <= 0) throw new Error(`Total flow denominator (${denom.toFixed(3)}) must be > 0.`);

    const dp2 = pResPsia ** 2 - pwfPsia ** 2;
    const coeff = (kMd * hFt) / (GAS_DARCY_DIVISOR * muGCp * zAvg * tempR);
    const qMscf = (coeff * dp2) / denom;
    const qIdeal = (coeff * dp2) / idealDenom;
    const fe = idealDenom / denom;
    const rWa = rwFt * Math.exp(-s);

    const rsEff = useZone && rSkinFt > rwFt ? Math.min(rSkinFt, reFt) : rwFt;
    const radii = buildLogRadii(rwFt, rsEff, reFt, profilePoints);
    const skinDp2 = (qMscf * s) / coeff;
    const profile = radii.map((r) => {
      let p2R;
      if (regime === 'transient') {
        const uR = (DIFFUSIVITY_CONST * porosity * muGCp * ct1Psi * (r ** 2)) / (kMd * timeHr);
        const p2Base = pResPsia ** 2 - (qMscf / coeff) * (0.5 * negEi(uR));
        if (useZone && r < rsEff) p2R = p2Base - (qMscf / coeff) * (kMd / kSkinMd - 1.0) * Math.log(rsEff / r);
        else if (!useZone && r === rwFt) p2R = pwfPsia ** 2;
        else p2R = p2Base;
      } else {
        if (useZone && r <= rsEff) p2R = pwfPsia ** 2 + (qMscf / coeff) * (kMd / kSkinMd) * Math.log(r / rwFt);
        else p2R = pwfPsia ** 2 + skinDp2 + (qMscf / coeff) * Math.log(r / rwFt);
        if (r === rwFt) p2R = pwfPsia ** 2;
      }
      const pR = Math.sqrt(Math.max(0, Math.min(p2R, pResPsia ** 2)));
      return { radiusFt: r, pressurePsia: pR, inSkinZone: useZone && rSkinFt > rwFt && r <= rsEff };
    });

    return { regime, rateMscfD: qMscf, rateMmscfD: qMscf / 1000.0, idealRateMscfD: qIdeal, drawdownPsi: pResPsia - pwfPsia, skin: s, flowEfficiency: fe, effectiveRwFt: rWa, rInvFt: rInv, profile };
  }

  /* ── 5. MDT Analysis & General PVT ──────────────────────────────── */
  function inferFluidFromGradient(gradPsiFt) {
    if (gradPsiFt < 0.20) return 'Gas';
    if (gradPsiFt < 0.41) return 'Oil';
    return 'Water';
  }

  function contactLabel(a, b) {
    const pair = [a, b].sort().join('+');
    if (pair === 'Gas+Oil') return 'GOC';
    if (pair === 'Oil+Water') return 'OWC';
    if (pair === 'Gas+Water') return 'GWC';
    return 'Contact';
  }

  function analyzeMdt(points) {
    if (!Array.isArray(points) || points.length < 2) throw new Error('At least 2 MDT stations are required.');
    const grouped = new Map();
    for (const row of points) {
      const tvd = Number(row.tvdFt);
      const p = Number(row.pressurePsia);
      const zone = String(row.zone || 'Zone 1').trim() || 'Zone 1';
      if (!Number.isFinite(tvd) || tvd <= 0 || !Number.isFinite(p) || p <= 0) continue;
      if (!grouped.has(zone)) grouped.set(zone, []);
      grouped.get(zone).push({ tvd, p });
    }

    const zones = [];
    for (const [zone, pts] of grouped.entries()) {
      if (pts.length < 2) continue;
      const n = pts.length;
      const xm = pts.reduce((a, b) => a + b.tvd, 0) / n;
      const ym = pts.reduce((a, b) => a + b.p, 0) / n;
      let sxx = 0, sxy = 0, sst = 0, ssr = 0;
      for (const pt of pts) { sxx += (pt.tvd - xm) ** 2; sxy += (pt.tvd - xm) * (pt.p - ym); }
      if (sxx <= 0) continue;
      const slope = sxy / sxx;
      const intercept = ym - slope * xm;
      for (const pt of pts) { sst += (pt.p - ym) ** 2; ssr += (pt.p - (intercept + slope * pt.tvd)) ** 2; }
      const rSquared = sst > 0 ? 1 - ssr / sst : 1;
      zones.push({
        zone, count: n, meanTvdFt: xm,
        minTvdFt: Math.min(...pts.map((pt) => pt.tvd)),
        maxTvdFt: Math.max(...pts.map((pt) => pt.tvd)),
        gradientPsiFt: slope, interceptPsia: intercept,
        densityGCc: slope / PSI_FT_PER_GCC, densityLbFt3: slope * 144.0,
        rSquared, inferredFluid: inferFluidFromGradient(slope),
      });
    }

    if (!zones.length) throw new Error('Each zone needs at least 2 distinct TVD stations to compute a gradient.');
    zones.sort((a, b) => a.meanTvdFt - b.meanTvdFt);

    const contacts = [];
    for (let i = 0; i < zones.length - 1; i++) {
      const za = zones[i], zb = zones[i + 1];
      const dg = za.gradientPsiFt - zb.gradientPsiFt;
      if (Math.abs(dg) < 1e-4) continue;
      const tvdC = (zb.interceptPsia - za.interceptPsia) / dg;
      const pC = za.interceptPsia + za.gradientPsiFt * tvdC;
      if (tvdC > 0 && pC > 0) {
        contacts.push({
          upperZone: za.zone, lowerZone: zb.zone,
          contactType: contactLabel(za.inferredFluid, zb.inferredFluid),
          contactTvdFt: tvdC, contactPressurePsia: pC,
        });
      }
    }
    return { zones, contacts };
  }

  function oilGravityProperties({ api = null, sg = null }) {
    let apiVal, sgVal;
    if (api !== null) { apiVal = api; sgVal = apiToSg(api); }
    else if (sg !== null) { sgVal = sg; apiVal = sgToApi(sg); }
    else throw new Error('Provide either API or SG.');
    const densityLbFt3 = sgVal * 62.42796;
    const densityKgM3 = U.lbft3ToKgm3(densityLbFt3);
    const densityPpg = sgVal * 8.3454;
    let classification = 'Condensate / Ultra-Light';
    if (apiVal < 10) classification = 'Extra Heavy Oil';
    else if (apiVal < 22.3) classification = 'Heavy Oil';
    else if (apiVal < 31.1) classification = 'Medium Oil';
    else if (apiVal < 45) classification = 'Light Oil';
    return { api: apiVal, sg: sgVal, densityGCc: sgVal, densityLbFt3, densityKgM3, densityPpg, classification };
  }

  function gasGravityProperties(gasGravity) {
    if (!Number.isFinite(gasGravity) || gasGravity < 0.5 || gasGravity > 2.5) throw new Error('Gas gravity must be between 0.5 and 2.5.');
    const apparentMw = gasGravity * U.MW_AIR;
    const stdDensityLbFt3 = (U.P_SC_PSIA * apparentMw) / (U.R_GAS_FIELD * U.T_SC_R);
    return {
      gasGravity, apparentMw, stdDensityLbFt3,
      stdDensityKgM3: U.lbft3ToKgm3(stdDensityLbFt3),
      specificVolumeFt3Lb: 1.0 / stdDensityLbFt3,
      scfPerLbmol: (U.R_GAS_FIELD * U.T_SC_R) / U.P_SC_PSIA,
    };
  }

  function hydrostaticGradient(mudWeightPpg, tvdFt) {
    validatePositive('Mud weight', mudWeightPpg);
    if (tvdFt < 0) throw new Error('TVD must be >= 0.');
    const gradPsiFt = 0.052 * mudWeightPpg;
    const pressurePsi = gradPsiFt * tvdFt;
    return {
      mudWeightPpg, sg: mudWeightPpg / 8.3454,
      gradientPsiFt: gradPsiFt,
      gradientBarM: gradPsiFt * (U.PSI_TO_BAR / U.FT_TO_M),
      pressurePsi, pressureBar: pressurePsi * U.PSI_TO_BAR,
    };
  }

  function geothermalTemperature(surfaceTempF, bhtF, totalTvdFt, targetTvdFt) {
    validatePositive('Total TVD', totalTvdFt);
    const gradFPerFt = (bhtF - surfaceTempF) / totalTvdFt;
    const targetTempF = surfaceTempF + gradFPerFt * targetTvdFt;
    return {
      gradientFPer100ft: gradFPerFt * 100.0,
      gradientCPer100m: gradFPerFt * (5.0 / 9.0) / U.FT_TO_M * 100.0,
      targetTempF, targetTempC: U.fToC(targetTempF),
    };
  }

  /* ── 6. Monte Carlo Probabilistic Volumetrics (Mulberry32) ──────── */
  function createMulberry32(seed = 42) {
    let state = seed >>> 0;
    return () => {
      state = (state + 0x6D2B79F5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296.0;
    };
  }

  const Z90 = 1.2815515655446004;

  function erfApprox(x) {
    const sign = x >= 0 ? 1.0 : -1.0;
    const ax = Math.abs(x);
    const t = 1.0 / (1.0 + 0.3275911 * ax);
    const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t;
    return sign * (1.0 - poly * Math.exp(-ax * ax));
  }

  function normCdf(x) {
    return 0.5 * (1.0 + erfApprox(x / Math.SQRT2));
  }

  function normPpf(pIn) {
    const p = Math.min(1.0 - 1e-12, Math.max(1e-12, pIn));
    const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
      1.383577518672690e2, -3.066479806614716e1, 2.506628277459239e0];
    const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
      6.680131188771972e1, -1.328068155288572e1];
    const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838e0,
      -2.549732539343734e0, 4.374664141464968e0, 2.938163982698783e0];
    const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996e0,
      3.754408661907416e0];
    const pLow = 0.02425;
    const pHigh = 1.0 - pLow;
    if (p < pLow) {
      const q = Math.sqrt(-2.0 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
        ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1.0);
    }
    if (p <= pHigh) {
      const q = p - 0.5;
      const r = q * q;
      return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) /
        (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1.0);
    }
    const q = Math.sqrt(-2.0 * Math.log(1.0 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
      ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1.0);
  }

  function randn(rng) {
    const u1 = Math.max(1e-12, rng());
    const u2 = rng();
    return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
  }

  function sampleDistFromU(u, spec, loBound, hiBound) {
    const dist = String((spec && spec.dist) || 'triangular').toLowerCase();
    const low = Number(spec.low);
    const high = Number(spec.high);
    const mode = spec.mode !== undefined ? Number(spec.mode) : 0.5 * (low + high);
    if (!Number.isFinite(low) || !Number.isFinite(high) || high < low) {
      throw new Error(`Distribution high (${high}) must be >= low (${low}).`);
    }
    const uC = Math.min(1.0 - 1e-12, Math.max(1e-12, u));
    let val;
    if (dist === 'uniform') {
      val = low + uC * (high - low);
    } else if (dist === 'normal') {
      if (high === low) val = low;
      else {
        const std = Math.max(1e-12, (high - low) / 4.0);
        const cdfLo = normCdf((low - mode) / std);
        const cdfHi = normCdf((high - mode) / std);
        const pTrunc = cdfLo + uC * Math.max(1e-12, cdfHi - cdfLo);
        val = Math.min(high, Math.max(low, mode + std * normPpf(pTrunc)));
      }
    } else if (dist === 'lognormal') {
      if (low <= 0) throw new Error(`Lognormal low (P90) must be > 0 (got ${low}).`);
      if (high === low) val = low;
      else {
        const lnLo = Math.log(low), lnHi = Math.log(high);
        const muLn = 0.5 * (lnLo + lnHi);
        const sigmaLn = (lnHi - lnLo) / (2.0 * Z90);
        val = Math.exp(muLn + sigmaLn * normPpf(uC));
      }
    } else {
      if (high === low) val = low;
      else {
        const modeC = Math.min(high, Math.max(low, mode));
        const fc = (modeC - low) / (high - low);
        val = uC < fc
          ? low + Math.sqrt(uC * (high - low) * (modeC - low))
          : high - Math.sqrt((1.0 - uC) * (high - low) * (high - modeC));
      }
    }
    return Math.min(hiBound, Math.max(loBound, val));
  }

  function sampleDist(rng, spec, loBound, hiBound) {
    const dist = String((spec && spec.dist) || 'triangular').toLowerCase();
    const low = Number(spec.low);
    const high = Number(spec.high);
    const mode = spec.mode !== undefined ? Number(spec.mode) : 0.5 * (low + high);
    if (!Number.isFinite(low) || !Number.isFinite(high) || high < low) {
      throw new Error(`Distribution high (${high}) must be >= low (${low}).`);
    }
    let val;
    if (dist === 'uniform') {
      val = low + rng() * (high - low);
    } else if (dist === 'normal') {
      const z = randn(rng);
      const std = Math.max(0.0, (high - low) / 4.0);
      val = Math.min(high, Math.max(low, mode + z * std));
    } else if (dist === 'lognormal') {
      if (low <= 0) throw new Error(`Lognormal low (P90) must be > 0 (got ${low}).`);
      if (high === low) val = low;
      else {
        const lnLo = Math.log(low), lnHi = Math.log(high);
        const muLn = 0.5 * (lnLo + lnHi);
        const sigmaLn = (lnHi - lnLo) / (2.0 * Z90);
        val = Math.exp(muLn + sigmaLn * randn(rng));
      }
    } else {
      if (high === low) val = low;
      else {
        const modeC = Math.min(high, Math.max(low, mode));
        const u = rng();
        const fc = (modeC - low) / (high - low);
        val = u < fc
          ? low + Math.sqrt(u * (high - low) * (modeC - low))
          : high - Math.sqrt((1.0 - u) * (high - low) * (high - modeC));
      }
    }
    return Math.min(hiBound, Math.max(loBound, val));
  }

  function cholesky6(matrix) {
    const n = matrix.length;
    const L = Array.from({ length: n }, () => new Array(n).fill(0.0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= i; j++) {
        let s = 0;
        for (let k = 0; k < j; k++) s += L[i][k] * L[j][k];
        if (i === j) {
          const diag = matrix[i][i] - s;
          if (diag <= 1e-10) {
            throw new Error('Correlation matrix is not positive definite. Reduce correlation magnitudes.');
          }
          L[i][j] = Math.sqrt(diag);
        } else {
          L[i][j] = (matrix[i][j] - s) / L[j][j];
        }
      }
    }
    return L;
  }

  function validateCorrelations(correlations) {
    if (!correlations) return { phiSw: 0, phiH: 0, aH: 0, hasCorr: false };
    const phiSw = Number(correlations.phiSw !== undefined ? correlations.phiSw : (correlations.phi_sw || 0));
    const phiH = Number(correlations.phiH !== undefined ? correlations.phiH : (correlations.phi_h || 0));
    const aH = Number(correlations.aH !== undefined ? correlations.aH : (correlations.a_h || 0));
    for (const [name, val] of [['phi_sw', phiSw], ['phi_h', phiH], ['a_h', aH]]) {
      if (!Number.isFinite(val) || Math.abs(val) > 0.95) {
        throw new Error(`Correlation ${name} must be between -0.95 and 0.95 (got ${val}).`);
      }
    }
    return { phiSw, phiH, aH, hasCorr: (phiSw !== 0 || phiH !== 0 || aH !== 0) };
  }

  function rankData(vals) {
    const n = vals.length;
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => vals[a] - vals[b]);
    const ranks = new Array(n);
    let i = 0;
    while (i < n) {
      let j = i;
      const v = vals[order[i]];
      while (j + 1 < n && vals[order[j + 1]] === v) j++;
      const avgRank = 0.5 * (i + j) + 1.0;
      for (let k = i; k <= j; k++) ranks[order[k]] = avgRank;
      i = j + 1;
    }
    return ranks;
  }

  function spearmanRho(xs, ys) {
    const n = xs.length;
    if (n < 2) return 0;
    const rx = rankData(xs);
    const ry = rankData(ys);
    let sx = 0, sy = 0;
    for (let i = 0; i < n; i++) { sx += rx[i]; sy += ry[i]; }
    const mx = sx / n, my = sy / n;
    let num = 0, dx2 = 0, dy2 = 0;
    for (let i = 0; i < n; i++) {
      const dx = rx[i] - mx, dy = ry[i] - my;
      num += dx * dy; dx2 += dx * dx; dy2 += dy * dy;
    }
    const denom = Math.sqrt(dx2 * dy2);
    return denom > 0 ? num / denom : 0;
  }

  function computeSpearmanSensitivity(inputSeries, outputs) {
    const raw = inputSeries.map(([label, xs]) => ({ parameter: label, rho: spearmanRho(xs, outputs) }));
    const sumSq = raw.reduce((acc, d) => acc + d.rho * d.rho, 0);
    return raw
      .map((d) => ({ parameter: d.parameter, rho: d.rho, variancePct: sumSq > 0 ? ((d.rho * d.rho) / sumSq) * 100.0 : 0 }))
      .sort((a, b) => Math.abs(b.rho) - Math.abs(a.rho));
  }

  function percentileSorted(sortedVals, pFrac) {
    const n = sortedVals.length;
    if (!n) return 0;
    if (n === 1) return sortedVals[0];
    const idx = pFrac * (n - 1);
    const lo = Math.floor(idx);
    const hi = Math.min(n - 1, lo + 1);
    return sortedVals[lo] + (idx - lo) * (sortedVals[hi] - sortedVals[lo]);
  }

  function summarizeSamples(samples, bins = 24, sensitivity = []) {
    const n = samples.length;
    const s = [...samples].sort((a, b) => a - b);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += s[i];
    const mean = sum / n;
    let varSum = 0;
    for (let i = 0; i < n; i++) varSum += (s[i] - mean) ** 2;
    const std = Math.sqrt(varSum / n);

    const p99 = percentileSorted(s, 0.01);
    const p90 = percentileSorted(s, 0.10);
    const p75 = percentileSorted(s, 0.25);
    const p50 = percentileSorted(s, 0.50);
    const p25 = percentileSorted(s, 0.75);
    const p10 = percentileSorted(s, 0.90);
    const p01 = percentileSorted(s, 0.99);

    const vMin = s[0], vMax = s[n - 1];
    const span = vMax - vMin;
    const binW = span > 0 ? span / bins : 1.0;
    const counts = new Array(bins).fill(0);
    for (let i = 0; i < n; i++) {
      let idx = span > 0 ? Math.floor((s[i] - vMin) / binW) : 0;
      if (idx >= bins) idx = bins - 1;
      counts[idx]++;
    }

    const histogram = [];
    let cumBelow = 0;
    for (let i = 0; i < bins; i++) {
      const cnt = counts[i];
      const x0 = vMin + i * binW;
      const x1 = x0 + binW;
      histogram.push({
        x0, x1, mid: 0.5 * (x0 + x1),
        count: cnt,
        freqPct: (cnt / n) * 100.0,
        exceedPct: Math.max(0, (1.0 - (cumBelow + 0.5 * cnt) / n) * 100.0),
      });
      cumBelow += cnt;
    }

    const exceedanceCurve = [];
    for (let i = 0; i <= 50; i++) {
      exceedanceCurve.push({ value: percentileSorted(s, i / 50.0), exceedPct: (1.0 - i / 50.0) * 100.0 });
    }

    return {
      mean, std, min: vMin, max: vMax,
      p99, p90, p75, p50, p25, p10, p01,
      p10P90Ratio: p90 > 0 ? p10 / p90 : 0,
      histogram, exceedanceCurve, sensitivity,
    };
  }

  function validateMcControls(iterations, bins) {
    if (!Number.isFinite(iterations) || iterations < 100 || iterations > 50000) {
      throw new Error(`Iterations must be between 100 and 50,000 (got ${iterations}).`);
    }
    if (!Number.isFinite(bins) || bins < 5 || bins > 60) {
      throw new Error(`Histogram bins must be between 5 and 60 (got ${bins}).`);
    }
  }

  function drawMcInputs(rng, specs, L) {
    if (!L) return specs.map(([sp, lo, hi]) => sampleDist(rng, sp, lo, hi));
    const z = [randn(rng), randn(rng), randn(rng), randn(rng), randn(rng), randn(rng)];
    const out = new Array(6);
    for (let i = 0; i < 6; i++) {
      let y = 0;
      for (let k = 0; k <= i; k++) y += L[i][k] * z[k];
      const u = normCdf(y);
      const [sp, lo, hi] = specs[i];
      out[i] = sampleDistFromU(u, sp, lo, hi);
    }
    return out;
  }

  function monteCarloOilVolumetrics({ areaAcres, netPayFt, porosity, sw, boRbStb, recoveryFactor, iterations = 5000, seed = 42, bins = 24, correlations = null }) {
    validateMcControls(iterations, bins);
    const { phiSw, phiH, aH, hasCorr } = validateCorrelations(correlations);
    const L = hasCorr ? cholesky6([
      [1, aH, 0, 0, 0, 0],
      [aH, 1, phiH, 0, 0, 0],
      [0, phiH, 1, phiSw, 0, 0],
      [0, 0, phiSw, 1, 0, 0],
      [0, 0, 0, 0, 1, 0],
      [0, 0, 0, 0, 0, 1],
    ]) : null;
    const specs = [
      [areaAcres, 1e-6, 1e9],
      [netPayFt, 1e-6, 1e6],
      [porosity, 1e-4, 0.99],
      [sw, 0.0, 0.99],
      [boRbStb, 0.5, 10.0],
      [recoveryFactor, 0.0, 1.0],
    ];
    const rng = createMulberry32(seed);
    const aArr = new Array(iterations), hArr = new Array(iterations), phiArr = new Array(iterations);
    const swArr = new Array(iterations), boArr = new Array(iterations), rfArr = new Array(iterations);
    const ooipSamples = new Array(iterations), eurSamples = new Array(iterations);
    for (let i = 0; i < iterations; i++) {
      const [a, h, phi, swV, bo, rf] = drawMcInputs(rng, specs, L);
      const ooip = (VOLUMETRIC_OIL_FACTOR * a * h * phi * (1.0 - swV)) / (bo * 1e6);
      aArr[i] = a; hArr[i] = h; phiArr[i] = phi; swArr[i] = swV; boArr[i] = bo; rfArr[i] = rf;
      ooipSamples[i] = ooip;
      eurSamples[i] = ooip * rf;
    }
    const ipSeries = [['Area', aArr], ['Net Pay', hArr], ['Porosity (φ)', phiArr], ['Water Sat (Sw)', swArr], ['Oil FVF (Bo)', boArr]];
    const recSeries = [...ipSeries, ['Recovery Factor', rfArr]];
    return {
      iterations, seed,
      correlations: { phiSw, phiH, aH },
      inPlace: summarizeSamples(ooipSamples, bins, computeSpearmanSensitivity(ipSeries, ooipSamples)),
      recoverable: summarizeSamples(eurSamples, bins, computeSpearmanSensitivity(recSeries, eurSamples)),
    };
  }

  function monteCarloGasVolumetrics({ areaAcres, netPayFt, porosity, sw, bgRcfScf, recoveryFactor, iterations = 5000, seed = 42, bins = 24, correlations = null }) {
    validateMcControls(iterations, bins);
    const { phiSw, phiH, aH, hasCorr } = validateCorrelations(correlations);
    const L = hasCorr ? cholesky6([
      [1, aH, 0, 0, 0, 0],
      [aH, 1, phiH, 0, 0, 0],
      [0, phiH, 1, phiSw, 0, 0],
      [0, 0, phiSw, 1, 0, 0],
      [0, 0, 0, 0, 1, 0],
      [0, 0, 0, 0, 0, 1],
    ]) : null;
    const specs = [
      [areaAcres, 1e-6, 1e9],
      [netPayFt, 1e-6, 1e6],
      [porosity, 1e-4, 0.99],
      [sw, 0.0, 0.99],
      [bgRcfScf, 1e-5, 1.0],
      [recoveryFactor, 0.0, 1.0],
    ];
    const rng = createMulberry32(seed);
    const aArr = new Array(iterations), hArr = new Array(iterations), phiArr = new Array(iterations);
    const swArr = new Array(iterations), bgArr = new Array(iterations), rfArr = new Array(iterations);
    const ogipSamples = new Array(iterations), eurSamples = new Array(iterations);
    for (let i = 0; i < iterations; i++) {
      const [a, h, phi, swV, bg, rf] = drawMcInputs(rng, specs, L);
      const ogip = (U.ACRE_TO_SQFT * a * h * phi * (1.0 - swV)) / (bg * 1e9);
      aArr[i] = a; hArr[i] = h; phiArr[i] = phi; swArr[i] = swV; bgArr[i] = bg; rfArr[i] = rf;
      ogipSamples[i] = ogip;
      eurSamples[i] = ogip * rf;
    }
    const ipSeries = [['Area', aArr], ['Net Pay', hArr], ['Porosity (φ)', phiArr], ['Water Sat (Sw)', swArr], ['Gas FVF (Bg)', bgArr]];
    const recSeries = [...ipSeries, ['Recovery Factor', rfArr]];
    return {
      iterations, seed,
      correlations: { phiSw, phiH, aH },
      inPlace: summarizeSamples(ogipSamples, bins, computeSpearmanSensitivity(ipSeries, ogipSamples)),
      recoverable: summarizeSamples(eurSamples, bins, computeSpearmanSensitivity(recSeries, eurSamples)),
    };
  }

  return {
    calculateOOIP, ooipSensitivity, calculateOGIP,
    monteCarloOilVolumetrics, monteCarloGasVolumetrics,
    apiToSg, sgToApi, suttonPseudocritical, wichertAzizCorrection, papayZFactor, dakZFactor,
    calculateGasProperties, leeGonzalezEakinViscosity, recombinedWellstreamGravity,
    standingBubblePoint, standingRs, standingBo, vasquezBeggsCo, beggsRobinsonViscosity,
    classifyReservoirFluid, analyzeGasFluid, analyzeOilFluid,
    arpsDeclineAnalysis, pleDeclineAnalysis, duongDeclineAnalysis,
    hawkinsSkin, negEi, radiusOfInvestigationFt, nearWellboreOilFlow, nearWellboreGasFlow,
    inferFluidFromGradient, analyzeMdt,
    oilGravityProperties, gasGravityProperties, hydrostaticGradient, geothermalTemperature,
  };
});
