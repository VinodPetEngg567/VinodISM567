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

  /* ── 2. Gas PVT & DAK Z-Factor ──────────────────────────────────── */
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
    return (
      1.0 -
      (3.52 * pPr) / (10.0 ** (0.9813 * tPr)) +
      (0.274 * (pPr ** 2)) / (10.0 ** (0.8157 * tPr))
    );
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
      if (Math.abs(dg) < 1e-12) {
        rhoR *= 0.8;
        continue;
      }
      let nextRho = rhoR - g / dg;
      if (nextRho <= 1e-8) nextRho = 0.5 * rhoR;
      else if (nextRho > 3.5) nextRho = 0.5 * (rhoR + 3.5);
      if (Math.abs(nextRho - rhoR) < tol) {
        rhoR = nextRho;
        break;
      }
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
    const rhoR = (0.27 * pPr) / (zFactor * tPr);

    const bgRcfScf = (U.P_SC_PSIA / U.T_SC_R) * ((zFactor * tempR) / pressurePsia);
    const bgRbMscf = (bgRcfScf * 1000.0) / U.CUFT_PER_BBL;
    const expansionFactorScfRcf = 1.0 / bgRcfScf;
    const mwGas = gasGravity * U.MW_AIR;
    const gasDensityLbFt3 = (pressurePsia * mwGas) / (zFactor * U.R_GAS_FIELD * tempR);

    const dp = Math.max(0.01, pressurePsia * 1e-4);
    const pPlus = pressurePsia + dp;
    const pMinus = Math.max(1e-3, pressurePsia - dp);
    const zPlus = dakZFactor(pPlus / pPc, tPr);
    const zMinus = dakZFactor(pMinus / pPc, tPr);
    const dzDp = (zPlus - zMinus) / (pPlus - pMinus);
    const cg1Psi = 1.0 / pressurePsia - (1.0 / zFactor) * dzDp;

    const warnings = [];
    if (tPr < 1.0 || tPr > 3.0) warnings.push(`Tpr = ${tPr.toFixed(2)} is outside DAK range (1.0–3.0).`);
    if (pPr > 30.0) warnings.push(`Ppr = ${pPr.toFixed(2)} exceeds DAK limit (30.0).`);
    if (gasGravity < 0.57 || gasGravity > 1.68) warnings.push(`Gas gravity ${gasGravity.toFixed(2)} is outside Sutton range (0.57–1.68).`);

    return {
      zFactor,
      zPapay,
      pPcPsia: pPc,
      tPcR: tPc,
      pPr,
      tPr,
      rhoR,
      bgRcfScf,
      bgRbMscf,
      expansionFactorScfRcf,
      gasDensityLbFt3,
      cg1Psi,
      warning: warnings.length ? warnings.join(' ') : null,
    };
  }

  function zFactorIsotherm({ temperatureF, gasGravity = 0.70, yCo2 = 0, yH2s = 0, pMaxPsia = 6000, points = 36 }) {
    const pMin = 50.0;
    const step = (pMaxPsia - pMin) / Math.max(1, points - 1);
    const out = [];
    for (let i = 0; i < points; i++) {
      const p = pMin + i * step;
      const res = calculateGasProperties({ pressurePsia: p, temperatureF, gasGravity, yCo2, yH2s });
      out.push({ pressurePsia: p, pPr: res.pPr, zFactor: res.zFactor });
    }
    return out;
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
    const effDecline = b === 0
      ? 1 - Math.exp(-diAnnual)
      : Math.abs(b - 1) < 1e-9
        ? 1 - 1 / (1 + diAnnual)
        : 1 - ((1 + b * diAnnual) ** (-1 / b));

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

    return {
      regime,
      effectiveAnnualDecline: effDecline,
      switchTimeYr: tSwitch,
      timeToEconLimitYr: tEl,
      eur,
      forecastCumulative: points[points.length - 1].cumulative,
      points,
      warning,
    };
  }

  /* ── 4. Darcy Radial Flow ───────────────────────────────────────── */
  function geometryDenom(reFt, rwFt, skin, regime) {
    if (reFt <= rwFt || rwFt <= 0) throw new Error('Require drainage radius re > wellbore radius rw > 0.');
    let base = Math.log(reFt / rwFt);
    if (regime === 'pseudo_steady_state') base -= 0.75;
    else if (regime !== 'steady_state') throw new Error(`Unsupported flow regime: ${regime}`);
    const denom = base + skin;
    if (denom <= 0) throw new Error(`Geometric skin denominator (ln(re/rw) + s = ${denom.toFixed(3)}) must be > 0.`);
    return denom;
  }

  function radialOilFlow({ kMd, hFt, peOrPavgPsia, pwfPsia, muCp, boRbStb, reFt = 1000, rwFt = 0.354, skin = 0, regime = 'pseudo_steady_state', profilePoints = 32 }) {
    validatePositive('Permeability (k)', kMd);
    validatePositive('Net pay (h)', hFt);
    validatePositive('Viscosity (μ)', muCp);
    validatePositive('Oil FVF (Bo)', boRbStb);
    const dp = peOrPavgPsia - pwfPsia;
    if (dp <= 0) throw new Error('Reservoir pressure must exceed bottomhole flowing pressure (Pwf).');

    const denom = geometryDenom(reFt, rwFt, skin, regime);
    const idealDenom = geometryDenom(reFt, rwFt, 0, regime);
    const q = (OIL_DARCY_CONST * kMd * hFt * dp) / (muCp * boRbStb * denom);
    const qIdeal = (OIL_DARCY_CONST * kMd * hFt * dp) / (muCp * boRbStb * idealDenom);
    const pi = q / dp;
    const skinDp = (q * muCp * boRbStb * skin) / (OIL_DARCY_CONST * kMd * hFt);
    const fe = idealDenom / denom;
    const rWa = rwFt * Math.exp(-skin);

    const logMin = Math.log(rwFt);
    const logMax = Math.log(reFt);
    const profile = [];
    for (let i = 0; i < profilePoints; i++) {
      const r = Math.exp(logMin + (logMax - logMin) * (i / Math.max(1, profilePoints - 1)));
      let pR = pwfPsia;
      if (i > 0) {
        pR = pwfPsia + skinDp + (q * muCp * boRbStb / (OIL_DARCY_CONST * kMd * hFt)) * Math.log(r / rwFt);
        if (pR > peOrPavgPsia) pR = peOrPavgPsia;
      }
      profile.push({ radiusFt: r, pressurePsia: pR });
    }

    return { regime, rateStbD: q, idealRateStbD: qIdeal, productivityIndex: pi, drawdownPsi: dp, skinDpPsi: skinDp, flowEfficiency: fe, effectiveRwFt: rWa, profile };
  }

  function radialGasFlow({ kMd, hFt, peOrPavgPsia, pwfPsia, muGCp, zAvg, temperatureF, reFt = 1000, rwFt = 0.354, skin = 0, regime = 'pseudo_steady_state', profilePoints = 32 }) {
    validatePositive('Permeability (k)', kMd);
    validatePositive('Net pay (h)', hFt);
    validatePositive('Gas viscosity (μg)', muGCp);
    validatePositive('Average Z-factor', zAvg);
    const tempR = U.fToR(temperatureF);
    validatePositive('Absolute temperature', tempR);
    if (peOrPavgPsia <= pwfPsia || pwfPsia < 0) throw new Error('Require reservoir pressure > Pwf >= 0.');

    const denom = geometryDenom(reFt, rwFt, skin, regime);
    const idealDenom = geometryDenom(reFt, rwFt, 0, regime);
    const dp2 = peOrPavgPsia ** 2 - pwfPsia ** 2;
    const coeff = (kMd * hFt) / (GAS_DARCY_DIVISOR * muGCp * zAvg * tempR);
    const qMscf = (coeff * dp2) / denom;
    const qIdeal = (coeff * dp2) / idealDenom;
    const fe = idealDenom / denom;
    const rWa = rwFt * Math.exp(-skin);

    const skinDp2 = (qMscf * skin) / coeff;
    const logMin = Math.log(rwFt);
    const logMax = Math.log(reFt);
    const profile = [];
    for (let i = 0; i < profilePoints; i++) {
      const r = Math.exp(logMin + (logMax - logMin) * (i / Math.max(1, profilePoints - 1)));
      let pR = pwfPsia;
      if (i > 0) {
        const p2R = pwfPsia ** 2 + skinDp2 + (qMscf / coeff) * Math.log(r / rwFt);
        pR = Math.sqrt(Math.max(0, Math.min(p2R, peOrPavgPsia ** 2)));
      }
      profile.push({ radiusFt: r, pressurePsia: pR });
    }

    return { regime, rateMscfD: qMscf, rateMmscfD: qMscf / 1000.0, idealRateMscfD: qIdeal, drawdownPsi: peOrPavgPsia - pwfPsia, flowEfficiency: fe, effectiveRwFt: rWa, profile };
  }

  /* ── 5. Material Balance ────────────────────────────────────────── */
  function gasPzMaterialBalance(history, pAbPsia = null, zAb = null) {
    if (!Array.isArray(history) || history.length < 2) {
      throw new Error('At least 2 pressure/production history points are required.');
    }
    const xs = [], ys = [];
    for (const row of history) {
      const gp = Number(row.gpBcf);
      const p = Number(row.pressurePsia);
      const z = Number(row.zFactor);
      if (!Number.isFinite(gp) || gp < 0 || !Number.isFinite(p) || p <= 0 || !Number.isFinite(z) || z <= 0) {
        throw new Error('All history points require Gp >= 0, P > 0, and Z > 0.');
      }
      xs.push(gp);
      ys.push(p / z);
    }

    const n = xs.length;
    const xMean = xs.reduce((a, b) => a + b, 0) / n;
    const yMean = ys.reduce((a, b) => a + b, 0) / n;
    let sXx = 0, sXy = 0;
    for (let i = 0; i < n; i++) {
      sXx += (xs[i] - xMean) ** 2;
      sXy += (xs[i] - xMean) * (ys[i] - yMean);
    }
    if (sXx <= 0) throw new Error('History points must have distinct Gp values.');
    const slope = sXy / sXx;
    const intercept = yMean - slope * xMean;
    if (slope >= 0 || intercept <= 0) {
      throw new Error('P/Z does not show a declining linear trend; check data or aquifer support.');
    }

    const ogipBcf = -intercept / slope;
    let ssTot = 0, ssRes = 0;
    for (let i = 0; i < n; i++) {
      ssTot += (ys[i] - yMean) ** 2;
      ssRes += (ys[i] - (intercept + slope * xs[i])) ** 2;
    }
    const rSquared = ssTot > 0 ? 1 - ssRes / ssTot : 1;

    const points = [...history]
      .map((r) => ({
        gpBcf: Number(r.gpBcf),
        pressurePsia: Number(r.pressurePsia),
        zFactor: Number(r.zFactor),
        pzPsia: Number(r.pressurePsia) / Number(r.zFactor),
        fittedPzPsia: intercept + slope * Number(r.gpBcf),
      }))
      .sort((a, b) => a.gpBcf - b.gpBcf);

    const latestGp = points[points.length - 1].gpBcf;
    let abandonmentRf = null, recoverableAtAbBcf = null, remainingGasBcf = null;
    if (pAbPsia > 0 && zAb > 0) {
      const pzAb = pAbPsia / zAb;
      abandonmentRf = Math.max(0, Math.min(1, 1 - pzAb / intercept));
      recoverableAtAbBcf = ogipBcf * abandonmentRf;
      remainingGasBcf = Math.max(0, recoverableAtAbBcf - latestGp);
    }

    let diagnostic;
    if (rSquared >= 0.99) diagnostic = 'Strong linear P/Z fit — consistent with volumetric depletion.';
    else if (rSquared >= 0.95) diagnostic = 'Mild deviation from straight line — verify shut-in pressure data or weak water influx.';
    else diagnostic = 'Noticeable nonlinearity (R² < 0.95) — upward curvature may indicate water drive or abnormal pore compaction.';

    return {
      ogipBcf,
      fittedInitialPzPsia: intercept,
      slopePsiPerBcf: slope,
      rSquared,
      abandonmentRf,
      recoverableAtAbBcf,
      remainingGasBcf,
      diagnostic,
      points,
    };
  }

  function oilHavlenaOdeh({ piPsia, pPsia, npMmstb, rpScfStb, wpMmstb, boiRbStb, boRbStb, rsiScfStb, rsScfStb, bgiRcfScf, bgRcfScf, bwRbStb = 1.02, mGasCap = 0, swi = 0.25, cw1Psi = 3e-6, cf1Psi = 4e-6, waterInfluxMmrb = 0, knownOoipMmstb = null }) {
    const dp = piPsia - pPsia;
    if (dp <= 0) throw new Error('Initial pressure (Pi) must exceed current pressure (P).');
    if (boiRbStb <= 0 || bgiRcfScf <= 0 || bgRcfScf <= 0) throw new Error('Formation volume factors must be > 0.');
    if (swi < 0 || swi >= 1) throw new Error('Swi must be in [0, 1).');
    if (mGasCap < 0) throw new Error('Gas cap ratio m must be >= 0.');

    const bgRbScf = bgRcfScf / U.CUFT_PER_BBL;
    const bgiRbScf = bgiRcfScf / U.CUFT_PER_BBL;
    const npStb = npMmstb * 1e6;
    const wpStb = wpMmstb * 1e6;
    let weRb = waterInfluxMmrb * 1e6;

    const fRb = npStb * (boRbStb + (rpScfStb - rsScfStb) * bgRbScf) + wpStb * bwRbStb;
    if (fRb <= 0) throw new Error('Total reservoir voidage F must be > 0.');

    const eo = (boRbStb - boiRbStb) + (rsiScfStb - rsScfStb) * bgRbScf;
    const eg = boiRbStb * (bgRbScf / bgiRbScf - 1.0);
    const efw = (1.0 + mGasCap) * boiRbStb * ((cw1Psi * swi + cf1Psi) / (1.0 - swi)) * dp;
    const et = eo + mGasCap * eg + efw;
    if (et <= 0) throw new Error('Total expansion term Et must be > 0.');

    let nStb;
    if (knownOoipMmstb && knownOoipMmstb > 0) {
      nStb = knownOoipMmstb * 1e6;
      weRb = Math.max(0, fRb - nStb * et);
    } else {
      nStb = (fRb - weRb) / et;
    }

    return {
      totalVoidageRb: fRb,
      eoRbStb: eo,
      egRbStb: eg,
      efwRbStb: efw,
      etRbStb: et,
      estimatedOoipMmstb: nStb / 1e6,
      ddi: (nStb * eo) / fRb,
      sdi: (nStb * mGasCap * eg) / fRb,
      cdi: (nStb * efw) / fRb,
      wdi: weRb / fRb,
      waterInfluxWeRb: weRb,
    };
  }

  return {
    calculateOOIP,
    ooipSensitivity,
    calculateOGIP,
    suttonPseudocritical,
    wichertAzizCorrection,
    papayZFactor,
    dakZFactor,
    calculateGasProperties,
    zFactorIsotherm,
    arpsDeclineAnalysis,
    radialOilFlow,
    radialGasFlow,
    gasPzMaterialBalance,
    oilHavlenaOdeh,
  };
});
