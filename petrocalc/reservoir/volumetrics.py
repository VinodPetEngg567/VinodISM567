"""Volumetric reserves calculations (STOIIP / OOIP and OGIP).

Equations (Oilfield units):
- STOIIP (STB) = 7758 * A * h * phi * (1 - Sw) / Bo
- OGIP (scf)   = 43560 * A * h * phi * (1 - Sw) / Bg
- Bg (rcf/scf) = (P_sc / T_sc) * (Z * T_R / P)

References:
- Craft, Hawkins & Terry, *Applied Petroleum Reservoir Engineering*
- Dake, *Fundamentals of Reservoir Engineering*
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List

from petrocalc.units import ACRE_TO_SQFT, CUFT_PER_BBL, P_SC_PSIA, T_SC_R, f_to_r

BBL_PER_ACRE_FT = ACRE_TO_SQFT / CUFT_PER_BBL  # 7758.3673469...; standard SPE is 7758
VOLUMETRIC_OIL_FACTOR = 7758.0


def _validate_positive(name: str, value: float) -> None:
    if value <= 0:
        raise ValueError(f"{name} must be > 0 (got {value})")


def _validate_fraction(name: str, value: float, allow_zero: bool = True, allow_one: bool = False) -> None:
    low_ok = value >= 0.0 if allow_zero else value > 0.0
    high_ok = value <= 1.0 if allow_one else value < 1.0
    if not (low_ok and high_ok):
        raise ValueError(f"{name} must be a valid fraction (got {value})")


@dataclass(frozen=True)
class OOIPResult:
    bulk_rock_volume_acft: float
    pore_volume_acft: float
    hydrocarbon_pore_volume_acft: float
    hydrocarbon_pore_volume_rb: float
    ooip_stb: float
    ooip_mmstb: float
    recoverable_stb: float
    recoverable_mmstb: float
    stb_per_acft: float
    hydrocarbon_saturation: float


@dataclass(frozen=True)
class OGIPResult:
    bulk_rock_volume_acft: float
    pore_volume_acft: float
    hydrocarbon_pore_volume_acft: float
    bg_rcf_scf: float
    bg_rb_mscf: float
    expansion_factor_scf_rcf: float
    ogip_scf: float
    ogip_bcf: float
    recoverable_scf: float
    recoverable_bcf: float
    mscf_per_acft: float
    hydrocarbon_saturation: float


def calculate_ooip(
    area_acres: float,
    net_pay_ft: float,
    porosity: float,
    sw: float,
    bo_rb_stb: float,
    recovery_factor: float = 0.30,
) -> OOIPResult:
    """Calculate Oil Originally in Place (STOIIP / OOIP) and recoverable oil.

    Args:
        area_acres: Productive drainage/closure area [acres].
        net_pay_ft: Average net pay thickness [ft].
        porosity: Effective porosity as a fraction (0 < phi < 1).
        sw: Water saturation as a fraction (0 <= Sw < 1).
        bo_rb_stb: Initial oil formation volume factor [rb/STB].
        recovery_factor: Expected recovery factor as a fraction (0 <= RF <= 1).
    """
    _validate_positive("area_acres", area_acres)
    _validate_positive("net_pay_ft", net_pay_ft)
    _validate_fraction("porosity", porosity, allow_zero=False, allow_one=False)
    _validate_fraction("sw", sw, allow_zero=True, allow_one=False)
    _validate_positive("bo_rb_stb", bo_rb_stb)
    _validate_fraction("recovery_factor", recovery_factor, allow_zero=True, allow_one=True)

    so = 1.0 - sw
    brv = area_acres * net_pay_ft
    pv = brv * porosity
    hcpv_acft = pv * so
    hcpv_rb = hcpv_acft * VOLUMETRIC_OIL_FACTOR
    ooip_stb = hcpv_rb / bo_rb_stb
    rec_stb = ooip_stb * recovery_factor

    return OOIPResult(
        bulk_rock_volume_acft=brv,
        pore_volume_acft=pv,
        hydrocarbon_pore_volume_acft=hcpv_acft,
        hydrocarbon_pore_volume_rb=hcpv_rb,
        ooip_stb=ooip_stb,
        ooip_mmstb=ooip_stb / 1e6,
        recoverable_stb=rec_stb,
        recoverable_mmstb=rec_stb / 1e6,
        stb_per_acft=ooip_stb / brv,
        hydrocarbon_saturation=so,
    )


def ooip_sensitivity(
    area_acres: float,
    net_pay_ft: float,
    porosity: float,
    sw: float,
    bo_rb_stb: float,
    recovery_factor: float = 0.30,
    variation: float = 0.15,
) -> List[Dict[str, float | str]]:
    """Compute one-at-a-time tornado sensitivity on recoverable oil (±variation)."""
    _validate_fraction("variation", variation, allow_zero=False, allow_one=False)
    base = calculate_ooip(area_acres, net_pay_ft, porosity, sw, bo_rb_stb, recovery_factor)
    base_eur = base.recoverable_mmstb

    params = [
        ("Area", area_acres, lambda v: calculate_ooip(v, net_pay_ft, porosity, sw, bo_rb_stb, recovery_factor)),
        ("Net Pay", net_pay_ft, lambda v: calculate_ooip(area_acres, v, porosity, sw, bo_rb_stb, recovery_factor)),
        ("Porosity", porosity, lambda v: calculate_ooip(area_acres, net_pay_ft, min(v, 0.99), sw, bo_rb_stb, recovery_factor)),
        ("Water Saturation", sw, lambda v: calculate_ooip(area_acres, net_pay_ft, porosity, min(max(v, 0.0), 0.99), bo_rb_stb, recovery_factor)),
        ("Oil FVF (Bo)", bo_rb_stb, lambda v: calculate_ooip(area_acres, net_pay_ft, porosity, sw, max(v, 0.01), recovery_factor)),
        ("Recovery Factor", recovery_factor, lambda v: calculate_ooip(area_acres, net_pay_ft, porosity, sw, bo_rb_stb, min(max(v, 0.0), 1.0))),
    ]

    results: List[Dict[str, float | str]] = []
    for label, val, fn in params:
        low_eur = fn(val * (1.0 - variation)).recoverable_mmstb
        high_eur = fn(val * (1.0 + variation)).recoverable_mmstb
        results.append(
            {
                "parameter": label,
                "base_mmstb": base_eur,
                "low_case_mmstb": min(low_eur, high_eur),
                "high_case_mmstb": max(low_eur, high_eur),
                "swing_mmstb": abs(high_eur - low_eur),
            }
        )

    results.sort(key=lambda item: float(item["swing_mmstb"]), reverse=True)
    return results


def calculate_ogip(
    area_acres: float,
    net_pay_ft: float,
    porosity: float,
    sw: float,
    bg_rcf_scf: float | None = None,
    pressure_psia: float | None = None,
    temperature_f: float | None = None,
    z_factor: float | None = None,
    recovery_factor: float = 0.75,
) -> OGIPResult:
    """Calculate Gas Originally in Place (OGIP / GIIP) and recoverable gas.

    Provide either ``bg_rcf_scf`` directly OR the trio
    ``(pressure_psia, temperature_f, z_factor)``.
    """
    _validate_positive("area_acres", area_acres)
    _validate_positive("net_pay_ft", net_pay_ft)
    _validate_fraction("porosity", porosity, allow_zero=False, allow_one=False)
    _validate_fraction("sw", sw, allow_zero=True, allow_one=False)
    _validate_fraction("recovery_factor", recovery_factor, allow_zero=True, allow_one=True)

    if bg_rcf_scf is None:
        if pressure_psia is None or temperature_f is None or z_factor is None:
            raise ValueError("Provide either bg_rcf_scf or (pressure_psia, temperature_f, z_factor).")
        _validate_positive("pressure_psia", pressure_psia)
        _validate_positive("z_factor", z_factor)
        temp_r = f_to_r(temperature_f)
        _validate_positive("temperature_r", temp_r)
        bg = (P_SC_PSIA / T_SC_R) * (z_factor * temp_r / pressure_psia)
    else:
        _validate_positive("bg_rcf_scf", bg_rcf_scf)
        bg = bg_rcf_scf

    sg = 1.0 - sw
    brv = area_acres * net_pay_ft
    pv = brv * porosity
    hcpv_acft = pv * sg
    ogip_scf = (ACRE_TO_SQFT * hcpv_acft) / bg
    rec_scf = ogip_scf * recovery_factor

    return OGIPResult(
        bulk_rock_volume_acft=brv,
        pore_volume_acft=pv,
        hydrocarbon_pore_volume_acft=hcpv_acft,
        bg_rcf_scf=bg,
        bg_rb_mscf=(bg * 1000.0) / CUFT_PER_BBL,
        expansion_factor_scf_rcf=1.0 / bg,
        ogip_scf=ogip_scf,
        ogip_bcf=ogip_scf / 1e9,
        recoverable_scf=rec_scf,
        recoverable_bcf=rec_scf / 1e9,
        mscf_per_acft=(ogip_scf / brv) / 1000.0,
        hydrocarbon_saturation=sg,
    )


# ── Monte Carlo Probabilistic Volumetrics (Mulberry32 seeded PRNG) ─────────
import math as _math


class _Mulberry32:
    """Bit-exact deterministic 32-bit PRNG matching JavaScript implementation."""

    def __init__(self, seed: int = 42) -> None:
        self._state = seed & 0xFFFFFFFF

    def next_float(self) -> float:
        self._state = (self._state + 0x6D2B79F5) & 0xFFFFFFFF
        t = self._state
        t = ((t ^ (t >> 15)) * (t | 1)) & 0xFFFFFFFF
        t = (t ^ (t + (((t ^ (t >> 7)) * (t | 61)) & 0xFFFFFFFF))) & 0xFFFFFFFF
        return ((t ^ (t >> 14)) & 0xFFFFFFFF) / 4294967296.0


_Z90 = 1.2815515655446004


def _erf_approx(x: float) -> float:
    """Abramowitz-Stegun 7.1.26 erf approximation (max err ~1.5e-7) matching JS."""
    sign = 1.0 if x >= 0.0 else -1.0
    ax = abs(x)
    t = 1.0 / (1.0 + 0.3275911 * ax)
    poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t
    return sign * (1.0 - poly * _math.exp(-ax * ax))


def _norm_cdf(x: float) -> float:
    return 0.5 * (1.0 + _erf_approx(x / _math.sqrt(2.0)))


def _norm_ppf(p: float) -> float:
    """Peter Acklam rational approximation to inverse standard normal CDF."""
    p = min(1.0 - 1e-12, max(1e-12, p))
    a = (-3.969683028665376e01, 2.209460984245205e02, -2.759285104469687e02,
         1.383577518672690e02, -3.066479806614716e01, 2.506628277459239e00)
    b = (-5.447609879822406e01, 1.615858368580409e02, -1.556989798598866e02,
         6.680131188771972e01, -1.328068155288572e01)
    c = (-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e00,
         -2.549732539343734e00, 4.374664141464968e00, 2.938163982698783e00)
    d = (7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e00,
         3.754408661907416e00)
    p_low = 0.02425
    p_high = 1.0 - p_low
    if p < p_low:
        q = _math.sqrt(-2.0 * _math.log(p))
        return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / (
            (((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1.0
        )
    if p <= p_high:
        q = p - 0.5
        r = q * q
        return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (
            (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1.0)
        )
    q = _math.sqrt(-2.0 * _math.log(1.0 - p))
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / (
        (((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1.0
    )


def _randn(rng: _Mulberry32) -> float:
    u1 = max(1e-12, rng.next_float())
    u2 = rng.next_float()
    return _math.sqrt(-2.0 * _math.log(u1)) * _math.cos(2.0 * _math.pi * u2)


def _sample_dist_from_u(u: float, spec: Dict[str, float | str], lo_bound: float, hi_bound: float) -> float:
    """Inverse-CDF sampler driven by a uniform u in (0, 1) (used by Gaussian Copula)."""
    dist = str(spec.get("dist", "triangular")).lower()
    low = float(spec["low"])
    mode = float(spec.get("mode", 0.5 * (low + float(spec["high"]))))
    high = float(spec["high"])
    if high < low:
        raise ValueError(f"Distribution high ({high}) must be >= low ({low}).")

    u_c = min(1.0 - 1e-12, max(1e-12, u))
    if dist == "uniform":
        val = low + u_c * (high - low)
    elif dist == "normal":
        if high == low:
            val = low
        else:
            std = max(1e-12, (high - low) / 4.0)
            cdf_lo = _norm_cdf((low - mode) / std)
            cdf_hi = _norm_cdf((high - mode) / std)
            p_trunc = cdf_lo + u_c * max(1e-12, cdf_hi - cdf_lo)
            val = min(high, max(low, mode + std * _norm_ppf(p_trunc)))
    elif dist == "lognormal":
        if low <= 0.0:
            raise ValueError(f"Lognormal low (P90) must be > 0 (got {low}).")
        if high == low:
            val = low
        else:
            ln_lo, ln_hi = _math.log(low), _math.log(high)
            mu_ln = 0.5 * (ln_lo + ln_hi)
            sigma_ln = (ln_hi - ln_lo) / (2.0 * _Z90)
            val = _math.exp(mu_ln + sigma_ln * _norm_ppf(u_c))
    else:
        if high == low:
            val = low
        else:
            mode_c = min(high, max(low, mode))
            fc = (mode_c - low) / (high - low)
            if u_c < fc:
                val = low + _math.sqrt(u_c * (high - low) * (mode_c - low))
            else:
                val = high - _math.sqrt((1.0 - u_c) * (high - low) * (high - mode_c))

    return min(hi_bound, max(lo_bound, val))


def _sample_dist(rng: _Mulberry32, spec: Dict[str, float | str], lo_bound: float, hi_bound: float) -> float:
    dist = str(spec.get("dist", "triangular")).lower()
    low = float(spec["low"])
    mode = float(spec.get("mode", 0.5 * (low + float(spec["high"]))))
    high = float(spec["high"])
    if high < low:
        raise ValueError(f"Distribution high ({high}) must be >= low ({low}).")

    if dist == "uniform":
        val = low + rng.next_float() * (high - low)
    elif dist == "normal":
        # Box-Muller transform using mean=mode, std=(high - low) / 4 (approx 95% within [low, high])
        z = _randn(rng)
        std = max(0.0, (high - low) / 4.0)
        val = min(high, max(low, mode + z * std))
    elif dist == "lognormal":
        if low <= 0.0:
            raise ValueError(f"Lognormal low (P90) must be > 0 (got {low}).")
        if high == low:
            val = low
        else:
            ln_lo, ln_hi = _math.log(low), _math.log(high)
            mu_ln = 0.5 * (ln_lo + ln_hi)
            sigma_ln = (ln_hi - ln_lo) / (2.0 * _Z90)
            val = _math.exp(mu_ln + sigma_ln * _randn(rng))
    else:
        # Triangular distribution
        if high == low:
            val = low
        else:
            mode_c = min(high, max(low, mode))
            u = rng.next_float()
            fc = (mode_c - low) / (high - low)
            if u < fc:
                val = low + _math.sqrt(u * (high - low) * (mode_c - low))
            else:
                val = high - _math.sqrt((1.0 - u) * (high - low) * (high - mode_c))

    return min(hi_bound, max(lo_bound, val))


def _cholesky_6(matrix: List[List[float]]) -> List[List[float]]:
    n = len(matrix)
    L = [[0.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(i + 1):
            s = sum(L[i][k] * L[j][k] for k in range(j))
            if i == j:
                diag = matrix[i][i] - s
                if diag <= 1e-10:
                    raise ValueError(
                        "Correlation matrix is not positive definite. Reduce correlation magnitudes."
                    )
                L[i][j] = _math.sqrt(diag)
            else:
                L[i][j] = (matrix[i][j] - s) / L[j][j]
    return L


def _validate_correlations(correlations: Optional[Dict[str, float]]) -> Tuple[float, float, float, bool]:
    if not correlations:
        return 0.0, 0.0, 0.0, False
    c_phi_sw = float(correlations.get("phi_sw", 0.0))
    c_phi_h = float(correlations.get("phi_h", 0.0))
    c_a_h = float(correlations.get("a_h", 0.0))
    for name, val in (("phi_sw", c_phi_sw), ("phi_h", c_phi_h), ("a_h", c_a_h)):
        if abs(val) > 0.95:
            raise ValueError(f"Correlation {name} must be between -0.95 and 0.95 (got {val}).")
    has_corr = (c_phi_sw != 0.0) or (c_phi_h != 0.0) or (c_a_h != 0.0)
    return c_phi_sw, c_phi_h, c_a_h, has_corr


def _rank_data(vals: List[float]) -> List[float]:
    n = len(vals)
    order = sorted(range(n), key=lambda i: vals[i])
    ranks = [0.0] * n
    i = 0
    while i < n:
        j = i
        v = vals[order[i]]
        while j + 1 < n and vals[order[j + 1]] == v:
            j += 1
        avg_rank = 0.5 * (i + j) + 1.0
        for k in range(i, j + 1):
            ranks[order[k]] = avg_rank
        i = j + 1
    return ranks


def _spearman_rho(xs: List[float], ys: List[float]) -> float:
    n = len(xs)
    if n < 2:
        return 0.0
    rx = _rank_data(xs)
    ry = _rank_data(ys)
    mx = sum(rx) / n
    my = sum(ry) / n
    num = 0.0
    dx2 = 0.0
    dy2 = 0.0
    for i in range(n):
        dx = rx[i] - mx
        dy = ry[i] - my
        num += dx * dy
        dx2 += dx * dx
        dy2 += dy * dy
    denom = _math.sqrt(dx2 * dy2)
    return (num / denom) if denom > 0.0 else 0.0


def _compute_spearman_sensitivity(
    input_series: List[Tuple[str, List[float]]], outputs: List[float]
) -> List[Dict[str, float | str]]:
    raw = [(label, _spearman_rho(xs, outputs)) for label, xs in input_series]
    sum_sq = sum(r * r for _, r in raw)
    items: List[Dict[str, float | str]] = []
    for label, rho in raw:
        var_pct = ((rho * rho) / sum_sq) * 100.0 if sum_sq > 0.0 else 0.0
        items.append({"parameter": label, "rho": rho, "variance_pct": var_pct})
    items.sort(key=lambda d: abs(float(d["rho"])), reverse=True)
    return items


def _percentile_sorted(sorted_vals: List[float], p_frac: float) -> float:
    n = len(sorted_vals)
    if n == 0:
        return 0.0
    if n == 1:
        return sorted_vals[0]
    idx = p_frac * (n - 1)
    lo = int(_math.floor(idx))
    hi = min(n - 1, lo + 1)
    return sorted_vals[lo] + (idx - lo) * (sorted_vals[hi] - sorted_vals[lo])


def _summarize_samples(
    samples: List[float],
    bins: int = 24,
    sensitivity: Optional[List[Dict[str, float | str]]] = None,
) -> Dict[str, object]:
    n = len(samples)
    s = sorted(samples)
    mean = sum(s) / n
    var = sum((x - mean) ** 2 for x in s) / n
    std = _math.sqrt(var)

    # SPE-PRMS convention: P90 = 10th percentile (90% chance of exceeding), P10 = 90th percentile
    p99 = _percentile_sorted(s, 0.01)
    p90 = _percentile_sorted(s, 0.10)
    p75 = _percentile_sorted(s, 0.25)
    p50 = _percentile_sorted(s, 0.50)
    p25 = _percentile_sorted(s, 0.75)
    p10 = _percentile_sorted(s, 0.90)
    p01 = _percentile_sorted(s, 0.99)

    v_min, v_max = s[0], s[-1]
    span = v_max - v_min
    bin_w = span / bins if span > 0.0 else 1.0
    counts = [0] * bins
    for val in s:
        idx = int((val - v_min) / bin_w) if span > 0.0 else 0
        if idx >= bins:
            idx = bins - 1
        counts[idx] += 1

    histogram: List[Dict[str, float]] = []
    cum_below = 0
    for i, cnt in enumerate(counts):
        x0 = v_min + i * bin_w
        x1 = x0 + bin_w
        mid = 0.5 * (x0 + x1)
        freq_pct = (cnt / n) * 100.0
        exceed_pct = max(0.0, (1.0 - (cum_below + 0.5 * cnt) / n) * 100.0)
        cum_below += cnt
        histogram.append(
            {
                "x0": x0,
                "x1": x1,
                "mid": mid,
                "count": float(cnt),
                "freq_pct": freq_pct,
                "exceed_pct": exceed_pct,
            }
        )

    # Smooth 51-point exceedance S-curve (reverse CDF)
    exceedance_curve = [
        {"value": _percentile_sorted(s, i / 50.0), "exceed_pct": (1.0 - i / 50.0) * 100.0}
        for i in range(51)
    ]

    return {
        "mean": mean,
        "std": std,
        "min": v_min,
        "max": v_max,
        "p99": p99,
        "p90": p90,
        "p75": p75,
        "p50": p50,
        "p25": p25,
        "p10": p10,
        "p01": p01,
        "p10_p90_ratio": (p10 / p90) if p90 > 0.0 else 0.0,
        "histogram": histogram,
        "exceedance_curve": exceedance_curve,
        "sensitivity": sensitivity if sensitivity is not None else [],
    }


def _validate_mc_controls(iterations: int, bins: int) -> None:
    if iterations < 100 or iterations > 50000:
        raise ValueError(f"iterations must be between 100 and 50,000 (got {iterations})")
    if bins < 5 or bins > 60:
        raise ValueError(f"bins must be between 5 and 60 (got {bins})")


def _draw_mc_inputs(
    rng: _Mulberry32,
    specs: List[Tuple[Dict[str, float | str], float, float]],
    L: Optional[List[List[float]]],
) -> List[float]:
    if L is None:
        return [_sample_dist(rng, sp, lo, hi) for sp, lo, hi in specs]
    z = [_randn(rng) for _ in range(6)]
    out: List[float] = []
    for i in range(6):
        y_i = sum(L[i][k] * z[k] for k in range(i + 1))
        u_i = _norm_cdf(y_i)
        sp, lo, hi = specs[i]
        out.append(_sample_dist_from_u(u_i, sp, lo, hi))
    return out


def monte_carlo_oil_volumetrics(
    area_acres: Dict[str, float | str],
    net_pay_ft: Dict[str, float | str],
    porosity: Dict[str, float | str],
    sw: Dict[str, float | str],
    bo_rb_stb: Dict[str, float | str],
    recovery_factor: Dict[str, float | str],
    iterations: int = 5000,
    seed: int = 42,
    bins: int = 24,
    correlations: Optional[Dict[str, float]] = None,
) -> Dict[str, object]:
    """Run seeded Monte Carlo simulation for Oil STOIIP [MMSTB] and Recoverable EUR [MMSTB].

    Each parameter dict has ``{"dist": "triangular"|"uniform"|"normal"|"lognormal", "low", "mode", "high"}``.
    For ``lognormal``, ``low`` is P90 (> 0) and ``high`` is P10.
    Optional ``correlations`` dict supports ``phi_sw``, ``phi_h``, and ``a_h`` via Gaussian Copula.
    Porosity, Sw, and recovery_factor are fractions (0–1).
    """
    _validate_mc_controls(iterations, bins)
    c_phi_sw, c_phi_h, c_a_h, has_corr = _validate_correlations(correlations)
    L: Optional[List[List[float]]] = None
    if has_corr:
        R = [
            [1.0, c_a_h, 0.0, 0.0, 0.0, 0.0],
            [c_a_h, 1.0, c_phi_h, 0.0, 0.0, 0.0],
            [0.0, c_phi_h, 1.0, c_phi_sw, 0.0, 0.0],
            [0.0, 0.0, c_phi_sw, 1.0, 0.0, 0.0],
            [0.0, 0.0, 0.0, 0.0, 1.0, 0.0],
            [0.0, 0.0, 0.0, 0.0, 0.0, 1.0],
        ]
        L = _cholesky_6(R)

    specs = [
        (area_acres, 1e-6, 1e9),
        (net_pay_ft, 1e-6, 1e6),
        (porosity, 1e-4, 0.99),
        (sw, 0.0, 0.99),
        (bo_rb_stb, 0.5, 10.0),
        (recovery_factor, 0.0, 1.0),
    ]
    rng = _Mulberry32(seed)
    a_arr: List[float] = []
    h_arr: List[float] = []
    phi_arr: List[float] = []
    sw_arr: List[float] = []
    bo_arr: List[float] = []
    rf_arr: List[float] = []
    ooip_samples: List[float] = []
    eur_samples: List[float] = []

    for _ in range(iterations):
        a, h, phi, sw_v, bo, rf = _draw_mc_inputs(rng, specs, L)
        ooip = (VOLUMETRIC_OIL_FACTOR * a * h * phi * (1.0 - sw_v)) / (bo * 1e6)
        a_arr.append(a)
        h_arr.append(h)
        phi_arr.append(phi)
        sw_arr.append(sw_v)
        bo_arr.append(bo)
        rf_arr.append(rf)
        ooip_samples.append(ooip)
        eur_samples.append(ooip * rf)

    ip_series = [("Area", a_arr), ("Net Pay", h_arr), ("Porosity (φ)", phi_arr), ("Water Sat (Sw)", sw_arr), ("Oil FVF (Bo)", bo_arr)]
    rec_series = ip_series + [("Recovery Factor", rf_arr)]
    return {
        "iterations": iterations,
        "seed": seed,
        "correlations": {"phi_sw": c_phi_sw, "phi_h": c_phi_h, "a_h": c_a_h},
        "in_place": _summarize_samples(ooip_samples, bins=bins, sensitivity=_compute_spearman_sensitivity(ip_series, ooip_samples)),
        "recoverable": _summarize_samples(eur_samples, bins=bins, sensitivity=_compute_spearman_sensitivity(rec_series, eur_samples)),
    }


def monte_carlo_gas_volumetrics(
    area_acres: Dict[str, float | str],
    net_pay_ft: Dict[str, float | str],
    porosity: Dict[str, float | str],
    sw: Dict[str, float | str],
    bg_rcf_scf: Dict[str, float | str],
    recovery_factor: Dict[str, float | str],
    iterations: int = 5000,
    seed: int = 42,
    bins: int = 24,
    correlations: Optional[Dict[str, float]] = None,
) -> Dict[str, object]:
    """Run seeded Monte Carlo simulation for Gas OGIP [Bcf] and Recoverable EUR [Bcf].

    Each parameter dict has ``{"dist": "triangular"|"uniform"|"normal"|"lognormal", "low", "mode", "high"}``.
    For ``lognormal``, ``low`` is P90 (> 0) and ``high`` is P10.
    Optional ``correlations`` dict supports ``phi_sw``, ``phi_h``, and ``a_h`` via Gaussian Copula.
    Porosity, Sw, and recovery_factor are fractions (0–1). Bg is in rcf/scf.
    """
    _validate_mc_controls(iterations, bins)
    c_phi_sw, c_phi_h, c_a_h, has_corr = _validate_correlations(correlations)
    L: Optional[List[List[float]]] = None
    if has_corr:
        R = [
            [1.0, c_a_h, 0.0, 0.0, 0.0, 0.0],
            [c_a_h, 1.0, c_phi_h, 0.0, 0.0, 0.0],
            [0.0, c_phi_h, 1.0, c_phi_sw, 0.0, 0.0],
            [0.0, 0.0, c_phi_sw, 1.0, 0.0, 0.0],
            [0.0, 0.0, 0.0, 0.0, 1.0, 0.0],
            [0.0, 0.0, 0.0, 0.0, 0.0, 1.0],
        ]
        L = _cholesky_6(R)

    specs = [
        (area_acres, 1e-6, 1e9),
        (net_pay_ft, 1e-6, 1e6),
        (porosity, 1e-4, 0.99),
        (sw, 0.0, 0.99),
        (bg_rcf_scf, 1e-5, 1.0),
        (recovery_factor, 0.0, 1.0),
    ]
    rng = _Mulberry32(seed)
    a_arr: List[float] = []
    h_arr: List[float] = []
    phi_arr: List[float] = []
    sw_arr: List[float] = []
    bg_arr: List[float] = []
    rf_arr: List[float] = []
    ogip_samples: List[float] = []
    eur_samples: List[float] = []

    for _ in range(iterations):
        a, h, phi, sw_v, bg, rf = _draw_mc_inputs(rng, specs, L)
        ogip = (ACRE_TO_SQFT * a * h * phi * (1.0 - sw_v)) / (bg * 1e9)
        a_arr.append(a)
        h_arr.append(h)
        phi_arr.append(phi)
        sw_arr.append(sw_v)
        bg_arr.append(bg)
        rf_arr.append(rf)
        ogip_samples.append(ogip)
        eur_samples.append(ogip * rf)

    ip_series = [("Area", a_arr), ("Net Pay", h_arr), ("Porosity (φ)", phi_arr), ("Water Sat (Sw)", sw_arr), ("Gas FVF (Bg)", bg_arr)]
    rec_series = ip_series + [("Recovery Factor", rf_arr)]
    return {
        "iterations": iterations,
        "seed": seed,
        "correlations": {"phi_sw": c_phi_sw, "phi_h": c_phi_h, "a_h": c_a_h},
        "in_place": _summarize_samples(ogip_samples, bins=bins, sensitivity=_compute_spearman_sensitivity(ip_series, ogip_samples)),
        "recoverable": _summarize_samples(eur_samples, bins=bins, sensitivity=_compute_spearman_sensitivity(rec_series, eur_samples)),
    }
