"""Verify numerical parity between Python ``petrocalc`` and JS ``docs/calculators.js``."""

from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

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
const out = {
  ooip: C.calculateOOIP({ areaAcres: 640, netPayFt: 35, porosity: 0.21, sw: 0.24, boRbStb: 1.28, recoveryFactor: 0.35 }),
  ogip: C.calculateOGIP({ areaAcres: 1280, netPayFt: 40, porosity: 0.16, sw: 0.22, pressurePsia: 3500, temperatureF: 180, zFactor: 0.89, recoveryFactor: 0.80 }),
  dryGas: C.analyzeGasFluid({ fluidType: 'dry_gas', pressurePsia: 2800, temperatureF: 175, gasGravity: 0.62, yCo2: 0.01 }),
  wetGas: C.analyzeGasFluid({ fluidType: 'wet_gas', pressurePsia: 3600, temperatureF: 210, gasGravity: 0.68, cgrStbMmscf: 35, condensateApi: 55 }),
  retro: C.analyzeGasFluid({ fluidType: 'retrograde_condensate', pressurePsia: 3200, temperatureF: 230, gasGravity: 0.73, cgrStbMmscf: 110, condensateApi: 50, dewPointPsia: 4100 }),
  blackOil: C.analyzeOilFluid({ fluidType: 'black_oil', pressurePsia: 3200, temperatureF: 185, api: 34, gasGravity: 0.72, rsInitialScfStb: 620 }),
  volOil: C.analyzeOilFluid({ fluidType: 'volatile_oil', pressurePsia: 4100, temperatureF: 225, api: 43, gasGravity: 0.79, rsInitialScfStb: 1900 }),
  ncOil: C.analyzeOilFluid({ fluidType: 'near_critical_oil', pressurePsia: 4500, temperatureF: 245, api: 48, gasGravity: 0.84, rsInitialScfStb: 2650 }),
  dcaMod: C.arpsDeclineAnalysis({ qi: 1200, diAnnual: 0.62, b: 1.0, qEcon: 25, tMaxYr: 25, dMinAnnual: 0.08 }),
  skin: C.hawkinsSkin(45, 12, 4.5, 0.354),
  ei01: C.negEi(0.1),
  ei15: C.negEi(1.5),
  wbOilTr: C.nearWellboreOilFlow({ kMd: 45, hFt: 32, pResPsia: 3200, pwfPsia: 2100, muCp: 1.4, boRbStb: 1.25, reFt: 1050, rwFt: 0.354, kSkinMd: 12, rSkinFt: 4.5, regime: 'transient', timeHr: 72, porosity: 0.20, ct1Psi: 1.5e-5 }),
  wbGasTr: C.nearWellboreGasFlow({ kMd: 8, hFt: 48, pResPsia: 3600, pwfPsia: 1850, muGCp: 0.019, zAvg: 0.89, temperatureF: 195, reFt: 1500, rwFt: 0.354, kSkinMd: 35, rSkinFt: 10, regime: 'transient', timeHr: 120, porosity: 0.16, ct1Psi: 2.5e-4 }),
  mdt: C.analyzeMdt([
    { zone: 'Gas', tvdFt: 7400, pressurePsia: 3490 },
    { zone: 'Gas', tvdFt: 7500, pressurePsia: 3500 },
    { zone: 'Oil', tvdFt: 7700, pressurePsia: 3542 },
    { zone: 'Oil', tvdFt: 7800, pressurePsia: 3574 },
  ]),
  oilG: C.oilGravityProperties({ api: 35 }),
  gasG: C.gasGravityProperties(0.72),
  hyd: C.hydrostaticGradient(10.2, 9500),
  geo: C.geothermalTemperature(78, 235, 10000, 7800),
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

    py_ooip = calculate_ooip(640, 35, 0.21, 0.24, 1.28, 0.35)
    check_close("OOIP (MMSTB)", py_ooip.ooip_mmstb, js["ooip"]["ooipMmstb"])
    py_ogip = calculate_ogip(1280, 40, 0.16, 0.22, pressure_psia=3500, temperature_f=180, z_factor=0.89, recovery_factor=0.80)
    check_close("OGIP (Bcf)", py_ogip.ogip_bcf, js["ogip"]["ogipBcf"])

    py_dry = analyze_gas_fluid("dry_gas", 2800, 175, 0.62, y_co2=0.01)
    check_close("Dry Gas μg (cP)", py_dry["gas_viscosity_cp"], js["dryGas"]["gasViscosityCp"])
    py_wet = analyze_gas_fluid("wet_gas", 3600, 210, 0.68, cgr_stb_mmscf=35, condensate_api=55)
    check_close("Wet Gas γw", py_wet["wellstream_gravity"], js["wetGas"]["wellstreamGravity"])
    py_ret = analyze_gas_fluid("retrograde_condensate", 3200, 230, 0.73, cgr_stb_mmscf=110, condensate_api=50, dew_point_psia=4100)
    check_close("Retrograde max dropout (%)", py_ret["max_dropout_pct"], js["retro"]["maxDropoutPct"])

    py_bo = analyze_oil_fluid("black_oil", 3200, 185, api=34, gas_gravity=0.72, rs_initial_scf_stb=620)
    check_close("Black Oil Pb (psia)", py_bo["pb_psia"], js["blackOil"]["pbPsia"])
    check_close("Black Oil μo (cP)", py_bo["mu_o_cp"], js["blackOil"]["muOCp"])
    py_vo = analyze_oil_fluid("volatile_oil", 4100, 225, api=43, gas_gravity=0.79, rs_initial_scf_stb=1900)
    check_close("Volatile Oil Bo", py_vo["bo_rb_stb"], js["volOil"]["boRbStb"])
    py_nc = analyze_oil_fluid("near_critical_oil", 4500, 245, api=48, gas_gravity=0.84, rs_initial_scf_stb=2650)
    check_close("Near-Critical Rv", py_nc["rv_stb_mmscf"], js["ncOil"]["rvStbMmscf"])

    py_dca = arps_decline_analysis(1200, 0.62, 1.0, 25, 25, d_min_annual=0.08)
    check_close("Arps Mod Hyp EUR", py_dca.eur, js["dcaMod"]["eur"])

    check_close("Hawkins skin", hawkins_skin(45, 12, 4.5, 0.354), js["skin"])
    check_close("neg_ei(0.1)", neg_ei(0.1), js["ei01"])
    check_close("neg_ei(1.5)", neg_ei(1.5), js["ei15"])

    py_wb_o = near_wellbore_oil_flow(45, 32, 3200, 2100, 1.4, 1.25, 1050, 0.354, k_skin_md=12, r_skin_ft=4.5, regime="transient", time_hr=72, porosity=0.20, ct_1_psi=1.5e-5)
    check_close("Near-Wellbore Oil q (Transient)", py_wb_o.rate_stb_d, js["wbOilTr"]["rateStbD"])
    check_close("Radius of investigation (ft)", py_wb_o.r_inv_ft, js["wbOilTr"]["rInvFt"])
    py_wb_g = near_wellbore_gas_flow(8, 48, 3600, 1850, 0.019, 0.89, 195, 1500, 0.354, k_skin_md=35, r_skin_ft=10, regime="transient", time_hr=120, porosity=0.16, ct_1_psi=2.5e-4)
    check_close("Near-Wellbore Gas q (Transient)", py_wb_g.rate_mscf_d, js["wbGasTr"]["rateMscfD"])

    py_mdt = analyze_mdt([
        {"zone": "Gas", "tvd_ft": 7400, "pressure_psia": 3490},
        {"zone": "Gas", "tvd_ft": 7500, "pressure_psia": 3500},
        {"zone": "Oil", "tvd_ft": 7700, "pressure_psia": 3542},
        {"zone": "Oil", "tvd_ft": 7800, "pressure_psia": 3574},
    ])
    check_close("MDT GOC TVD (ft)", py_mdt.contacts[0].contact_tvd_ft, js["mdt"]["contacts"][0]["contactTvdFt"])
    check_close("Oil SG (35 API)", oil_gravity_properties(api=35)["sg"], js["oilG"]["sg"])
    check_close("Gas Apparent MW", gas_gravity_properties(0.72)["apparent_mw"], js["gasG"]["apparentMw"])
    check_close("Hydrostatic P (psi)", hydrostatic_gradient(10.2, 9500)["pressure_psi"], js["hyd"]["pressurePsi"])
    check_close("Geothermal Target T (°F)", geothermal_temperature(78, 235, 10000, 7800)["target_temp_f"], js["geo"]["targetTempF"])

    print("\nAll Python ↔ JavaScript parity checks passed!")


if __name__ == "__main__":
    main()
