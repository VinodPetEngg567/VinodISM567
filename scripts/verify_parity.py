"""Verify numerical parity between Python ``petrocalc`` and JS ``docs/calculators.js``."""

from __future__ import annotations

import json
import math
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from petrocalc.reservoir.darcy_flow import radial_gas_flow, radial_oil_flow
from petrocalc.reservoir.decline_curve import arps_decline_analysis
from petrocalc.reservoir.gas_properties import calculate_gas_properties
from petrocalc.reservoir.material_balance import gas_pz_material_balance, oil_havlena_odeh
from petrocalc.reservoir.volumetrics import calculate_ogip, calculate_ooip


def run_js_checks() -> dict:
    js_script = r"""
const C = require('./docs/calculators.js');
const out = {
  ooip: C.calculateOOIP({ areaAcres: 640, netPayFt: 35, porosity: 0.21, sw: 0.24, boRbStb: 1.28, recoveryFactor: 0.35 }),
  ogip: C.calculateOGIP({ areaAcres: 1280, netPayFt: 40, porosity: 0.16, sw: 0.22, pressurePsia: 3500, temperatureF: 180, zFactor: 0.89, recoveryFactor: 0.80 }),
  pvt: C.calculateGasProperties({ pressurePsia: 3200, temperatureF: 190, gasGravity: 0.72, yCo2: 0.03, yH2s: 0.005 }),
  dca_mod: C.arpsDeclineAnalysis({ qi: 1200, diAnnual: 0.62, b: 1.0, qEcon: 25, tMaxYr: 25, dMinAnnual: 0.08 }),
  oil_flow: C.radialOilFlow({ kMd: 45, hFt: 32, peOrPavgPsia: 3200, pwfPsia: 2100, muCp: 1.4, boRbStb: 1.25, reFt: 1050, rwFt: 0.354, skin: 2.0, regime: 'pseudo_steady_state' }),
  gas_flow: C.radialGasFlow({ kMd: 8, hFt: 48, peOrPavgPsia: 3600, pwfPsia: 1850, muGCp: 0.019, zAvg: 0.89, temperatureF: 195, reFt: 1500, rwFt: 0.354, skin: -2.5, regime: 'pseudo_steady_state' }),
  mbe_gas: C.gasPzMaterialBalance([
    { gpBcf: 0, pressurePsia: 3800, zFactor: 0.892 },
    { gpBcf: 42, pressurePsia: 3320, zFactor: 0.878 },
    { gpBcf: 88, pressurePsia: 2810, zFactor: 0.871 },
    { gpBcf: 141, pressurePsia: 2240, zFactor: 0.876 },
    { gpBcf: 198, pressurePsia: 1690, zFactor: 0.894 },
  ], 500, 0.95),
  mbe_oil: C.oilHavlenaOdeh({
    piPsia: 3500, pPsia: 2800, npMmstb: 4.2, rpScfStb: 950, wpMmstb: 0.35,
    boiRbStb: 1.35, boRbStb: 1.31, rsiScfStb: 650, rsScfStb: 520,
    bgiRcfScf: 0.0046, bgRcfScf: 0.0058, bwRbStb: 1.02, mGasCap: 0.25,
    swi: 0.25, cw1Psi: 3e-6, cf1Psi: 4e-6, waterInfluxMmrb: 1.2
  }),
};
console.log(JSON.stringify(out));
"""
    proc = subprocess.run(
        ["node", "-e", js_script],
        cwd=ROOT,
        check=True,
        capture_output=True,
        text=True,
    )
    return json.loads(proc.stdout)


def check_close(label: str, py_val: float, js_val: float, rel_tol: float = 1e-9) -> None:
    if not math.isclose(py_val, js_val, rel_tol=rel_tol, abs_tol=1e-12):
        raise AssertionError(f"MISMATCH [{label}]: py={py_val!r} vs js={js_val!r}")
    print(f"  OK  {label}: {py_val:.6g}")


def main() -> None:
    js = run_js_checks()

    py_ooip = calculate_ooip(640, 35, 0.21, 0.24, 1.28, 0.35)
    check_close("OOIP (MMSTB)", py_ooip.ooip_mmstb, js["ooip"]["ooipMmstb"])
    check_close("Oil EUR (MMSTB)", py_ooip.recoverable_mmstb, js["ooip"]["recoverableMmstb"])

    py_ogip = calculate_ogip(1280, 40, 0.16, 0.22, pressure_psia=3500, temperature_f=180, z_factor=0.89, recovery_factor=0.80)
    check_close("OGIP (Bcf)", py_ogip.ogip_bcf, js["ogip"]["ogipBcf"])
    check_close("Bg (rcf/scf)", py_ogip.bg_rcf_scf, js["ogip"]["bgRcfScf"])

    py_pvt = calculate_gas_properties(3200, 190, 0.72, 0.03, 0.005)
    check_close("DAK Z-factor", py_pvt.z_factor, js["pvt"]["zFactor"])
    check_close("Gas density (lb/ft3)", py_pvt.gas_density_lb_ft3, js["pvt"]["gasDensityLbFt3"])
    check_close("Gas cg (1/psi)", py_pvt.cg_1_psi, js["pvt"]["cg1Psi"], rel_tol=1e-7)

    py_dca = arps_decline_analysis(1200, 0.62, 1.0, 25, 25, d_min_annual=0.08)
    check_close("Mod Hyp EUR", py_dca.eur, js["dca_mod"]["eur"])
    check_close("Mod Hyp t_el (yr)", py_dca.time_to_econ_limit_yr, js["dca_mod"]["timeToEconLimitYr"])
    check_close("Mod Hyp t_switch (yr)", py_dca.switch_time_yr, js["dca_mod"]["switchTimeYr"])

    py_oil_q = radial_oil_flow(45, 32, 3200, 2100, 1.4, 1.25, 1050, 0.354, 2.0, "pseudo_steady_state")
    check_close("Darcy Oil q (STB/d)", py_oil_q.rate_stb_d, js["oil_flow"]["rateStbD"])
    check_close("Darcy Oil skin ΔP", py_oil_q.skin_dp_psi, js["oil_flow"]["skinDpPsi"])

    py_gas_q = radial_gas_flow(8, 48, 3600, 1850, 0.019, 0.89, 195, 1500, 0.354, -2.5, "pseudo_steady_state")
    check_close("Darcy Gas q (Mscf/d)", py_gas_q.rate_mscf_d, js["gas_flow"]["rateMscfD"])

    py_mbe_g = gas_pz_material_balance(
        [
            {"gp_bcf": 0, "pressure_psia": 3800, "z_factor": 0.892},
            {"gp_bcf": 42, "pressure_psia": 3320, "z_factor": 0.878},
            {"gp_bcf": 88, "pressure_psia": 2810, "z_factor": 0.871},
            {"gp_bcf": 141, "pressure_psia": 2240, "z_factor": 0.876},
            {"gp_bcf": 198, "pressure_psia": 1690, "z_factor": 0.894},
        ],
        p_ab_psia=500,
        z_ab=0.95,
    )
    check_close("Gas P/Z OGIP (Bcf)", py_mbe_g.ogip_bcf, js["mbe_gas"]["ogipBcf"])
    check_close("Gas P/Z R^2", py_mbe_g.r_squared, js["mbe_gas"]["rSquared"])

    py_mbe_o = oil_havlena_odeh(
        3500, 2800, 4.2, 950, 0.35, 1.35, 1.31, 650, 520, 0.0046, 0.0058, 1.02, 0.25, 0.25, 3e-6, 4e-6, 1.2
    )
    check_close("Havlena-Odeh OOIP (MMSTB)", py_mbe_o.estimated_ooip_mmstb, js["mbe_oil"]["estimatedOoipMmstb"])
    check_close("Havlena-Odeh DDI", py_mbe_o.ddi, js["mbe_oil"]["ddi"])
    check_close("Havlena-Odeh WDI", py_mbe_o.wdi, js["mbe_oil"]["wdi"])

    print("\nAll Python ↔ JavaScript parity checks passed!")


if __name__ == "__main__":
    main()
