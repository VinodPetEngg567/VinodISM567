import pytest

from petrocalc.production import (
    IPR_OIL_MODELS,
    VLP_MODELS,
    calculate_choke,
    calculate_gas_ipr_fetkovich,
    calculate_oil_ipr,
    calculate_production_and_tubing,
    size_two_phase_separator,
)


@pytest.mark.parametrize("ipr_key", list(IPR_OIL_MODELS.keys()))
def test_all_five_oil_ipr_models(ipr_key):
    res = calculate_oil_ipr(
        p_res_psia=3200.0, pwf_target_psia=1600.0, test_rate_stb_d=600.0,
        test_pwf_psia=2400.0, p_bubble_psia=2600.0, ipr_model=ipr_key,
        flow_efficiency=0.85, n_exp=0.85,
        whp_psia=300.0, tvd_ft=6500.0, vlp_model="beggs_brill", compare_vlps=True,
    )
    assert res.aof_rate > 600.0
    assert res.operating_rate > 0.0
    assert res.vlp_comparison is not None and len(res.vlp_comparison) == 4


@pytest.mark.parametrize("vlp_key", list(VLP_MODELS.keys()))
def test_all_four_vlp_models_nodal(vlp_key):
    res = calculate_oil_ipr(
        p_res_psia=3400.0, pwf_target_psia=1600.0, test_rate_stb_d=700.0,
        test_pwf_psia=2400.0, p_bubble_psia=2600.0, ipr_model="composite",
        whp_psia=280.0, tvd_ft=6800.0, md_ft=7400.0, tubing_id_in=2.441,
        glr_scf_stb=800.0, vlp_model=vlp_key,
    )
    assert res.nodal_rate is not None and 0.0 < res.nodal_rate < res.aof_rate
    assert res.nodal_pwf_psia is not None and 280.0 < res.nodal_pwf_psia < 3400.0
    assert res.flow_regime is not None


def test_gas_ipr_fetkovich():
    res = calculate_gas_ipr_fetkovich(3200.0, 2000.0, 8000.0, 2400.0, n_exp=0.85)
    assert res.aof_rate > 8000.0
    assert res.operating_rate > 8000.0


def test_choke_roundtrip():
    r_p = calculate_choke("whp", "gilbert", liquid_rate_stb_d=800.0, glr_scf_stb=600.0, choke_64ths=32.0)
    r_q = calculate_choke("rate", "gilbert", whp_psia=r_p["whp_psia"], glr_scf_stb=600.0, choke_64ths=32.0)
    r_s = calculate_choke("size", "gilbert", whp_psia=r_p["whp_psia"], liquid_rate_stb_d=800.0, glr_scf_stb=600.0)
    assert r_q["liquid_rate_stb_d"] == pytest.approx(800.0, rel=1e-6)
    assert r_s["choke_64ths"] == pytest.approx(32.0, rel=1e-6)
    assert len(r_p["comparison"]) == 4


def test_production_metrics_and_tubing():
    res = calculate_production_and_tubing(800.0, 200.0, 600.0, oil_api=34.0, whp_psia=350.0, tvd_ft=8000.0)
    assert res["water_cut_pct"] == pytest.approx(20.0)
    assert res["gor_scf_stb"] == pytest.approx(750.0)
    assert res["glr_scf_stb"] == pytest.approx(600.0)
    assert res["boe_d"] == pytest.approx(900.0)
    assert res["flowing_bhp_psi"] > 350.0


def test_separator_sizing():
    h = size_two_phase_separator("horizontal", 10.0, 2500.0, 600.0, 100.0)
    v = size_two_phase_separator("vertical", 10.0, 2500.0, 600.0, 100.0)
    assert h["recommended_diameter_in"] >= h["min_diameter_in"]
    assert v["recommended_diameter_in"] >= v["min_diameter_in"]
    assert h["v_max_fps"] > v["v_max_fps"]
