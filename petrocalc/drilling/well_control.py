"""Well control & kill sheet calculations (Wait & Weight / Driller's method)."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List


@dataclass(frozen=True)
class KillSheetResult:
    pore_pressure_psi: float
    kill_mud_weight_ppg: float
    kill_mud_weight_ceil_ppg: float
    maasp_psi: float
    icp_psi: float
    fcp_psi: float
    dp_drop_per_100_stk: float
    strokes_to_bit: float
    annular_strokes: float
    total_strokes: float
    step_down: List[Dict[str, float]]
    warning: str | None


def calculate_kill_sheet(
    current_mw_ppg: float,
    tvd_ft: float,
    md_ft: float,
    shoe_tvd_ft: float,
    sidpp_psi: float,
    sicp_psi: float,
    lot_emw_ppg: float,
    scr_psi: float,
    pump_output_bbl_stk: float = 0.117,
    ds_capacity_bbl_ft: float = 0.01776,
    ann_capacity_bbl_ft: float = 0.0459,
    steps: int = 10,
) -> KillSheetResult:
    """Compute kill mud weight, MAASP, ICP, FCP, strokes, and step-down pressure schedule."""
    for name, val in [
        ("current_mw_ppg", current_mw_ppg),
        ("tvd_ft", tvd_ft),
        ("shoe_tvd_ft", shoe_tvd_ft),
        ("lot_emw_ppg", lot_emw_ppg),
        ("pump_output_bbl_stk", pump_output_bbl_stk),
        ("ds_capacity_bbl_ft", ds_capacity_bbl_ft),
        ("ann_capacity_bbl_ft", ann_capacity_bbl_ft),
    ]:
        if val <= 0.0:
            raise ValueError(f"{name} must be > 0 (got {val})")
    if md_ft < tvd_ft:
        raise ValueError("MD must be >= TVD.")
    if sidpp_psi < 0.0 or sicp_psi < 0.0 or scr_psi < 0.0:
        raise ValueError("SIDPP, SICP, and SCR must be >= 0.")

    p_pore = 0.052 * current_mw_ppg * tvd_ft + sidpp_psi
    kmw = current_mw_ppg + sidpp_psi / (0.052 * tvd_ft)
    kmw_ceil = math.ceil(kmw * 10.0) / 10.0
    maasp = max(0.0, 0.052 * (lot_emw_ppg - current_mw_ppg) * shoe_tvd_ft)

    icp = scr_psi + sidpp_psi
    fcp = scr_psi * (kmw / current_mw_ppg)

    strokes_to_bit = (ds_capacity_bbl_ft * md_ft) / pump_output_bbl_stk
    annular_strokes = (ann_capacity_bbl_ft * md_ft) / pump_output_bbl_stk
    total_strokes = strokes_to_bit + annular_strokes

    dp_drop_per_100 = ((icp - fcp) / max(1.0, strokes_to_bit)) * 100.0
    schedule: List[Dict[str, float]] = []
    for i in range(steps + 1):
        frac = i / max(1, steps)
        schedule.append(
            {
                "strokes": strokes_to_bit * frac,
                "drillpipe_psi": icp - (icp - fcp) * frac,
            }
        )

    warnings: List[str] = []
    if sicp_psi > maasp:
        warnings.append(f"SICP ({sicp_psi:.0f} psi) exceeds MAASP ({maasp:.0f} psi) — risk of shoe breakdown!")
    if kmw > lot_emw_ppg:
        warnings.append(f"Required KMW ({kmw:.2f} ppg) exceeds shoe LOT EMW ({lot_emw_ppg:.2f} ppg).")

    return KillSheetResult(
        pore_pressure_psi=p_pore,
        kill_mud_weight_ppg=kmw,
        kill_mud_weight_ceil_ppg=kmw_ceil,
        maasp_psi=maasp,
        icp_psi=icp,
        fcp_psi=fcp,
        dp_drop_per_100_stk=dp_drop_per_100,
        strokes_to_bit=strokes_to_bit,
        annular_strokes=annular_strokes,
        total_strokes=total_strokes,
        step_down=schedule,
        warning=" ".join(warnings) if warnings else None,
    )
