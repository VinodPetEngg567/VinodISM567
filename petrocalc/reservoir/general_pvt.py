"""General PVT and field engineering quick calculators."""

from __future__ import annotations

from typing import Dict

from petrocalc.reservoir.pvt_analysis import api_to_sg, sg_to_api
from petrocalc.units import MW_AIR, P_SC_PSIA, R_GAS_FIELD, T_SC_R, f_to_c, lbft3_to_kgm3


def oil_gravity_properties(api: float | None = None, sg: float | None = None) -> Dict[str, float | str]:
    """Convert between API gravity, oil SG, densities, and crude classification."""
    if api is not None:
        sg_val = api_to_sg(api)
        api_val = api
    elif sg is not None:
        api_val = sg_to_api(sg)
        sg_val = sg
    else:
        raise ValueError("Provide either api or sg.")

    rho_lb_ft3 = sg_val * 62.42796
    rho_kg_m3 = lbft3_to_kgm3(rho_lb_ft3)
    rho_ppg = sg_val * 8.3454
    if api_val < 10.0:
        cls = "Extra Heavy Oil"
    elif api_val < 22.3:
        cls = "Heavy Oil"
    elif api_val < 31.1:
        cls = "Medium Oil"
    elif api_val < 45.0:
        cls = "Light Oil"
    else:
        cls = "Condensate / Ultra-Light"

    return {
        "api": api_val,
        "sg": sg_val,
        "density_g_cc": sg_val,
        "density_lb_ft3": rho_lb_ft3,
        "density_kg_m3": rho_kg_m3,
        "density_ppg": rho_ppg,
        "classification": cls,
    }


def gas_gravity_properties(gas_gravity: float) -> Dict[str, float]:
    """Apparent molecular weight and standard-condition density/specific volume for natural gas."""
    if not (0.5 <= gas_gravity <= 2.5):
        raise ValueError("gas_gravity must be between 0.5 and 2.5.")
    ma = gas_gravity * MW_AIR
    rho_sc_lb_ft3 = (P_SC_PSIA * ma) / (R_GAS_FIELD * T_SC_R)
    rho_sc_kg_m3 = lbft3_to_kgm3(rho_sc_lb_ft3)
    return {
        "gas_gravity": gas_gravity,
        "apparent_mw": ma,
        "std_density_lb_ft3": rho_sc_lb_ft3,
        "std_density_kg_m3": rho_sc_kg_m3,
        "specific_volume_ft3_lb": 1.0 / rho_sc_lb_ft3,
        "scf_per_lbmol": (R_GAS_FIELD * T_SC_R) / P_SC_PSIA,
    }


def hydrostatic_gradient(mud_weight_ppg: float, tvd_ft: float) -> Dict[str, float]:
    """Hydrostatic pressure and gradient across Oilfield & SI units."""
    if mud_weight_ppg <= 0.0 or tvd_ft < 0.0:
        raise ValueError("mud_weight_ppg must be > 0 and tvd_ft >= 0.")
    grad_psi_ft = 0.052 * mud_weight_ppg
    p_psi = grad_psi_ft * tvd_ft
    sg = mud_weight_ppg / 8.3454
    grad_bar_m = grad_psi_ft * (0.06894757293168 / 0.3048)
    return {
        "mud_weight_ppg": mud_weight_ppg,
        "sg": sg,
        "gradient_psi_ft": grad_psi_ft,
        "gradient_bar_m": grad_bar_m,
        "pressure_psi": p_psi,
        "pressure_bar": p_psi * 0.06894757293168,
    }


def geothermal_temperature(
    surface_temp_f: float,
    bht_f: float,
    total_tvd_ft: float,
    target_tvd_ft: float,
) -> Dict[str, float]:
    """Linear geothermal gradient and temperature at a target depth."""
    if total_tvd_ft <= 0.0 or target_tvd_ft < 0.0:
        raise ValueError("total_tvd_ft must be > 0 and target_tvd_ft >= 0.")
    grad_f_per_ft = (bht_f - surface_temp_f) / total_tvd_ft
    t_target_f = surface_temp_f + grad_f_per_ft * target_tvd_ft
    return {
        "gradient_f_per_100ft": grad_f_per_ft * 100.0,
        "gradient_c_per_100m": grad_f_per_ft * (5.0 / 9.0) / 0.3048 * 100.0,
        "target_temp_f": t_target_f,
        "target_temp_c": f_to_c(t_target_f),
    }
