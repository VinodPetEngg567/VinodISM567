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

