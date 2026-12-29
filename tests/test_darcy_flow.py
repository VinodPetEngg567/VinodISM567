import math

import pytest

from petrocalc.reservoir.darcy_flow import radial_gas_flow, radial_oil_flow


def test_radial_oil_steady_and_pss():
    ss = radial_oil_flow(
        k_md=50.0,
        h_ft=30.0,
        pe_or_pavg_psia=3000.0,
        pwf_psia=2000.0,
        mu_cp=1.5,
        bo_rb_stb=1.2,
        re_ft=1000.0,
        rw_ft=0.354,
        skin=0.0,
        regime="steady_state",
    )
    expected_ss = (0.00708 * 50 * 30 * 1000) / (1.5 * 1.2 * math.log(1000 / 0.354))
    assert ss.rate_stb_d == pytest.approx(expected_ss, rel=1e-6)
    assert ss.productivity_index == pytest.approx(expected_ss / 1000.0, rel=1e-6)
    assert ss.skin_dp_psi == pytest.approx(0.0)
    assert ss.flow_efficiency == pytest.approx(1.0)

    # Pseudo-steady state has smaller denominator (-0.75) => higher rate for same ΔP
    pss = radial_oil_flow(
        k_md=50.0,
        h_ft=30.0,
        pe_or_pavg_psia=3000.0,
        pwf_psia=2000.0,
        mu_cp=1.5,
        bo_rb_stb=1.2,
        re_ft=1000.0,
        rw_ft=0.354,
        skin=2.0,
        regime="pseudo_steady_state",
    )
    assert pss.skin_dp_psi > 0.0
    assert pss.flow_efficiency < 1.0
    assert pss.effective_rw_ft < 0.354
    assert pss.profile[0]["pressure_psia"] == pytest.approx(2000.0)
    assert pss.profile[-1]["pressure_psia"] <= 3000.0


def test_radial_gas_flow():
    res = radial_gas_flow(
        k_md=10.0,
        h_ft=40.0,
        pe_or_pavg_psia=3200.0,
        pwf_psia=1800.0,
        mu_g_cp=0.018,
        z_avg=0.88,
        temperature_f=180.0,
        re_ft=1500.0,
        rw_ft=0.354,
        skin=-1.5,
        regime="pseudo_steady_state",
    )
    # Stimulated well (negative skin) should exceed ideal rate
    assert res.rate_mscf_d > res.ideal_rate_mscf_d
    assert res.flow_efficiency > 1.0
    assert res.effective_rw_ft > 0.354
    assert res.rate_mmscf_d == pytest.approx(res.rate_mscf_d / 1000.0)
