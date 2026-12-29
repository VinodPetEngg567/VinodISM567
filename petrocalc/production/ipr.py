"""Inflow Performance Relationship (IPR) & Multiphase VLP Nodal Analysis.

IPR Correlations:
- **Vogel (1968)** — Saturated oil
- **Composite (Darcy + Vogel)** — Undersaturated reservoir with Pwf below Pb
- **Standing (1970)** — Vogel adjusted for Flow Efficiency (FE / skin)
- **Wiggins (1994)** — Generalized 3-phase oil IPR
- **Fetkovich (Oil)** — Backpressure equation q = C * (P^2 - Pwf^2)^n
- **Fetkovich (Gas)** — Backpressure equation qg = C * (P^2 - Pwf^2)^n

VLP Correlations:
- **Homogeneous (No-Slip)** — Mixture density + Darcy-Weisbach friction
- **Poettmann-Carpenter (1952)** — Empirical multiphase energy loss factor
- **Hagedorn-Brown (1965, Simplified)** — Slip / liquid holdup correction
- **Beggs & Brill (1973)** — Flow-regime & inclination-aware holdup + two-phase friction
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List

VLP_MODELS = {
    "homogeneous": "Homogeneous (No-Slip)",
    "poettmann_carpenter": "Poettmann-Carpenter (1952)",
    "hagedorn_brown": "Hagedorn-Brown (1965)",
    "beggs_brill": "Beggs & Brill (1973)",
}

IPR_OIL_MODELS = {
    "vogel": "Vogel (1968)",
    "composite": "Composite (Darcy + Vogel)",
    "standing": "Standing (1970 w/ FE)",
    "wiggins": "Wiggins (1994 3-Phase)",
    "fetkovich_oil": "Fetkovich (Oil)",
}


@dataclass(frozen=True)
class IPRResult:
    model: str
    aof_rate: float
    operating_rate: float
    productivity_index: float | None
    nodal_rate: float | None
    nodal_pwf_psia: float | None
    vlp_model: str | None
    flow_regime: str | None
    ipr_curve: List[Dict[str, float]]
    vlp_curve: List[Dict[str, float]] | None
    vlp_comparison: Dict[str, List[Dict[str, float]]] | None


def _eval_oil_ipr(
    ipr_model: str,
    p_res: float,
    p_b: float,
    pi: float,
    q_max_base: float,
    pwf: float,
    flow_efficiency: float,
    fetk_c: float,
    n_exp: float,
) -> float:
    if pwf >= p_res:
        return 0.0
    if ipr_model == "vogel":
        r = pwf / p_res
        return max(0.0, q_max_base * (1.0 - 0.2 * r - 0.8 * r * r))
    if ipr_model == "wiggins":
        r = pwf / p_res
        return max(0.0, q_max_base * (1.0 - 0.52 * r - 0.48 * r * r))
    if ipr_model == "standing":
        # q/q_max = 1.8*FE*(1 - pwf/pr) - 0.8*FE^2*(1 - pwf/pr)^2
        # Clamp physically where derivative reaches 0 for FE > 1
        d = 1.0 - pwf / p_res
        d_eff = min(d, 1.8 / (1.6 * max(0.1, flow_efficiency))) if flow_efficiency > 1.0 else d
        return max(0.0, q_max_base * (1.8 * flow_efficiency * d_eff - 0.8 * (flow_efficiency**2) * (d_eff**2)))
    if ipr_model == "fetkovich_oil":
        return max(0.0, fetk_c * ((p_res**2 - pwf**2) ** n_exp))
    # Composite (Darcy above Pb + Vogel below Pb)
    if p_b >= p_res:
        r = pwf / p_res
        return max(0.0, q_max_base * (1.0 - 0.2 * r - 0.8 * r * r))
    qb = pi * (p_res - p_b)
    if pwf >= p_b:
        return max(0.0, pi * (p_res - pwf))
    qv_max = (pi * p_b) / 1.8
    r = pwf / p_b
    return max(0.0, qb + qv_max * (1.0 - 0.2 * r - 0.8 * r * r))


def _vlp_pwf_single(
    vlp_model: str,
    q_stb_d: float,
    whp_psia: float,
    tvd_ft: float,
    md_ft: float,
    tubing_id_in: float,
    glr_scf_stb: float,
    oil_sg: float,
    water_cut: float,
    gas_sg: float,
    p_avg_hint: float,
) -> tuple[float, str]:
    """Evaluate bottomhole intake pressure [psia] for a single rate across 4 VLP models."""
    d_ft = tubing_id_in / 12.0
    area_ft2 = math.pi * (d_ft**2) / 4.0
    mix_sg = (1.0 - water_cut) * oil_sg + water_cut * 1.03
    rho_l = mix_sg * 62.42796  # lb/ft^3

    # Average gas density estimate at mid-tubing pressure [lb/ft^3]
    p_mid = max(50.0, 0.5 * (whp_psia + p_avg_hint))
    t_mid_r = 610.0  # ~150 °F representative tubing temp
    z_mid = 0.90
    rho_g = (p_mid * gas_sg * 28.967) / (z_mid * 10.731577 * t_mid_r)
    bg_rcf_scf = (14.696 / 519.67) * (z_mid * t_mid_r / p_mid)

    # Superficial velocities [ft/s]
    v_sl = (q_stb_d * 5.614583333333333 / 86400.0) / area_ft2
    v_sg = ((q_stb_d * glr_scf_stb * bg_rcf_scf) / 86400.0) / area_ft2
    v_m = max(1e-4, v_sl + v_sg)
    lam_l = max(0.01, min(1.0, v_sl / v_m))  # no-slip liquid holdup

    # Inclination angle from TVD/MD
    sin_theta = max(0.1, min(1.0, tvd_ft / max(tvd_ft, md_ft)))
    theta_deg = math.degrees(math.asin(sin_theta))

    if vlp_model == "homogeneous":
        rho_m = lam_l * rho_l + (1.0 - lam_l) * rho_g
        dp_hyd = (rho_m * tvd_ft) / 144.0
        f = 0.022
        dp_fric = (f * (md_ft / d_ft) * rho_m * (v_m**2) / (2.0 * 32.174)) / 144.0
        return whp_psia + dp_hyd + dp_fric, "No-Slip Homogeneous"

    if vlp_model == "poettmann_carpenter":
        # Empirical friction factor correlated with mass flow / diameter (D*rho*v)
        mass_rate_lb_d = q_stb_d * (mix_sg * 350.5 + glr_scf_stb * 0.0764 * gas_sg)
        dv_rho = max(1e4, mass_rate_lb_d / max(0.05, d_ft))
        # Smooth approximation of Poettmann-Carpenter Fanning chart (f_PC ~ 0.005–0.05)
        f_pc = max(0.005, min(0.06, 1.45 * (dv_rho**-0.35)))
        rho_m = lam_l * rho_l + (1.0 - lam_l) * rho_g
        dp_hyd = (rho_m * tvd_ft) / 144.0
        dp_fric = (4.0 * f_pc * (md_ft / d_ft) * rho_m * (v_m**2) / (2.0 * 32.174)) / 144.0
        return whp_psia + dp_hyd + dp_fric, "Vertical Empirical"

    if vlp_model == "hagedorn_brown":
        # Simplified slip / liquid holdup correlation (HL > lam_L at low v_sg)
        n_lv = 1.938 * v_sl * ((rho_l / 30.0) ** 0.25)
        n_gv = 1.938 * v_sg * ((rho_l / 30.0) ** 0.25)
        slip_boost = 0.14 + 0.30 * math.exp(-max(0.0, n_gv) / 6.0)
        hl = max(lam_l, min(1.0, lam_l + slip_boost * (1.0 - lam_l) * math.exp(-0.08 * n_lv)))
        rho_s = hl * rho_l + (1.0 - hl) * rho_g
        dp_hyd = (rho_s * tvd_ft) / 144.0
        f_ns = 0.021
        rho_ns = lam_l * rho_l + (1.0 - lam_l) * rho_g
        dp_fric = (f_ns * (md_ft / d_ft) * ((rho_ns**2) / max(1.0, rho_s)) * (v_m**2) / (2.0 * 32.174)) / 144.0
        return whp_psia + dp_hyd + dp_fric, f"Slip Holdup (HL={hl:.2f})"

    # Beggs & Brill (1973) with inclination correction
    n_fr = (v_m**2) / (32.174 * d_ft)
    l1 = 316.0 * (lam_l**0.302)
    l2 = 0.0009252 * (lam_l**-2.4684)
    l3 = 0.10 * (lam_l**-1.4516)
    l4 = 0.5 * (lam_l**-6.738)

    if (lam_l < 0.01 and n_fr < l1) or (lam_l >= 0.01 and n_fr < l2):
        regime, a_c, b_c, c_c = "Segregated", 0.980, 0.4846, 0.0868
    elif (lam_l < 0.4 and l3 < n_fr <= l1) or (lam_l >= 0.4 and l3 < n_fr <= l4):
        regime, a_c, b_c, c_c = "Distributed", 1.065, 0.5824, 0.0609
    elif lam_l >= 0.01 and l2 <= n_fr <= l3:
        regime, a_c, b_c, c_c = "Transition", 0.845, 0.5351, 0.0173
    else:
        regime, a_c, b_c, c_c = "Intermittent", 0.845, 0.5351, 0.0173

    hl0 = max(lam_l, min(1.0, (a_c * (lam_l**b_c)) / max(1e-4, n_fr**c_c)))
    # Upward inclination factor psi(theta)
    sin_18 = math.sin(math.radians(1.8 * theta_deg))
    psi = 1.0 + 0.30 * (sin_18 - 0.333 * (sin_18**3))
    hl_theta = max(lam_l, min(1.0, hl0 * psi))
    rho_s = hl_theta * rho_l + (1.0 - hl_theta) * rho_g
    rho_ns = lam_l * rho_l + (1.0 - lam_l) * rho_g

    # Two-phase friction multiplier e^S
    y = max(1e-3, lam_l / max(1e-4, hl_theta**2))
    ln_y = math.log(y)
    if 1.0 < y < 1.2:
        s_exp = math.log(2.2 * y - 1.2)
    else:
        denom = -0.0523 + 3.182 * ln_y - 0.8725 * (ln_y**2) + 0.01853 * (ln_y**4)
        s_exp = ln_y / denom if abs(denom) > 0.1 else 0.0
    s_exp = max(-0.5, min(2.0, s_exp))
    f_tp = 0.020 * math.exp(s_exp)

    dp_hyd = (rho_s * tvd_ft) / 144.0
    dp_fric = (f_tp * (md_ft / d_ft) * rho_ns * (v_m**2) / (2.0 * 32.174)) / 144.0
    return whp_psia + dp_hyd + dp_fric, f"{regime} (HL={hl_theta:.2f})"


def compute_vlp_curve(
    vlp_model: str,
    q_max: float,
    whp_psia: float,
    tvd_ft: float,
    md_ft: float | None = None,
    tubing_id_in: float = 2.441,
    glr_scf_stb: float = 600.0,
    oil_sg: float = 0.85,
    water_cut: float = 0.15,
    gas_sg: float = 0.70,
    p_res_hint: float = 3000.0,
    points: int = 24,
) -> tuple[List[Dict[str, float]], str]:
    eff_md = tvd_ft if md_ft is None else max(tvd_ft, md_ft)
    curve: List[Dict[str, float]] = []
    last_regime = ""
    for i in range(points + 1):
        q = q_max * (i / max(1, points))
        p_vlp, reg = _vlp_pwf_single(
            vlp_model, q, whp_psia, tvd_ft, eff_md, tubing_id_in, glr_scf_stb, oil_sg, water_cut, gas_sg, p_res_hint
        )
        curve.append({"rate": q, "pwf_psia": p_vlp})
        if i == points // 2:
            last_regime = reg
    return curve, last_regime


def calculate_oil_ipr(
    p_res_psia: float,
    pwf_target_psia: float,
    test_rate_stb_d: float,
    test_pwf_psia: float,
    p_bubble_psia: float | None = None,
    ipr_model: str = "vogel",
    flow_efficiency: float = 1.0,
    n_exp: float = 0.85,
    whp_psia: float | None = None,
    tvd_ft: float | None = None,
    md_ft: float | None = None,
    tubing_id_in: float = 2.441,
    glr_scf_stb: float = 600.0,
    water_cut: float = 0.15,
    oil_sg: float = 0.85,
    gas_sg: float = 0.70,
    vlp_model: str = "beggs_brill",
    compare_vlps: bool = False,
    points: int = 30,
) -> IPRResult:
    """Compute oil IPR across 5 correlations and Nodal VLP intersection across 4 correlations."""
    if p_res_psia <= 0.0 or test_rate_stb_d <= 0.0:
        raise ValueError("Reservoir pressure and test rate must be > 0.")
    if test_pwf_psia < 0.0 or test_pwf_psia >= p_res_psia:
        raise ValueError("Test Pwf must satisfy 0 <= test_pwf < p_res.")
    if pwf_target_psia < 0.0 or pwf_target_psia > p_res_psia:
        raise ValueError("Target Pwf must be in [0, p_res].")
    if ipr_model not in IPR_OIL_MODELS:
        raise ValueError(f"Unsupported oil IPR model: {ipr_model}")
    if vlp_model not in VLP_MODELS:
        raise ValueError(f"Unsupported VLP model: {vlp_model}")

    pb = p_res_psia if p_bubble_psia is None else min(p_bubble_psia, p_res_psia)
    pi: float | None = None
    q_max_base = 0.0
    fetk_c = 0.0

    if ipr_model == "vogel":
        rt = test_pwf_psia / p_res_psia
        q_max_base = test_rate_stb_d / (1.0 - 0.2 * rt - 0.8 * rt * rt)
        pi = (1.8 * q_max_base) / p_res_psia
    elif ipr_model == "wiggins":
        rt = test_pwf_psia / p_res_psia
        q_max_base = test_rate_stb_d / (1.0 - 0.52 * rt - 0.48 * rt * rt)
        pi = (1.48 * q_max_base) / p_res_psia
    elif ipr_model == "standing":
        d_t = 1.0 - test_pwf_psia / p_res_psia
        denom = max(1e-6, 1.8 * flow_efficiency * d_t - 0.8 * (flow_efficiency**2) * (d_t**2))
        q_max_base = test_rate_stb_d / denom
        pi = (1.8 * q_max_base * flow_efficiency) / p_res_psia
    elif ipr_model == "fetkovich_oil":
        fetk_c = test_rate_stb_d / ((p_res_psia**2 - test_pwf_psia**2) ** n_exp)
        q_max_base = fetk_c * ((p_res_psia**2) ** n_exp)
    else:  # composite
        if pb >= p_res_psia:
            rt = test_pwf_psia / p_res_psia
            q_max_base = test_rate_stb_d / (1.0 - 0.2 * rt - 0.8 * rt * rt)
            pi = (1.8 * q_max_base) / p_res_psia
        else:
            if test_pwf_psia >= pb:
                pi = test_rate_stb_d / (p_res_psia - test_pwf_psia)
            else:
                rt = test_pwf_psia / pb
                pi = test_rate_stb_d / ((p_res_psia - pb) + (pb / 1.8) * (1.0 - 0.2 * rt - 0.8 * rt * rt))
            q_max_base = _eval_oil_ipr("composite", p_res_psia, pb, pi, 0.0, 0.0, flow_efficiency, 0.0, n_exp)

    aof = _eval_oil_ipr(ipr_model, p_res_psia, pb, pi or 0.0, q_max_base, 0.0, flow_efficiency, fetk_c, n_exp)
    q_op = _eval_oil_ipr(ipr_model, p_res_psia, pb, pi or 0.0, q_max_base, pwf_target_psia, flow_efficiency, fetk_c, n_exp)

    ipr_curve = [
        {
            "pwf_psia": p_res_psia * (1.0 - i / points),
            "rate": _eval_oil_ipr(
                ipr_model, p_res_psia, pb, pi or 0.0, q_max_base, p_res_psia * (1.0 - i / points),
                flow_efficiency, fetk_c, n_exp,
            ),
        }
        for i in range(points + 1)
    ]

    vlp_curve: List[Dict[str, float]] | None = None
    vlp_comparison: Dict[str, List[Dict[str, float]]] | None = None
    nodal_rate: float | None = None
    nodal_pwf: float | None = None
    flow_regime: str | None = None

    if whp_psia is not None and tvd_ft is not None and whp_psia >= 0.0 and tvd_ft > 0.0:
        vlp_curve, flow_regime = compute_vlp_curve(
            vlp_model, aof, whp_psia, tvd_ft, md_ft, tubing_id_in, glr_scf_stb, oil_sg, water_cut, gas_sg, p_res_psia, points
        )
        if compare_vlps:
            vlp_comparison = {}
            for key in VLP_MODELS:
                c_i, _ = compute_vlp_curve(
                    key, aof, whp_psia, tvd_ft, md_ft, tubing_id_in, glr_scf_stb, oil_sg, water_cut, gas_sg, p_res_psia, points
                )
                vlp_comparison[key] = c_i

        # Solve Nodal intersection via bisection
        eff_md = tvd_ft if md_ft is None else max(tvd_ft, md_ft)
        p_vlp0, _ = _vlp_pwf_single(vlp_model, 0.0, whp_psia, tvd_ft, eff_md, tubing_id_in, glr_scf_stb, oil_sg, water_cut, gas_sg, p_res_psia)
        if p_vlp0 < p_res_psia:
            lo, hi = 0.0, aof
            for _ in range(46):
                mid = 0.5 * (lo + hi)
                p_lo, p_hi = 0.0, p_res_psia
                for _ in range(32):
                    pm = 0.5 * (p_lo + p_hi)
                    if _eval_oil_ipr(ipr_model, p_res_psia, pb, pi or 0.0, q_max_base, pm, flow_efficiency, fetk_c, n_exp) > mid:
                        p_lo = pm
                    else:
                        p_hi = pm
                p_ipr = 0.5 * (p_lo + p_hi)
                p_vlp, _ = _vlp_pwf_single(vlp_model, mid, whp_psia, tvd_ft, eff_md, tubing_id_in, glr_scf_stb, oil_sg, water_cut, gas_sg, p_res_psia)
                if p_ipr > p_vlp:
                    lo = mid
                else:
                    hi = mid
            nodal_rate = 0.5 * (lo + hi)
            nodal_pwf, flow_regime = _vlp_pwf_single(vlp_model, nodal_rate, whp_psia, tvd_ft, eff_md, tubing_id_in, glr_scf_stb, oil_sg, water_cut, gas_sg, p_res_psia)

    return IPRResult(
        model=IPR_OIL_MODELS[ipr_model],
        aof_rate=aof,
        operating_rate=q_op,
        productivity_index=pi,
        nodal_rate=nodal_rate,
        nodal_pwf_psia=nodal_pwf,
        vlp_model=VLP_MODELS[vlp_model] if vlp_curve is not None else None,
        flow_regime=flow_regime,
        ipr_curve=ipr_curve,
        vlp_curve=vlp_curve,
        vlp_comparison=vlp_comparison,
    )


def calculate_gas_ipr_fetkovich(
    p_res_psia: float,
    pwf_target_psia: float,
    test_rate_mscf_d: float,
    test_pwf_psia: float,
    n_exp: float = 0.85,
    points: int = 30,
) -> IPRResult:
    """Compute gas well backpressure / Fetkovich IPR curve (Mscf/d)."""
    if p_res_psia <= 0.0 or test_rate_mscf_d <= 0.0:
        raise ValueError("Reservoir pressure and test rate must be > 0.")
    if test_pwf_psia < 0.0 or test_pwf_psia >= p_res_psia:
        raise ValueError("Test Pwf must satisfy 0 <= test_pwf < p_res.")
    if not (0.5 <= n_exp <= 1.0):
        raise ValueError("Backpressure exponent n must be between 0.5 and 1.0.")

    c_coeff = test_rate_mscf_d / ((p_res_psia**2 - test_pwf_psia**2) ** n_exp)
    aof = c_coeff * ((p_res_psia**2) ** n_exp)
    q_op = c_coeff * (max(0.0, p_res_psia**2 - pwf_target_psia**2) ** n_exp)
    curve = [{"pwf_psia": p_res_psia * (1.0 - i / points), "rate": c_coeff * (max(0.0, p_res_psia**2 - (p_res_psia * (1.0 - i / points)) ** 2) ** n_exp)} for i in range(points + 1)]

    return IPRResult(
        model=f"Fetkovich Gas (n={n_exp:.2f})",
        aof_rate=aof,
        operating_rate=q_op,
        productivity_index=None,
        nodal_rate=None,
        nodal_pwf_psia=None,
        vlp_model=None,
        flow_regime=None,
        ipr_curve=curve,
        vlp_curve=None,
        vlp_comparison=None,
    )
