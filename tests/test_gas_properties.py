import pytest

from petrocalc.reservoir.gas_properties import (
    calculate_gas_properties,
    dak_z_factor,
    sutton_pseudocritical,
    wichert_aziz_correction,
    z_factor_isotherm,
)


def test_sutton_and_wichert_aziz():
    p_pc, t_pc = sutton_pseudocritical(0.70)
    assert p_pc == pytest.approx(663.287, abs=0.05)
    assert t_pc == pytest.approx(377.59, abs=0.05)

    p_corr, t_corr = wichert_aziz_correction(p_pc, t_pc, y_co2=0.05, y_h2s=0.02)
    assert t_corr < t_pc
    assert p_corr < p_pc

    # Zero sour gas leaves properties unchanged
    assert wichert_aziz_correction(p_pc, t_pc, 0.0, 0.0) == (p_pc, t_pc)


def test_dak_z_factor_standing_katz_points():
    # Standing-Katz reference values cross-checked against DAK & Papay:
    # At Ppr=1.0, Tpr=1.5 -> Z ≈ 0.903
    # At Ppr=2.0, Tpr=1.5 -> Z ≈ 0.822
    # At Ppr=5.0, Tpr=1.5 -> Z ≈ 0.809
    # At Ppr=2.0, Tpr=2.0 -> Z ≈ 0.946
    # At Ppr=4.0, Tpr=2.0 -> Z ≈ 0.943
    # At very low pressure Ppr=0.05, Tpr=1.5 -> Z ≈ 0.995
    assert dak_z_factor(1.0, 1.5) == pytest.approx(0.903, abs=0.008)
    assert dak_z_factor(2.0, 1.5) == pytest.approx(0.822, abs=0.008)
    assert dak_z_factor(5.0, 1.5) == pytest.approx(0.809, abs=0.010)
    assert dak_z_factor(2.0, 2.0) == pytest.approx(0.946, abs=0.008)
    assert dak_z_factor(4.0, 2.0) == pytest.approx(0.943, abs=0.008)
    assert dak_z_factor(0.05, 1.5) == pytest.approx(0.995, abs=0.005)


def test_calculate_gas_properties_physical_checks():
    res = calculate_gas_properties(
        pressure_psia=3000.0,
        temperature_f=180.0,
        gas_gravity=0.70,
        y_co2=0.03,
        y_h2s=0.0,
    )
    assert 0.70 < res.z_factor < 1.05
    assert abs(res.z_factor - res.z_papay) < 0.05
    assert 0.003 < res.bg_rcf_scf < 0.008
    assert res.gas_density_lb_ft3 > 5.0
    assert res.cg_1_psi > 0.0
    assert res.warning is None


def test_z_factor_isotherm_sweep():
    curve = z_factor_isotherm(180.0, 0.70, p_max_psia=5000.0, points=15)
    assert len(curve) == 15
    assert curve[0]["pressure_psia"] == pytest.approx(50.0)
    assert curve[-1]["pressure_psia"] == pytest.approx(5000.0)
    assert all(0.5 < pt["z_factor"] < 1.4 for pt in curve)
