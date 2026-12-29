import pytest

from petrocalc.reservoir.material_balance import (
    gas_pz_material_balance,
    gas_volumetric_single_point,
    oil_havlena_odeh,
)


def test_gas_pz_exact_volumetric_line():
    # Exact OGIP = 500 Bcf, (P/Z)i = 4000 psia
    true_ogip = 500.0
    pzi = 4000.0
    history = []
    for gp in [0.0, 50.0, 120.0, 200.0, 260.0]:
        pz = pzi * (1.0 - gp / true_ogip)
        z = 0.90
        history.append({"gp_bcf": gp, "pressure_psia": pz * z, "z_factor": z})

    res = gas_pz_material_balance(history, p_ab_psia=500.0 * 0.95, z_ab=0.95)
    assert res.ogip_bcf == pytest.approx(500.0, rel=1e-6)
    assert res.fitted_initial_pz_psia == pytest.approx(4000.0, rel=1e-6)
    assert res.r_squared == pytest.approx(1.0, abs=1e-9)
    assert res.abandonment_rf == pytest.approx(1.0 - 500.0 / 4000.0)
    assert res.remaining_gas_bcf == pytest.approx(res.recoverable_at_ab_bcf - 260.0)


def test_gas_single_point():
    ogip = gas_volumetric_single_point(pi_psia=3600.0, zi=0.90, p_psia=2700.0, z=0.90, gp_bcf=100.0)
    assert ogip == pytest.approx(400.0, rel=1e-6)


def test_oil_havlena_odeh_drive_indices_sum_to_one():
    res = oil_havlena_odeh(
        pi_psia=3500.0,
        p_psia=2800.0,
        np_mmstb=4.2,
        rp_scf_stb=950.0,
        wp_mmstb=0.35,
        boi_rb_stb=1.35,
        bo_rb_stb=1.31,
        rsi_scf_stb=650.0,
        rs_scf_stb=520.0,
        bgi_rcf_scf=0.0046,
        bg_rcf_scf=0.0058,
        bw_rb_stb=1.02,
        m_gas_cap=0.25,
        swi=0.25,
        cw_1_psi=3.0e-6,
        cf_1_psi=4.0e-6,
        water_influx_mmrb=1.2,
    )
    assert res.total_voidage_rb > 0.0
    assert res.estimated_ooip_mmstb > 0.0
    assert (res.ddi + res.sdi + res.cdi + res.wdi) == pytest.approx(1.0, rel=1e-9)
