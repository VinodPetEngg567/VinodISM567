import pytest

from petrocalc.reservoir.pvt_analysis import (
    analyze_gas_fluid,
    analyze_oil_fluid,
    api_to_sg,
    classify_reservoir_fluid,
    lee_gonzalez_eakin_viscosity,
    recombined_wellstream_gravity,
    sg_to_api,
    standing_bubble_point,
)


def test_api_sg_roundtrip():
    assert sg_to_api(api_to_sg(35.0)) == pytest.approx(35.0)
    assert api_to_sg(10.0) == pytest.approx(1.0)


def test_fluid_classification():
    assert classify_reservoir_fluid(200000) == "Dry Gas"
    assert classify_reservoir_fluid(30000) == "Wet Gas"
    assert classify_reservoir_fluid(8000) == "Retrograde Gas Condensate"
    assert classify_reservoir_fluid(2800, api=48, bo_rb_stb=2.2) == "Near-Critical Oil"
    assert classify_reservoir_fluid(2100, api=42, bo_rb_stb=1.7) == "Volatile Oil"
    assert classify_reservoir_fluid(650, api=34, bo_rb_stb=1.3) == "Black Oil"


def test_all_three_gas_fluid_types():
    dry = analyze_gas_fluid("dry_gas", 3200, 190, 0.70, y_co2=0.02)
    wet = analyze_gas_fluid("wet_gas", 3600, 210, 0.68, cgr_stb_mmscf=35.0, condensate_api=55.0)
    retro = analyze_gas_fluid(
        "retrograde_condensate", 3100, 225, 0.72, cgr_stb_mmscf=110.0, condensate_api=50.0, dew_point_psia=3900.0
    )
    assert dry["gas_viscosity_cp"] > 0.01
    assert wet["wellstream_gravity"] > 0.68
    assert retro["dew_margin_psi"] == pytest.approx(-800.0)
    assert retro["max_dropout_pct"] > 0.0
    assert "Two-Phase" in retro["phase_state"]


def test_all_three_oil_fluid_types():
    black = analyze_oil_fluid("black_oil", 3200, 180, api=34.0, gas_gravity=0.72, rs_initial_scf_stb=600)
    vol = analyze_oil_fluid("volatile_oil", 4000, 220, api=43.0, gas_gravity=0.78, rs_initial_scf_stb=1900)
    nc = analyze_oil_fluid("near_critical_oil", 4400, 240, api=48.0, gas_gravity=0.82, rs_initial_scf_stb=2600)
    assert black["bo_rb_stb"] > 1.0
    assert vol["rv_stb_mmscf"] > 0.0
    assert nc["rv_stb_mmscf"] > vol["rv_stb_mmscf"]
    assert nc["warning"] is not None
    assert standing_bubble_point(600, 0.72, 34, 180) == pytest.approx(black["pb_psia"])
    assert lee_gonzalez_eakin_viscosity(3200, 190, 0.70, 0.89) > 0.01
    assert recombined_wellstream_gravity(0.68, 54, 40)["vapor_equiv_scf_stb"] > 500
