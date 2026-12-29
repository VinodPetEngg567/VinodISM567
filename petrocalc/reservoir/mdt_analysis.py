"""MDT (Modular Formation Dynamics Tester) pressure gradient & fluid contact analysis."""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from typing import Dict, List, Sequence

PSI_FT_PER_GCC = 0.4335275  # 1 g/cm^3 water = 0.4335 psi/ft


@dataclass(frozen=True)
class MDTZoneResult:
    zone: str
    count: int
    mean_tvd_ft: float
    min_tvd_ft: float
    max_tvd_ft: float
    gradient_psi_ft: float
    intercept_psia: float
    density_g_cc: float
    density_lb_ft3: float
    r_squared: float
    inferred_fluid: str


@dataclass(frozen=True)
class MDTContactResult:
    upper_zone: str
    lower_zone: str
    contact_type: str
    contact_tvd_ft: float
    contact_pressure_psia: float


@dataclass(frozen=True)
class MDTAnalysisResult:
    zones: List[MDTZoneResult]
    contacts: List[MDTContactResult]


def infer_fluid_from_gradient(grad_psi_ft: float) -> str:
    if grad_psi_ft < 0.20:
        return "Gas"
    if grad_psi_ft < 0.41:
        return "Oil"
    return "Water"


def _contact_label(fluid_a: str, fluid_b: str) -> str:
    pair = {fluid_a, fluid_b}
    if pair == {"Gas", "Oil"}:
        return "GOC"
    if pair == {"Oil", "Water"}:
        return "OWC"
    if pair == {"Gas", "Water"}:
        return "GWC"
    return "Contact"


def analyze_mdt(points: Sequence[Dict[str, object]]) -> MDTAnalysisResult:
    """Fit per-zone pressure vs. TVD gradients and detect fluid contact intersections."""
    if len(points) < 2:
        raise ValueError("At least 2 MDT pressure stations are required.")

    grouped: Dict[str, List[tuple[float, float]]] = defaultdict(list)
    for row in points:
        tvd = float(row["tvd_ft"])
        p = float(row["pressure_psia"])
        zone = str(row.get("zone") or "Zone 1").strip() or "Zone 1"
        if tvd <= 0.0 or p <= 0.0:
            raise ValueError(f"Invalid MDT station (TVD={tvd}, P={p}).")
        grouped[zone].append((tvd, p))

    zones: List[MDTZoneResult] = []
    for zone_name, pts in grouped.items():
        if len(pts) < 2:
            continue
        xs = [t for t, _ in pts]
        ys = [p for _, p in pts]
        n = len(xs)
        xm = sum(xs) / n
        ym = sum(ys) / n
        sxx = sum((x - xm) ** 2 for x in xs)
        if sxx <= 0.0:
            continue
        sxy = sum((x - xm) * (y - ym) for x, y in zip(xs, ys))
        slope = sxy / sxx
        intercept = ym - slope * xm
        sst = sum((y - ym) ** 2 for y in ys)
        ssr = sum((y - (intercept + slope * x)) ** 2 for x, y in zip(xs, ys))
        r2 = 1.0 - (ssr / sst) if sst > 0.0 else 1.0
        rho_gcc = slope / PSI_FT_PER_GCC
        rho_lbft3 = slope * 144.0
        zones.append(
            MDTZoneResult(
                zone=zone_name,
                count=n,
                mean_tvd_ft=xm,
                min_tvd_ft=min(xs),
                max_tvd_ft=max(xs),
                gradient_psi_ft=slope,
                intercept_psia=intercept,
                density_g_cc=rho_gcc,
                density_lb_ft3=rho_lbft3,
                r_squared=r2,
                inferred_fluid=infer_fluid_from_gradient(slope),
            )
        )

    if not zones:
        raise ValueError("Each zone needs at least 2 distinct TVD stations to compute a gradient.")

    zones.sort(key=lambda z: z.mean_tvd_ft)

    contacts: List[MDTContactResult] = []
    for i in range(len(zones) - 1):
        za, zb = zones[i], zones[i + 1]
        dg = za.gradient_psi_ft - zb.gradient_psi_ft
        if abs(dg) < 1e-4:
            continue
        tvd_c = (zb.intercept_psia - za.intercept_psia) / dg
        p_c = za.intercept_psia + za.gradient_psi_ft * tvd_c
        if tvd_c > 0.0 and p_c > 0.0:
            contacts.append(
                MDTContactResult(
                    upper_zone=za.zone,
                    lower_zone=zb.zone,
                    contact_type=_contact_label(za.inferred_fluid, zb.inferred_fluid),
                    contact_tvd_ft=tvd_c,
                    contact_pressure_psia=p_c,
                )
            )

    return MDTAnalysisResult(zones=zones, contacts=contacts)
