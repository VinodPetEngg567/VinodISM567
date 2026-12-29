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
    blend_two_muds,
    calculate_hydraulics,
    calculate_kill_sheet,
    dilute_mud,
    minimum_curvature_survey,
    weight_up_mud,
)
from petrocalc.production import (
    calculate_choke,
    calculate_gas_ipr_fetkovich,
    calculate_oil_ipr,
    calculate_production_and_tubing,
    size_two_phase_separator,
)
from petrocalc.reservoir.decline_curve import arps_decline_analysis
from petrocalc.reservoir.general_pvt import (
    gas_gravity_properties,
    geothermal_temperature,
    hydrostatic_gradient,
    oil_gravity_properties,
)
from petrocalc.reservoir.mdt_analysis import analyze_mdt
from petrocalc.reservoir.near_wellbore import (
    hawkins_skin,
    near_wellbore_gas_flow,
    near_wellbore_oil_flow,
    neg_ei,
)
from petrocalc.reservoir.pvt_analysis import analyze_gas_fluid, analyze_oil_fluid
from petrocalc.reservoir.volumetrics import calculate_ogip, calculate_ooip


def run_js_checks() -> dict:
    js_script = r"""
const C = require('./docs/calculators.js');
const D = require('./docs/drilling.js');
const P = require('./docs/production.js');
const out = {
  // Reservoir
  ooip: C.calculateOOIP({ areaAcres: 640, netPayFt: 35, porosity: 0.21, sw: 0.24, boRbStb: 1.28, recoveryFactor: 0.35 }),
  dryGas: C.analyzeGasFluid({ fluidType: 'dry_gas', pressurePsia: 2800, temperatureF: 175, gasGravity: 0.62, yCo2: 0.01 }),
  retro: C.analyzeGasFluid({ fluidType: 'retrograde_condensate', pressurePsia: 3200, temperatureF: 230, gasGravity: 0.73, cgrStbMmscf: 110, condensateApi: 50, dewPointPsia: 4100 }),
  blackOil: C.analyzeOilFluid({ fluidType: 'black_oil', pressurePsia: 3200, temperatureF: 185, api: 34, gasGravity: 0.72, rsInitialScfStb: 620 }),
  dcaMod: C.arpsDeclineAnalysis({ qi: 1200, diAnnual: 0.62, b: 1.0, qEcon: 25, tMaxYr: 25, dMinAnnual: 0.08 }),
  skin: C.hawkinsSkin(45, 12, 4.5, 0.354),
  wbOilTr: C.nearWellboreOilFlow({ kMd: 45, hFt: 32, pResPsia: 3200, pwfPsia: 2100, muCp: 1.4, boRbStb: 1.25, reFt: 1050, rwFt: 0.354, kSkinMd: 12, rSkinFt: 4.5, regime: 'transient', timeHr: 72, porosity: 0.20, ct1Psi: 1.5e-5 }),
  mdt: C.analyzeMdt([
    { zone: 'Gas', tvdFt: 7400, pressurePsia: 3490 },
    { zone: 'Gas', tvdFt: 7500, pressurePsia: 3500 },
    { zone: 'Oil', tvdFt: 7700, pressurePsia: 3542 },
    { zone: 'Oil', tvdFt: 7800, pressurePsia: 3574 },
  ]),
  // Drilling
  hyd: D.calculateHydraulics({ mudWeightPpg: 10.2, tvdFt: 10000, mdFt: 10600, holeIdIn: 8.5, pipeOdIn: 5.0, flowRateGpm: 420, pvCp: 20, ypLb100ft2: 15 }),
  wc: D.calculateKillSheet({ currentMwPpg: 10.0, tvdFt: 10000, mdFt: 10500, shoeTvdFt: 7000, sidppPsi: 520, sicpPsi: 680, lotEmwPpg: 14.0, scrPsi: 600 }),
  wu: D.weightUpMud(500, 10.0, 12.0, 'barite'),
  dil: D.diluteMud(500, 12.0, 10.0, 8.33),
  mix: D.blendTwoMuds(300, 10.0, 200, 15.0),
  dir: D.minimumCurvatureSurvey([{ mdFt: 0, incDeg: 0, aziDeg: 0 }, { mdFt: 1000, incDeg: 30, aziDeg: 90 }, { mdFt: 2000, incDeg: 60, aziDeg: 90 }]),
  // Production
  iprOil: P.calculateOilIpr({ pResPsia: 3200, pwfTargetPsia: 1600, testRateStbD: 650, testPwfPsia: 2200, pBubblePsia: 2600, whpPsia: 300, tvdFt: 6800 }),
  iprGas: P.calculateGasIprFetkovich({ pResPsia: 3200, pwfTargetPsia: 2000, testRateMscfD: 8000, testPwfPsia: 2400, nExp: 0.85 }),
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

    # Reservoir checks
    check_close("OOIP (MMSTB)", calculate_ooip(640, 35, 0.21, 0.24, 1.28, 0.35).ooip_mmstb, js["ooip"]["ooipMmstb"])
    check_close("Dry Gas μg", analyze_gas_fluid("dry_gas", 2800, 175, 0.62, y_co2=0.01)["gas_viscosity_cp"], js["dryGas"]["gasViscosityCp"])
    check_close("Retrograde max dropout", analyze_gas_fluid("retrograde_condensate", 3200, 230, 0.73, cgr_stb_mmscf=110, condensate_api=50, dew_point_psia=4100)["max_dropout_pct"], js["retro"]["maxDropoutPct"])
    check_close("Black Oil Pb", analyze_oil_fluid("black_oil", 3200, 185, api=34, gas_gravity=0.72, rs_initial_scf_stb=620)["pb_psia"], js["blackOil"]["pbPsia"])
    check_close("Arps Mod Hyp EUR", arps_decline_analysis(1200, 0.62, 1.0, 25, 25, d_min_annual=0.08).eur, js["dcaMod"]["eur"])
    check_close("Hawkins skin", hawkins_skin(45, 12, 4.5, 0.354), js["skin"])
    check_close("Near-Wellbore Oil q", near_wellbore_oil_flow(45, 32, 3200, 2100, 1.4, 1.25, 1050, 0.354, k_skin_md=12, r_skin_ft=4.5, regime="transient", time_hr=72, porosity=0.20, ct_1_psi=1.5e-5).rate_stb_d, js["wbOilTr"]["rateStbD"])
    check_close("MDT GOC TVD", analyze_mdt([{"zone": "Gas", "tvd_ft": 7400, "pressure_psia": 3490}, {"zone": "Gas", "tvd_ft": 7500, "pressure_psia": 3500}, {"zone": "Oil", "tvd_ft": 7700, "pressure_psia": 3542}, {"zone": "Oil", "tvd_ft": 7800, "pressure_psia": 3574}]).contacts[0].contact_tvd_ft, js["mdt"]["contacts"][0]["contactTvdFt"])

    # Drilling checks
    check_close("Drilling ECD (ppg)", calculate_hydraulics(10.2, 10000, 10600, 8.5, 5.0, 420, 20, 15).ecd_ppg, js["hyd"]["ecdPpg"])
    check_close("Kill Sheet KMW", calculate_kill_sheet(10.0, 10000, 10500, 7000, 520, 680, 14.0, 600).kill_mud_weight_ppg, js["wc"]["killMudWeightPpg"])
    check_close("Barite sacks/100bbl", weight_up_mud(500, 10.0, 12.0, "barite")["sacks_per_100bbl"], js["wu"]["sacksPer100bbl"])
    check_close("Dilution added bbl", dilute_mud(500, 12.0, 10.0, 8.33)["added_vol_bbl"], js["dil"]["addedVolBbl"])
    check_close("Blend MW", blend_two_muds(300, 10.0, 200, 15.0)["blended_mw_ppg"], js["mix"]["blendedMwPpg"])
    py_dir = minimum_curvature_survey([{"md_ft": 0, "inc_deg": 0, "azi_deg": 0}, {"md_ft": 1000, "inc_deg": 30, "azi_deg": 90}, {"md_ft": 2000, "inc_deg": 60, "azi_deg": 90}])
    check_close("Survey TVD (ft)", py_dir[-1].tvd_ft, js["dir"][-1]["tvdFt"])
    check_close("Survey DLS", py_dir[-1].dls_deg_100ft, js["dir"][-1]["dlsDeg100ft"])

    # Production checks
    py_ipr_o = calculate_oil_ipr(3200, 1600, 650, 2200, 2600, 300, 6800)
    check_close("Oil IPR Nodal q", py_ipr_o.nodal_rate, js["iprOil"]["nodalRate"])
    check_close("Gas IPR AOF", calculate_gas_ipr_fetkovich(3200, 2000, 8000, 2400, 0.85).aof_rate, js["iprGas"]["aofRate"])
    check_close("Choke Rate (Gilbert)", calculate_choke("rate", "gilbert", whp_psia=520, glr_scf_stb=650, choke_64ths=32)["liquid_rate_stb_d"], js["choke"]["liquidRateStbD"])
    check_close("Tubing Flowing BHP", calculate_production_and_tubing(850, 220, 700, oil_api=34, whp_psia=360, tvd_ft=8200)["flowing_bhp_psi"], js["tub"]["flowingBhpPsi"])
    check_close("Separator Min Dia (in)", size_two_phase_separator("horizontal", 12, 2500, 550, 105)["min_diameter_in"], js["sepH"]["minDiameterIn"])

    print("\nAll Reservoir + Drilling + Production parity checks passed!")


if __name__ == "__main__":
    main()
