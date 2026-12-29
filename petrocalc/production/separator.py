"""Two-phase oil/gas separator sizing using Souders-Brown & liquid retention time (API 12J)."""

from __future__ import annotations

import math
from typing import Dict

from petrocalc.reservoir.pvt_analysis import api_to_sg
from petrocalc.units import MW_AIR, R_GAS_FIELD, f_to_r


def size_two_phase_separator(
    orientation: str,
    gas_rate_mmscf_d: float,
    oil_rate_stb_d: float,
    pressure_psia: float,
    temperature_f: float,
    gas_gravity: float = 0.70,
    z_factor: float = 0.88,
    oil_api: float = 35.0,
    retention_min: float = 3.0,
    slenderness_ratio: float = 3.0,
    k_factor_fps: float | None = None,
) -> Dict[str, float | str]:
    """Size a horizontal or vertical two-phase separator (diameter & seam-to-seam length/height)."""
    if orientation not in ("horizontal", "vertical"):
        raise ValueError("orientation must be 'horizontal' or 'vertical'.")
    if gas_rate_mmscf_d <= 0.0 or oil_rate_stb_d <= 0.0 or pressure_psia <= 0.0:
        raise ValueError("Gas rate, oil rate, and pressure must be > 0.")
    if retention_min <= 0.0 or slenderness_ratio <= 0.0:
        raise ValueError("Retention time and slenderness ratio must be > 0.")

    k_sb = k_factor_fps if (k_factor_fps is not None and k_factor_fps > 0.0) else (0.35 if orientation == "horizontal" else 0.25)

    temp_r = f_to_r(temperature_f)
    mw_g = gas_gravity * MW_AIR
    rho_g = (pressure_psia * mw_g) / (z_factor * R_GAS_FIELD * temp_r)  # lb/ft^3
    rho_l = api_to_sg(oil_api) * 62.42796  # lb/ft^3
    if rho_l <= rho_g:
        raise ValueError("Liquid density must exceed gas density at separator conditions.")

    # Souders-Brown maximum allowable gas velocity [ft/s]
    v_max_fps = k_sb * math.sqrt((rho_l - rho_g) / rho_g)

    # Actual volumetric gas rate at separator P, T [ft^3/s]
    q_g_acfs = (gas_rate_mmscf_d * 1e6 / 86400.0) * (14.696 / pressure_psia) * (temp_r / 519.67) * z_factor
    # Actual volumetric liquid rate [ft^3/s]
    q_l_cfs = (oil_rate_stb_d * 5.614583333333333) / 86400.0
    liq_vol_req_ft3 = q_l_cfs * (retention_min * 60.0)

    if orientation == "vertical":
        # Gas capacity controls minimum diameter
        area_gas = q_g_acfs / v_max_fps
        d_gas_ft = math.sqrt((4.0 * area_gas) / math.pi)
        d_ft = max(1.5, d_gas_ft)
        area_ft2 = math.pi * (d_ft**2) / 4.0
        h_liq_ft = liq_vol_req_ft3 / area_ft2
        # Add minimum mist-extractor & disengagement height (~4 ft min or 1.5*D)
        length_ft = h_liq_ft + max(4.0, 1.5 * d_ft)
    else:
        # Horizontal vessel assumed half-full (50% gas area, 50% liquid area)
        area_gas_min = q_g_acfs / v_max_fps
        d_gas_ft = math.sqrt((8.0 * area_gas_min) / math.pi)
        # Liquid retention constraint: V_liq = 0.5 * (pi/4 * D^2) * (SR * D)
        d_liq_ft = ((8.0 * liq_vol_req_ft3) / (math.pi * slenderness_ratio)) ** (1.0 / 3.0)
        d_ft = max(1.5, d_gas_ft, d_liq_ft)
        area_liq = 0.5 * (math.pi * (d_ft**2) / 4.0)
        length_ft = max(d_ft * slenderness_ratio, liq_vol_req_ft3 / area_liq)

    d_in = d_ft * 12.0
    # Recommend standard vessel ID rounded up to nearest 6 in
    std_d_in = math.ceil(d_in / 6.0) * 6.0
    std_len_ft = math.ceil(length_ft)

    return {
        "orientation": orientation,
        "k_factor_fps": k_sb,
        "v_max_fps": v_max_fps,
        "rho_g_lb_ft3": rho_g,
        "rho_l_lb_ft3": rho_l,
        "q_g_acfs": q_g_acfs,
        "liq_retention_ft3": liq_vol_req_ft3,
        "min_diameter_in": d_in,
        "min_length_ft": length_ft,
        "slenderness_ratio": length_ft / d_ft,
        "recommended_diameter_in": std_d_in,
        "recommended_length_ft": float(std_len_ft),
    }
