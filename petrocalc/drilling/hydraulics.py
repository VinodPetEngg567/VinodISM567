"""Drilling hydraulics: Hydrostatic pressure, annular velocity, APL, and ECD."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List


@dataclass(frozen=True)
class HydraulicsResult:
    hydrostatic_psi: float
    hydrostatic_grad_psi_ft: float
    annular_velocity_fpm: float
    annular_velocity_fps: float
    apl_psi: float
    ecd_ppg: float
    bhp_circulating_psi: float
    pore_pressure_psi: float
    fracture_pressure_psi: float
    overbalance_static_psi: float
    overbalance_circ_psi: float
    frac_margin_ppg: float
    profile: List[Dict[str, float]]
    warning: str | None


def calculate_hydraulics(
    mud_weight_ppg: float,
    tvd_ft: float,
    md_ft: float | None = None,
    hole_id_in: float = 8.5,
    pipe_od_in: float = 5.0,
    flow_rate_gpm: float = 400.0,
    pv_cp: float = 20.0,
    yp_lb_100ft2: float = 15.0,
    pore_grad_ppg: float = 9.0,
    frac_grad_ppg: float = 14.5,
    profile_points: int = 12,
) -> HydraulicsResult:
    """Compute hydrostatic pressure, Bingham laminar APL, annular velocity, and ECD."""
    if mud_weight_ppg <= 0.0 or tvd_ft <= 0.0:
        raise ValueError("mud_weight_ppg and tvd_ft must be > 0.")
    eff_md = tvd_ft if md_ft is None else md_ft
    if eff_md < tvd_ft:
        raise ValueError("Measured depth (MD) must be >= TVD.")
    if hole_id_in <= pipe_od_in or pipe_od_in <= 0.0:
        raise ValueError("Require hole_id_in > pipe_od_in > 0.")
    if flow_rate_gpm < 0.0 or pv_cp < 0.0 or yp_lb_100ft2 < 0.0:
        raise ValueError("Flow rate, PV, and YP must be >= 0.")

    grad_psi_ft = 0.052 * mud_weight_ppg
    p_hyd = grad_psi_ft * tvd_ft

    ann_area = hole_id_in**2 - pipe_od_in**2
    av_fpm = (24.51 * flow_rate_gpm) / ann_area
    av_fps = av_fpm / 60.0

    # Bingham plastic laminar annular pressure loss (API RP 13D slot approximation)
    clearance = hole_id_in - pipe_od_in
    apl_per_ft = (pv_cp * av_fps) / (1000.0 * (clearance**2)) + yp_lb_100ft2 / (200.0 * clearance)
    apl_psi = apl_per_ft * eff_md

    ecd_ppg = mud_weight_ppg + apl_psi / (0.052 * tvd_ft)
    bhp_circ = p_hyd + apl_psi
    p_pore = 0.052 * pore_grad_ppg * tvd_ft
    p_frac = 0.052 * frac_grad_ppg * tvd_ft

    warnings: List[str] = []
    if ecd_ppg > frac_grad_ppg:
        warnings.append(f"ECD ({ecd_ppg:.2f} ppg) exceeds Fracture Gradient ({frac_grad_ppg:.2f} ppg) — lost circulation risk!")
    if mud_weight_ppg < pore_grad_ppg:
        warnings.append(f"Static MW ({mud_weight_ppg:.2f} ppg) is below Pore Pressure ({pore_grad_ppg:.2f} ppg) — underbalanced!")
    if av_fpm < 100.0 and flow_rate_gpm > 0:
        warnings.append(f"Low annular velocity ({av_fpm:.0f} ft/min) — cuttings transport may be inefficient.")

    profile: List[Dict[str, float]] = []
    for i in range(profile_points + 1):
        frac = i / max(1, profile_points)
        d = tvd_ft * frac
        profile.append(
            {
                "tvd_ft": d,
                "hydrostatic_psi": grad_psi_ft * d,
                "circulating_psi": bhp_circ * frac,
                "pore_psi": p_pore * frac,
                "frac_psi": p_frac * frac,
            }
        )

    return HydraulicsResult(
        hydrostatic_psi=p_hyd,
        hydrostatic_grad_psi_ft=grad_psi_ft,
        annular_velocity_fpm=av_fpm,
        annular_velocity_fps=av_fps,
        apl_psi=apl_psi,
        ecd_ppg=ecd_ppg,
        bhp_circulating_psi=bhp_circ,
        pore_pressure_psi=p_pore,
        fracture_pressure_psi=p_frac,
        overbalance_static_psi=p_hyd - p_pore,
        overbalance_circ_psi=bhp_circ - p_pore,
        frac_margin_ppg=frac_grad_ppg - ecd_ppg,
        profile=profile,
        warning=" ".join(warnings) if warnings else None,
    )
