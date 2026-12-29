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


def test_monte_carlo_oil_and_gas_prms_ordering():
    from petrocalc.reservoir.volumetrics import (
        monte_carlo_gas_volumetrics,
        monte_carlo_oil_volumetrics,
    )

    mc_oil = monte_carlo_oil_volumetrics(
        area_acres={"dist": "triangular", "low": 500, "mode": 640, "high": 820},
        net_pay_ft={"dist": "triangular", "low": 25, "mode": 35, "high": 48},
        porosity={"dist": "normal", "low": 0.16, "mode": 0.21, "high": 0.26},
        sw={"dist": "uniform", "low": 0.18, "mode": 0.24, "high": 0.30},
        bo_rb_stb={"dist": "triangular", "low": 1.20, "mode": 1.28, "high": 1.38},
        recovery_factor={"dist": "triangular", "low": 0.25, "mode": 0.35, "high": 0.45},
        iterations=2000,
        seed=42,
    )
    rec = mc_oil["recoverable"]
    assert rec["p90"] < rec["p50"] < rec["p10"]
    assert rec["p10_p90_ratio"] > 1.0
    assert sum(b["count"] for b in rec["histogram"]) == 2000
    assert len(rec["exceedance_curve"]) == 51
    # Deterministic reproducibility for same seed
    mc_oil_2 = monte_carlo_oil_volumetrics(
        area_acres={"dist": "triangular", "low": 500, "mode": 640, "high": 820},
        net_pay_ft={"dist": "triangular", "low": 25, "mode": 35, "high": 48},
        porosity={"dist": "normal", "low": 0.16, "mode": 0.21, "high": 0.26},
        sw={"dist": "uniform", "low": 0.18, "mode": 0.24, "high": 0.30},
        bo_rb_stb={"dist": "triangular", "low": 1.20, "mode": 1.28, "high": 1.38},
        recovery_factor={"dist": "triangular", "low": 0.25, "mode": 0.35, "high": 0.45},
        iterations=2000,
        seed=42,
    )
    assert mc_oil_2["recoverable"]["p50"] == pytest.approx(rec["p50"])

    mc_gas = monte_carlo_gas_volumetrics(
        area_acres={"dist": "triangular", "low": 1200, "mode": 1600, "high": 2000},
        net_pay_ft={"dist": "triangular", "low": 35, "mode": 52, "high": 70},
        porosity={"dist": "triangular", "low": 0.14, "mode": 0.18, "high": 0.22},
        sw={"dist": "triangular", "low": 0.16, "mode": 0.22, "high": 0.30},
        bg_rcf_scf={"dist": "triangular", "low": 0.0040, "mode": 0.0045, "high": 0.0052},
        recovery_factor={"dist": "triangular", "low": 0.65, "mode": 0.78, "high": 0.88},
        iterations=1500,
        seed=7,
    )
    g_rec = mc_gas["recoverable"]
    assert g_rec["p90"] < g_rec["p50"] < g_rec["p10"]
    assert g_rec["p50"] < mc_gas["in_place"]["p50"]


def test_monte_carlo_lognormal_correlations_and_spearman():
    from petrocalc.reservoir.volumetrics import monte_carlo_oil_volumetrics

    mc = monte_carlo_oil_volumetrics(
        area_acres={"dist": "lognormal", "low": 450, "mode": 640, "high": 950},
        net_pay_ft={"dist": "triangular", "low": 25, "mode": 35, "high": 48},
        porosity={"dist": "normal", "low": 0.16, "mode": 0.21, "high": 0.26},
        sw={"dist": "triangular", "low": 0.18, "mode": 0.24, "high": 0.30},
        bo_rb_stb={"dist": "triangular", "low": 1.20, "mode": 1.28, "high": 1.38},
        recovery_factor={"dist": "triangular", "low": 0.25, "mode": 0.35, "high": 0.45},
        iterations=3000,
        seed=42,
        correlations={"phi_sw": -0.55, "phi_h": 0.35, "a_h": 0.25},
    )
    rec = mc["recoverable"]
    assert rec["p90"] < rec["p50"] < rec["p10"]
    # Right-skewed lognormal area pushes mean above median
    assert rec["mean"] > rec["p50"]
    sens_rec = {d["parameter"]: d for d in rec["sensitivity"]}
    assert len(sens_rec) == 6
    assert sum(d["variance_pct"] for d in rec["sensitivity"]) == pytest.approx(100.0, abs=1e-6)
    assert sens_rec["Area"]["rho"] > 0.0
    assert sens_rec["Water Sat (Sw)"]["rho"] < 0.0
    assert sens_rec["Oil FVF (Bo)"]["rho"] < 0.0
    # In-place sensitivity omits Recovery Factor
    assert len(mc["in_place"]["sensitivity"]) == 5

    # Invalid lognormal low <= 0
    with pytest.raises(ValueError):
        monte_carlo_oil_volumetrics(
            area_acres={"dist": "lognormal", "low": 0, "mode": 100, "high": 200},
            net_pay_ft={"dist": "triangular", "low": 20, "mode": 30, "high": 40},
            porosity={"dist": "triangular", "low": 0.15, "mode": 0.20, "high": 0.25},
            sw={"dist": "triangular", "low": 0.20, "mode": 0.25, "high": 0.30},
            bo_rb_stb={"dist": "triangular", "low": 1.2, "mode": 1.25, "high": 1.3},
            recovery_factor={"dist": "triangular", "low": 0.25, "mode": 0.35, "high": 0.45},
            iterations=200,
        )

    # Non-positive-definite correlation matrix raises ValueError
    with pytest.raises(ValueError):
        monte_carlo_oil_volumetrics(
            area_acres={"dist": "triangular", "low": 500, "mode": 640, "high": 820},
            net_pay_ft={"dist": "triangular", "low": 25, "mode": 35, "high": 48},
            porosity={"dist": "normal", "low": 0.16, "mode": 0.21, "high": 0.26},
            sw={"dist": "triangular", "low": 0.18, "mode": 0.24, "high": 0.30},
            bo_rb_stb={"dist": "triangular", "low": 1.20, "mode": 1.28, "high": 1.38},
            recovery_factor={"dist": "triangular", "low": 0.25, "mode": 0.35, "high": 0.45},
            iterations=200,
            correlations={"phi_sw": 0.90, "phi_h": 0.90, "a_h": 0.90},
        )

