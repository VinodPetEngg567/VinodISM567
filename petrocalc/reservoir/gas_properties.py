"""Real gas PVT properties: pseudocritical correlations and Z-factor.

Methods implemented:
- **Sutton (1985)** pseudocritical pressure and temperature from gas gravity
- **Wichert & Aziz (1972)** sour-gas correction for CO2 and H2S
- **Dranchuk & Abou-Kassem (1975)** 11-constant EOS fit to Standing-Katz chart
- **Papay (1985)** explicit Z-factor cross-check correlation
- Gas formation volume factor ``Bg``, expansion factor ``Eg``, density, and
  isothermal gas compressibility ``cg``
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Tuple

from petrocalc.units import CUFT_PER_BBL, MW_AIR, P_SC_PSIA, R_GAS_FIELD, T_SC_R, f_to_r

# Dranchuk-Abou-Kassem (1975) constants
_DAK_A1 = 0.3265
_DAK_A2 = -1.0700
_DAK_A3 = -0.5339
_DAK_A4 = 0.01569
_DAK_A5 = -0.05165
_DAK_A6 = 0.5475
_DAK_A7 = -0.7361
_DAK_A8 = 0.1844
_DAK_A9 = 0.1056
_DAK_A10 = 0.6134
_DAK_A11 = 0.7210


@dataclass(frozen=True)
class GasPropertiesResult:
    z_factor: float
    z_papay: float
    p_pc_psia: float
    t_pc_r: float
    p_pr: float
    t_pr: float
    rho_r: float
    bg_rcf_scf: float
    bg_rb_mscf: float
    expansion_factor_scf_rcf: float
    gas_density_lb_ft3: float
    cg_1_psi: float
    warning: str | None


def sutton_pseudocritical(gas_gravity: float) -> Tuple[float, float]:
    """Return ``(P_pc [psia], T_pc [°R])`` using Sutton (1985) correlations."""
    if not (0.5 <= gas_gravity <= 2.0):
        raise ValueError(f"gas_gravity should be between 0.5 and 2.0 (got {gas_gravity})")
    p_pc = 756.8 - 131.07 * gas_gravity - 3.6 * (gas_gravity**2)
    t_pc = 169.2 + 349.50 * gas_gravity - 74.0 * (gas_gravity**2)
    return p_pc, t_pc


def wichert_aziz_correction(
    p_pc_psia: float,
    t_pc_r: float,
    y_co2: float = 0.0,
    y_h2s: float = 0.0,
) -> Tuple[float, float]:
    """Apply Wichert-Aziz (1972) sour gas correction to pseudocritical properties."""
    if not (0.0 <= y_co2 < 1.0) or not (0.0 <= y_h2s < 1.0):
        raise ValueError("Mole fractions y_co2 and y_h2s must be in [0, 1).")
    if y_co2 + y_h2s >= 1.0:
        raise ValueError("Combined sour gas fraction (y_co2 + y_h2s) must be < 1.")
    if y_co2 == 0.0 and y_h2s == 0.0:
        return p_pc_psia, t_pc_r

    a = y_co2 + y_h2s
    b = y_h2s
    epsilon = 120.0 * (a**0.9 - a**1.6) + 15.0 * (b**0.5 - b**4.0)
    t_pc_corr = t_pc_r - epsilon
    p_pc_corr = (p_pc_psia * t_pc_corr) / (t_pc_r + b * (1.0 - b) * epsilon)
    return p_pc_corr, t_pc_corr


def papay_z_factor(p_pr: float, t_pr: float) -> float:
    """Compute explicit Z-factor estimate via Papay's correlation."""
    return (
        1.0
        - (3.52 * p_pr) / (10.0 ** (0.9813 * t_pr))
        + (0.274 * (p_pr**2)) / (10.0 ** (0.8157 * t_pr))
    )


def _dak_residual_and_deriv(rho_r: float, p_pr: float, t_pr: float) -> Tuple[float, float]:
    c1 = _DAK_A1 + _DAK_A2 / t_pr + _DAK_A3 / (t_pr**3) + _DAK_A4 / (t_pr**4) + _DAK_A5 / (t_pr**5)
    c2 = _DAK_A6 + _DAK_A7 / t_pr + _DAK_A8 / (t_pr**2)
    c3 = _DAK_A9 * (_DAK_A7 / t_pr + _DAK_A8 / (t_pr**2))
    c4 = (_DAK_A10 / (t_pr**3)) * (rho_r**2)
    exp_term = math.exp(-_DAK_A11 * (rho_r**2))
    poly_exp = 1.0 + _DAK_A11 * (rho_r**2)

    z_eos = (
        1.0
        + c1 * rho_r
        + c2 * (rho_r**2)
        - c3 * (rho_r**5)
        + c4 * poly_exp * exp_term
    )
    # Solve g(rho_r) = rho_r * z_eos(rho_r) - 0.27 * p_pr / t_pr = 0
    rhs = 0.27 * p_pr / t_pr
    g = rho_r * z_eos - rhs

    # Derivative of z_eos wrt rho_r
    dc4_term = (
        (_DAK_A10 / (t_pr**3))
        * 2.0
        * rho_r
        * exp_term
        * (1.0 + _DAK_A11 * (rho_r**2) - (_DAK_A11**2) * (rho_r**4))
    )
    dz_drho = c1 + 2.0 * c2 * rho_r - 5.0 * c3 * (rho_r**4) + dc4_term
    dg = z_eos + rho_r * dz_drho
    return g, dg


def dak_z_factor(p_pr: float, t_pr: float, tol: float = 1e-10, max_iter: int = 100) -> float:
    """Solve Dranchuk-Abou-Kassem (1975) EOS for compressibility factor Z.

    Uses safeguarded Newton-Raphson on reduced density ``rho_r``.
    """
    if p_pr <= 0.0:
        raise ValueError(f"p_pr must be > 0 (got {p_pr})")
    if t_pr <= 0.5:
        raise ValueError(f"t_pr must be > 0.5 (got {t_pr})")

    # Initial guess from ideal / Papay estimate
    z_init = papay_z_factor(p_pr, t_pr)
    z_init = max(0.2, min(z_init, 3.0))
    rho_r = max(1e-6, 0.27 * p_pr / (z_init * t_pr))

    for _ in range(max_iter):
        g, dg = _dak_residual_and_deriv(rho_r, p_pr, t_pr)
        if abs(g) < tol:
            break
        if abs(dg) < 1e-12:
            rho_r *= 0.8
            continue
        step = g / dg
        next_rho = rho_r - step
        # Damp step to prevent negative or wildly overshot densities
        if next_rho <= 1e-8:
            next_rho = 0.5 * rho_r
        elif next_rho > 3.5:
            next_rho = 0.5 * (rho_r + 3.5)
        if abs(next_rho - rho_r) < tol:
            rho_r = next_rho
            break
        rho_r = next_rho

    z = 0.27 * p_pr / (rho_r * t_pr)
    return z


def calculate_gas_properties(
    pressure_psia: float,
    temperature_f: float,
    gas_gravity: float = 0.70,
    y_co2: float = 0.0,
    y_h2s: float = 0.0,
) -> GasPropertiesResult:
    """Compute real gas Z-factor, Bg, density, expansion factor, and cg."""
    if pressure_psia <= 0.0:
        raise ValueError(f"pressure_psia must be > 0 (got {pressure_psia})")
    temp_r = f_to_r(temperature_f)
    if temp_r <= 0.0:
        raise ValueError(f"Absolute temperature must be > 0 °R (got {temp_r})")

    p_pc_raw, t_pc_raw = sutton_pseudocritical(gas_gravity)
    p_pc, t_pc = wichert_aziz_correction(p_pc_raw, t_pc_raw, y_co2=y_co2, y_h2s=y_h2s)

    p_pr = pressure_psia / p_pc
    t_pr = temp_r / t_pc
    z = dak_z_factor(p_pr, t_pr)
    z_papay = papay_z_factor(p_pr, t_pr)
    rho_r = 0.27 * p_pr / (z * t_pr)

    # Formation volume factor & expansion factor
    bg_rcf_scf = (P_SC_PSIA / T_SC_R) * (z * temp_r / pressure_psia)
    bg_rb_mscf = (bg_rcf_scf * 1000.0) / CUFT_PER_BBL
    eg = 1.0 / bg_rcf_scf

    # Density [lb/ft^3]
    mw_gas = gas_gravity * MW_AIR
    density = (pressure_psia * mw_gas) / (z * R_GAS_FIELD * temp_r)

    # Isothermal gas compressibility cg = 1/P - (1/Z)(dZ/dP)_T via central difference
    dp = max(0.01, pressure_psia * 1e-4)
    p_plus = pressure_psia + dp
    p_minus = max(1e-3, pressure_psia - dp)
    z_plus = dak_z_factor(p_plus / p_pc, t_pr)
    z_minus = dak_z_factor(p_minus / p_pc, t_pr)
    dz_dp = (z_plus - z_minus) / (p_plus - p_minus)
    cg = (1.0 / pressure_psia) - (1.0 / z) * dz_dp

    warnings: List[str] = []
    if t_pr < 1.0 or t_pr > 3.0:
        warnings.append(f"Tpr={t_pr:.2f} is outside DAK correlation range (1.0–3.0).")
    if p_pr > 30.0:
        warnings.append(f"Ppr={p_pr:.2f} exceeds DAK correlation limit (30.0).")
    if gas_gravity < 0.57 or gas_gravity > 1.68:
        warnings.append(f"Gas gravity {gas_gravity:.2f} is outside Sutton range (0.57–1.68).")

    return GasPropertiesResult(
        z_factor=z,
        z_papay=z_papay,
        p_pc_psia=p_pc,
        t_pc_r=t_pc,
        p_pr=p_pr,
        t_pr=t_pr,
        rho_r=rho_r,
        bg_rcf_scf=bg_rcf_scf,
        bg_rb_mscf=bg_rb_mscf,
        expansion_factor_scf_rcf=eg,
        gas_density_lb_ft3=density,
        cg_1_psi=cg,
        warning=" ".join(warnings) if warnings else None,
    )


def z_factor_isotherm(
    temperature_f: float,
    gas_gravity: float = 0.70,
    y_co2: float = 0.0,
    y_h2s: float = 0.0,
    p_max_psia: float = 6000.0,
    points: int = 30,
) -> List[Dict[str, float]]:
    """Generate a Z vs. P isotherm sweep for plotting."""
    p_min = 50.0
    step = (p_max_psia - p_min) / max(1, points - 1)
    curve: List[Dict[str, float]] = []
    for i in range(points):
        p = p_min + i * step
        res = calculate_gas_properties(p, temperature_f, gas_gravity, y_co2, y_h2s)
        curve.append({"pressure_psia": p, "p_pr": res.p_pr, "z_factor": res.z_factor})
    return curve
