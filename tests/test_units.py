import pytest

from petrocalc import units


def test_roundtrip_conversions():
    assert units.m_to_ft(units.ft_to_m(1000.0)) == pytest.approx(1000.0)
    assert units.ha_to_acre(units.acre_to_ha(640.0)) == pytest.approx(640.0)
    assert units.bar_to_psi(units.psi_to_bar(3000.0)) == pytest.approx(3000.0)
    assert units.c_to_f(units.f_to_c(212.0)) == pytest.approx(212.0)
    assert units.f_to_c(32.0) == pytest.approx(0.0)
    assert units.sm3_to_stb(units.stb_to_sm3(1000.0)) == pytest.approx(1000.0)
    assert units.sm3_to_scf(units.scf_to_sm3(1000.0)) == pytest.approx(1000.0)
    assert units.kgm3_to_lbft3(units.lbft3_to_kgm3(62.4)) == pytest.approx(62.4)
    assert units.inv_bar_to_inv_psi(units.inv_psi_to_inv_bar(1e-4)) == pytest.approx(1e-4)
    assert units.pi_si_to_field(units.pi_field_to_si(2.5)) == pytest.approx(2.5)
    assert units.gor_si_to_field(units.gor_field_to_si(1000.0)) == pytest.approx(1000.0)
