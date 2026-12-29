import pytest

from petrocalc.reservoir.volumetrics import (
    calculate_ogip,
    calculate_ooip,
    ooip_sensitivity,
)


def test_ooip_classic_textbook():
    # A=640 ac, h=30 ft, phi=0.20, Sw=0.25, Bo=1.25 rb/STB, RF=0.35
    # STOIIP = 7758 * 640 * 30 * 0.20 * 0.75 / 1.25 = 17,874,432 STB
    res = calculate_ooip(640, 30, 0.20, 0.25, 1.25, 0.35)
    assert res.ooip_stb == pytest.approx(17_874_432.0, rel=1e-6)
    assert res.recoverable_mmstb == pytest.approx(17.874432 * 0.35, rel=1e-6)
    assert res.hydrocarbon_saturation == pytest.approx(0.75)
    assert res.bulk_rock_volume_acft == pytest.approx(19_200.0)


def test_ooip_sensitivity_sorted():
    sens = ooip_sensitivity(640, 30, 0.20, 0.25, 1.25, 0.35, variation=0.15)
    assert len(sens) == 6
    swings = [s["swing_mmstb"] for s in sens]
    assert swings == sorted(swings, reverse=True)


def test_ogip_from_ptz_and_bg_match():
    res_ptz = calculate_ogip(
        area_acres=1280,
        net_pay_ft=40,
        porosity=0.16,
        sw=0.22,
        pressure_psia=3500,
        temperature_f=180,
        z_factor=0.89,
        recovery_factor=0.80,
    )
    res_bg = calculate_ogip(
        area_acres=1280,
        net_pay_ft=40,
        porosity=0.16,
        sw=0.22,
        bg_rcf_scf=res_ptz.bg_rcf_scf,
        recovery_factor=0.80,
    )
    assert res_ptz.ogip_bcf == pytest.approx(res_bg.ogip_bcf, rel=1e-9)
    assert res_ptz.recoverable_bcf == pytest.approx(res_ptz.ogip_bcf * 0.80, rel=1e-9)
    assert res_ptz.expansion_factor_scf_rcf == pytest.approx(1.0 / res_ptz.bg_rcf_scf)


def test_volumetrics_validation():
    with pytest.raises(ValueError):
        calculate_ooip(-10, 20, 0.2, 0.2, 1.2)
    with pytest.raises(ValueError):
        calculate_ooip(100, 20, 1.0, 0.2, 1.2)
    with pytest.raises(ValueError):
        calculate_ogip(100, 20, 0.2, 0.2)
