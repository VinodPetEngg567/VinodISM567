"""Volumetric reserves calculations (STOIIP / OOIP and OGIP).

Equations (Oilfield units):
- STOIIP (STB) = 7758 * A * h * phi * (1 - Sw) / Bo
- OGIP (scf)   = 43560 * A * h * phi * (1 - Sw) / Bg
- Bg (rcf/scf) = (P_sc / T_sc) * (Z * T_R / P)

References:
- Craft, Hawkins & Terry, *Applied Petroleum Reservoir Engineering*
- Dake, *Fundamentals of Reservoir Engineering*
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List

from petrocalc.units import ACRE_TO_SQFT, CUFT_PER_BBL, P_SC_PSIA, T_SC_R, f_to_r

BBL_PER_ACRE_FT = ACRE_TO_SQFT / CUFT_PER_BBL  # 7758.3673469...; standard SPE is 7758
VOLUMETRIC_OIL_FACTOR = 7758.0


def _validate_positive(name: str, value: float) -> None:
    if value <= 0:
        raise ValueError(f"{name} must be > 0 (got {value})")


def _validate_fraction(name: str, value: float, allow_zero: bool = True, allow_one: bool = False) -> None:
    low_ok = value >= 0.0 if allow_zero else value > 0.0
    high_ok = value <= 1.0 if allow_one else value < 1.0
    if not (low_ok and high_ok):
        raise ValueError(f"{name} must be a valid fraction (got {value})")


@dataclass(frozen=True)
class OOIPResult:
    bulk_rock_volume_acft: float
    pore_volume_acft: float
    hydrocarbon_pore_volume_acft: float
    hydrocarbon_pore_volume_rb: float
    ooip_stb: float
    ooip_mmstb: float
    recoverable_stb: float
    recoverable_mmstb: float
    stb_per_acft: float
    hydrocarbon_saturation: float


@dataclass(frozen=True)
class OGIPResult:
    bulk_rock_volume_acft: float
    pore_volume_acft: float
    hydrocarbon_pore_volume_acft: float
    bg_rcf_scf: float
    bg_rb_mscf: float
    expansion_factor_scf_rcf: float
    ogip_scf: float
    ogip_bcf: float
    recoverable_scf: float
    recoverable_bcf: float
    mscf_per_acft: float
    hydrocarbon_saturation: float


def calculate_ooip(
    area_acres: float,
    net_pay_ft: float,
    porosity: float,
    sw: float,
    bo_rb_stb: float,
    recovery_factor: float = 0.30,
) -> OOIPResult:
    """Calculate Oil Originally in Place (STOIIP / OOIP) and recoverable oil.

    Args:
        area_acres: Productive drainage/closure area [acres].
        net_pay_ft: Average net pay thickness [ft].
        porosity: Effective porosity as a fraction (0 < phi < 1).
        sw: Water saturation as a fraction (0 <= Sw < 1).
        bo_rb_stb: Initial oil formation volume factor [rb/STB].
        recovery_factor: Expected recovery factor as a fraction (0 <= RF <= 1).
    """
    _validate_positive("area_acres", area_acres)
    _validate_positive("net_pay_ft", net_pay_ft)
    _validate_fraction("porosity", porosity, allow_zero=False, allow_one=False)
    _validate_fraction("sw", sw, allow_zero=True, allow_one=False)
    _validate_positive("bo_rb_stb", bo_rb_stb)
    _validate_fraction("recovery_factor", recovery_factor, allow_zero=True, allow_one=True)

    so = 1.0 - sw
    brv = area_acres * net_pay_ft
    pv = brv * porosity
    hcpv_acft = pv * so
    hcpv_rb = hcpv_acft * VOLUMETRIC_OIL_FACTOR
    ooip_stb = hcpv_rb / bo_rb_stb
    rec_stb = ooip_stb * recovery_factor

    return OOIPResult(
        bulk_rock_volume_acft=brv,
        pore_volume_acft=pv,
        hydrocarbon_pore_volume_acft=hcpv_acft,
        hydrocarbon_pore_volume_rb=hcpv_rb,
        ooip_stb=ooip_stb,
        ooip_mmstb=ooip_stb / 1e6,
        recoverable_stb=rec_stb,
        recoverable_mmstb=rec_stb / 1e6,
        stb_per_acft=ooip_stb / brv,
        hydrocarbon_saturation=so,
    )


def ooip_sensitivity(
    area_acres: float,
    net_pay_ft: float,
    porosity: float,
    sw: float,
    bo_rb_stb: float,
    recovery_factor: float = 0.30,
    variation: float = 0.15,
) -> List[Dict[str, float | str]]:
    """Compute one-at-a-time tornado sensitivity on recoverable oil (±variation)."""
    _validate_fraction("variation", variation, allow_zero=False, allow_one=False)
    base = calculate_ooip(area_acres, net_pay_ft, porosity, sw, bo_rb_stb, recovery_factor)
    base_eur = base.recoverable_mmstb

    params = [
        ("Area", area_acres, lambda v: calculate_ooip(v, net_pay_ft, porosity, sw, bo_rb_stb, recovery_factor)),
        ("Net Pay", net_pay_ft, lambda v: calculate_ooip(area_acres, v, porosity, sw, bo_rb_stb, recovery_factor)),
        ("Porosity", porosity, lambda v: calculate_ooip(area_acres, net_pay_ft, min(v, 0.99), sw, bo_rb_stb, recovery_factor)),
        ("Water Saturation", sw, lambda v: calculate_ooip(area_acres, net_pay_ft, porosity, min(max(v, 0.0), 0.99), bo_rb_stb, recovery_factor)),
        ("Oil FVF (Bo)", bo_rb_stb, lambda v: calculate_ooip(area_acres, net_pay_ft, porosity, sw, max(v, 0.01), recovery_factor)),
        ("Recovery Factor", recovery_factor, lambda v: calculate_ooip(area_acres, net_pay_ft, porosity, sw, bo_rb_stb, min(max(v, 0.0), 1.0))),
    ]

    results: List[Dict[str, float | str]] = []
    for label, val, fn in params:
        low_eur = fn(val * (1.0 - variation)).recoverable_mmstb
        high_eur = fn(val * (1.0 + variation)).recoverable_mmstb
        results.append(
            {
                "parameter": label,
                "base_mmstb": base_eur,
                "low_case_mmstb": min(low_eur, high_eur),
                "high_case_mmstb": max(low_eur, high_eur),
                "swing_mmstb": abs(high_eur - low_eur),
            }
        )

    results.sort(key=lambda item: float(item["swing_mmstb"]), reverse=True)
    return results


def calculate_ogip(
    area_acres: float,
    net_pay_ft: float,
    porosity: float,
    sw: float,
    bg_rcf_scf: float | None = None,
    pressure_psia: float | None = None,
    temperature_f: float | None = None,
    z_factor: float | None = None,
    recovery_factor: float = 0.75,
) -> OGIPResult:
    """Calculate Gas Originally in Place (OGIP / GIIP) and recoverable gas.

    Provide either ``bg_rcf_scf`` directly OR the trio
    ``(pressure_psia, temperature_f, z_factor)``.
    """
    _validate_positive("area_acres", area_acres)
    _validate_positive("net_pay_ft", net_pay_ft)
    _validate_fraction("porosity", porosity, allow_zero=False, allow_one=False)
    _validate_fraction("sw", sw, allow_zero=True, allow_one=False)
    _validate_fraction("recovery_factor", recovery_factor, allow_zero=True, allow_one=True)

    if bg_rcf_scf is None:
        if pressure_psia is None or temperature_f is None or z_factor is None:
            raise ValueError("Provide either bg_rcf_scf or (pressure_psia, temperature_f, z_factor).")
        _validate_positive("pressure_psia", pressure_psia)
        _validate_positive("z_factor", z_factor)
        temp_r = f_to_r(temperature_f)
        _validate_positive("temperature_r", temp_r)
        bg = (P_SC_PSIA / T_SC_R) * (z_factor * temp_r / pressure_psia)
    else:
        _validate_positive("bg_rcf_scf", bg_rcf_scf)
        bg = bg_rcf_scf

    sg = 1.0 - sw
    brv = area_acres * net_pay_ft
    pv = brv * porosity
    hcpv_acft = pv * sg
    ogip_scf = (ACRE_TO_SQFT * hcpv_acft) / bg
    rec_scf = ogip_scf * recovery_factor

    return OGIPResult(
        bulk_rock_volume_acft=brv,
        pore_volume_acft=pv,
        hydrocarbon_pore_volume_acft=hcpv_acft,
        bg_rcf_scf=bg,
        bg_rb_mscf=(bg * 1000.0) / CUFT_PER_BBL,
        expansion_factor_scf_rcf=1.0 / bg,
        ogip_scf=ogip_scf,
        ogip_bcf=ogip_scf / 1e9,
        recoverable_scf=rec_scf,
        recoverable_bcf=rec_scf / 1e9,
        mscf_per_acft=(ogip_scf / brv) / 1000.0,
        hydrocarbon_saturation=sg,
    )
