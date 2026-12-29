"""Mud weight adjustment: barite/hematite/CaCO3 weighting, dilution, blending & multi-additive recipe."""

from __future__ import annotations

from typing import Dict, List, Sequence

WEIGHTING_AGENTS = {
    "barite": {"sg": 4.20, "ppg": 35.0, "factor_100bbl": 1470.0, "sack_lb": 100.0, "label": "Barite (SG 4.20)"},
    "hematite": {"sg": 5.05, "ppg": 42.1, "factor_100bbl": 1768.0, "sack_lb": 100.0, "label": "Hematite (SG 5.05)"},
    "caco3": {"sg": 2.70, "ppg": 22.5, "factor_100bbl": 945.0, "sack_lb": 50.0, "label": "Calcium Carbonate (SG 2.70)"},
}

# Standard additive catalog for multi-component drilling fluid recipes
MUD_ADDITIVES: Dict[str, Dict[str, float | str]] = {
    "fresh_water": {"label": "Fresh Water", "kind": "water", "sg": 1.00, "ppg": 8.34, "unit": "bbl"},
    "kcl_brine": {"label": "KCl Brine (10%)", "kind": "water", "sg": 1.06, "ppg": 8.85, "unit": "bbl"},
    "cacl2_brine": {"label": "CaCl₂ Brine (20%)", "kind": "water", "sg": 1.18, "ppg": 9.85, "unit": "bbl"},
    "diesel": {"label": "Diesel / Base Oil", "kind": "oil", "sg": 0.84, "ppg": 7.01, "unit": "bbl"},
    "barite": {"label": "Barite (API)", "kind": "weighting", "sg": 4.20, "ppg": 35.05, "unit": "lb", "sack_lb": 100.0},
    "hematite": {"label": "Hematite", "kind": "weighting", "sg": 5.05, "ppg": 42.14, "unit": "lb", "sack_lb": 100.0},
    "caco3": {"label": "CaCO₃ (Bridging)", "kind": "solid", "sg": 2.70, "ppg": 22.53, "unit": "lb", "sack_lb": 50.0},
    "bentonite": {"label": "Bentonite (Gel)", "kind": "solid", "sg": 2.60, "ppg": 21.70, "unit": "lb", "sack_lb": 100.0},
    "nacl": {"label": "Salt (NaCl)", "kind": "solid", "sg": 2.16, "ppg": 18.03, "unit": "lb", "sack_lb": 50.0},
}

LB_PER_BBL_WATER = 42.0 * 8.3454  # 350.5068 lb/bbl for SG=1.0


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
    total_sacks_100 = sacks_per_100 * (initial_vol_bbl / 100.0)
    vol_increase_bbl = initial_vol_bbl * (target_mw_ppg - initial_mw_ppg) / (spec["ppg"] - target_mw_ppg)
    sack_lb = float(spec["sack_lb"])
    total_mass_lb = total_sacks_100 * 100.0
    return {
        "agent": spec["label"],
        "sacks_per_100bbl": sacks_per_100,
        "total_sacks_100lb": total_sacks_100,
        "actual_sacks": total_mass_lb / sack_lb,
        "sack_lb": sack_lb,
        "total_mass_lb": total_mass_lb,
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


def formulate_mud_recipe(components: Sequence[Dict[str, object]]) -> Dict[str, object]:
    """Exact mass/volume balance for a multi-additive drilling fluid formulation.

    Each component dict accepts:
    - ``additive``: key in ``MUD_ADDITIVES``
    - ``amount``: volume [bbl] for liquids, or mass [lb] for solids
    """
    if not components:
        raise ValueError("Add at least one base fluid or additive component.")

    total_vol_bbl = 0.0
    total_mass_lb = 0.0
    vol_by_kind = {"water": 0.0, "oil": 0.0, "weighting": 0.0, "solid": 0.0}
    breakdown: List[Dict[str, float | str]] = []

    for row in components:
        key = str(row["additive"])
        amount = float(row["amount"])
        if key not in MUD_ADDITIVES:
            raise ValueError(f"Unknown additive: {key}")
        if amount < 0.0:
            raise ValueError(f"Amount must be >= 0 for {key}.")
        if amount == 0.0:
            continue

        spec = MUD_ADDITIVES[key]
        sg = float(spec["sg"])
        kind = str(spec["kind"])
        if spec["unit"] == "bbl":
            vol_bbl = amount
            mass_lb = amount * 42.0 * float(spec["ppg"])
            sacks = 0.0
        else:
            mass_lb = amount
            vol_bbl = mass_lb / (sg * LB_PER_BBL_WATER)
            sacks = mass_lb / float(spec.get("sack_lb", 100.0))

        total_vol_bbl += vol_bbl
        total_mass_lb += mass_lb
        vol_by_kind[kind] += vol_bbl
        breakdown.append(
            {
                "key": key,
                "label": str(spec["label"]),
                "kind": kind,
                "sg": sg,
                "amount": amount,
                "unit": str(spec["unit"]),
                "vol_bbl": vol_bbl,
                "mass_lb": mass_lb,
                "sacks": sacks,
            }
        )

    if total_vol_bbl <= 0.0:
        raise ValueError("Total formulation volume must be > 0.")

    final_mw_ppg = total_mass_lb / (total_vol_bbl * 42.0)
    final_sg = final_mw_ppg / 8.3454
    liq_vol = vol_by_kind["water"] + vol_by_kind["oil"]
    sol_vol = vol_by_kind["weighting"] + vol_by_kind["solid"]

    oil_pct_liq = (vol_by_kind["oil"] / liq_vol * 100.0) if liq_vol > 0.0 else 0.0
    water_pct_liq = (vol_by_kind["water"] / liq_vol * 100.0) if liq_vol > 0.0 else 0.0

    for item in breakdown:
        item["vol_pct"] = (float(item["vol_bbl"]) / total_vol_bbl) * 100.0
        item["mass_pct"] = (float(item["mass_lb"]) / total_mass_lb) * 100.0

    return {
        "final_vol_bbl": total_vol_bbl,
        "total_mass_lb": total_mass_lb,
        "final_mw_ppg": final_mw_ppg,
        "final_sg": final_sg,
        "water_vol_pct": (vol_by_kind["water"] / total_vol_bbl) * 100.0,
        "oil_vol_pct": (vol_by_kind["oil"] / total_vol_bbl) * 100.0,
        "weighting_vol_pct": (vol_by_kind["weighting"] / total_vol_bbl) * 100.0,
        "other_solid_vol_pct": (vol_by_kind["solid"] / total_vol_bbl) * 100.0,
        "total_solids_vol_pct": (sol_vol / total_vol_bbl) * 100.0,
        "total_liquid_vol_pct": (liq_vol / total_vol_bbl) * 100.0,
        "owr_label": f"{oil_pct_liq:.0f}/{water_pct_liq:.0f}" if vol_by_kind["oil"] > 0 else "0/100 (WBM)",
        "breakdown": breakdown,
    }
