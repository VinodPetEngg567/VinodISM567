"""Primary cementing calculations: lead/tail volumes, sacks, mix water, displacement & lift pressure."""

from __future__ import annotations

from typing import Dict

CUFT_PER_BBL = 5.614583333333333


def _annular_interval_bbl(
    top_md: float,
    bot_md: float,
    prev_shoe_md: float,
    cap_cased_bbl_ft: float,
    cap_oh_bbl_ft: float,
    excess_frac: float,
) -> Dict[str, float]:
    if bot_md <= top_md:
        return {"cased_ft": 0.0, "oh_ft": 0.0, "vol_bbl": 0.0}
    cased_bot = min(bot_md, max(top_md, prev_shoe_md))
    cased_ft = max(0.0, cased_bot - top_md)
    oh_top = max(top_md, prev_shoe_md)
    oh_ft = max(0.0, bot_md - oh_top)
    vol_bbl = cased_ft * cap_cased_bbl_ft + oh_ft * cap_oh_bbl_ft * (1.0 + excess_frac)
    return {"cased_ft": cased_ft, "oh_ft": oh_ft, "vol_bbl": vol_bbl}


def calculate_cement_job(
    md_ft: float,
    tvd_ft: float,
    prev_shoe_md_ft: float,
    toc_md_ft: float,
    tail_length_ft: float,
    shoe_track_ft: float,
    hole_id_in: float,
    prev_csg_id_in: float,
    csg_od_in: float,
    csg_id_in: float,
    excess_pct: float = 25.0,
    lead_yield_ft3_sk: float = 1.55,
    lead_density_ppg: float = 13.5,
    lead_water_gal_sk: float = 7.5,
    tail_yield_ft3_sk: float = 1.15,
    tail_density_ppg: float = 15.8,
    tail_water_gal_sk: float = 5.0,
    disp_fluid_ppg: float = 10.0,
    pump_rate_bpm: float = 5.0,
    pump_output_bbl_stk: float = 0.117,
) -> Dict[str, float]:
    """Design a two-slurry (Lead + Tail) primary casing cement job."""
    if md_ft <= 0.0 or tvd_ft <= 0.0 or tvd_ft > md_ft * 1.001:
        raise ValueError("Require 0 < TVD <= MD.")
    if hole_id_in <= csg_od_in or prev_csg_id_in <= csg_od_in or csg_od_in <= csg_id_in or csg_id_in <= 0.0:
        raise ValueError("Require hole ID > casing OD, previous casing ID > casing OD, and casing OD > ID > 0.")
    if toc_md_ft < 0.0 or toc_md_ft >= md_ft:
        raise ValueError("Require 0 <= TOC < MD.")
    if tail_length_ft < 0.0 or shoe_track_ft < 0.0 or shoe_track_ft >= md_ft:
        raise ValueError("Invalid tail length or shoe track length.")
    if lead_yield_ft3_sk <= 0.0 or tail_yield_ft3_sk <= 0.0 or pump_rate_bpm <= 0.0 or pump_output_bbl_stk <= 0.0:
        raise ValueError("Slurry yields, pump rate, and pump output must be > 0.")

    cap_oh = (hole_id_in**2 - csg_od_in**2) / 1029.4
    cap_cased = (prev_csg_id_in**2 - csg_od_in**2) / 1029.4
    cap_csg = (csg_id_in**2) / 1029.4
    excess_frac = max(0.0, excess_pct) / 100.0

    tail_top_md = max(toc_md_ft, md_ft - tail_length_ft)
    lead_seg = _annular_interval_bbl(toc_md_ft, tail_top_md, prev_shoe_md_ft, cap_cased, cap_oh, excess_frac)
    tail_seg = _annular_interval_bbl(tail_top_md, md_ft, prev_shoe_md_ft, cap_cased, cap_oh, excess_frac)

    shoe_track_bbl = shoe_track_ft * cap_csg
    lead_vol_bbl = lead_seg["vol_bbl"]
    tail_vol_bbl = tail_seg["vol_bbl"] + shoe_track_bbl

    lead_ft3 = lead_vol_bbl * CUFT_PER_BBL
    tail_ft3 = tail_vol_bbl * CUFT_PER_BBL

    lead_sacks = lead_ft3 / lead_yield_ft3_sk
    tail_sacks = tail_ft3 / tail_yield_ft3_sk
    total_sacks = lead_sacks + tail_sacks

    lead_water_gal = lead_sacks * lead_water_gal_sk
    tail_water_gal = tail_sacks * tail_water_gal_sk
    total_water_bbl = (lead_water_gal + tail_water_gal) / 42.0

    disp_vol_bbl = max(0.0, md_ft - shoe_track_ft) * cap_csg
    disp_strokes = disp_vol_bbl / pump_output_bbl_stk

    total_slurry_bbl = lead_vol_bbl + tail_vol_bbl
    total_pump_time_min = (total_slurry_bbl + disp_vol_bbl) / pump_rate_bpm

    # Hydrostatic pressures at TD end of placement (vertical equivalent factor TVD/MD)
    vf = tvd_ft / md_ft
    lead_len_ft = max(0.0, tail_top_md - toc_md_ft)
    tail_len_ft = max(0.0, md_ft - tail_top_md)
    p_ann_td = 0.052 * vf * (toc_md_ft * disp_fluid_ppg + lead_len_ft * lead_density_ppg + tail_len_ft * tail_density_ppg)
    p_csg_td = 0.052 * vf * ((md_ft - shoe_track_ft) * disp_fluid_ppg + shoe_track_ft * tail_density_ppg)
    lift_pressure_psi = max(0.0, p_ann_td - p_csg_td)

    return {
        "cap_oh_bbl_ft": cap_oh,
        "cap_cased_bbl_ft": cap_cased,
        "cap_csg_bbl_ft": cap_csg,
        "tail_top_md_ft": tail_top_md,
        "lead_vol_bbl": lead_vol_bbl,
        "lead_ft3": lead_ft3,
        "lead_sacks": lead_sacks,
        "lead_water_bbl": lead_water_gal / 42.0,
        "tail_vol_bbl": tail_vol_bbl,
        "tail_ft3": tail_ft3,
        "tail_sacks": tail_sacks,
        "tail_water_bbl": tail_water_gal / 42.0,
        "shoe_track_bbl": shoe_track_bbl,
        "total_slurry_bbl": total_slurry_bbl,
        "total_sacks": total_sacks,
        "total_water_bbl": total_water_bbl,
        "disp_vol_bbl": disp_vol_bbl,
        "disp_strokes": disp_strokes,
        "total_pump_time_min": total_pump_time_min,
        "p_ann_td_psi": p_ann_td,
        "p_csg_td_psi": p_csg_td,
        "lift_pressure_psi": lift_pressure_psi,
    }
