import pytest

from petrocalc.drilling import (
    blend_two_muds,
    calculate_hydraulics,
    calculate_kill_sheet,
    dilute_mud,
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


def test_mud_mixing():
    wu = weight_up_mud(500.0, 10.0, 12.0, agent="barite")
    assert wu["sacks_per_100bbl"] == pytest.approx(1470.0 * 2.0 / 23.0)
    assert wu["final_vol_bbl"] > 500.0

    dil = dilute_mud(500.0, 12.0, 10.0, diluent_mw_ppg=8.33)
    assert dil["added_vol_bbl"] > 0.0

    mix = blend_two_muds(300.0, 10.0, 200.0, 15.0)
    assert mix["blended_mw_ppg"] == pytest.approx(12.0)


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
