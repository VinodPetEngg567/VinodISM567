"""Multiphase critical choke flow correlations (Gilbert, Ros, Baxendell, Achong).

Equation: ``Pwh [psia] = A * qL [STB/d] * GLR [scf/STB]^B / S [1/64 in]^C``
"""

from __future__ import annotations

from typing import Dict, List

CHOKE_CORRELATIONS: Dict[str, Dict[str, float | str]] = {
    "gilbert": {"label": "Gilbert (1954)", "a": 10.0, "b": 0.546, "c": 1.89},
    "ros": {"label": "Ros (1960)", "a": 17.4, "b": 0.500, "c": 2.00},
    "baxendell": {"label": "Baxendell (1957)", "a": 9.56, "b": 0.546, "c": 1.93},
    "achong": {"label": "Achong (1961)", "a": 3.82, "b": 0.650, "c": 1.88},
}


def calculate_choke(
    solve_for: str,
    correlation: str = "gilbert",
    whp_psia: float = 500.0,
    liquid_rate_stb_d: float = 800.0,
    glr_scf_stb: float = 600.0,
    choke_64ths: float = 32.0,
) -> Dict[str, object]:
    """Solve Gilbert-family multiphase critical choke equation and compare all 4 correlations."""
    if correlation not in CHOKE_CORRELATIONS:
        raise ValueError(f"Unsupported correlation: {correlation}")
    if glr_scf_stb <= 0.0:
        raise ValueError("GLR must be > 0 for multiphase choke correlations.")

    spec = CHOKE_CORRELATIONS[correlation]
    a, b, c = float(spec["a"]), float(spec["b"]), float(spec["c"])

    if solve_for == "rate":
        if whp_psia <= 0.0 or choke_64ths <= 0.0:
            raise ValueError("WHP and choke size must be > 0.")
        q_out = (whp_psia * (choke_64ths**c)) / (a * (glr_scf_stb**b))
        p_out, s_out = whp_psia, choke_64ths
    elif solve_for == "whp":
        if liquid_rate_stb_d <= 0.0 or choke_64ths <= 0.0:
            raise ValueError("Liquid rate and choke size must be > 0.")
        p_out = (a * liquid_rate_stb_d * (glr_scf_stb**b)) / (choke_64ths**c)
        q_out, s_out = liquid_rate_stb_d, choke_64ths
    elif solve_for == "size":
        if whp_psia <= 0.0 or liquid_rate_stb_d <= 0.0:
            raise ValueError("WHP and liquid rate must be > 0.")
        s_out = ((a * liquid_rate_stb_d * (glr_scf_stb**b)) / whp_psia) ** (1.0 / c)
        p_out, q_out = whp_psia, liquid_rate_stb_d
    else:
        raise ValueError(f"solve_for must be 'rate', 'whp', or 'size' (got {solve_for})")

    comparison: List[Dict[str, float | str]] = []
    for key, sp in CHOKE_CORRELATIONS.items():
        ai, bi, ci = float(sp["a"]), float(sp["b"]), float(sp["c"])
        q_i = (p_out * (s_out**ci)) / (ai * (glr_scf_stb**bi))
        p_i = (ai * q_out * (glr_scf_stb**bi)) / (s_out**ci)
        s_i = ((ai * q_out * (glr_scf_stb**bi)) / p_out) ** (1.0 / ci)
        comparison.append(
            {"key": key, "label": str(sp["label"]), "rate_stb_d": q_i, "whp_psia": p_i, "choke_64ths": s_i}
        )

    curve: List[Dict[str, float]] = []
    for s_val in range(8, 65, 4):
        q_val = (p_out * (s_val**c)) / (a * (glr_scf_stb**b))
        curve.append({"choke_64ths": float(s_val), "rate_stb_d": q_val})

    return {
        "solve_for": solve_for,
        "correlation": str(spec["label"]),
        "whp_psia": p_out,
        "liquid_rate_stb_d": q_out,
        "choke_64ths": s_out,
        "choke_in": s_out / 64.0,
        "choke_mm": (s_out / 64.0) * 25.4,
        "comparison": comparison,
        "curve": curve,
    }
