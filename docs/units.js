/* Exact JS counterpart of petrocalc/units.py */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PetroUnits = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FT_TO_M = 0.3048;
  const ACRE_TO_SQFT = 43560.0;
  const ACRE_TO_HA = 0.40468564224;
  const PSI_TO_BAR = 0.06894757293168;
  const BBL_TO_M3 = 0.158987294928;
  const SCF_TO_SM3 = 0.028316846592;
  const CUFT_PER_BBL = 5.614583333333333;
  const LBFT3_TO_KGM3 = 16.01846337396;
  const ACRE_FT_TO_M3 = ACRE_TO_SQFT * (FT_TO_M ** 3);
  const DAYS_PER_YEAR = 365.0;

  const P_SC_PSIA = 14.696;
  const T_SC_F = 60.0;
  const T_SC_R = T_SC_F + 459.67;
  const R_GAS_FIELD = 10.731577;
  const MW_AIR = 28.967;

  return {
    FT_TO_M,
    ACRE_TO_SQFT,
    ACRE_TO_HA,
    PSI_TO_BAR,
    BBL_TO_M3,
    SCF_TO_SM3,
    CUFT_PER_BBL,
    LBFT3_TO_KGM3,
    ACRE_FT_TO_M3,
    DAYS_PER_YEAR,
    P_SC_PSIA,
    T_SC_F,
    T_SC_R,
    R_GAS_FIELD,
    MW_AIR,
    fToC: (f) => (f - 32.0) * (5.0 / 9.0),
    cToF: (c) => c * (9.0 / 5.0) + 32.0,
    fToR: (f) => f + 459.67,
    rToF: (r) => r - 459.67,
    rToK: (r) => r * (5.0 / 9.0),
    ftToM: (ft) => ft * FT_TO_M,
    mToFt: (m) => m / FT_TO_M,
    acreToHa: (ac) => ac * ACRE_TO_HA,
    haToAcre: (ha) => ha / ACRE_TO_HA,
    acreFtToM3: (af) => af * ACRE_FT_TO_M3,
    psiToBar: (psi) => psi * PSI_TO_BAR,
    barToPsi: (bar) => bar / PSI_TO_BAR,
    stbToSm3: (stb) => stb * BBL_TO_M3,
    sm3ToStb: (sm3) => sm3 / BBL_TO_M3,
    scfToSm3: (scf) => scf * SCF_TO_SM3,
    sm3ToScf: (sm3) => sm3 / SCF_TO_SM3,
    mscfToE3Sm3: (v) => v * SCF_TO_SM3,
    e3Sm3ToMscf: (v) => v / SCF_TO_SM3,
    bcfToE6Sm3: (v) => v * 1000.0 * SCF_TO_SM3,
    e6Sm3ToBcf: (v) => v / (1000.0 * SCF_TO_SM3),
    lbft3ToKgm3: (v) => v * LBFT3_TO_KGM3,
    kgm3ToLbft3: (v) => v / LBFT3_TO_KGM3,
    invPsiToInvBar: (v) => v / PSI_TO_BAR,
    invBarToInvPsi: (v) => v * PSI_TO_BAR,
    piFieldToSi: (v) => v * (BBL_TO_M3 / PSI_TO_BAR),
    gorFieldToSi: (v) => v * (SCF_TO_SM3 / BBL_TO_M3),
    gorSiToField: (v) => v * (BBL_TO_M3 / SCF_TO_SM3),
  };
});
