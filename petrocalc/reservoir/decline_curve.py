"""Decline Curve Analysis: Arps (Exp/Hyp/Mod Hyp), Power Law Exponential (PLE), and Duong (2011).

Conventions:
- Rate ``qi`` (or Day-1 ``q1``) and ``q_econ`` in volume/day (e.g., STB/d or Mscf/d).
- Arps uses nominal initial decline ``di_annual`` (1/year) and optional terminal ``d_min_annual`` (1/year).
- PLE (Ilk et al., 2008) uses ``d1_day`` (1/day), time exponent ``n`` (0.05..1.0), and ``d_inf_day`` (1/day).
- Duong (2011) uses day-1 rate ``q1``, intercept constant ``a_day`` (1/day), and slope ``m > 1``.
- ``DAYS_PER_YEAR = 365.0`` converts rate-years and daily rates to cumulative volume.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List

from petrocalc.units import DAYS_PER_YEAR

# 8-point Gauss-Legendre nodes & weights on [-1, 1] for high-accuracy PLE integration
_GL8_NODES = (
    -0.9602898564975363,
    -0.7966664774136267,
    -0.5255324099163290,
    -0.1834346424956498,
    0.1834346424956498,
    0.5255324099163290,
    0.7966664774136267,
    0.9602898564975363,
)
_GL8_WEIGHTS = (
    0.1012285362903763,
    0.2223810344533745,
    0.3137066458778873,
    0.3626837833783620,
    0.3626837833783620,
    0.3137066458778873,
    0.2223810344533745,
    0.1012285362903763,
)


@dataclass(frozen=True)
class DeclinePoint:
    t_yr: float
    rate: float
    cumulative: float
    nominal_decline_annual: float


@dataclass(frozen=True)
class DeclineResult:
    regime: str
    effective_annual_decline: float
    switch_time_yr: float | None
    time_to_econ_limit_yr: float | None
    eur: float | None
    forecast_cumulative: float
    points: List[DeclinePoint]
    warning: str | None


def _base_arps_rate(qi: float, di: float, b: float, t: float) -> float:
    if b == 0.0:
        return qi * math.exp(-di * t)
    if abs(b - 1.0) < 1e-9:
        return qi / (1.0 + di * t)
    return qi / ((1.0 + b * di * t) ** (1.0 / b))


def _base_arps_cum_rate_yr(qi: float, di: float, b: float, t: float) -> float:
    """Return cumulative production in units of ``(rate unit) * year``."""
    q = _base_arps_rate(qi, di, b, t)
    if b == 0.0:
        return (qi - q) / di
    if abs(b - 1.0) < 1e-9:
        return (qi / di) * math.log(1.0 + di * t)
    return ((qi**b) / ((1.0 - b) * di)) * ((qi ** (1.0 - b)) - (q ** (1.0 - b)))


def _base_arps_time_to_rate(qi: float, di: float, b: float, q: float) -> float:
    if q >= qi:
        return 0.0
    if b == 0.0:
        return math.log(qi / q) / di
    if abs(b - 1.0) < 1e-9:
        return (qi / q - 1.0) / di
    return (((qi / q) ** b) - 1.0) / (b * di)


def _effective_decline(di: float, b: float) -> float:
    """Effective annual decline fraction over year 1."""
    if b == 0.0:
        return 1.0 - math.exp(-di)
    if abs(b - 1.0) < 1e-9:
        return 1.0 - 1.0 / (1.0 + di)
    return 1.0 - ((1.0 + b * di) ** (-1.0 / b))


def arps_decline_analysis(
    qi: float,
    di_annual: float,
    b: float = 0.5,
    q_econ: float = 20.0,
    t_max_yr: float = 20.0,
    d_min_annual: float = 0.0,
    steps: int = 40,
) -> DeclineResult:
    """Run Arps (or modified hyperbolic) decline curve forecast and EUR calculation."""
    if qi <= 0.0:
        raise ValueError(f"qi must be > 0 (got {qi})")
    if di_annual <= 0.0:
        raise ValueError(f"di_annual must be > 0 (got {di_annual})")
    if b < 0.0 or b > 2.0:
        raise ValueError(f"b-factor must be between 0 and 2 (got {b})")
    if q_econ <= 0.0 or q_econ >= qi:
        raise ValueError(f"q_econ must satisfy 0 < q_econ < qi (got {q_econ})")
    if t_max_yr <= 0.0:
        raise ValueError(f"t_max_yr must be > 0 (got {t_max_yr})")
    if d_min_annual < 0.0:
        raise ValueError(f"d_min_annual must be >= 0 (got {d_min_annual})")
    if steps < 2:
        raise ValueError(f"steps must be >= 2 (got {steps})")

    use_modified = b > 0.0 and d_min_annual > 0.0 and d_min_annual < di_annual
    t_switch: float | None = None
    q_switch: float | None = None
    cum_switch_ry: float | None = None

    if use_modified:
        # D(t) = di / (1 + b * di * t) = d_min  =>  t_sw = (di / d_min - 1) / (b * di)
        t_switch = (di_annual / d_min_annual - 1.0) / (b * di_annual)
        q_switch = _base_arps_rate(qi, di_annual, b, t_switch)
        cum_switch_ry = _base_arps_cum_rate_yr(qi, di_annual, b, t_switch)

    if b == 0.0:
        regime = "Exponential"
    elif use_modified:
        regime = "Modified Hyperbolic"
    elif abs(b - 1.0) < 1e-9:
        regime = "Harmonic"
    else:
        regime = "Hyperbolic"

    def eval_at_time(t: float) -> DeclinePoint:
        if use_modified and t_switch is not None and q_switch is not None and cum_switch_ry is not None and t >= t_switch:
            dt = t - t_switch
            q = q_switch * math.exp(-d_min_annual * dt)
            cum_ry = cum_switch_ry + (q_switch - q) / d_min_annual
            d_inst = d_min_annual
        else:
            q = _base_arps_rate(qi, di_annual, b, t)
            cum_ry = _base_arps_cum_rate_yr(qi, di_annual, b, t)
            d_inst = di_annual / (1.0 + b * di_annual * t) if b > 0.0 else di_annual
        return DeclinePoint(
            t_yr=t,
            rate=q,
            cumulative=cum_ry * DAYS_PER_YEAR,
            nominal_decline_annual=d_inst,
        )

    # Economic limit time & EUR
    if use_modified and t_switch is not None and q_switch is not None and cum_switch_ry is not None and q_econ < q_switch:
        t_el = t_switch + math.log(q_switch / q_econ) / d_min_annual
        eur = (cum_switch_ry + (q_switch - q_econ) / d_min_annual) * DAYS_PER_YEAR
    else:
        t_el = _base_arps_time_to_rate(qi, di_annual, b, q_econ)
        eur = _base_arps_cum_rate_yr(qi, di_annual, b, t_el) * DAYS_PER_YEAR

    dt_step = t_max_yr / steps
    points = [eval_at_time(i * dt_step) for i in range(steps + 1)]
    forecast_cum = points[-1].cumulative

    warning = None
    if b > 1.0 and not use_modified:
        warning = (
            "Hyperbolic exponent b > 1 represents transient/non-physical boundary flow "
            "with infinite ultimate reserves; consider setting a terminal exponential decline (Dmin)."
        )

    return DeclineResult(
        regime=regime,
        effective_annual_decline=_effective_decline(di_annual, b),
        switch_time_yr=t_switch,
        time_to_econ_limit_yr=t_el,
        eur=eur,
        forecast_cumulative=forecast_cum,
        points=points,
        warning=warning,
    )


def _ple_cum_segment(
    qi: float,
    d_hat: float,
    d_inf_day: float,
    n: float,
    tau_a: float,
    tau_b: float,
    panels: int = 4,
) -> float:
    """Integrate q(tau) dtau on [tau_a, tau_b] (days) via s = tau^(n/2) substitution."""
    if tau_b <= tau_a:
        return 0.0
    half_n = 0.5 * n
    inv_half_n = 2.0 / n
    s_a = tau_a ** half_n
    s_b = tau_b ** half_n
    ds = (s_b - s_a) / panels
    total = 0.0
    for p in range(panels):
        lo = s_a + p * ds
        hi = lo + ds
        mid = 0.5 * (lo + hi)
        half = 0.5 * (hi - lo)
        seg_sum = 0.0
        for node, weight in zip(_GL8_NODES, _GL8_WEIGHTS):
            s = mid + half * node
            tau = s ** inv_half_n
            exponent = d_inf_day * tau + d_hat * (s * s)
            q_val = qi * math.exp(-exponent) if exponent < 700.0 else 0.0
            jac = inv_half_n * (s ** (inv_half_n - 1.0))
            seg_sum += weight * q_val * jac
        total += half * seg_sum
    return total


def ple_decline_analysis(
    qi: float,
    d1_day: float,
    n: float = 0.35,
    d_inf_day: float = 0.00015,
    q_econ: float = 20.0,
    t_max_yr: float = 20.0,
    steps: int = 40,
) -> DeclineResult:
    """Run Power Law Exponential (Ilk et al., 2008) decline curve forecast and EUR."""
    if qi <= 0.0:
        raise ValueError(f"qi must be > 0 (got {qi})")
    if d1_day <= 0.0:
        raise ValueError(f"d1_day must be > 0 (got {d1_day})")
    if n < 0.05 or n > 1.0:
        raise ValueError(f"PLE time exponent n must be between 0.05 and 1.0 (got {n})")
    if d_inf_day < 0.0:
        raise ValueError(f"d_inf_day must be >= 0 (got {d_inf_day})")
    if q_econ <= 0.0 or q_econ >= qi:
        raise ValueError(f"q_econ must satisfy 0 < q_econ < qi (got {q_econ})")
    if t_max_yr <= 0.0:
        raise ValueError(f"t_max_yr must be > 0 (got {t_max_yr})")
    if steps < 2:
        raise ValueError(f"steps must be >= 2 (got {steps})")

    d_hat = d1_day / n

    def rate_at_tau(tau: float) -> float:
        exp_val = d_inf_day * tau + d_hat * (tau ** n)
        return qi * math.exp(-exp_val) if exp_val < 700.0 else 0.0

    dt_step = t_max_yr / steps
    points: List[DeclinePoint] = []
    cum = 0.0
    prev_tau = 0.0
    for i in range(steps + 1):
        t_yr = i * dt_step
        tau = t_yr * DAYS_PER_YEAR
        if i > 0:
            cum += _ple_cum_segment(qi, d_hat, d_inf_day, n, prev_tau, tau, panels=4)
        q = rate_at_tau(tau)
        d_inst_yr = DAYS_PER_YEAR * (d_inf_day + d1_day * (max(tau, 1.0) ** (n - 1.0)))
        points.append(DeclinePoint(t_yr=t_yr, rate=q, cumulative=cum, nominal_decline_annual=d_inst_yr))
        prev_tau = tau

    # Economic limit time via bracket + bisection
    t_lo = 0.0
    t_hi = max(1.0, t_max_yr)
    for _ in range(40):
        if rate_at_tau(t_hi * DAYS_PER_YEAR) <= q_econ:
            break
        t_hi *= 2.0
    for _ in range(64):
        mid = 0.5 * (t_lo + t_hi)
        if rate_at_tau(mid * DAYS_PER_YEAR) > q_econ:
            t_lo = mid
        else:
            t_hi = mid
    t_el = 0.5 * (t_lo + t_hi)
    eur = _ple_cum_segment(qi, d_hat, d_inf_day, n, 0.0, t_el * DAYS_PER_YEAR, panels=24)

    eff_decline = 1.0 - rate_at_tau(DAYS_PER_YEAR) / qi

    return DeclineResult(
        regime="Power Law Exponential (PLE)",
        effective_annual_decline=eff_decline,
        switch_time_yr=None,
        time_to_econ_limit_yr=t_el,
        eur=eur,
        forecast_cumulative=points[-1].cumulative,
        points=points,
        warning=None,
    )


def duong_decline_analysis(
    q1: float,
    a_day: float = 1.0,
    m: float = 1.18,
    q_econ: float = 20.0,
    t_max_yr: float = 20.0,
    steps: int = 40,
) -> DeclineResult:
    """Run Duong (2011) unconventional fracture-dominated decline curve forecast and EUR."""
    if q1 <= 0.0:
        raise ValueError(f"Day-1 rate q1 must be > 0 (got {q1})")
    if a_day <= 0.0:
        raise ValueError(f"Intercept constant a_day must be > 0 (got {a_day})")
    if m <= 1.0 or m > 2.5:
        raise ValueError(f"Slope exponent m must satisfy 1.0 < m <= 2.5 (got {m})")
    if q_econ <= 0.0 or q_econ >= q1:
        raise ValueError(f"q_econ must satisfy 0 < q_econ < q1 (got {q_econ})")
    if t_max_yr <= 0.0:
        raise ValueError(f"t_max_yr must be > 0 (got {t_max_yr})")
    if steps < 2:
        raise ValueError(f"steps must be >= 2 (got {steps})")

    def eval_at_yr(t_yr: float) -> tuple[float, float, float]:
        tau = 1.0 + t_yr * DAYS_PER_YEAR
        exp_arg = (a_day / (1.0 - m)) * ((tau ** (1.0 - m)) - 1.0)
        exp_factor = math.exp(min(exp_arg, 700.0))
        q = q1 * (tau ** (-m)) * exp_factor
        cum = (q1 / a_day) * (exp_factor - 1.0)
        d_inst_yr = DAYS_PER_YEAR * (m / tau - a_day * (tau ** (-m)))
        return q, cum, d_inst_yr

    dt_step = t_max_yr / steps
    points: List[DeclinePoint] = []
    for i in range(steps + 1):
        t_yr = i * dt_step
        q, cum, d_inst_yr = eval_at_yr(t_yr)
        points.append(DeclinePoint(t_yr=t_yr, rate=q, cumulative=cum, nominal_decline_annual=d_inst_yr))

    tau_peak = max(1.0, (a_day / m) ** (1.0 / (m - 1.0)))
    t_peak_yr = (tau_peak - 1.0) / DAYS_PER_YEAR

    t_lo = t_peak_yr
    t_hi = max(t_peak_yr + 1.0, t_max_yr)
    for _ in range(48):
        if eval_at_yr(t_hi)[0] <= q_econ:
            break
        t_hi *= 2.0
    for _ in range(64):
        mid = 0.5 * (t_lo + t_hi)
        if eval_at_yr(mid)[0] > q_econ:
            t_lo = mid
        else:
            t_hi = mid
    t_el = 0.5 * (t_lo + t_hi)
    eur = eval_at_yr(t_el)[1]

    q_yr1 = eval_at_yr(1.0)[0]
    eff_decline = 1.0 - q_yr1 / q1

    warning = None
    if a_day > m:
        warning = (
            f"With a ({a_day:.2f}/d) > m ({m:.2f}), Duong rate rises briefly to a flush peak at "
            f"{t_peak_yr * DAYS_PER_YEAR:.1f} days before declining."
        )

    return DeclineResult(
        regime="Duong (2011)",
        effective_annual_decline=eff_decline,
        switch_time_yr=t_peak_yr if a_day > m else None,
        time_to_econ_limit_yr=t_el,
        eur=eur,
        forecast_cumulative=points[-1].cumulative,
        points=points,
        warning=warning,
    )


def _ols_linear(xs: List[float], ys: List[float]) -> tuple[float, float]:
    """Return (slope, intercept) for y = intercept + slope * x."""
    n = len(xs)
    mx = sum(xs) / n
    my = sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    if sxx < 1e-18:
        return 0.0, my
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    slope = sxy / sxx
    return slope, my - slope * mx


def _solve_3x3(mat: List[List[float]], rhs: List[float]) -> List[float] | None:
    """Solve 3x3 linear system via Gaussian elimination with partial pivoting."""
    a = [[mat[r][c] for c in range(3)] + [rhs[r]] for r in range(3)]
    for col in range(3):
        piv = max(range(col, 3), key=lambda r: abs(a[r][col]))
        if abs(a[piv][col]) < 1e-15:
            return None
        if piv != col:
            a[col], a[piv] = a[piv], a[col]
        inv = 1.0 / a[col][col]
        for j in range(col, 4):
            a[col][j] *= inv
        for r in range(3):
            if r != col and abs(a[r][col]) > 0.0:
                fac = a[r][col]
                for j in range(col, 4):
                    a[r][j] -= fac * a[col][j]
    return [a[0][3], a[1][3], a[2][3]]


def _nelder_mead_2d(
    fn,
    x0: tuple[float, float],
    step: tuple[float, float],
    bounds: tuple[tuple[float, float], tuple[float, float]],
    max_iter: int = 80,
) -> tuple[float, float]:
    """Deterministic bounded 2D Nelder-Mead minimization."""
    lo0, hi0 = bounds[0]
    lo1, hi1 = bounds[1]

    def clamp(p: tuple[float, float]) -> tuple[float, float]:
        return (min(hi0, max(lo0, p[0])), min(hi1, max(lo1, p[1])))

    def score(p: tuple[float, float]) -> float:
        if p[0] < lo0 or p[0] > hi0 or p[1] < lo1 or p[1] > hi1:
            return 1e30
        return fn(p[0], p[1])

    p0 = clamp(x0)
    p1 = clamp((p0[0] + step[0] if p0[0] + step[0] <= hi0 else p0[0] - step[0], p0[1]))
    p2 = clamp((p0[0], p0[1] + step[1] if p0[1] + step[1] <= hi1 else p0[1] - step[1]))
    simplex = [(score(p0), p0), (score(p1), p1), (score(p2), p2)]

    for _ in range(max_iter):
        simplex.sort(key=lambda item: item[0])
        if abs(simplex[2][0] - simplex[0][0]) < 1e-12:
            break
        b_pt = simplex[0][1]
        g_pt = simplex[1][1]
        w_pt = simplex[2][1]
        c_pt = (0.5 * (b_pt[0] + g_pt[0]), 0.5 * (b_pt[1] + g_pt[1]))

        r_pt = (2.0 * c_pt[0] - w_pt[0], 2.0 * c_pt[1] - w_pt[1])
        fr = score(r_pt)
        if simplex[0][0] <= fr < simplex[1][0]:
            simplex[2] = (fr, r_pt)
        elif fr < simplex[0][0]:
            e_pt = (2.0 * r_pt[0] - c_pt[0], 2.0 * r_pt[1] - c_pt[1])
            fe = score(e_pt)
            simplex[2] = (fe, e_pt) if fe < fr else (fr, r_pt)
        else:
            if fr < simplex[2][0]:
                k_pt = (0.5 * (c_pt[0] + r_pt[0]), 0.5 * (c_pt[1] + r_pt[1]))
                fk = score(k_pt)
                if fk <= fr:
                    simplex[2] = (fk, k_pt)
                    continue
            else:
                k_pt = (0.5 * (c_pt[0] + w_pt[0]), 0.5 * (c_pt[1] + w_pt[1]))
                fk = score(k_pt)
                if fk < simplex[2][0]:
                    simplex[2] = (fk, k_pt)
                    continue
            p1s = (0.5 * (b_pt[0] + g_pt[0]), 0.5 * (b_pt[1] + g_pt[1]))
            p2s = (0.5 * (b_pt[0] + w_pt[0]), 0.5 * (b_pt[1] + w_pt[1]))
            simplex[1] = (score(p1s), p1s)
            simplex[2] = (score(p2s), p2s)

    simplex.sort(key=lambda item: item[0])
    return simplex[0][1]


def _fit_metrics(q_obs: List[float], q_pred: List[float], num_params: int) -> dict:
    n = len(q_obs)
    ln_obs = [math.log(q) for q in q_obs]
    ln_pred = [math.log(max(q, 1e-12)) for q in q_pred]
    sse_log = sum((a - b) ** 2 for a, b in zip(ln_obs, ln_pred))
    sse_rate = sum((a - b) ** 2 for a, b in zip(q_obs, q_pred))
    mean_q = sum(q_obs) / n
    mean_ln = sum(ln_obs) / n
    sst_rate = max(1e-12, sum((q - mean_q) ** 2 for q in q_obs))
    sst_log = max(1e-12, sum((lq - mean_ln) ** 2 for lq in ln_obs))
    rmse_rate = math.sqrt(sse_rate / n)
    rmse_log = math.sqrt(sse_log / n)
    mape_pct = 100.0 * sum(abs(a - b) / a for a, b in zip(q_obs, q_pred)) / n
    r2_rate = 1.0 - sse_rate / sst_rate
    r2_log = 1.0 - sse_log / sst_log
    k = num_params + 1
    aicc = n * math.log(max(sse_log / n, 1e-18)) + 2.0 * k + (2.0 * k * (k + 1)) / max(1, n - k - 1)
    return {
        "sse_log": sse_log,
        "rmse_log": rmse_log,
        "rmse_rate": rmse_rate,
        "mape_pct": mape_pct,
        "r2_rate": r2_rate,
        "r2_log": r2_log,
        "aicc": aicc,
    }


def fit_and_compare_dca(
    times_yr: List[float],
    rates: List[float],
    q_econ: float = 20.0,
    t_max_yr: float = 20.0,
    d_min_annual: float = 0.07,
    fit_from_peak: bool = True,
) -> dict:
    """Fit Arps Exp, Arps Hyp/ModHyp, PLE (Ilk), and Duong (2011) to rate history and rank by AICc."""
    if len(times_yr) != len(rates):
        raise ValueError("Time and rate arrays must have identical length.")
    paired = sorted(
        [(float(t), float(q)) for t, q in zip(times_yr, rates) if float(t) >= 0.0 and float(q) > 0.0],
        key=lambda item: item[0],
    )
    if len(paired) < 4:
        raise ValueError("At least 4 positive-rate history points are required for decline fitting.")
    if q_econ <= 0.0:
        raise ValueError("Economic limit q_econ must be > 0.")
    if t_max_yr <= 0.0:
        raise ValueError("Forecast horizon t_max_yr must be > 0.")

    def trapz_cum(pts: List[tuple[float, float]]) -> float:
        total = 0.0
        for i in range(1, len(pts)):
            dt_d = (pts[i][0] - pts[i - 1][0]) * DAYS_PER_YEAR
            if dt_d > 0.0:
                total += 0.5 * (pts[i][1] + pts[i - 1][1]) * dt_d
        return total

    total_hist_cum = trapz_cum(paired)
    peak_idx = max(range(len(paired)), key=lambda i: paired[i][1])
    start_idx = peak_idx if (fit_from_peak and len(paired) - peak_idx >= 4) else 0
    pre_peak_cum = trapz_cum(paired[: start_idx + 1]) if start_idx > 0 else 0.0
    fit_pts = paired[start_idx:]
    t_start_yr = fit_pts[0][0]
    fit_hist_cum = total_hist_cum - pre_peak_cum

    t_fit = [t - t_start_yr for t, _ in fit_pts]
    q_fit = [q for _, q in fit_pts]
    ln_q = [math.log(q) for q in q_fit]
    t_end_fit = t_fit[-1]
    horizon_rel = max(t_max_yr - t_start_yr, t_end_fit + 1.0, 1.0)

    candidates = []

    # 1. Arps Exponential (p = 2: qi, di_annual)
    slope_exp, int_exp = _ols_linear(t_fit, ln_q)
    di_exp = max(1e-4, -slope_exp)
    qi_exp = math.exp(sum(lq + di_exp * t for t, lq in zip(t_fit, ln_q)) / len(t_fit))
    q_pred_exp = [qi_exp * math.exp(-di_exp * t) for t in t_fit]
    m_exp = _fit_metrics(q_fit, q_pred_exp, num_params=2)
    fc_exp = (
        arps_decline_analysis(qi_exp, di_exp, b=0.0, q_econ=q_econ, t_max_yr=horizon_rel, steps=48)
        if q_econ < qi_exp
        else None
    )
    candidates.append({
        "key": "arps_exp",
        "model": "arps",
        "label": "Arps Exponential (b=0)",
        "params": {"qi": qi_exp, "di_annual": di_exp, "b": 0.0, "d_min_annual": 0.0},
        "metrics": m_exp,
        "eur": (pre_peak_cum + fc_exp.eur) if (fc_exp and fc_exp.eur is not None) else None,
        "remaining": max(0.0, pre_peak_cum + fc_exp.eur - total_hist_cum) if (fc_exp and fc_exp.eur is not None) else None,
        "time_to_econ_limit_yr": (t_start_yr + fc_exp.time_to_econ_limit_yr) if (fc_exp and fc_exp.time_to_econ_limit_yr is not None) else None,
        "points_rel": fc_exp.points if fc_exp else [],
    })

    # 2. Arps Hyperbolic / Mod Hyp (p = 3: qi, di_annual, b in (0, 1.85))
    def hyp_obj(di_val: float, b_val: float) -> tuple[float, float]:
        if di_val <= 1e-4 or b_val < 0.02 or b_val > 1.85:
            return 1e30, qi_exp
        inv_b = 1.0 / b_val
        shifts = [inv_b * math.log(1.0 + b_val * di_val * t) for t in t_fit]
        ln_qi = sum(lq + sh for lq, sh in zip(ln_q, shifts)) / len(t_fit)
        sse = sum((lq - (ln_qi - sh)) ** 2 for lq, sh in zip(ln_q, shifts))
        return sse, math.exp(ln_qi)

    best_hyp_sse = 1e30
    best_di_h, best_b_h = max(0.05, di_exp), 0.65
    for bi in range(18):
        b_try = 0.05 + bi * 0.10
        for dj in range(16):
            di_try = max(0.01, di_exp * (0.35 * (1.22 ** dj)))
            sse, _ = hyp_obj(di_try, b_try)
            if sse < best_hyp_sse:
                best_hyp_sse = sse
                best_di_h, best_b_h = di_try, b_try

    di_hyp, b_hyp = _nelder_mead_2d(
        lambda x, y: hyp_obj(x, y)[0],
        (best_di_h, best_b_h),
        (max(0.02, 0.25 * best_di_h), 0.12),
        ((1e-3, max(15.0, di_exp * 8.0)), (0.02, 1.85)),
        max_iter=80,
    )
    _, qi_hyp = hyp_obj(di_hyp, b_hyp)
    q_pred_hyp = [_base_arps_rate(qi_hyp, di_hyp, b_hyp, t) for t in t_fit]
    m_hyp = _fit_metrics(q_fit, q_pred_hyp, num_params=3)
    eff_dmin = d_min_annual if (0.0 < d_min_annual < di_hyp) else 0.0
    fc_hyp = (
        arps_decline_analysis(qi_hyp, di_hyp, b=b_hyp, q_econ=q_econ, t_max_yr=horizon_rel, d_min_annual=eff_dmin, steps=48)
        if q_econ < qi_hyp
        else None
    )
    candidates.append({
        "key": "arps_hyp",
        "model": "arps",
        "label": "Arps Mod. Hyperbolic" if eff_dmin > 0 else "Arps Hyperbolic",
        "params": {"qi": qi_hyp, "di_annual": di_hyp, "b": b_hyp, "d_min_annual": eff_dmin},
        "metrics": m_hyp,
        "eur": (pre_peak_cum + fc_hyp.eur) if (fc_hyp and fc_hyp.eur is not None) else None,
        "remaining": max(0.0, pre_peak_cum + fc_hyp.eur - total_hist_cum) if (fc_hyp and fc_hyp.eur is not None) else None,
        "time_to_econ_limit_yr": (t_start_yr + fc_hyp.time_to_econ_limit_yr) if (fc_hyp and fc_hyp.time_to_econ_limit_yr is not None) else None,
        "points_rel": fc_hyp.points if fc_hyp else [],
    })

    # 3. Arps Harmonic (b = 1.0 fixed, p = 2: qi, di_annual)
    def harm_obj(di_val: float) -> tuple[float, float]:
        if di_val <= 1e-4:
            return 1e30, qi_exp
        shifts = [math.log(1.0 + di_val * t) for t in t_fit]
        ln_qi = sum(lq + sh for lq, sh in zip(ln_q, shifts)) / len(t_fit)
        sse = sum((lq - (ln_qi - sh)) ** 2 for lq, sh in zip(ln_q, shifts))
        return sse, math.exp(ln_qi)

    di_harm_lo = max(1e-3, di_exp * 0.1)
    di_harm_hi = max(20.0, di_exp * 10.0)
    harm_ratio = (di_harm_hi / di_harm_lo) ** (1.0 / 39.0)
    best_harm_k = 0
    best_harm_sse = 1e30
    for k_h in range(40):
        di_try = di_harm_lo * (harm_ratio ** k_h)
        sse_h, _ = harm_obj(di_try)
        if sse_h < best_harm_sse:
            best_harm_sse = sse_h
            best_harm_k = k_h

    h_lo = di_harm_lo if best_harm_k == 0 else di_harm_lo * (harm_ratio ** (best_harm_k - 1))
    h_hi = di_harm_hi if best_harm_k == 39 else di_harm_lo * (harm_ratio ** (best_harm_k + 1))
    phi_h = 0.5 * (math.sqrt(5.0) - 1.0)
    for _ in range(45):
        m1 = h_hi - phi_h * (h_hi - h_lo)
        m2 = h_lo + phi_h * (h_hi - h_lo)
        if harm_obj(m1)[0] < harm_obj(m2)[0]:
            h_hi = m2
        else:
            h_lo = m1
    di_harm = 0.5 * (h_lo + h_hi)
    _, qi_harm = harm_obj(di_harm)
    q_pred_harm = [_base_arps_rate(qi_harm, di_harm, 1.0, t) for t in t_fit]
    m_harm = _fit_metrics(q_fit, q_pred_harm, num_params=2)
    fc_harm = (
        arps_decline_analysis(qi_harm, di_harm, b=1.0, q_econ=q_econ, t_max_yr=horizon_rel, d_min_annual=0.0, steps=48)
        if q_econ < qi_harm
        else None
    )
    candidates.append({
        "key": "arps_harm",
        "model": "arps",
        "label": "Arps Harmonic (b=1)",
        "params": {"qi": qi_harm, "di_annual": di_harm, "b": 1.0, "d_min_annual": 0.0},
        "metrics": m_harm,
        "eur": (pre_peak_cum + fc_harm.eur) if (fc_harm and fc_harm.eur is not None) else None,
        "remaining": max(0.0, pre_peak_cum + fc_harm.eur - total_hist_cum) if (fc_harm and fc_harm.eur is not None) else None,
        "time_to_econ_limit_yr": (t_start_yr + fc_harm.time_to_econ_limit_yr) if (fc_harm and fc_harm.time_to_econ_limit_yr is not None) else None,
        "points_rel": fc_harm.points if fc_harm else [],
    })

    # 4. Power Law Exponential (PLE, p = 4: qi, d1_day, n, d_inf_day)
    taus = [t * DAYS_PER_YEAR for t in t_fit]

    def solve_ple_for_n(n_val: float) -> tuple[float, float, float, float, float]:
        x1s = [-tau for tau in taus]
        x2s = [-(tau ** n_val) for tau in taus]
        nf = len(taus)
        s1 = sum(x1s)
        s2 = sum(x2s)
        s11 = sum(x * x for x in x1s)
        s22 = sum(x * x for x in x2s)
        s12 = sum(a * b for a, b in zip(x1s, x2s))
        sy = sum(ln_q)
        s1y = sum(a * y for a, y in zip(x1s, ln_q))
        s2y = sum(a * y for a, y in zip(x2s, ln_q))
        sol = _solve_3x3([[float(nf), s1, s2], [s1, s11, s12], [s2, s12, s22]], [sy, s1y, s2y])
        if sol is not None and sol[1] >= 0.0 and sol[2] > 1e-6:
            c0, d_inf, d_hat = sol
        else:
            # Constrained fallback: try D_inf = 0 with OLS on x2
            slope2, int2 = _ols_linear(x2s, ln_q)
            if slope2 > 1e-6:
                d_inf, d_hat = 0.0, slope2
                c0 = int2
            else:
                d_hat = 1e-5
                d_inf = max(0.0, -_ols_linear(taus, [lq + d_hat * (tau ** n_val) for lq, tau in zip(ln_q, taus)])[0])
                c0 = sum(lq + d_inf * tau + d_hat * (tau ** n_val) for lq, tau in zip(ln_q, taus)) / nf
        qi_val = math.exp(c0)
        d1_val = n_val * d_hat
        sse = sum((lq - (c0 - d_inf * tau - d_hat * (tau ** n_val))) ** 2 for lq, tau in zip(ln_q, taus))
        return sse, qi_val, d1_val, n_val, d_inf

    best_ple = None
    best_n_idx = 0
    ple_grid = [0.12 + 0.025 * i for i in range(34)]  # 0.12 .. 0.945
    for idx, n_try in enumerate(ple_grid):
        cand = solve_ple_for_n(n_try)
        if best_ple is None or cand[0] < best_ple[0]:
            best_ple = cand
            best_n_idx = idx
    n_lo = ple_grid[max(0, best_n_idx - 1)]
    n_hi = ple_grid[min(len(ple_grid) - 1, best_n_idx + 1)]
    phi_g = (math.sqrt(5.0) - 1.0) / 2.0
    for _ in range(24):
        m1 = n_hi - phi_g * (n_hi - n_lo)
        m2 = n_lo + phi_g * (n_hi - n_lo)
        c1 = solve_ple_for_n(m1)
        c2 = solve_ple_for_n(m2)
        if c1[0] < c2[0]:
            n_hi = m2
            if c1[0] < best_ple[0]:
                best_ple = c1
        else:
            n_lo = m1
            if c2[0] < best_ple[0]:
                best_ple = c2

    _, qi_ple, d1_ple, n_ple, dinf_ple = best_ple
    d_hat_ple = d1_ple / n_ple
    q_pred_ple = [qi_ple * math.exp(-dinf_ple * tau - d_hat_ple * (tau ** n_ple)) for tau in taus]
    m_ple = _fit_metrics(q_fit, q_pred_ple, num_params=4)
    fc_ple = (
        ple_decline_analysis(qi_ple, d1_ple, n=n_ple, d_inf_day=dinf_ple, q_econ=q_econ, t_max_yr=horizon_rel, steps=48)
        if q_econ < qi_ple
        else None
    )
    candidates.append({
        "key": "ple",
        "model": "ple",
        "label": "PLE (Ilk et al.)",
        "params": {"qi": qi_ple, "d1_day": d1_ple, "n": n_ple, "d_inf_day": dinf_ple},
        "metrics": m_ple,
        "eur": (pre_peak_cum + fc_ple.eur) if (fc_ple and fc_ple.eur is not None) else None,
        "remaining": max(0.0, pre_peak_cum + fc_ple.eur - total_hist_cum) if (fc_ple and fc_ple.eur is not None) else None,
        "time_to_econ_limit_yr": (t_start_yr + fc_ple.time_to_econ_limit_yr) if (fc_ple and fc_ple.time_to_econ_limit_yr is not None) else None,
        "points_rel": fc_ple.points if fc_ple else [],
    })

    # 4. Duong (2011) (p = 3: q1, a_day, m)
    taus_duong = [1.0 + tau for tau in taus]
    ln_taus_duong = [math.log(tau) for tau in taus_duong]

    def duong_obj(a_val: float, m_val: float) -> tuple[float, float]:
        if a_val <= 1e-3 or m_val <= 1.005 or m_val > 2.4:
            return 1e30, q_fit[0]
        ln_tf = [
            -m_val * lt + (a_val / (1.0 - m_val)) * ((tau ** (1.0 - m_val)) - 1.0)
            for tau, lt in zip(taus_duong, ln_taus_duong)
        ]
        ln_q1 = sum(lq - tf for lq, tf in zip(ln_q, ln_tf)) / len(t_fit)
        sse = sum((lq - (ln_q1 + tf)) ** 2 for lq, tf in zip(ln_q, ln_tf))
        return sse, math.exp(ln_q1)

    best_d_sse = 1e30
    best_a_d, best_m_d = 1.0, 1.15
    # Classic Duong log-log initial estimate using historical cum + q/Np
    np_run = []
    run_c = q_fit[0]
    for i in range(len(fit_pts)):
        if i > 0:
            dt_d = max(0.0, taus_duong[i] - taus_duong[i - 1])
            run_c += 0.5 * (q_fit[i] + q_fit[i - 1]) * dt_d
        np_run.append(run_c)
    if len(np_run) >= 3:
        sl_d, int_d = _ols_linear(ln_taus_duong[1:], [math.log(q_fit[i] / np_run[i]) for i in range(1, len(np_run))])
        a_init = min(2.2, max(0.15, math.exp(int_d)))
        m_init = min(1.85, max(1.03, -sl_d))
        s0, _ = duong_obj(a_init, m_init)
        if s0 < best_d_sse:
            best_d_sse, best_a_d, best_m_d = s0, a_init, m_init

    for a_try in (0.2, 0.45, 0.75, 1.05, 1.40, 1.85):
        for m_try in (1.04, 1.10, 1.16, 1.24, 1.36, 1.55):
            sse, _ = duong_obj(a_try, m_try)
            if sse < best_d_sse:
                best_d_sse = sse
                best_a_d, best_m_d = a_try, m_try

    a_duong, m_duong = _nelder_mead_2d(
        lambda x, y: duong_obj(x, y)[0],
        (best_a_d, best_m_d),
        (0.15, 0.05),
        ((0.02, 3.0), (1.01, 2.4)),
        max_iter=90,
    )
    _, q1_duong = duong_obj(a_duong, m_duong)
    q_pred_duong = [
        q1_duong * (tau ** (-m_duong)) * math.exp((a_duong / (1.0 - m_duong)) * ((tau ** (1.0 - m_duong)) - 1.0))
        for tau in taus_duong
    ]
    m_duong_metrics = _fit_metrics(q_fit, q_pred_duong, num_params=3)
    fc_duong = (
        duong_decline_analysis(q1_duong, a_day=a_duong, m=m_duong, q_econ=q_econ, t_max_yr=horizon_rel, steps=48)
        if q_econ < q1_duong
        else None
    )
    candidates.append({
        "key": "duong",
        "model": "duong",
        "label": "Duong (2011)",
        "params": {"q1": q1_duong, "a_day": a_duong, "m": m_duong},
        "metrics": m_duong_metrics,
        "eur": (pre_peak_cum + fc_duong.eur) if (fc_duong and fc_duong.eur is not None) else None,
        "remaining": max(0.0, pre_peak_cum + fc_duong.eur - total_hist_cum) if (fc_duong and fc_duong.eur is not None) else None,
        "time_to_econ_limit_yr": (t_start_yr + fc_duong.time_to_econ_limit_yr) if (fc_duong and fc_duong.time_to_econ_limit_yr is not None) else None,
        "points_rel": fc_duong.points if fc_duong else [],
    })

    candidates.sort(key=lambda c: (c["metrics"]["aicc"], c["metrics"]["rmse_log"]))
    for idx, c in enumerate(candidates):
        c["recommended"] = (idx == 0)

    return {
        "n_total": len(paired),
        "n_fit": len(fit_pts),
        "t_start_yr": t_start_yr,
        "t_end_yr": paired[-1][0],
        "peak_rate": paired[peak_idx][1],
        "peak_time_yr": paired[peak_idx][0],
        "hist_cum_total": total_hist_cum,
        "pre_peak_cum": pre_peak_cum,
        "fit_hist_cum": fit_hist_cum,
        "recommended_key": candidates[0]["key"],
        "models": candidates,
    }


