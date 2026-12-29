"""Arps Decline Curve Analysis (Exponential, Harmonic, Hyperbolic, Modified Hyperbolic).

Conventions:
- Rate ``qi`` and ``q_el`` in volume/day (e.g., STB/d or Mscf/d).
- Nominal initial decline ``di_annual`` in 1/year (fraction per year).
- Optional terminal exponential decline ``d_min_annual`` (1/year) enables
  modified hyperbolic switching when instantaneous decline ``D(t) <= d_min``.
- ``DAYS_PER_YEAR = 365.0`` converts rate-years to cumulative volume.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List

from petrocalc.units import DAYS_PER_YEAR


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
