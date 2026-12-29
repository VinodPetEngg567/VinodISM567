"""Production ratios (WC, WOR, GOR, GLR, BOE) and simplified tubing pressure traverse."""

from __future__ import annotations

from typing import Dict, List

from petrocalc.reservoir.pvt_analysis import api_to_sg


def calculate_production_and_tubing(
    oil_rate_stb_d: float,
    water_rate_stb_d: float,
    gas_rate_mscf_d: float,
    oil_api: float = 34.0,
    water_sg: float = 1.03,
    whp_psia: float = 350.0,
    tvd_ft: float = 8000.0,
    tubing_id_in: float = 2.441,
    friction_factor: float = 0.02,
    steps: int = 12,
) -> Dict[str, object]:
    """Compute fluid production metrics, mixture gradient, and tubing pressure traverse."""
    if oil_rate_stb_d < 0.0 or water_rate_stb_d < 0.0 or gas_rate_mscf_d < 0.0:
        raise ValueError("Rates must be >= 0.")
    q_liq = oil_rate_stb_d + water_rate_stb_d
    if q_liq <= 0.0:
        raise ValueError("Total liquid rate (oil + water) must be > 0.")
    if whp_psia < 0.0 or tvd_ft <= 0.0 or tubing_id_in <= 0.0:
        raise ValueError("WHP must be >= 0, TVD and tubing ID must be > 0.")

    wc = water_rate_stb_d / q_liq
    wor = water_rate_stb_d / oil_rate_stb_d if oil_rate_stb_d > 0.0 else float("inf")
    gor = (gas_rate_mscf_d * 1000.0) / oil_rate_stb_d if oil_rate_stb_d > 0.0 else float("inf")
    glr = (gas_rate_mscf_d * 1000.0) / q_liq
    boe_d = oil_rate_stb_d + gas_rate_mscf_d / 6.0

    oil_sg = api_to_sg(oil_api)
    mix_sg = (1.0 - wc) * oil_sg + wc * water_sg
    # Effective gas-lightened gradient factor (simplified homogeneous indicator)
    gas_lightening = 1.0 / (1.0 + glr / 3500.0)
    static_grad_psi_ft = 0.4335 * mix_sg
    flowing_grad_psi_ft = static_grad_psi_ft * gas_lightening

    # Liquid velocity [ft/s] in tubing
    area_ft2 = 3.141592653589793 * ((tubing_id_in / 12.0) ** 2) / 4.0
    q_cfs = (q_liq * 5.614583333333333) / 86400.0
    vel_fps = q_cfs / area_ft2

    # Darcy-Weisbach friction drop (psi) along TVD
    d_ft = tubing_id_in / 12.0
    rho_lb_ft3 = mix_sg * 62.42796
    dp_fric_psf = friction_factor * (tvd_ft / d_ft) * (rho_lb_ft3 * (vel_fps**2)) / (2.0 * 32.174)
    dp_fric_psi = dp_fric_psf / 144.0

    p_hyd_psi = flowing_grad_psi_ft * tvd_ft
    bhp_psi = whp_psia + p_hyd_psi + dp_fric_psi
    static_bhp_psi = whp_psia + static_grad_psi_ft * tvd_ft

    traverse: List[Dict[str, float]] = []
    for i in range(steps + 1):
        frac = i / max(1, steps)
        d = tvd_ft * frac
        traverse.append(
            {
                "tvd_ft": d,
                "flowing_psi": whp_psia + (p_hyd_psi + dp_fric_psi) * frac,
                "static_psi": whp_psia + (static_grad_psi_ft * tvd_ft) * frac,
            }
        )

    return {
        "liquid_rate_stb_d": q_liq,
        "water_cut_pct": wc * 100.0,
        "wor": wor,
        "gor_scf_stb": gor,
        "glr_scf_stb": glr,
        "boe_d": boe_d,
        "oil_sg": oil_sg,
        "mixture_sg": mix_sg,
        "static_grad_psi_ft": static_grad_psi_ft,
        "flowing_grad_psi_ft": flowing_grad_psi_ft,
        "liquid_velocity_fps": vel_fps,
        "friction_dp_psi": dp_fric_psi,
        "flowing_bhp_psi": bhp_psi,
        "static_bhp_psi": static_bhp_psi,
        "traverse": traverse,
    }
