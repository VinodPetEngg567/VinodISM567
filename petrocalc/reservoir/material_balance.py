"""Material balance calculations for gas (P/Z) and oil (Havlena-Odeh) reservoirs."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Sequence


@dataclass(frozen=True)
class GasPZPoint:
    gp_bcf: float
    pressure_psia: float
    z_factor: float
    pz_psia: float
    fitted_pz_psia: float


@dataclass(frozen=True)
class GasPZResult:
    ogip_bcf: float
    fitted_initial_pz_psia: float
    slope_psi_per_bcf: float
    r_squared: float
    abandonment_rf: float | None
    recoverable_at_ab_bcf: float | None
    remaining_gas_bcf: float | None
    diagnostic: str
    points: List[GasPZPoint]


@dataclass(frozen=True)
class HavlenaOdehResult:
    total_voidage_rb: float
    eo_rb_stb: float
    eg_rb_stb: float
    efw_rb_stb: float
    et_rb_stb: float
    estimated_ooip_mmstb: float
    ddi: float
    sdi: float
    cdi: float
    wdi: float
    water_influx_we_rb: float


def gas_volumetric_single_point(
    pi_psia: float,
    zi: float,
    p_psia: float,
    z: float,
    gp_bcf: float,
) -> float:
    """Direct single-point volumetric gas OGIP [Bcf] from P/Z depletion."""
    if pi_psia <= 0.0 or zi <= 0.0 or p_psia <= 0.0 or z <= 0.0 or gp_bcf <= 0.0:
        raise ValueError("All inputs must be > 0.")
    pzi = pi_psia / zi
    pz = p_psia / z
    if pz >= pzi:
        raise ValueError("Current P/Z must be strictly less than initial Pi/Zi.")
    return gp_bcf / (1.0 - pz / pzi)


def gas_pz_material_balance(
    history: Sequence[Dict[str, float]],
    p_ab_psia: float | None = None,
    z_ab: float | None = None,
) -> GasPZResult:
    """Fit volumetric straight-line P/Z vs. Gp material balance via OLS regression.

    Each item in ``history`` must have keys:
    - ``gp_bcf``: cumulative gas produced [Bcf]
    - ``pressure_psia``: average reservoir pressure [psia]
    - ``z_factor``: gas compressibility factor Z at that pressure
    """
    if len(history) < 2:
        raise ValueError("At least 2 production/pressure history points are required.")

    xs: List[float] = []
    ys: List[float] = []
    for row in history:
        gp = float(row["gp_bcf"])
        p = float(row["pressure_psia"])
        z = float(row["z_factor"])
        if gp < 0.0 or p <= 0.0 or z <= 0.0:
            raise ValueError(f"Invalid history point: {row}")
        xs.append(gp)
        ys.append(p / z)

    n = len(xs)
    x_mean = sum(xs) / n
    y_mean = sum(ys) / n
    s_xx = sum((x - x_mean) ** 2 for x in xs)
    if s_xx <= 0.0:
        raise ValueError("History points must have distinct Gp values.")
    s_xy = sum((x - x_mean) * (y - y_mean) for x, y in zip(xs, ys))
    slope = s_xy / s_xx
    intercept = y_mean - slope * x_mean

    if slope >= 0.0 or intercept <= 0.0:
        raise ValueError(
            "P/Z does not show a declining linear trend; check data or strong water drive."
        )

    ogip_bcf = -intercept / slope
    ss_tot = sum((y - y_mean) ** 2 for y in ys)
    ss_res = sum((y - (intercept + slope * x)) ** 2 for x, y in zip(xs, ys))
    r_squared = 1.0 - (ss_res / ss_tot) if ss_tot > 0.0 else 1.0

    # Points sorted by Gp for plotting
    ordered = sorted(history, key=lambda r: float(r["gp_bcf"]))
    points = [
        GasPZPoint(
            gp_bcf=float(r["gp_bcf"]),
            pressure_psia=float(r["pressure_psia"]),
            z_factor=float(r["z_factor"]),
            pz_psia=float(r["pressure_psia"]) / float(r["z_factor"]),
            fitted_pz_psia=intercept + slope * float(r["gp_bcf"]),
        )
        for r in ordered
    ]

    latest_gp = points[-1].gp_bcf
    ab_rf = None
    rec_ab = None
    rem_ab = None
    if p_ab_psia is not None and z_ab is not None and p_ab_psia > 0.0 and z_ab > 0.0:
        pz_ab = p_ab_psia / z_ab
        ab_rf = max(0.0, min(1.0, 1.0 - pz_ab / intercept))
        rec_ab = ogip_bcf * ab_rf
        rem_ab = max(0.0, rec_ab - latest_gp)

    # Check curvature signature (positive residual at late time vs midpoint suggests water drive)
    if r_squared >= 0.99:
        diagnostic = "Strong linear P/Z trend — consistent with volumetric depletion."
    elif r_squared >= 0.95:
        diagnostic = "Mild deviation from straight line — check pressure buildup accuracy or weak aquifer support."
    else:
        diagnostic = (
            "Noticeable nonlinearity (R² < 0.95) — upward curvature indicates possible water drive "
            "or abnormal pore compaction (consider Havlena-Odeh plot)."
        )

    return GasPZResult(
        ogip_bcf=ogip_bcf,
        fitted_initial_pz_psia=intercept,
        slope_psi_per_bcf=slope,
        r_squared=r_squared,
        abandonment_rf=ab_rf,
        recoverable_at_ab_bcf=rec_ab,
        remaining_gas_bcf=rem_ab,
        diagnostic=diagnostic,
        points=points,
    )


def oil_havlena_odeh(
    pi_psia: float,
    p_psia: float,
    np_mmstb: float,
    rp_scf_stb: float,
    wp_mmstb: float,
    boi_rb_stb: float,
    bo_rb_stb: float,
    rsi_scf_stb: float,
    rs_scf_stb: float,
    bgi_rcf_scf: float,
    bg_rcf_scf: float,
    bw_rb_stb: float = 1.02,
    m_gas_cap: float = 0.0,
    swi: float = 0.25,
    cw_1_psi: float = 3.0e-6,
    cf_1_psi: float = 4.0e-6,
    water_influx_mmrb: float = 0.0,
    known_ooip_mmstb: float | None = None,
) -> HavlenaOdehResult:
    """Compute Havlena-Odeh material balance expansion terms and drive indices."""
    dp = pi_psia - p_psia
    if dp <= 0.0:
        raise ValueError(f"Initial pressure pi ({pi_psia}) must exceed current pressure p ({p_psia}).")
    if boi_rb_stb <= 0.0 or bgi_rcf_scf <= 0.0 or bg_rcf_scf <= 0.0:
        raise ValueError("Formation volume factors must be > 0.")
    if not (0.0 <= swi < 1.0):
        raise ValueError(f"swi must be in [0, 1) (got {swi})")
    if m_gas_cap < 0.0:
        raise ValueError(f"m_gas_cap must be >= 0 (got {m_gas_cap})")

    # Convert Bg from rcf/scf to rb/scf
    bg_rb_scf = bg_rcf_scf / 5.614583333333333
    bgi_rb_scf = bgi_rcf_scf / 5.614583333333333

    np_stb = np_mmstb * 1e6
    wp_stb = wp_mmstb * 1e6
    we_rb = water_influx_mmrb * 1e6

    # Total reservoir voidage F [rb]
    f_rb = np_stb * (bo_rb_stb + (rp_scf_stb - rs_scf_stb) * bg_rb_scf) + wp_stb * bw_rb_stb
    if f_rb <= 0.0:
        raise ValueError("Total reservoir voidage F must be > 0.")

    # Expansion terms [rb/STB]
    eo = (bo_rb_stb - boi_rb_stb) + (rsi_scf_stb - rs_scf_stb) * bg_rb_scf
    eg = boi_rb_stb * (bg_rb_scf / bgi_rb_scf - 1.0)
    efw = (1.0 + m_gas_cap) * boi_rb_stb * ((cw_1_psi * swi + cf_1_psi) / (1.0 - swi)) * dp
    et = eo + m_gas_cap * eg + efw
    if et <= 0.0:
        raise ValueError("Total expansion term Et must be > 0.")

    if known_ooip_mmstb is not None and known_ooip_mmstb > 0.0:
        n_stb = known_ooip_mmstb * 1e6
        we_rb = max(0.0, f_rb - n_stb * et)
    else:
        n_stb = (f_rb - we_rb) / et

    ddi = (n_stb * eo) / f_rb
    sdi = (n_stb * m_gas_cap * eg) / f_rb
    cdi = (n_stb * efw) / f_rb
    wdi = we_rb / f_rb

    return HavlenaOdehResult(
        total_voidage_rb=f_rb,
        eo_rb_stb=eo,
        eg_rb_stb=eg,
        efw_rb_stb=efw,
        et_rb_stb=et,
        estimated_ooip_mmstb=n_stb / 1e6,
        ddi=ddi,
        sdi=sdi,
        cdi=cdi,
        wdi=wdi,
        water_influx_we_rb=we_rb,
    )
