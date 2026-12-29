import math

import pytest

from petrocalc.reservoir.near_wellbore import (
    hawkins_skin,
    near_wellbore_gas_flow,
    near_wellbore_oil_flow,
    neg_ei,
    radius_of_investigation_ft,
)


def test_hawkins_skin_formula():
    # Damage: k=50, ks=10, rs=4, rw=0.354 -> (5-1)*ln(4/0.354)
    s_dmg = hawkins_skin(50.0, 10.0, 4.0, 0.354)
    assert s_dmg == pytest.approx(4.0 * math.log(4.0 / 0.354), rel=1e-9)
    assert s_dmg > 0.0

    # Stimulation: k=10, ks=50, rs=10, rw=0.354 -> negative skin
    s_stim = hawkins_skin(10.0, 50.0, 10.0, 0.354)
    assert s_stim < 0.0

    assert hawkins_skin(50.0, 50.0, 5.0, 0.354) == pytest.approx(0.0)


def test_neg_ei_known_values():
    # E1(0.1) ≈ 1.82292, E1(1.0) ≈ 0.21938, E1(2.0) ≈ 0.04890
    assert neg_ei(0.1) == pytest.approx(1.82292, abs=1e-4)
    assert neg_ei(1.0) == pytest.approx(0.21938, abs=1e-4)
    assert neg_ei(2.0) == pytest.approx(0.04890, abs=1e-4)


def test_near_wellbore_oil_three_regimes_with_hawkins():
    tr = near_wellbore_oil_flow(
        45.0, 32.0, 3200.0, 2100.0, 1.4, 1.25, 1050.0, 0.354,
        k_skin_md=12.0, r_skin_ft=3.5, regime="transient", time_hr=48.0, porosity=0.20, ct_1_psi=1.5e-5,
    )
    pss = near_wellbore_oil_flow(
        45.0, 32.0, 3200.0, 2100.0, 1.4, 1.25, 1050.0, 0.354,
        k_skin_md=12.0, r_skin_ft=3.5, regime="pseudo_steady_state",
    )
    ss = near_wellbore_oil_flow(
        45.0, 32.0, 3200.0, 2100.0, 1.4, 1.25, 1050.0, 0.354,
        k_skin_md=12.0, r_skin_ft=3.5, regime="steady_state",
    )
    assert tr.skin == pytest.approx(pss.skin)
    assert tr.skin == pytest.approx(ss.skin)
    assert tr.r_inv_ft == pytest.approx(radius_of_investigation_ft(45.0, 48.0, 0.20, 1.4, 1.5e-5))
    assert any(pt["in_skin_zone"] > 0 for pt in tr.profile)
    assert tr.rate_stb_d > 0.0 and pss.rate_stb_d > ss.rate_stb_d


def test_near_wellbore_gas_transient_stimulated():
    res = near_wellbore_gas_flow(
        8.0, 48.0, 3600.0, 1850.0, 0.019, 0.89, 195.0, 1500.0, 0.354,
        k_skin_md=40.0, r_skin_ft=12.0, regime="transient", time_hr=120.0,
    )
    assert res.skin < 0.0
    assert res.flow_efficiency > 1.0
    assert res.rate_mscf_d > res.ideal_rate_mscf_d
    assert res.r_inv_ft is not None and res.r_inv_ft > 100.0
