"""Mud weight adjustment: barite/hematite weighting up, water dilution, and blending."""

from __future__ import annotations

from typing import Dict

WEIGHTING_AGENTS = {
    "barite": {"sg": 4.20, "ppg": 35.0, "factor_100bbl": 1470.0, "label": "Barite (SG 4.20)"},
    "hematite": {"sg": 5.05, "ppg": 42.1, "factor_100bbl": 1768.0, "label": "Hematite (SG 5.05)"},
}


def weight_up_mud(
    initial_vol_bbl: float,
    initial_mw_ppg: float,
    target_mw_ppg: float,
    agent: str = "barite",
) -> Dict[str, float | str]:
    """Calculate weighting agent sacks (100 lb/sk) and volume increase."""
    if initial_vol_bbl <= 0.0 or initial_mw_ppg <= 0.0:
        raise ValueError("Initial volume and mud weight must be > 0.")
    if target_mw_ppg <= initial_mw_ppg:
        raise ValueError("Target mud weight must exceed initial mud weight for weighting up.")
    if agent not in WEIGHTING_AGENTS:
        raise ValueError(f"Unsupported weighting agent: {agent}")

    spec = WEIGHTING_AGENTS[agent]
    if target_mw_ppg >= spec["ppg"]:
        raise ValueError(f"Target mud weight must be < {spec['ppg']} ppg for {agent}.")

    sacks_per_100 = (spec["factor_100bbl"] * (target_mw_ppg - initial_mw_ppg)) / (spec["ppg"] - target_mw_ppg)
    total_sacks = sacks_per_100 * (initial_vol_bbl / 100.0)
    vol_increase_bbl = initial_vol_bbl * (target_mw_ppg - initial_mw_ppg) / (spec["ppg"] - target_mw_ppg)
    return {
        "agent": spec["label"],
        "sacks_per_100bbl": sacks_per_100,
        "total_sacks_100lb": total_sacks,
        "total_mass_lb": total_sacks * 100.0,
        "volume_increase_bbl": vol_increase_bbl,
        "final_vol_bbl": initial_vol_bbl + vol_increase_bbl,
    }


def dilute_mud(
    initial_vol_bbl: float,
    initial_mw_ppg: float,
    target_mw_ppg: float,
    diluent_mw_ppg: float = 8.33,
) -> Dict[str, float]:
    """Calculate dilution volume needed to lower mud weight."""
    if initial_vol_bbl <= 0.0 or diluent_mw_ppg <= 0.0:
        raise ValueError("Volume and diluent MW must be > 0.")
    if not (diluent_mw_ppg < target_mw_ppg < initial_mw_ppg):
        raise ValueError("Require diluent_mw < target_mw < initial_mw.")
    added = initial_vol_bbl * (initial_mw_ppg - target_mw_ppg) / (target_mw_ppg - diluent_mw_ppg)
    return {
        "added_vol_bbl": added,
        "final_vol_bbl": initial_vol_bbl + added,
        "dilution_ratio": added / initial_vol_bbl,
    }


def blend_two_muds(vol1_bbl: float, mw1_ppg: float, vol2_bbl: float, mw2_ppg: float) -> Dict[str, float]:
    """Volume-weighted blend of two muds."""
    if vol1_bbl < 0.0 or vol2_bbl < 0.0 or (vol1_bbl + vol2_bbl) <= 0.0:
        raise ValueError("Mud volumes must be >= 0 with positive total.")
    total_vol = vol1_bbl + vol2_bbl
    blended_mw = (vol1_bbl * mw1_ppg + vol2_bbl * mw2_ppg) / total_vol
    return {"final_vol_bbl": total_vol, "blended_mw_ppg": blended_mw}
