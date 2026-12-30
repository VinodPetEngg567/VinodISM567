import pytest

from petrocalc.drilling import (
    SURVEY_METHODS,
    blend_two_muds,
    calculate_cement_job,
    calculate_hydraulics,
    calculate_kill_sheet,
    compare_survey_methods,
    compute_survey_method,
    dilute_mud,
    formulate_mud_recipe,
    minimum_curvature_survey,
    weight_up_mud,
)


def test_hydraulics_ecd_and_hydrostatic():
    res = calculate_hydraulics(
        mud_weight_ppg=10.0, tvd_ft=10000.0, md_ft=10500.0,
        hole_id_in=8.5, pipe_od_in=5.0, flow_rate_gpm=400.0,
        pv_cp=20.0, yp_lb_100ft2=15.0, pore_grad_ppg=9.0, frac_grad_ppg=14.5,
    )
    assert res.hydrostatic_psi == pytest.approx(5200.0)
    assert res.ecd_ppg > 10.0
    assert res.ecd_ppg < 14.5
    assert res.annular_velocity_fpm == pytest.approx(24.51 * 400.0 / (8.5**2 - 5.0**2))
    assert res.warning is None


def test_kill_sheet_calculations():
    res = calculate_kill_sheet(
        current_mw_ppg=10.0, tvd_ft=10000.0, md_ft=10500.0, shoe_tvd_ft=7000.0,
        sidpp_psi=520.0, sicp_psi=650.0, lot_emw_ppg=14.0, scr_psi=600.0,
    )
    assert res.kill_mud_weight_ppg == pytest.approx(11.0)
    assert res.maasp_psi == pytest.approx(0.052 * 4.0 * 7000.0)
    assert res.icp_psi == pytest.approx(1120.0)
    assert res.fcp_psi == pytest.approx(660.0)
    assert res.step_down[0]["drillpipe_psi"] == pytest.approx(1120.0)
    assert res.step_down[-1]["drillpipe_psi"] == pytest.approx(660.0)


def test_mud_mixing_and_multi_additive_recipe():
    wu = weight_up_mud(500.0, 10.0, 12.0, agent="barite")
    assert wu["sacks_per_100bbl"] == pytest.approx(1470.0 * 2.0 / 23.0)
    assert wu["final_vol_bbl"] > 500.0

    wu_ca = weight_up_mud(500.0, 9.0, 11.0, agent="caco3")
    assert wu_ca["sack_lb"] == 50.0
    assert wu_ca["actual_sacks"] > wu_ca["total_sacks_100lb"]

    dil = dilute_mud(500.0, 12.0, 10.0, diluent_mw_ppg=8.33)
    assert dil["added_vol_bbl"] > 0.0

    mix = blend_two_muds(300.0, 10.0, 200.0, 15.0)
    assert mix["blended_mw_ppg"] == pytest.approx(12.0)

    recipe = formulate_mud_recipe([
        {"additive": "fresh_water", "amount": 400.0},
        {"additive": "bentonite", "amount": 8000.0},
        {"additive": "barite", "amount": 45000.0},
        {"additive": "caco3", "amount": 5000.0},
    ])
    assert recipe["final_mw_ppg"] > 10.0
    assert recipe["total_solids_vol_pct"] + recipe["total_liquid_vol_pct"] == pytest.approx(100.0)
    assert len(recipe["breakdown"]) == 4


def test_primary_cementing_job():
    cem = calculate_cement_job(
        md_ft=9500.0, tvd_ft=9000.0, prev_shoe_md_ft=6000.0, toc_md_ft=4500.0,
        tail_length_ft=1500.0, shoe_track_ft=80.0,
        hole_id_in=12.25, prev_csg_id_in=12.415, csg_od_in=9.625, csg_id_in=8.681,
        excess_pct=25.0, lead_yield_ft3_sk=1.55, lead_density_ppg=13.5,
        tail_yield_ft3_sk=1.15, tail_density_ppg=15.8, disp_fluid_ppg=10.0,
    )
    assert cem["lead_vol_bbl"] > 0.0
    assert cem["tail_vol_bbl"] > cem["shoe_track_bbl"]
    assert cem["total_sacks"] == pytest.approx(cem["lead_sacks"] + cem["tail_sacks"])
    assert cem["disp_vol_bbl"] > 0.0
    assert cem["lift_pressure_psi"] > 0.0


def test_minimum_curvature_vertical_and_deviated():
    vert = minimum_curvature_survey([
        {"md_ft": 0, "inc_deg": 0, "azi_deg": 0},
        {"md_ft": 2000, "inc_deg": 0, "azi_deg": 0},
    ])
    assert vert[-1].tvd_ft == pytest.approx(2000.0)
    assert vert[-1].closure_ft == pytest.approx(0.0)
    assert vert[-1].dls_deg_100ft == pytest.approx(0.0)

    dev = minimum_curvature_survey([
        {"md_ft": 0, "inc_deg": 0, "azi_deg": 0},
        {"md_ft": 1000, "inc_deg": 30, "azi_deg": 90},
        {"md_ft": 2000, "inc_deg": 60, "azi_deg": 90},
    ])
    assert dev[-1].tvd_ft < 2000.0
    assert dev[-1].east_ft > 0.0
    assert dev[-1].dls_deg_100ft == pytest.approx(3.0)


def test_directional_survey_all_methods_and_azimuth_wrap():
    stations = [
        {"md_ft": 0, "inc_deg": 0, "azi_deg": 0},
        {"md_ft": 1000, "inc_deg": 30, "azi_deg": 90},
        {"md_ft": 2000, "inc_deg": 60, "azi_deg": 90},
    ]
    comp = compare_survey_methods(stations)
    assert set(comp.keys()) == set(SURVEY_METHODS.keys())

    mc = comp["minimum_curvature"][-1]
    aa = comp["average_angle"][-1]
    rc = comp["radius_of_curvature"][-1]
    tan = comp["tangential"][-1]

    # On a pure build curve with constant azimuth, Tangential over-predicts horizontal departure & under-predicts TVD
    assert tan.tvd_ft < mc.tvd_ft
    assert tan.closure_ft > mc.closure_ft
    # Radius of curvature closely matches Minimum Curvature when azimuth is constant
    assert rc.tvd_ft == pytest.approx(mc.tvd_ft, rel=1e-4)
    assert aa.tvd_ft < mc.tvd_ft * 1.02

    # 355° -> 5° azimuth wrap-around must point North (positive north_ft), not South
    wrap = compare_survey_methods([
        {"md_ft": 0, "inc_deg": 30, "azi_deg": 355},
        {"md_ft": 1000, "inc_deg": 30, "azi_deg": 5},
    ])
    for m, pts in wrap.items():
        assert pts[-1].north_ft > 450.0, f"{m} pointed wrong direction on 355->5 wrap"

    with pytest.raises(ValueError):
        compute_survey_method(stations, method="invalid_method")

