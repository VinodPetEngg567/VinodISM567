"""Directional survey calculations using the API Minimum Curvature Method."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Sequence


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


def minimum_curvature_survey(stations: Sequence[Dict[str, float]]) -> List[SurveyPoint]:
    """Compute TVD, N/E coordinates, closure, and DLS using Minimum Curvature."""
    if len(stations) < 2:
        raise ValueError("At least 2 survey stations are required.")

    ordered = sorted(stations, key=lambda s: float(s["md_ft"]))
    out: List[SurveyPoint] = []

    tvd = 0.0
    north = 0.0
    east = 0.0

    first = ordered[0]
    md0 = float(first["md_ft"])
    inc0 = float(first["inc_deg"])
    azi0 = float(first["azi_deg"])
    # Assume surface/tie-in TVD = md0 if starting at 0, else allow optional tvd_ft
    tvd = float(first.get("tvd_ft", md0))
    out.append(SurveyPoint(md0, inc0, azi0, tvd, 0.0, 0.0, 0.0, 0.0, 0.0))

    for i in range(1, len(ordered)):
        s1, s2 = ordered[i - 1], ordered[i]
        md1, md2 = float(s1["md_ft"]), float(s2["md_ft"])
        d_md = md2 - md1
        if d_md <= 0.0:
            raise ValueError("Survey MD values must be strictly increasing.")

        i1, i2 = math.radians(float(s1["inc_deg"])), math.radians(float(s2["inc_deg"]))
        a1, a2 = math.radians(float(s1["azi_deg"])), math.radians(float(s2["azi_deg"]))

        cos_dl = math.cos(i2 - i1) - math.sin(i1) * math.sin(i2) * (1.0 - math.cos(a2 - a1))
        cos_dl = max(-1.0, min(1.0, cos_dl))
        dl = math.acos(cos_dl)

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
