"""Directional survey calculations: Minimum Curvature, Average Angle, Radius of Curvature, and Tangential."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Sequence

SURVEY_METHODS: Dict[str, str] = {
    "minimum_curvature": "Minimum Curvature (API)",
    "average_angle": "Average Angle",
    "radius_of_curvature": "Radius of Curvature",
    "tangential": "Tangential",
}


@dataclass(frozen=True)
class SurveyPoint:
    md_ft: float
    inc_deg: float
    azi_deg: float
    tvd_ft: float
    north_ft: float
    east_ft: float
    closure_ft: float
    closure_azi_deg: float
    dls_deg_100ft: float


def _shortest_delta_rad(a1: float, a2: float) -> float:
    """Return signed shortest angular difference (a2 - a1) in [-pi, pi)."""
    return ((a2 - a1 + math.pi) % (2.0 * math.pi)) - math.pi


def compute_survey_method(
    stations: Sequence[Dict[str, float]],
    method: str = "minimum_curvature",
) -> List[SurveyPoint]:
    """Compute TVD, N/E coordinates, closure, and DLS using the selected survey method."""
    if len(stations) < 2:
        raise ValueError("At least 2 survey stations are required.")
    if method not in SURVEY_METHODS:
        raise ValueError(f"Unknown directional survey method: {method!r}. Expected one of {list(SURVEY_METHODS)}.")

    ordered = sorted(stations, key=lambda s: float(s["md_ft"]))
    out: List[SurveyPoint] = []

    first = ordered[0]
    md0 = float(first["md_ft"])
    inc0 = float(first["inc_deg"])
    azi0 = float(first["azi_deg"])
    tvd = float(first.get("tvd_ft", md0))
    north = 0.0
    east = 0.0
    out.append(SurveyPoint(md0, inc0, azi0, tvd, 0.0, 0.0, 0.0, 0.0, 0.0))

    for i in range(1, len(ordered)):
        s1, s2 = ordered[i - 1], ordered[i]
        md1, md2 = float(s1["md_ft"]), float(s2["md_ft"])
        d_md = md2 - md1
        if d_md <= 0.0:
            raise ValueError("Survey MD values must be strictly increasing.")

        i1, i2 = math.radians(float(s1["inc_deg"])), math.radians(float(s2["inc_deg"]))
        a1, a2 = math.radians(float(s1["azi_deg"])), math.radians(float(s2["azi_deg"]))

        # Always compute 3D spherical dogleg for DLS
        cos_dl = math.cos(i2 - i1) - math.sin(i1) * math.sin(i2) * (1.0 - math.cos(a2 - a1))
        cos_dl = max(-1.0, min(1.0, cos_dl))
        dl = math.acos(cos_dl)

        if method == "tangential":
            d_tvd = d_md * math.cos(i2)
            d_n = d_md * math.sin(i2) * math.cos(a2)
            d_e = d_md * math.sin(i2) * math.sin(a2)
        elif method == "average_angle":
            i_avg = 0.5 * (i1 + i2)
            da = _shortest_delta_rad(a1, a2)
            a_avg = a1 + 0.5 * da
            d_tvd = d_md * math.cos(i_avg)
            d_n = d_md * math.sin(i_avg) * math.cos(a_avg)
            d_e = d_md * math.sin(i_avg) * math.sin(a_avg)
        elif method == "radius_of_curvature":
            di = i2 - i1
            da = _shortest_delta_rad(a1, a2)
            a2_unwrap = a1 + da
            if abs(di) < 1e-7:
                d_tvd = d_md * math.cos(i1)
                horiz_factor = math.sin(i1)
            else:
                d_tvd = d_md * (math.sin(i2) - math.sin(i1)) / di
                horiz_factor = (math.cos(i1) - math.cos(i2)) / di
            if abs(da) < 1e-7:
                n_factor = math.cos(a1)
                e_factor = math.sin(a1)
            else:
                n_factor = (math.sin(a2_unwrap) - math.sin(a1)) / da
                e_factor = (math.cos(a1) - math.cos(a2_unwrap)) / da
            d_n = d_md * horiz_factor * n_factor
            d_e = d_md * horiz_factor * e_factor
        else:
            # minimum_curvature
            rf = 1.0 if dl < 1e-6 else (2.0 / dl) * math.tan(dl / 2.0)
            d_tvd = 0.5 * d_md * (math.cos(i1) + math.cos(i2)) * rf
            d_n = 0.5 * d_md * (math.sin(i1) * math.cos(a1) + math.sin(i2) * math.cos(a2)) * rf
            d_e = 0.5 * d_md * (math.sin(i1) * math.sin(a1) + math.sin(i2) * math.sin(a2)) * rf

        tvd += d_tvd
        north += d_n
        east += d_e
        closure = math.hypot(north, east)
        c_azi = (math.degrees(math.atan2(east, north)) + 360.0) % 360.0
        dls = math.degrees(dl) * (100.0 / d_md)

        out.append(SurveyPoint(md2, float(s2["inc_deg"]), float(s2["azi_deg"]), tvd, north, east, closure, c_azi, dls))

    return out


def compare_survey_methods(stations: Sequence[Dict[str, float]]) -> Dict[str, List[SurveyPoint]]:
    """Run all 4 directional survey methods on the same station list for direct comparison."""
    return {m: compute_survey_method(stations, method=m) for m in SURVEY_METHODS}


def minimum_curvature_survey(stations: Sequence[Dict[str, float]]) -> List[SurveyPoint]:
    """Compute TVD, N/E coordinates, closure, and DLS using Minimum Curvature."""
    return compute_survey_method(stations, method="minimum_curvature")

