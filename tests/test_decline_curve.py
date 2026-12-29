import math

import pytest

from petrocalc.reservoir.decline_curve import arps_decline_analysis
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
