"""Comprehensive Reservoir Fluid PVT Analysis across 6 fluid types.

Supports:
1. Dry Gas (Sutton, Wichert-Aziz, DAK Z-factor, Lee-Gonzalez-Eakin viscosity)
2. Wet Gas (Cragoe MW, vapor equivalent, recombined wellstream gravity, Bg, μg)
3. Retrograde Gas Condensate (wellstream PVT, dew-point margin, indicative CVD dropout)
4. Black Oil (Standing Pb/Rs/Bo, Beggs-Robinson viscosity, Vasquez-Beggs co)
5. Volatile Oil (high-GOR Standing/Beggs-Robinson + shrinkage + free-gas Bg/Z)
6. Near-Critical Oil (near-critical diagnostics, high shrinkage & compressibility)
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Literal

from petrocalc.reservoir.gas_properties import (
    calculate_gas_properties,
    dak_z_factor,
    sutton_pseudocritical,
    wichert_aziz_correction,
)
from petrocalc.units import MW_AIR, P_SC_PSIA, R_GAS_FIELD, T_SC_R, f_to_r

FluidType = Literal[
    "dry_gas",
    "wet_gas",
    "retrograde_condensate",
    "black_oil",
    "volatile_oil",
    "near_critical_oil",
]


def api_to_sg(api: float) -> float:
    if api <= -10.0 or api > 120.0:
        raise ValueError(f"API gravity out of range (-10 to 120): {api}")
    return 141.5 / (api + 131.5)


def sg_to_api(sg: float) -> float:
    if sg <= 0.4 or sg > 1.5:
        raise ValueError(f"Oil specific gravity out of range (0.4 to 1.5): {sg}")
    return (141.5 / sg) - 131.5


def lee_gonzalez_eakin_viscosity(
    pressure_psia: float,
    temperature_f: float,
    gas_gravity: float,
    z_factor: float,
) -> float:
    """Gas dynamic viscosity [cP] via Lee-Gonzalez-Eakin (1966)."""
    temp_r = f_to_r(temperature_f)
    ma = gas_gravity * MW_AIR
    # Density in g/cm^3 (1 lb/ft^3 = 0.016018463 g/cm^3)
    rho_lb_ft3 = (pressure_psia * ma) / (z_factor * R_GAS_FIELD * temp_r)
    rho_g_cc = rho_lb_ft3 * 0.016018463374

    k = ((9.379 + 0.01607 * ma) * (temp_r**1.5)) / (209.2 + 19.26 * ma + temp_r)
    x = 3.448 + (986.4 / temp_r) + 0.01009 * ma
    y = 2.447 - 0.2224 * x
    return 1e-4 * k * math.exp(x * (rho_g_cc**y))


def recombined_wellstream_gravity(
    sep_gas_gravity: float,
    condensate_api: float,
    cgr_stb_mmscf: float,
) -> Dict[str, float]:
    """Recombined wellstream gravity (McCain / Cragoe) for wet gas & condensates."""
    if cgr_stb_mmscf <= 0.0:
        return {
            "gamma_w": sep_gas_gravity,
            "condensate_sg": api_to_sg(condensate_api),
            "condensate_mw": 0.0,
            "vapor_equiv_scf_stb": 0.0,
            "gor_scf_stb": float("inf"),
        }
    gamma_o = api_to_sg(condensate_api)
    mw_o = 6084.0 / max(10.0, condensate_api - 5.9)
    v_eq = 133000.0 * (gamma_o / mw_o)
    r_gor = 1e6 / cgr_stb_mmscf
    gamma_w = (r_gor * sep_gas_gravity + 4602.0 * gamma_o) / (r_gor + v_eq)
    return {
        "gamma_w": gamma_w,
        "condensate_sg": gamma_o,
        "condensate_mw": mw_o,
        "vapor_equiv_scf_stb": v_eq,
        "gor_scf_stb": r_gor,
    }


def standing_bubble_point(
    rs_scf_stb: float,
    gas_gravity: float,
    api: float,
    temperature_f: float,
) -> float:
    """Bubble-point pressure [psia] via Standing (1947)."""
    if rs_scf_stb <= 0.0 or gas_gravity <= 0.0 or temperature_f <= 0.0:
        raise ValueError("Rs, gas gravity, and temperature must be > 0.")
    a = 0.00091 * temperature_f - 0.0125 * api
    pb = 18.2 * (((rs_scf_stb / gas_gravity) ** 0.83) * (10.0**a) - 1.4)
    return max(14.7, pb)


def standing_rs(
    pressure_psia: float,
    gas_gravity: float,
    api: float,
    temperature_f: float,
) -> float:
    """Solution GOR [scf/STB] at pressure P <= Pb via Standing (1947)."""
    exponent = 0.0125 * api - 0.00091 * temperature_f
    inner = (pressure_psia / 18.2 + 1.4) * (10.0**exponent)
    return gas_gravity * (max(0.0, inner) ** (1.0 / 0.83))


def standing_bo(
    rs_scf_stb: float,
    gas_gravity: float,
    api: float,
    temperature_f: float,
) -> float:
    """Saturated oil FVF [rb/STB] via Standing (1947)."""
    gamma_o = api_to_sg(api)
    f = rs_scf_stb * ((gas_gravity / gamma_o) ** 0.5) + 1.25 * temperature_f
    return 0.9759 + 0.00012 * (f**1.2)


def vasquez_beggs_co(
    pressure_psia: float,
    rsb_scf_stb: float,
    gas_gravity: float,
    api: float,
    temperature_f: float,
) -> float:
    """Undersaturated isothermal oil compressibility [1/psi] (Vasquez-Beggs 1980)."""
    num = -1433.0 + 5.0 * rsb_scf_stb + 17.2 * temperature_f - 1180.0 * gas_gravity + 12.61 * api
    co = num / (1e5 * max(pressure_psia, 14.7))
    return max(1.0e-6, co)


def beggs_robinson_viscosity(
    pressure_psia: float,
    pb_psia: float,
    rs_scf_stb: float,
    api: float,
    temperature_f: float,
) -> Dict[str, float]:
    """Dead, saturated live, and undersaturated oil viscosity [cP] (Beggs-Robinson / Vasquez-Beggs)."""
    z_v = 3.0324 - 0.02023 * api
    y_v = 10.0**z_v
    x_v = y_v * (max(temperature_f, 40.0) ** -1.163)
    mu_od = max(0.05, 10.0**x_v - 1.0)

    a = 10.715 * ((rs_scf_stb + 100.0) ** -0.515)
    b = 5.44 * ((rs_scf_stb + 150.0) ** -0.338)
    mu_ob = max(0.02, a * (mu_od**b))

    if pressure_psia > pb_psia:
        m = 2.6 * (pressure_psia**1.187) * math.exp(-11.513 - 8.98e-5 * pressure_psia)
        mu_o = mu_ob * ((pressure_psia / pb_psia) ** m)
    else:
        mu_o = mu_ob
    return {"mu_od_cp": mu_od, "mu_ob_cp": mu_ob, "mu_o_cp": mu_o}


def classify_reservoir_fluid(
    gor_scf_stb: float,
    api: float | None = None,
    bo_rb_stb: float | None = None,
) -> str:
    """Quick screening classification based on McCain (1990) guidelines."""
    if gor_scf_stb >= 100000.0:
        return "Dry Gas"
    if gor_scf_stb >= 15000.0:
        return "Wet Gas"
    if gor_scf_stb >= 3300.0:
        return "Retrograde Gas Condensate"
    if (bo_rb_stb is not None and bo_rb_stb >= 2.0) or (gor_scf_stb >= 2500.0 and (api or 0) >= 45.0):
        return "Near-Critical Oil"
    if gor_scf_stb >= 1750.0 or (bo_rb_stb is not None and bo_rb_stb >= 1.55):
        return "Volatile Oil"
    return "Black Oil"


def analyze_gas_fluid(
    fluid_type: Literal["dry_gas", "wet_gas", "retrograde_condensate"],
    pressure_psia: float,
    temperature_f: float,
    gas_gravity: float = 0.70,
    y_co2: float = 0.0,
    y_h2s: float = 0.0,
    cgr_stb_mmscf: float = 0.0,
    condensate_api: float = 52.0,
    dew_point_psia: float = 3800.0,
    p_max_psia: float = 6500.0,
    points: int = 36,
) -> Dict[str, object]:
    """Unified PVT analysis for Dry Gas, Wet Gas, and Retrograde Gas Condensate."""
    eff_cgr = 0.0 if fluid_type == "dry_gas" else cgr_stb_mmscf
    recomb = recombined_wellstream_gravity(gas_gravity, condensate_api, eff_cgr)
    gamma_eval = recomb["gamma_w"] if fluid_type != "dry_gas" and eff_cgr > 0 else gas_gravity
    # Keep gamma_eval in Sutton range cleanly
    gamma_clamped = max(0.55, min(gamma_eval, 1.95))

    pvt = calculate_gas_properties(
        pressure_psia=pressure_psia,
        temperature_f=temperature_f,
        gas_gravity=gamma_clamped,
        y_co2=y_co2,
        y_h2s=y_h2s,
    )
    mu_g = lee_gonzalez_eakin_viscosity(pressure_psia, temperature_f, gamma_clamped, pvt.z_factor)

    # Curve sweep
    p_min = 100.0
    sweep_max = max(p_max_psia, pressure_psia * 1.15)
    step = (sweep_max - p_min) / max(1, points - 1)
    curve: List[Dict[str, float]] = []
    for i in range(points):
        p = p_min + i * step
        pt = calculate_gas_properties(p, temperature_f, gamma_clamped, y_co2, y_h2s)
        row: Dict[str, float] = {"pressure_psia": p, "z_factor": pt.z_factor}
        if fluid_type == "retrograde_condensate":
            if p >= dew_point_psia or dew_point_psia <= 0.0:
                dropout = 0.0
            else:
                x = p / dew_point_psia
                # Indicative bell-shaped CVD liquid dropout peaking ~0.60 * Pdew
                peak = min(38.0, 0.22 * eff_cgr)
                dropout = peak * math.sin(math.pi * (x**0.85))
            row["liquid_dropout_pct"] = max(0.0, dropout)
        curve.append(row)

    phase_state = "Single-Phase Gas"
    dew_margin = None
    max_dropout = None
    warnings: List[str] = []
    if pvt.warning:
        warnings.append(pvt.warning)

    if fluid_type == "retrograde_condensate":
        dew_margin = pressure_psia - dew_point_psia
        phase_state = "Single-Phase Gas (above Pdew)" if dew_margin >= 0 else "Two-Phase Retrograde Region"
        max_dropout = max((r.get("liquid_dropout_pct", 0.0) for r in curve), default=0.0)
        warnings.append(
            "CVD liquid dropout curve is an indicative correlation scaled by CGR; "
            "use laboratory CVD + compositional EOS (PR/SRK) for reserves booking."
        )

    return {
        "fluid_type": fluid_type,
        "z_factor": pvt.z_factor,
        "z_papay": pvt.z_papay,
        "p_pc_psia": pvt.p_pc_psia,
        "t_pc_r": pvt.t_pc_r,
        "p_pr": pvt.p_pr,
        "t_pr": pvt.t_pr,
        "bg_rcf_scf": pvt.bg_rcf_scf,
        "bg_rb_mscf": pvt.bg_rb_mscf,
        "expansion_factor_scf_rcf": pvt.expansion_factor_scf_rcf,
        "gas_density_lb_ft3": pvt.gas_density_lb_ft3,
        "gas_viscosity_cp": mu_g,
        "cg_1_psi": pvt.cg_1_psi,
        "wellstream_gravity": gamma_clamped,
        "cgr_stb_mmscf": eff_cgr,
        "gor_scf_stb": recomb["gor_scf_stb"],
        "vapor_equiv_scf_stb": recomb["vapor_equiv_scf_stb"],
        "condensate_mw": recomb["condensate_mw"],
        "dew_margin_psi": dew_margin,
        "phase_state": phase_state,
        "max_dropout_pct": max_dropout,
        "curve": curve,
        "warning": " ".join(warnings) if warnings else None,
    }


def analyze_oil_fluid(
    fluid_type: Literal["black_oil", "volatile_oil", "near_critical_oil"],
    pressure_psia: float,
    temperature_f: float,
    api: float = 35.0,
    gas_gravity: float = 0.72,
    rs_initial_scf_stb: float = 650.0,
    p_max_psia: float = 6000.0,
    points: int = 32,
) -> Dict[str, object]:
    """Unified PVT analysis for Black Oil, Volatile Oil, and Near-Critical Oil."""
    if pressure_psia <= 0.0:
        raise ValueError("pressure_psia must be > 0.")
    pb = standing_bubble_point(rs_initial_scf_stb, gas_gravity, api, temperature_f)
    co_pb = vasquez_beggs_co(max(pressure_psia, pb), rs_initial_scf_stb, gas_gravity, api, temperature_f)
    bo_pb = standing_bo(rs_initial_scf_stb, gas_gravity, api, temperature_f)

    if pressure_psia >= pb:
        rs = rs_initial_scf_stb
        bo = bo_pb * math.exp(-co_pb * (pressure_psia - pb))
        phase_state = "Undersaturated Oil (Single Phase)"
    else:
        rs = min(rs_initial_scf_stb, standing_rs(pressure_psia, gas_gravity, api, temperature_f))
        bo = standing_bo(rs, gas_gravity, api, temperature_f)
        phase_state = "Saturated Oil + Free Gas (Two Phase)"

    visc = beggs_robinson_viscosity(pressure_psia, pb, rs, api, temperature_f)
    gamma_o = api_to_sg(api)
    density_lb_ft3 = (62.4 * gamma_o + 0.0136 * rs * gas_gravity) / bo
    shrinkage_stb_rb = 1.0 / bo

    # Free gas properties at reservoir P, T (useful for volatile & near-critical oil)
    gas_pvt = calculate_gas_properties(pressure_psia, temperature_f, gas_gravity)
    # Indicative vaporized oil-gas ratio Rv [STB/MMscf] for volatile / near-critical oils
    rv_stb_mmscf = 0.0
    if fluid_type in ("volatile_oil", "near_critical_oil"):
        base_factor = 140.0 if fluid_type == "near_critical_oil" else 65.0
        rv_stb_mmscf = base_factor * ((min(pressure_psia, pb) / max(pb, 100.0)) ** 1.6) * (api / 45.0)

    # Sweep curve Bo(P) and Rs(P)
    p_min = 100.0
    sweep_max = max(p_max_psia, pb * 1.35, pressure_psia * 1.1)
    step = (sweep_max - p_min) / max(1, points - 1)
    curve: List[Dict[str, float]] = []
    for i in range(points):
        p = p_min + i * step
        if p >= pb:
            rs_i = rs_initial_scf_stb
            co_i = vasquez_beggs_co(p, rs_initial_scf_stb, gas_gravity, api, temperature_f)
            bo_i = bo_pb * math.exp(-co_i * (p - pb))
        else:
            rs_i = min(rs_initial_scf_stb, standing_rs(p, gas_gravity, api, temperature_f))
            bo_i = standing_bo(rs_i, gas_gravity, api, temperature_f)
        curve.append({"pressure_psia": p, "bo_rb_stb": bo_i, "rs_scf_stb": rs_i})

    screened = classify_reservoir_fluid(rs_initial_scf_stb, api=api, bo_rb_stb=bo_pb)
    warnings: List[str] = []
    if fluid_type == "near_critical_oil":
        warnings.append(
            "Near-critical fluids exhibit extreme shrinkage and sensitivity to pressure/composition; "
            "use a tuned Peng-Robinson or SRK compositional EOS for simulation."
        )
    elif fluid_type == "volatile_oil" and bo_pb > 2.1:
        warnings.append("Bo at bubble point exceeds 2.1 rb/STB — fluid may behave as Near-Critical Oil.")

    return {
        "fluid_type": fluid_type,
        "screened_classification": screened,
        "phase_state": phase_state,
        "pb_psia": pb,
        "rs_scf_stb": rs,
        "bo_rb_stb": bo,
        "bo_pb_rb_stb": bo_pb,
        "oil_density_lb_ft3": density_lb_ft3,
        "oil_sg": gamma_o,
        "mu_od_cp": visc["mu_od_cp"],
        "mu_ob_cp": visc["mu_ob_cp"],
        "mu_o_cp": visc["mu_o_cp"],
        "co_1_psi": co_pb,
        "shrinkage_stb_rb": shrinkage_stb_rb,
        "free_gas_z": gas_pvt.z_factor,
        "free_gas_bg_rcf_scf": gas_pvt.bg_rcf_scf,
        "rv_stb_mmscf": rv_stb_mmscf,
        "curve": curve,
        "warning": " ".join(warnings) if warnings else None,
    }
