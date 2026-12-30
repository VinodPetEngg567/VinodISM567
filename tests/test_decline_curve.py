import math

import pytest

from petrocalc.reservoir.decline_curve import (
    arps_decline_analysis,
    duong_decline_analysis,
    fit_and_compare_dca,
    ple_decline_analysis,
)
from petrocalc.units import DAYS_PER_YEAR


def test_exponential_decline():
    # qi=1000 STB/d, Di=0.25/yr, b=0, q_econ=100 STB/d
    res = arps_decline_analysis(qi=1000.0, di_annual=0.25, b=0.0, q_econ=100.0, t_max_yr=10.0)
    assert res.regime == "Exponential"
    expected_tel = math.log(10.0) / 0.25
    expected_eur = ((1000.0 - 100.0) / 0.25) * DAYS_PER_YEAR
    assert res.time_to_econ_limit_yr == pytest.approx(expected_tel, rel=1e-6)
    assert res.eur == pytest.approx(expected_eur, rel=1e-6)
    assert res.effective_annual_decline == pytest.approx(1.0 - math.exp(-0.25))


def test_harmonic_decline():
    res = arps_decline_analysis(qi=1000.0, di_annual=0.30, b=1.0, q_econ=100.0, t_max_yr=20.0)
    assert res.regime == "Harmonic"
    expected_tel = (10.0 - 1.0) / 0.30
    expected_eur = (1000.0 / 0.30) * math.log(1.0 + 0.30 * expected_tel) * DAYS_PER_YEAR
    assert res.time_to_econ_limit_yr == pytest.approx(expected_tel, rel=1e-6)
    assert res.eur == pytest.approx(expected_eur, rel=1e-6)


def test_hyperbolic_and_modified_hyperbolic():
    hyp = arps_decline_analysis(qi=800.0, di_annual=0.60, b=0.8, q_econ=20.0, t_max_yr=25.0)
    mod = arps_decline_analysis(
        qi=800.0, di_annual=0.60, b=0.8, q_econ=20.0, t_max_yr=25.0, d_min_annual=0.08
    )
    assert hyp.regime == "Hyperbolic"
    assert mod.regime == "Modified Hyperbolic"
    assert mod.switch_time_yr is not None and mod.switch_time_yr > 0.0
    # Terminal exponential tail makes EUR lower than pure hyperbolic
    assert mod.eur < hyp.eur
    assert mod.time_to_econ_limit_yr < hyp.time_to_econ_limit_yr


def test_decline_warning_for_b_gt_1():
    res = arps_decline_analysis(qi=500.0, di_annual=0.40, b=1.2, q_econ=25.0, t_max_yr=15.0)
    assert res.warning is not None


def test_ple_reduces_to_exponential_when_n_is_1():
    # For n = 1, PLE q(t) = qi * exp(-(d_inf + d1) * tau) == Arps Exponential with Di_yr = 365 * (d_inf + d1)
    d1_day = 0.001
    d_inf_day = 0.0002
    di_yr = (d1_day + d_inf_day) * DAYS_PER_YEAR
    ple = ple_decline_analysis(qi=1000.0, d1_day=d1_day, n=1.0, d_inf_day=d_inf_day, q_econ=50.0, t_max_yr=10.0)
    exp_res = arps_decline_analysis(qi=1000.0, di_annual=di_yr, b=0.0, q_econ=50.0, t_max_yr=10.0)
    assert ple.regime == "Power Law Exponential (PLE)"
    assert ple.eur == pytest.approx(exp_res.eur, rel=1e-7)
    assert ple.forecast_cumulative == pytest.approx(exp_res.forecast_cumulative, rel=1e-7)
    assert ple.time_to_econ_limit_yr == pytest.approx(exp_res.time_to_econ_limit_yr, rel=1e-7)


def test_ple_tight_oil_behavior_and_validation():
    res = ple_decline_analysis(qi=1200.0, d1_day=0.035, n=0.35, d_inf_day=0.00015, q_econ=25.0, t_max_yr=20.0)
    assert res.points[0].rate == pytest.approx(1200.0)
    assert res.points[0].cumulative == 0.0
    assert res.points[-1].rate < res.points[0].rate
    assert res.eur is not None and res.eur > res.forecast_cumulative
    with pytest.raises(ValueError):
        ple_decline_analysis(qi=1200.0, d1_day=0.035, n=1.2)


def test_duong_analytical_cumulative_and_flush_peak():
    res = duong_decline_analysis(q1=1100.0, a_day=0.95, m=1.18, q_econ=25.0, t_max_yr=20.0)
    assert res.regime == "Duong (2011)"
    assert res.points[0].rate == pytest.approx(1100.0)
    assert res.points[0].cumulative == 0.0
    # Verify exact analytical bound: Np_max = (q1 / a) * (exp(a / (m - 1)) - 1)
    max_possible = (1100.0 / 0.95) * (math.exp(0.95 / (1.18 - 1.0)) - 1.0)
    assert res.eur is not None and 0.0 < res.eur < max_possible
    assert res.warning is None

    # When a > m, Duong exhibits a brief flush peak before declining
    flush = duong_decline_analysis(q1=900.0, a_day=1.40, m=1.18, q_econ=25.0, t_max_yr=15.0)
    assert flush.warning is not None and flush.switch_time_yr is not None and flush.switch_time_yr > 0.0
    with pytest.raises(ValueError):
        duong_decline_analysis(q1=900.0, a_day=1.0, m=0.95)


def test_fit_and_compare_dca_recovers_exponential_and_rampup_peak():
    # Include 2 ramp-up months before peak at month 2 (t = 2/12 yr)
    times = [0.0, 1.0 / 12.0] + [2.0 / 12.0 + k / 12.0 for k in range(24)]
    rates = [450.0, 780.0] + [1000.0 * math.exp(-0.35 * (k / 12.0)) for k in range(24)]
    fit = fit_and_compare_dca(times, rates, q_econ=25.0, t_max_yr=15.0, d_min_annual=0.0, fit_from_peak=True)
    assert fit["n_total"] == 26
    assert fit["n_fit"] == 24
    assert fit["peak_rate"] == pytest.approx(1000.0)
    assert fit["recommended_key"] == "arps_exp"  # Lowest AICc (fewer parameters at identical fit)
    exp_entry = next(m for m in fit["models"] if m["key"] == "arps_exp")
    assert exp_entry["params"]["qi"] == pytest.approx(1000.0, rel=1e-4)
    assert exp_entry["params"]["di_annual"] == pytest.approx(0.35, rel=1e-4)
    assert exp_entry["metrics"]["r2_rate"] > 0.9999
    assert exp_entry["remaining"] is not None and exp_entry["remaining"] > 0.0


def test_fit_and_compare_dca_duong_and_ple_histories():
    # 1. Duong synthetic history (monthly for 3 years)
    duong_src = duong_decline_analysis(q1=1400.0, a_day=1.08, m=1.15, q_econ=20.0, t_max_yr=3.0, steps=36)
    fit_d = fit_and_compare_dca(
        [p.t_yr for p in duong_src.points],
        [p.rate for p in duong_src.points],
        q_econ=20.0, t_max_yr=20.0, d_min_annual=0.07, fit_from_peak=False,
    )
    duong_entry = next(m for m in fit_d["models"] if m["key"] == "duong")
    assert duong_entry["metrics"]["r2_rate"] > 0.999
    assert duong_entry["params"]["a_day"] == pytest.approx(1.08, rel=0.03)
    assert duong_entry["params"]["m"] == pytest.approx(1.15, rel=0.02)

    # 2. PLE synthetic history (monthly for 3 years)
    ple_src = ple_decline_analysis(qi=1200.0, d1_day=0.04, n=0.35, d_inf_day=0.00015, q_econ=20.0, t_max_yr=3.0, steps=36)
    fit_p = fit_and_compare_dca(
        [p.t_yr for p in ple_src.points],
        [p.rate for p in ple_src.points],
        q_econ=20.0, t_max_yr=20.0, d_min_annual=0.07, fit_from_peak=False,
    )
    ple_entry = next(m for m in fit_p["models"] if m["key"] == "ple")
    assert ple_entry["metrics"]["r2_rate"] > 0.999
    assert ple_entry["eur"] == pytest.approx(ple_decline_analysis(1200.0, 0.04, 0.35, 0.00015, 20.0, 20.0).eur, rel=0.02)

    with pytest.raises(ValueError):
        fit_and_compare_dca([0.0, 0.5, 1.0], [100.0, 80.0, 60.0])


def test_fit_and_compare_dca_recovers_harmonic_model():
    # Pure Harmonic decline (b = 1, qi = 1000, Di = 0.55/yr) over 3 years
    times = [k / 12.0 for k in range(37)]
    rates = [1000.0 / (1.0 + 0.55 * t) for t in times]
    fit = fit_and_compare_dca(times, rates, q_econ=25.0, t_max_yr=20.0, d_min_annual=0.0, fit_from_peak=False)
    keys = {m["key"] for m in fit["models"]}
    assert keys == {"arps_exp", "arps_hyp", "arps_harm", "ple", "duong"}
    assert fit["recommended_key"] == "arps_harm"
    harm = next(m for m in fit["models"] if m["key"] == "arps_harm")
    assert harm["params"]["b"] == pytest.approx(1.0)
    assert harm["params"]["qi"] == pytest.approx(1000.0, rel=1e-4)
    assert harm["params"]["di_annual"] == pytest.approx(0.55, rel=1e-4)
    assert harm["metrics"]["r2_rate"] > 0.9999



