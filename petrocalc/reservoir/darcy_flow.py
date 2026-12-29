"""Radial Darcy flow inflow equations for single-phase oil and dry gas.

Oil (STB/d):
- Steady-state:         q = 0.00708 * k * h * (Pe - Pwf) / (mu * Bo * (ln(re/rw) + s))
- Pseudo-steady-state:  q = 0.00708 * k * h * (Pavg - Pwf) / (mu * Bo * (ln(re/rw) - 0.75 + s))

Gas (Mscf/d, pressure-squared approximation):
- Steady-state:         q = k * h * (Pe^2 - Pwf^2) / (1422 * mu_g * Z * T_R * (ln(re/rw) + s))
- Pseudo-steady-state:  q = k * h * (Pavg^2 - Pwf^2) / (1422 * mu_g * Z * T_R * (ln(re/rw) - 0.75 + s))
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Literal

from petrocalc.units import f_to_r

FlowRegime = Literal["steady_state", "pseudo_steady_state"]
OIL_DARCY_CONST = 0.00708
GAS_DARCY_DIVISOR = 1422.0


@dataclass(frozen=True)
class RadialOilResult:
    regime: FlowRegime
    rate_stb_d: float
    ideal_rate_stb_d: float
    productivity_index: float
    drawdown_psi: float
    skin_dp_psi: float
    flow_efficiency: float
    effective_rw_ft: float
    profile: List[Dict[str, float]]


@dataclass(frozen=True)
class RadialGasResult:
    regime: FlowRegime
    rate_mscf_d: float
    rate_mmscf_d: float
    ideal_rate_mscf_d: float
    drawdown_psi: float
    flow_efficiency: float
    effective_rw_ft: float
    profile: List[Dict[str, float]]


def _geometry_denom(re_ft: float, rw_ft: float, skin: float, regime: FlowRegime) -> float:
    if re_ft <= rw_ft or rw_ft <= 0.0:
        raise ValueError(f"Require re_ft > rw_ft > 0 (got re={re_ft}, rw={rw_ft})")
    base = math.log(re_ft / rw_ft)
    if regime == "pseudo_steady_state":
        base -= 0.75
    elif regime != "steady_state":
        raise ValueError(f"Unsupported flow regime: {regime}")
    denom = base + skin
    if denom <= 0.0:
        raise ValueError(
            f"Geometric skin denominator (ln(re/rw) + s = {denom:.3f}) must be > 0."
        )
    return denom


def radial_oil_flow(
    k_md: float,
    h_ft: float,
    pe_or_pavg_psia: float,
    pwf_psia: float,
    mu_cp: float,
    bo_rb_stb: float,
    re_ft: float = 1000.0,
    rw_ft: float = 0.354,
    skin: float = 0.0,
    regime: FlowRegime = "pseudo_steady_state",
    profile_points: int = 30,
) -> RadialOilResult:
    """Compute single-phase radial oil inflow rate, PI, skin ΔP, and pressure profile."""
    for name, val in [
        ("k_md", k_md),
        ("h_ft", h_ft),
        ("mu_cp", mu_cp),
        ("bo_rb_stb", bo_rb_stb),
    ]:
        if val <= 0.0:
            raise ValueError(f"{name} must be > 0 (got {val})")
    dp = pe_or_pavg_psia - pwf_psia
    if dp <= 0.0:
        raise ValueError(f"Reservoir pressure must exceed Pwf (got ΔP = {dp})")

    denom = _geometry_denom(re_ft, rw_ft, skin, regime)
    ideal_denom = _geometry_denom(re_ft, rw_ft, 0.0, regime)

    q = (OIL_DARCY_CONST * k_md * h_ft * dp) / (mu_cp * bo_rb_stb * denom)
    q_ideal = (OIL_DARCY_CONST * k_md * h_ft * dp) / (mu_cp * bo_rb_stb * ideal_denom)
    pi = q / dp
    skin_dp = (q * mu_cp * bo_rb_stb * skin) / (OIL_DARCY_CONST * k_md * h_ft)
    fe = ideal_denom / denom
    r_wa = rw_ft * math.exp(-skin)

    # Log-spaced radial pressure profile outside skin zone
    log_min = math.log(rw_ft)
    log_max = math.log(re_ft)
    profile: List[Dict[str, float]] = []
    for i in range(profile_points):
        r = math.exp(log_min + (log_max - log_min) * (i / max(1, profile_points - 1)))
        if i == 0:
            p_r = pwf_psia
        else:
            p_sandface = pwf_psia + skin_dp
            p_r = p_sandface + (q * mu_cp * bo_rb_stb / (OIL_DARCY_CONST * k_md * h_ft)) * math.log(r / rw_ft)
            if p_r > pe_or_pavg_psia:
                p_r = pe_or_pavg_psia
        profile.append({"radius_ft": r, "pressure_psia": p_r})

    return RadialOilResult(
        regime=regime,
        rate_stb_d=q,
        ideal_rate_stb_d=q_ideal,
        productivity_index=pi,
        drawdown_psi=dp,
        skin_dp_psi=skin_dp,
        flow_efficiency=fe,
        effective_rw_ft=r_wa,
        profile=profile,
    )


def radial_gas_flow(
    k_md: float,
    h_ft: float,
    pe_or_pavg_psia: float,
    pwf_psia: float,
    mu_g_cp: float,
    z_avg: float,
    temperature_f: float,
    re_ft: float = 1000.0,
    rw_ft: float = 0.354,
    skin: float = 0.0,
    regime: FlowRegime = "pseudo_steady_state",
    profile_points: int = 30,
) -> RadialGasResult:
    """Compute radial dry gas flow rate using the pressure-squared approximation."""
    for name, val in [
        ("k_md", k_md),
        ("h_ft", h_ft),
        ("mu_g_cp", mu_g_cp),
        ("z_avg", z_avg),
    ]:
        if val <= 0.0:
            raise ValueError(f"{name} must be > 0 (got {val})")
    temp_r = f_to_r(temperature_f)
    if temp_r <= 0.0:
        raise ValueError(f"Absolute temperature must be > 0 °R (got {temp_r})")
    if pe_or_pavg_psia <= pwf_psia or pwf_psia < 0.0:
        raise ValueError("Require pe_or_pavg_psia > pwf_psia >= 0.")

    denom = _geometry_denom(re_ft, rw_ft, skin, regime)
    ideal_denom = _geometry_denom(re_ft, rw_ft, 0.0, regime)

    dp2 = pe_or_pavg_psia**2 - pwf_psia**2
    coeff = (k_md * h_ft) / (GAS_DARCY_DIVISOR * mu_g_cp * z_avg * temp_r)
    q_mscf = (coeff * dp2) / denom
    q_ideal = (coeff * dp2) / ideal_denom
    fe = ideal_denom / denom
    r_wa = rw_ft * math.exp(-skin)

    # Radial pressure profile (pressure-squared distribution)
    skin_dp2 = (q_mscf * skin) / coeff
    log_min = math.log(rw_ft)
    log_max = math.log(re_ft)
    profile: List[Dict[str, float]] = []
    for i in range(profile_points):
        r = math.exp(log_min + (log_max - log_min) * (i / max(1, profile_points - 1)))
        if i == 0:
            p_r = pwf_psia
        else:
            p2_r = pwf_psia**2 + skin_dp2 + (q_mscf / coeff) * math.log(r / rw_ft)
            p_r = math.sqrt(max(0.0, min(p2_r, pe_or_pavg_psia**2)))
        profile.append({"radius_ft": r, "pressure_psia": p_r})

    return RadialGasResult(
        regime=regime,
        rate_mscf_d=q_mscf,
        rate_mmscf_d=q_mscf / 1000.0,
        ideal_rate_mscf_d=q_ideal,
        drawdown_psi=pe_or_pavg_psia - pwf_psia,
        flow_efficiency=fe,
        effective_rw_ft=r_wa,
        profile=profile,
    )
