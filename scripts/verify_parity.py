"""Verify numerical parity between Python ``petrocalc`` and JS modules in ``docs/``."""

from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from petrocalc.drilling import (
    SURVEY_METHODS,
    calculate_cement_job,
    calculate_hydraulics,
    calculate_kill_sheet,
    compare_survey_methods,
    formulate_mud_recipe,
    minimum_curvature_survey,
    weight_up_mud,
)
from petrocalc.production import (
    IPR_OIL_MODELS,
    VLP_MODELS,
    calculate_choke,
    calculate_oil_ipr,
    calculate_production_and_tubing,
    size_two_phase_separator,
)
from petrocalc.reservoir.decline_curve import (
    arps_decline_analysis,
    duong_decline_analysis,
    fit_and_compare_dca,
    ple_decline_analysis,
)
from petrocalc.reservoir.near_wellbore import hawkins_skin, near_wellbore_oil_flow
from petrocalc.reservoir.pvt_analysis import analyze_gas_fluid, analyze_oil_fluid
from petrocalc.reservoir.volumetrics import (
    calculate_ooip,
    monte_carlo_gas_volumetrics,
    monte_carlo_oil_volumetrics,
)


def run_js_checks() -> dict:
    js_script = r"""
const C = require('./docs/calculators.js');
const D = require('./docs/drilling.js');
const P = require('./docs/production.js');
const iprRes = {};
for (const k of Object.keys(P.IPR_OIL_MODELS)) {
  iprRes[k] = P.calculateOilIpr({ pResPsia: 3400, pwfTargetPsia: 1700, testRateStbD: 720, testPwfPsia: 2400, pBubblePsia: 2600, iprModel: k, flowEfficiency: 0.9, nExp: 0.85, whpPsia: 280, tvdFt: 6600, mdFt: 7100, vlpModel: 'beggs_brill' });
}
const vlpRes = {};
for (const k of Object.keys(P.VLP_MODELS)) {
  vlpRes[k] = P.calculateOilIpr({ pResPsia: 3400, pwfTargetPsia: 1700, testRateStbD: 720, testPwfPsia: 2400, pBubblePsia: 2600, iprModel: 'composite', whpPsia: 280, tvdFt: 6600, mdFt: 7100, vlpModel: k });
}
const out = {
  ooip: C.calculateOOIP({ areaAcres: 640, netPayFt: 35, porosity: 0.21, sw: 0.24, boRbStb: 1.28, recoveryFactor: 0.35 }),
  mcOil: C.monteCarloOilVolumetrics({
    areaAcres: { dist: 'triangular', low: 500, mode: 640, high: 820 },
    netPayFt: { dist: 'triangular', low: 25, mode: 35, high: 48 },
    porosity: { dist: 'normal', low: 0.16, mode: 0.21, high: 0.26 },
    sw: { dist: 'uniform', low: 0.18, mode: 0.24, high: 0.30 },
    boRbStb: { dist: 'triangular', low: 1.20, mode: 1.28, high: 1.38 },
    recoveryFactor: { dist: 'triangular', low: 0.25, mode: 0.35, high: 0.45 },
    iterations: 2000, seed: 42,
  }),
  mcGas: C.monteCarloGasVolumetrics({
    areaAcres: { dist: 'triangular', low: 1200, mode: 1600, high: 2000 },
    netPayFt: { dist: 'triangular', low: 35, mode: 52, high: 70 },
    porosity: { dist: 'triangular', low: 0.14, mode: 0.18, high: 0.22 },
    sw: { dist: 'triangular', low: 0.16, mode: 0.22, high: 0.30 },
    bgRcfScf: { dist: 'triangular', low: 0.0040, mode: 0.0045, high: 0.0052 },
    recoveryFactor: { dist: 'triangular', low: 0.65, mode: 0.78, high: 0.88 },
    iterations: 1500, seed: 7,
  }),
  mcCorr: C.monteCarloOilVolumetrics({
    areaAcres: { dist: 'lognormal', low: 450, mode: 640, high: 950 },
    netPayFt: { dist: 'triangular', low: 25, mode: 35, high: 48 },
    porosity: { dist: 'normal', low: 0.16, mode: 0.21, high: 0.26 },
    sw: { dist: 'triangular', low: 0.18, mode: 0.24, high: 0.30 },
    boRbStb: { dist: 'triangular', low: 1.20, mode: 1.28, high: 1.38 },
    recoveryFactor: { dist: 'triangular', low: 0.25, mode: 0.35, high: 0.45 },
    iterations: 1500, seed: 42,
    correlations: { phi_sw: -0.55, phi_h: 0.35, a_h: 0.25 },
  }),
  retro: C.analyzeGasFluid({ fluidType: 'retrograde_condensate', pressurePsia: 3200, temperatureF: 230, gasGravity: 0.73, cgrStbMmscf: 110, condensateApi: 50, dewPointPsia: 4100 }),
  blackOil: C.analyzeOilFluid({ fluidType: 'black_oil', pressurePsia: 3200, temperatureF: 185, api: 34, gasGravity: 0.72, rsInitialScfStb: 620 }),
  dcaMod: C.arpsDeclineAnalysis({ qi: 1200, diAnnual: 0.62, b: 1.0, qEcon: 25, tMaxYr: 25, dMinAnnual: 0.08 }),
  dcaPle: C.pleDeclineAnalysis({ qi: 1200, d1Day: 0.035, n: 0.35, dInfDay: 0.00015, qEcon: 25, tMaxYr: 20 }),
  dcaDuong: C.duongDeclineAnalysis({ q1: 1100, aDay: 0.95, m: 1.18, qEcon: 25, tMaxYr: 20 }),
  dcaFit: C.fitAndCompareDca({
    timesYr: [0, 0.0833333333, 0.1666666667, 0.25, 0.3333333333, 0.4166666667, 0.5, 0.5833333333, 0.6666666667, 0.75, 0.8333333333, 0.9166666667, 1.0, 1.0833333333, 1.1666666667, 1.25, 1.3333333333, 1.4166666667, 1.5, 1.5833333333, 1.6666666667, 1.75, 1.8333333333, 1.9166666667, 2.0],
    rates: [620, 940, 1210, 1085, 975, 882, 804, 738, 681, 632, 589, 551, 518, 488, 461, 437, 415, 395, 377, 361, 346, 332, 319, 307, 296],
    qEcon: 25, tMaxYr: 20, dMinAnnual: 0.07, fitFromPeak: true,
  }),
  skin: C.hawkinsSkin(45, 12, 4.5, 0.354),
  wbOilTr: C.nearWellboreOilFlow({ kMd: 45, hFt: 32, pResPsia: 3200, pwfPsia: 2100, muCp: 1.4, boRbStb: 1.25, reFt: 1050, rwFt: 0.354, kSkinMd: 12, rSkinFt: 4.5, regime: 'transient', timeHr: 72, porosity: 0.20, ct1Psi: 1.5e-5 }),
  hyd: D.calculateHydraulics({ mudWeightPpg: 10.2, tvdFt: 10000, mdFt: 10600, holeIdIn: 8.5, pipeOdIn: 5.0, flowRateGpm: 420, pvCp: 20, ypLb100ft2: 15 }),
  wc: D.calculateKillSheet({ currentMwPpg: 10.0, tvdFt: 10000, mdFt: 10500, shoeTvdFt: 7000, sidppPsi: 520, sicpPsi: 680, lotEmwPpg: 14.0, scrPsi: 600 }),
  wuCa: D.weightUpMud(500, 9.0, 11.0, 'caco3'),
  recipe: D.formulateMudRecipe([
    { additive: 'fresh_water', amount: 380 },
    { additive: 'bentonite', amount: 8000 },
    { additive: 'barite', amount: 68000 },
    { additive: 'caco3', amount: 6500 },
    { additive: 'nacl', amount: 4000 },
  ]),
  cement: D.calculateCementJob({
    mdFt: 9500, tvdFt: 9000, prevShoeMdFt: 6000, tocMdFt: 4500, tailLengthFt: 1500, shoeTrackFt: 80,
    holeIdIn: 12.25, prevCsgIdIn: 12.415, csgOdIn: 9.625, csgIdIn: 8.681, excessPct: 25,
    leadYieldFt3Sk: 1.55, leadDensityPpg: 13.5, leadWaterGalSk: 7.5,
    tailYieldFt3Sk: 1.15, tailDensityPpg: 15.8, tailWaterGalSk: 5.0,
    dispFluidPpg: 10.0, pumpRateBpm: 5.0, pumpOutputBblStk: 0.117,
  }),
  dir: D.minimumCurvatureSurvey([{ mdFt: 0, incDeg: 0, aziDeg: 0 }, { mdFt: 1000, incDeg: 30, aziDeg: 90 }, { mdFt: 2000, incDeg: 60, aziDeg: 90 }]),
  dirComp: D.compareSurveyMethods([
    { mdFt: 0, incDeg: 0, aziDeg: 0 },
    { mdFt: 1500, incDeg: 25, aziDeg: 350 },
    { mdFt: 3000, incDeg: 55, aziDeg: 20 },
  ]),
  iprRes, vlpRes,
  choke: P.calculateChoke({ solveFor: 'rate', correlation: 'gilbert', whpPsia: 520, glrScfStb: 650, choke64ths: 32 }),
  tub: P.calculateProductionAndTubing({ oilRateStbD: 850, waterRateStbD: 220, gasRateMscfD: 700, oilApi: 34, whpPsia: 360, tvdFt: 8200 }),
  sepH: P.sizeTwoPhaseSeparator({ orientation: 'horizontal', gasRateMmscfD: 12, oilRateStbD: 2500, pressurePsia: 550, temperatureF: 105 }),
};
console.log(JSON.stringify(out));
"""
    proc = subprocess.run(["node", "-e", js_script], cwd=ROOT, check=True, capture_output=True, text=True)
    return json.loads(proc.stdout)


def check_close(label: str, py_val: float, js_val: float, rel_tol: float = 1e-8) -> None:
    if not math.isclose(py_val, js_val, rel_tol=rel_tol, abs_tol=1e-12):
        raise AssertionError(f"MISMATCH [{label}]: py={py_val!r} vs js={js_val!r}")
    print(f"  OK  {label}: {py_val:.6g}")


def main() -> None:
    js = run_js_checks()
    check_close("OOIP (MMSTB)", calculate_ooip(640, 35, 0.21, 0.24, 1.28, 0.35).ooip_mmstb, js["ooip"]["ooipMmstb"])
    py_mc_oil = monte_carlo_oil_volumetrics(
        {"dist": "triangular", "low": 500, "mode": 640, "high": 820},
        {"dist": "triangular", "low": 25, "mode": 35, "high": 48},
        {"dist": "normal", "low": 0.16, "mode": 0.21, "high": 0.26},
        {"dist": "uniform", "low": 0.18, "mode": 0.24, "high": 0.30},
        {"dist": "triangular", "low": 1.20, "mode": 1.28, "high": 1.38},
        {"dist": "triangular", "low": 0.25, "mode": 0.35, "high": 0.45},
        iterations=2000, seed=42,
    )
    check_close("MC Oil EUR P90", py_mc_oil["recoverable"]["p90"], js["mcOil"]["recoverable"]["p90"])
    check_close("MC Oil EUR P50", py_mc_oil["recoverable"]["p50"], js["mcOil"]["recoverable"]["p50"])
    check_close("MC Oil EUR P10", py_mc_oil["recoverable"]["p10"], js["mcOil"]["recoverable"]["p10"])
    py_mc_gas = monte_carlo_gas_volumetrics(
        {"dist": "triangular", "low": 1200, "mode": 1600, "high": 2000},
        {"dist": "triangular", "low": 35, "mode": 52, "high": 70},
        {"dist": "triangular", "low": 0.14, "mode": 0.18, "high": 0.22},
        {"dist": "triangular", "low": 0.16, "mode": 0.22, "high": 0.30},
        {"dist": "triangular", "low": 0.0040, "mode": 0.0045, "high": 0.0052},
        {"dist": "triangular", "low": 0.65, "mode": 0.78, "high": 0.88},
        iterations=1500, seed=7,
    )
    check_close("MC Gas EUR P50", py_mc_gas["recoverable"]["p50"], js["mcGas"]["recoverable"]["p50"])
    py_mc_corr = monte_carlo_oil_volumetrics(
        {"dist": "lognormal", "low": 450, "mode": 640, "high": 950},
        {"dist": "triangular", "low": 25, "mode": 35, "high": 48},
        {"dist": "normal", "low": 0.16, "mode": 0.21, "high": 0.26},
        {"dist": "triangular", "low": 0.18, "mode": 0.24, "high": 0.30},
        {"dist": "triangular", "low": 1.20, "mode": 1.28, "high": 1.38},
        {"dist": "triangular", "low": 0.25, "mode": 0.35, "high": 0.45},
        iterations=1500, seed=42,
        correlations={"phi_sw": -0.55, "phi_h": 0.35, "a_h": 0.25},
    )
    check_close("MC Lognorm+Copula P50", py_mc_corr["recoverable"]["p50"], js["mcCorr"]["recoverable"]["p50"])
    check_close("MC Lognorm+Copula P10", py_mc_corr["recoverable"]["p10"], js["mcCorr"]["recoverable"]["p10"])
    check_close("MC Spearman Top Rho", py_mc_corr["recoverable"]["sensitivity"][0]["rho"], js["mcCorr"]["recoverable"]["sensitivity"][0]["rho"])
    check_close("Retrograde dropout", analyze_gas_fluid("retrograde_condensate", 3200, 230, 0.73, cgr_stb_mmscf=110, condensate_api=50, dew_point_psia=4100)["max_dropout_pct"], js["retro"]["maxDropoutPct"])
    check_close("Black Oil Pb", analyze_oil_fluid("black_oil", 3200, 185, api=34, gas_gravity=0.72, rs_initial_scf_stb=620)["pb_psia"], js["blackOil"]["pbPsia"])
    check_close("Arps Mod Hyp EUR", arps_decline_analysis(1200, 0.62, 1.0, 25, 25, d_min_annual=0.08).eur, js["dcaMod"]["eur"])
    py_ple = ple_decline_analysis(1200, 0.035, 0.35, 0.00015, 25, 20)
    check_close("PLE EUR", py_ple.eur, js["dcaPle"]["eur"])
    check_close("PLE 20-yr Cum", py_ple.forecast_cumulative, js["dcaPle"]["forecastCumulative"])
    py_duong = duong_decline_analysis(1100, 0.95, 1.18, 25, 20)
    check_close("Duong EUR", py_duong.eur, js["dcaDuong"]["eur"])
    check_close("Duong 20-yr Cum", py_duong.forecast_cumulative, js["dcaDuong"]["forecastCumulative"])
    py_fit = fit_and_compare_dca(
        [0, 0.0833333333, 0.1666666667, 0.25, 0.3333333333, 0.4166666667, 0.5, 0.5833333333, 0.6666666667, 0.75, 0.8333333333, 0.9166666667, 1.0, 1.0833333333, 1.1666666667, 1.25, 1.3333333333, 1.4166666667, 1.5, 1.5833333333, 1.6666666667, 1.75, 1.8333333333, 1.9166666667, 2.0],
        [620, 940, 1210, 1085, 975, 882, 804, 738, 681, 632, 589, 551, 518, 488, 461, 437, 415, 395, 377, 361, 346, 332, 319, 307, 296],
        q_econ=25, t_max_yr=20, d_min_annual=0.07, fit_from_peak=True,
    )
    assert py_fit["recommended_key"] == js["dcaFit"]["recommendedKey"], (py_fit["recommended_key"], js["dcaFit"]["recommendedKey"])
    js_by_key = {m["key"]: m for m in js["dcaFit"]["models"]}
    for py_m in py_fit["models"]:
        js_m = js_by_key[py_m["key"]]
        check_close(f"DCA Fit[{py_m['key']}] EUR", py_m["eur"], js_m["eur"], rel_tol=1e-6)
        check_close(f"DCA Fit[{py_m['key']}] AICc", py_m["metrics"]["aicc"], js_m["metrics"]["aicc"], rel_tol=1e-6)
    check_close("Hawkins skin", hawkins_skin(45, 12, 4.5, 0.354), js["skin"])
    check_close("Near-Wellbore Oil q", near_wellbore_oil_flow(45, 32, 3200, 2100, 1.4, 1.25, 1050, 0.354, k_skin_md=12, r_skin_ft=4.5, regime="transient", time_hr=72, porosity=0.20, ct_1_psi=1.5e-5).rate_stb_d, js["wbOilTr"]["rateStbD"])

    check_close("Drilling ECD", calculate_hydraulics(10.2, 10000, 10600, 8.5, 5.0, 420, 20, 15).ecd_ppg, js["hyd"]["ecdPpg"])
    check_close("Kill Sheet KMW", calculate_kill_sheet(10.0, 10000, 10500, 7000, 520, 680, 14.0, 600).kill_mud_weight_ppg, js["wc"]["killMudWeightPpg"])
    check_close("CaCO3 Weight-Up sacks", weight_up_mud(500, 9.0, 11.0, "caco3")["actual_sacks"], js["wuCa"]["actualSacks"])

    py_rec = formulate_mud_recipe([
        {"additive": "fresh_water", "amount": 380}, {"additive": "bentonite", "amount": 8000},
        {"additive": "barite", "amount": 68000}, {"additive": "caco3", "amount": 6500}, {"additive": "nacl", "amount": 4000},
    ])
    check_close("Multi-Additive MW (ppg)", py_rec["final_mw_ppg"], js["recipe"]["finalMwPpg"])
    check_close("Multi-Additive Vol (bbl)", py_rec["final_vol_bbl"], js["recipe"]["finalVolBbl"])

    py_cem = calculate_cement_job(9500, 9000, 6000, 4500, 1500, 80, 12.25, 12.415, 9.625, 8.681, 25, 1.55, 13.5, 7.5, 1.15, 15.8, 5.0, 10.0, 5.0, 0.117)
    check_close("Cement Total Sacks", py_cem["total_sacks"], js["cement"]["totalSacks"])
    check_close("Cement Lift Pressure", py_cem["lift_pressure_psi"], js["cement"]["liftPressurePsi"])

    py_dir = minimum_curvature_survey([{"md_ft": 0, "inc_deg": 0, "azi_deg": 0}, {"md_ft": 1000, "inc_deg": 30, "azi_deg": 90}, {"md_ft": 2000, "inc_deg": 60, "azi_deg": 90}])
    check_close("Survey TVD", py_dir[-1].tvd_ft, js["dir"][-1]["tvdFt"])
    py_dir_comp = compare_survey_methods([{"md_ft": 0, "inc_deg": 0, "azi_deg": 0}, {"md_ft": 1500, "inc_deg": 25, "azi_deg": 350}, {"md_ft": 3000, "inc_deg": 55, "azi_deg": 20}])
    for method in SURVEY_METHODS:
        py_last = py_dir_comp[method][-1]
        js_last = js["dirComp"][method][-1]
        check_close(f"Survey[{method}] TVD", py_last.tvd_ft, js_last["tvdFt"])
        check_close(f"Survey[{method}] North", py_last.north_ft, js_last["northFt"])
        check_close(f"Survey[{method}] East", py_last.east_ft, js_last["eastFt"])
        check_close(f"Survey[{method}] Closure", py_last.closure_ft, js_last["closureFt"])

    for k in IPR_OIL_MODELS:
        py_i = calculate_oil_ipr(3400, 1700, 720, 2400, 2600, ipr_model=k, flow_efficiency=0.9, n_exp=0.85, whp_psia=280, tvd_ft=6600, md_ft=7100, vlp_model="beggs_brill")
        check_close(f"IPR[{k}] AOF", py_i.aof_rate, js["iprRes"][k]["aofRate"])
    for k in VLP_MODELS:
        py_v = calculate_oil_ipr(3400, 1700, 720, 2400, 2600, ipr_model="composite", whp_psia=280, tvd_ft=6600, md_ft=7100, vlp_model=k)
        check_close(f"VLP[{k}] Nodal q", py_v.nodal_rate, js["vlpRes"][k]["nodalRate"])

    check_close("Choke Rate", calculate_choke("rate", "gilbert", whp_psia=520, glr_scf_stb=650, choke_64ths=32)["liquid_rate_stb_d"], js["choke"]["liquidRateStbD"])
    check_close("Tubing Flowing BHP", calculate_production_and_tubing(850, 220, 700, oil_api=34, whp_psia=360, tvd_ft=8200)["flowing_bhp_psi"], js["tub"]["flowingBhpPsi"])
    check_close("Separator Min Dia", size_two_phase_separator("horizontal", 12, 2500, 550, 105)["min_diameter_in"], js["sepH"]["minDiameterIn"])

    print("\nAll Python ↔ JavaScript parity checks (incl. Monte Carlo) passed!")


if __name__ == "__main__":
    main()
