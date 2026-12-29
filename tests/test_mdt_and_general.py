import pytest

from petrocalc.reservoir.general_pvt import (
    gas_gravity_properties,
    geothermal_temperature,
    hydrostatic_gradient,
    oil_gravity_properties,
)
from petrocalc.reservoir.mdt_analysis import analyze_mdt


def test_mdt_three_zones_and_contacts():
    # Gas: 0.10 psi/ft passing through 3500 psia @ 7500 ft
    # Oil: 0.32 psi/ft intersecting Gas at GOC = 7600 ft (P = 3510 psia)
    # Water: 0.45 psi/ft intersecting Oil at OWC = 7900 ft (P = 3606 psia)
    goc_tvd, goc_p = 7600.0, 3510.0
    owc_tvd = 7900.0
    owc_p = goc_p + 0.32 * (owc_tvd - goc_tvd)
    pts = [
        {"zone": "Gas Cap", "tvd_ft": 7400, "pressure_psia": goc_p - 0.10 * 200},
        {"zone": "Gas Cap", "tvd_ft": 7500, "pressure_psia": goc_p - 0.10 * 100},
        {"zone": "Oil Leg", "tvd_ft": 7700, "pressure_psia": goc_p + 0.32 * 100},
        {"zone": "Oil Leg", "tvd_ft": 7800, "pressure_psia": goc_p + 0.32 * 200},
        {"zone": "Aquifer", "tvd_ft": 8000, "pressure_psia": owc_p + 0.45 * 100},
        {"zone": "Aquifer", "tvd_ft": 8150, "pressure_psia": owc_p + 0.45 * 250},
    ]
    res = analyze_mdt(pts)
    assert len(res.zones) == 3
    assert [z.inferred_fluid for z in res.zones] == ["Gas", "Oil", "Water"]
    assert len(res.contacts) == 2
    assert res.contacts[0].contact_type == "GOC"
    assert res.contacts[0].contact_tvd_ft == pytest.approx(goc_tvd, abs=0.5)
    assert res.contacts[1].contact_type == "OWC"
    assert res.contacts[1].contact_tvd_ft == pytest.approx(owc_tvd, abs=0.5)


def test_general_pvt_utilities():
    oil = oil_gravity_properties(api=35.0)
    assert oil["classification"] == "Light Oil"
    assert oil["sg"] == pytest.approx(0.8498, abs=1e-3)

    gas = gas_gravity_properties(0.70)
    assert gas["apparent_mw"] == pytest.approx(0.70 * 28.967)

    hyd = hydrostatic_gradient(10.0, 10000.0)
    assert hyd["pressure_psi"] == pytest.approx(5200.0)
    assert hyd["gradient_psi_ft"] == pytest.approx(0.52)

    geo = geothermal_temperature(75.0, 225.0, 10000.0, 6000.0)
    assert geo["gradient_f_per_100ft"] == pytest.approx(1.5)
    assert geo["target_temp_f"] == pytest.approx(165.0)
