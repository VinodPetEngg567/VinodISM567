"""Near-Wellbore Flow Model: Transient, Pseudo-Steady-State & Steady-State + Hawkins Skin.

Features:
- **Hawkins (1956) Skin Formula**: ``s = (k / ks - 1) * ln(rs / rw)``
- **Three flow regimes** for single-phase Oil and Dry Gas (P² approximation):
  - ``transient``: Infinite-acting radial flow with exact exponential integral ``-Ei(-u)``
  - ``pseudo_steady_state``: Closed boundary (``ln(re/rw) - 0.75 + s``)
  - ``steady_state``: Constant-pressure boundary (``ln(re/rw) + s``)
- **Composite radial pressure profile** resolving the altered-permeability zone ``[rw, rs]``
  using ``ks`` and the undisturbed reservoir ``[rs, re]`` using ``k``.
- **Radius of investigation** for transient flow: ``r_inv = 0.03248 * sqrt(k * t / (phi * mu * ct))``.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Literal

from petrocalc.units import f_to_r

FlowRegime = Literal["transient", "pseudo_steady_state", "steady_state"]
OIL_DARCY_CONST = 0.00708
GAS_DARCY_DIVISOR = 1422.0
DIFFUSIVITY_CONST = 948.0  # u = 948 * phi * mu * ct * r^2 / (k * t_hr)
EULER_GAMMA = 0.5772156649015329


def hawkins_skin(k_md: float, k_skin_md: float, r_skin_ft: float, r_w_ft: float) -> float:
    """Compute mechanical skin factor via Hawkins (1956) formula."""
    if k_md <= 0.0 or k_skin_md <= 0.0:
        raise ValueError("Matrix permeability (k) and altered-zone permeability (ks) must be > 0.")
    if r_w_ft <= 0.0 or r_skin_ft < r_w_ft:
        raise ValueError("Require altered-zone radius rs >= wellbore radius rw > 0.")
    if r_skin_ft == r_w_ft or math.isclose(k_md, k_skin_md, rel_tol=1e-12):
        return 0.0
    return (k_md / k_skin_md - 1.0) * math.log(r_skin_ft / r_w_ft)


def neg_ei(x: float) -> float:
    """Accurate evaluation of ``-Ei(-x) = E1(x)`` for ``x > 0``.

    Uses log approximation for ``x < 1e-4``, converging series for ``x <= 1.0``,
    and Lentz/rational asymptotic expansion for ``x > 1.0``.
    """
    if x <= 0.0:
        raise ValueError(f"Ei argument must be > 0 (got {x})")
    if x < 1e-4:
        return -EULER_GAMMA - math.log(x) + x
    if x <= 1.0:
        total = -EULER_GAMMA - math.log(x)
        term = 1.0
        for n in range(1, 30):
            term *= -x / n
            add = term / n
            total -= add
            if abs(add) < 1e-12:
                break
        return max(0.0, total)
    if x > 40.0:
        return 0.0
    # Abramowitz & Stegun 5.1.56 rational approximation (error < 2e-8)
    a1, a2, a3, a4 = 8.5733287401, 18.0590169730, 8.6347608925, 0.2677737343
    b1, b2, b3, b4 = 9.5733223454, 25.6329561486, 21.0996530827, 3.9584969228
    num = x**4 + a1 * (x**3) + a2 * (x**2) + a3 * x + a4
    den = x**4 + b1 * (x**3) + b2 * (x**2) + b3 * x + b4
    return (math.exp(-x) / x) * (num / den)


def radius_of_investigation_ft(
    k_md: float,
    time_hr: float,
    porosity: float,
    mu_cp: float,
    ct_1_psi: float,
) -> float:
    """Transient radius of investigation [ft] = 0.03248 * sqrt(k*t/(phi*mu*ct))."""
    return math.sqrt((k_md * time_hr) / (DIFFUSIVITY_CONST * porosity * mu_cp * ct_1_psi))


@dataclass(frozen=True)
class NearWellboreOilResult:
    regime: FlowRegime
    rate_stb_d: float
    ideal_rate_stb_d: float
    productivity_index: float
    drawdown_psi: float
    skin: float
    skin_dp_psi: float
    flow_efficiency: float
    effective_rw_ft: float
    r_inv_ft: float | None
    profile: List[Dict[str, float]]


@dataclass(frozen=True)
class NearWellboreGasResult:
    regime: FlowRegime
    rate_mscf_d: float
    rate_mmscf_d: float
    ideal_rate_mscf_d: float
    drawdown_psi: float
    skin: float
    flow_efficiency: float
    effective_rw_ft: float
    r_inv_ft: float | None
    profile: List[Dict[str, float]]


def _build_log_radii(rw: float, rs: float, re: float, n_points: int) -> List[float]:
    """Generate sorted log-spaced radii including rw, rs (just inside/outside), and re."""
    radii = {rw, re}
    if rw < rs < re:
        radii.add(rs)
    lo, hi = math.log(rw), math.log(re)
    for i in range(n_points):
        radii.add(math.exp(lo + (hi - lo) * (i / max(1, n_points - 1))))
    return sorted(radii)


def near_wellbore_oil_flow(
    k_md: float,
    h_ft: float,
    p_res_psia: float,
    pwf_psia: float,
    mu_cp: float,
    bo_rb_stb: float,
    re_ft: float = 1000.0,
    rw_ft: float = 0.354,
    skin: float | None = None,
    k_skin_md: float | None = None,
    r_skin_ft: float | None = None,
    regime: FlowRegime = "transient",
    time_hr: float = 72.0,
    porosity: float = 0.20,
    ct_1_psi: float = 1.5e-5,
    profile_points: int = 36,
) -> NearWellboreOilResult:
    """Oil near-wellbore model supporting Transient, PSS, Steady-State + Hawkins skin."""
    for name, val in [("k_md", k_md), ("h_ft", h_ft), ("mu_cp", mu_cp), ("bo_rb_stb", bo_rb_stb)]:
        if val <= 0.0:
            raise ValueError(f"{name} must be > 0 (got {val})")
    if re_ft <= rw_ft or rw_ft <= 0.0:
        raise ValueError("Require re_ft > rw_ft > 0.")
    dp = p_res_psia - pwf_psia
    if dp <= 0.0:
        raise ValueError("Reservoir pressure must exceed Pwf.")

    if k_skin_md is not None and r_skin_ft is not None:
        s = hawkins_skin(k_md, k_skin_md, r_skin_ft, rw_ft)
    else:
        s = 0.0 if skin is None else skin

    r_inv: float | None = None
    if regime == "steady_state":
        ideal_denom = math.log(re_ft / rw_ft)
    elif regime == "pseudo_steady_state":
        ideal_denom = math.log(re_ft / rw_ft) - 0.75
    elif regime == "transient":
        for name, val in [("time_hr", time_hr), ("porosity", porosity), ("ct_1_psi", ct_1_psi)]:
            if val <= 0.0:
                raise ValueError(f"{name} must be > 0 for transient regime.")
        u_rw = (DIFFUSIVITY_CONST * porosity * mu_cp * ct_1_psi * (rw_ft**2)) / (k_md * time_hr)
        ideal_denom = 0.5 * neg_ei(u_rw)
        r_inv = radius_of_investigation_ft(k_md, time_hr, porosity, mu_cp, ct_1_psi)
    else:
        raise ValueError(f"Unsupported regime: {regime}")

    denom = ideal_denom + s
    if denom <= 0.0:
        raise ValueError(f"Total flow denominator ({denom:.3f}) must be > 0; check negative skin.")

    q = (OIL_DARCY_CONST * k_md * h_ft * dp) / (mu_cp * bo_rb_stb * denom)
    q_ideal = (OIL_DARCY_CONST * k_md * h_ft * dp) / (mu_cp * bo_rb_stb * ideal_denom)
    pi = q / dp
    skin_dp = (q * mu_cp * bo_rb_stb * s) / (OIL_DARCY_CONST * k_md * h_ft)
    fe = ideal_denom / denom
    r_wa = rw_ft * math.exp(-s)

    use_zone = k_skin_md is not None and r_skin_ft is not None and r_skin_ft > rw_ft
    rs_eff = min(r_skin_ft, re_ft) if use_zone and r_skin_ft is not None else rw_ft
    radii = _build_log_radii(rw_ft, rs_eff, re_ft, profile_points)

    profile: List[Dict[str, float]] = []
    coeff_dp = (q * mu_cp * bo_rb_stb) / (OIL_DARCY_CONST * k_md * h_ft)
    for r in radii:
        if regime == "transient":
            u_r = (DIFFUSIVITY_CONST * porosity * mu_cp * ct_1_psi * (r**2)) / (k_md * time_hr)
            p_base = p_res_psia - coeff_dp * (0.5 * neg_ei(u_r))
            if use_zone and k_skin_md is not None and r < rs_eff:
                # Extra drop inside altered zone from r to rs
                p_r = p_base - coeff_dp * (k_md / k_skin_md - 1.0) * math.log(rs_eff / r)
            elif not use_zone and r == rw_ft:
                p_r = pwf_psia
            else:
                p_r = p_base
        else:
            if use_zone and k_skin_md is not None and r <= rs_eff:
                p_r = pwf_psia + coeff_dp * (k_md / k_skin_md) * math.log(r / rw_ft)
            else:
                p_r = pwf_psia + skin_dp + coeff_dp * math.log(r / rw_ft)
            if r == rw_ft:
                p_r = pwf_psia
        p_r = max(0.0, min(p_r, p_res_psia))
        profile.append({"radius_ft": r, "pressure_psia": p_r, "in_skin_zone": float(r <= rs_eff and use_zone)})

    return NearWellboreOilResult(
        regime=regime,
        rate_stb_d=q,
        ideal_rate_stb_d=q_ideal,
        productivity_index=pi,
        drawdown_psi=dp,
        skin=s,
        skin_dp_psi=skin_dp,
        flow_efficiency=fe,
        effective_rw_ft=r_wa,
        r_inv_ft=r_inv,
        profile=profile,
    )


def near_wellbore_gas_flow(
    k_md: float,
    h_ft: float,
    p_res_psia: float,
    pwf_psia: float,
    mu_g_cp: float,
    z_avg: float,
    temperature_f: float,
    re_ft: float = 1000.0,
    rw_ft: float = 0.354,
    skin: float | None = None,
    k_skin_md: float | None = None,
    r_skin_ft: float | None = None,
    regime: FlowRegime = "transient",
    time_hr: float = 72.0,
    porosity: float = 0.16,
    ct_1_psi: float = 2.5e-4,
    profile_points: int = 36,
) -> NearWellboreGasResult:
    """Dry gas near-wellbore model (P² approx.) supporting Transient, PSS, SS + Hawkins skin."""
    for name, val in [("k_md", k_md), ("h_ft", h_ft), ("mu_g_cp", mu_g_cp), ("z_avg", z_avg)]:
        if val <= 0.0:
            raise ValueError(f"{name} must be > 0 (got {val})")
    temp_r = f_to_r(temperature_f)
    if re_ft <= rw_ft or rw_ft <= 0.0 or p_res_psia <= pwf_psia or pwf_psia < 0.0 or temp_r <= 0.0:
        raise ValueError("Invalid geometry, pressure, or temperature inputs.")

    if k_skin_md is not None and r_skin_ft is not None:
        s = hawkins_skin(k_md, k_skin_md, r_skin_ft, rw_ft)
    else:
        s = 0.0 if skin is None else skin

    r_inv: float | None = None
    if regime == "steady_state":
        ideal_denom = math.log(re_ft / rw_ft)
    elif regime == "pseudo_steady_state":
        ideal_denom = math.log(re_ft / rw_ft) - 0.75
    elif regime == "transient":
        u_rw = (DIFFUSIVITY_CONST * porosity * mu_g_cp * ct_1_psi * (rw_ft**2)) / (k_md * time_hr)
        ideal_denom = 0.5 * neg_ei(u_rw)
        r_inv = radius_of_investigation_ft(k_md, time_hr, porosity, mu_g_cp, ct_1_psi)
    else:
        raise ValueError(f"Unsupported regime: {regime}")

    denom = ideal_denom + s
    if denom <= 0.0:
        raise ValueError(f"Total flow denominator ({denom:.3f}) must be > 0.")

    dp2 = p_res_psia**2 - pwf_psia**2
    coeff = (k_md * h_ft) / (GAS_DARCY_DIVISOR * mu_g_cp * z_avg * temp_r)
    q_mscf = (coeff * dp2) / denom
    q_ideal = (coeff * dp2) / ideal_denom
    fe = ideal_denom / denom
    r_wa = rw_ft * math.exp(-s)

    use_zone = k_skin_md is not None and r_skin_ft is not None and r_skin_ft > rw_ft
    rs_eff = min(r_skin_ft, re_ft) if use_zone and r_skin_ft is not None else rw_ft
    radii = _build_log_radii(rw_ft, rs_eff, re_ft, profile_points)
    skin_dp2 = (q_mscf * s) / coeff

    profile: List[Dict[str, float]] = []
    for r in radii:
        if regime == "transient":
            u_r = (DIFFUSIVITY_CONST * porosity * mu_g_cp * ct_1_psi * (r**2)) / (k_md * time_hr)
            p2_base = p_res_psia**2 - (q_mscf / coeff) * (0.5 * neg_ei(u_r))
            if use_zone and k_skin_md is not None and r < rs_eff:
                p2_r = p2_base - (q_mscf / coeff) * (k_md / k_skin_md - 1.0) * math.log(rs_eff / r)
            elif not use_zone and r == rw_ft:
                p2_r = pwf_psia**2
            else:
                p2_r = p2_base
        else:
            if use_zone and k_skin_md is not None and r <= rs_eff:
                p2_r = pwf_psia**2 + (q_mscf / coeff) * (k_md / k_skin_md) * math.log(r / rw_ft)
            else:
                p2_r = pwf_psia**2 + skin_dp2 + (q_mscf / coeff) * math.log(r / rw_ft)
            if r == rw_ft:
                p2_r = pwf_psia**2
        p_r = math.sqrt(max(0.0, min(p2_r, p_res_psia**2)))
        profile.append({"radius_ft": r, "pressure_psia": p_r, "in_skin_zone": float(r <= rs_eff and use_zone)})

    return NearWellboreGasResult(
        regime=regime,
        rate_mscf_d=q_mscf,
        rate_mmscf_d=q_mscf / 1000.0,
        ideal_rate_mscf_d=q_ideal,
        drawdown_psi=p_res_psia - pwf_psia,
        skin=s,
        flow_efficiency=fe,
        effective_rw_ft=r_wa,
        r_inv_ft=r_inv,
        profile=profile,
    )
