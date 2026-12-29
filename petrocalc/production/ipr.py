"""Inflow Performance Relationship (IPR) & simple nodal VLP intersection.

Supports:
- **Vogel (1968)** saturated oil IPR
- **Composite Oil IPR** (Darcy above Pb, Vogel below Pb)
- **Fetkovich / Backpressure Gas IPR**: ``qg = C * (P^2 - Pwf^2)^n``
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List


@dataclass(frozen=True)
class IPRResult:
    model: str
    aof_rate: float
    operating_rate: float
    productivity_index: float | None
    nodal_rate: float | None
    nodal_pwf_psia: float | None
    ipr_curve: List[Dict[str, float]]
    vlp_curve: List[Dict[str, float]] | None


def _vogel_oil_rate(p_res: float, p_b: float, pi: float, pwf: float) -> float:
    if pwf >= p_res:
        return 0.0
    if p_b >= p_res:
        # Fully saturated Vogel from known q_max = J * P_res / 1.8
        q_max = (pi * p_res) / 1.8
        ratio = pwf / p_res
        return q_max * (1.0 - 0.2 * ratio - 0.8 * (ratio**2))
    # Composite Darcy (above Pb) + Vogel (below Pb)
    qb = pi * (p_res - p_b)
    if pwf >= p_b:
        return pi * (p_res - pwf)
    qv_max = (pi * p_b) / 1.8
    ratio = pwf / p_b
    return qb + qv_max * (1.0 - 0.2 * ratio - 0.8 * (ratio**2))


def calculate_oil_ipr(
    p_res_psia: float,
    pwf_target_psia: float,
    test_rate_stb_d: float,
    test_pwf_psia: float,
    p_bubble_psia: float | None = None,
    whp_psia: float | None = None,
    tvd_ft: float | None = None,
    fluid_grad_psi_ft: float = 0.35,
    friction_coeff: float = 2.0e-5,
    points: int = 30,
) -> IPRResult:
    """Compute Vogel or Composite oil IPR plus optional nodal tubing intake intersection."""
    if p_res_psia <= 0.0 or test_rate_stb_d <= 0.0:
        raise ValueError("Reservoir pressure and test rate must be > 0.")
    if test_pwf_psia < 0.0 or test_pwf_psia >= p_res_psia:
        raise ValueError("Test Pwf must satisfy 0 <= test_pwf < p_res.")
    if pwf_target_psia < 0.0 or pwf_target_psia > p_res_psia:
        raise ValueError("Target Pwf must be in [0, p_res].")

    pb = p_res_psia if p_bubble_psia is None else min(p_bubble_psia, p_res_psia)
    if pb >= p_res_psia:
        model = "Vogel (Saturated)"
        r_t = test_pwf_psia / p_res_psia
        q_max = test_rate_stb_d / (1.0 - 0.2 * r_t - 0.8 * (r_t**2))
        pi = (1.8 * q_max) / p_res_psia
    else:
        model = "Composite (Darcy + Vogel)"
        if test_pwf_psia >= pb:
            pi = test_rate_stb_d / (p_res_psia - test_pwf_psia)
        else:
            r_t = test_pwf_psia / pb
            denom = (p_res_psia - pb) + (pb / 1.8) * (1.0 - 0.2 * r_t - 0.8 * (r_t**2))
            pi = test_rate_stb_d / denom
        q_max = _vogel_oil_rate(p_res_psia, pb, pi, 0.0)

    q_op = _vogel_oil_rate(p_res_psia, pb, pi, pwf_target_psia)
    curve: List[Dict[str, float]] = []
    for i in range(points + 1):
        pwf = p_res_psia * (1.0 - i / points)
        curve.append({"pwf_psia": pwf, "rate": _vogel_oil_rate(p_res_psia, pb, pi, pwf)})

    vlp_curve: List[Dict[str, float]] | None = None
    nodal_rate: float | None = None
    nodal_pwf: float | None = None

    if whp_psia is not None and tvd_ft is not None and whp_psia >= 0.0 and tvd_ft > 0.0:
        p_hyd = whp_psia + fluid_grad_psi_ft * tvd_ft
        vlp_curve = []
        for i in range(points + 1):
            q = q_max * (i / points)
            p_vlp = p_hyd + friction_coeff * (q**2) * (tvd_ft / 1000.0)
            vlp_curve.append({"rate": q, "pwf_psia": p_vlp})

        # Bisection for nodal intersection if VLP starts below P_res
        if p_hyd < p_res_psia:
            lo, hi = 0.0, q_max
            for _ in range(50):
                mid = 0.5 * (lo + hi)
                # Find IPR pwf at mid (monotone decreasing)
                p_lo, p_hi = 0.0, p_res_psia
                for _ in range(36):
                    pm = 0.5 * (p_lo + p_hi)
                    if _vogel_oil_rate(p_res_psia, pb, pi, pm) > mid:
                        p_lo = pm
                    else:
                        p_hi = pm
                p_ipr = 0.5 * (p_lo + p_hi)
                p_vlp = p_hyd + friction_coeff * (mid**2) * (tvd_ft / 1000.0)
                if p_ipr > p_vlp:
                    lo = mid
                else:
                    hi = mid
            nodal_rate = 0.5 * (lo + hi)
            nodal_pwf = p_hyd + friction_coeff * (nodal_rate**2) * (tvd_ft / 1000.0)

    return IPRResult(
        model=model,
        aof_rate=q_max,
        operating_rate=q_op,
        productivity_index=pi,
        nodal_rate=nodal_rate,
        nodal_pwf_psia=nodal_pwf,
        ipr_curve=curve,
        vlp_curve=vlp_curve,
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

    curve = []
    for i in range(points + 1):
        pwf = p_res_psia * (1.0 - i / points)
        q = c_coeff * (max(0.0, p_res_psia**2 - pwf**2) ** n_exp)
        curve.append({"pwf_psia": pwf, "rate": q})

    return IPRResult(
        model=f"Fetkovich Gas (n={n_exp:.2f})",
        aof_rate=aof,
        operating_rate=q_op,
        productivity_index=None,
        nodal_rate=None,
        nodal_pwf_psia=None,
        ipr_curve=curve,
        vlp_curve=None,
    )
