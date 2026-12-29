"""Bidirectional unit conversions between Oilfield and SI/Metric units.

Canonical internal units across ``petrocalc`` are Oilfield units:
- Length / depth / thickness: ``ft``
- Area: ``acre``
- Pressure: ``psia`` (or ``psi`` for differentials)
- Temperature: ``°F`` (absolute ``°R = °F + 459.67``)
- Liquid volume: ``STB`` (stock-tank barrel)
- Gas volume: ``scf`` (standard cubic foot)
- Liquid rate: ``STB/d``
- Gas rate: ``Mscf/d``
- Density: ``lb/ft³``
- Compressibility: ``1/psi``
- Productivity index: ``STB/(d·psi)``
- Permeability: ``mD`` (universal in both systems)
- Viscosity: ``cP`` (numerically identical to ``mPa·s``)
- FVF ``Bo``: ``rb/STB`` (numerically identical to ``rm³/sm³``)
- FVF ``Bg``: ``rcf/scf`` (numerically identical to ``rm³/sm³``)
"""

from __future__ import annotations

# Exact / NIST conversion factors
FT_TO_M = 0.3048
ACRE_TO_SQFT = 43560.0
ACRE_TO_HA = 0.40468564224  # 1 acre = 4046.8564224 m^2 = 0.40468564224 ha
PSI_TO_BAR = 0.06894757293168
PSI_TO_KPA = 6.894757293168
BBL_TO_M3 = 0.158987294928  # 1 US oil bbl (42 gal) = 0.158987294928 m^3
SCF_TO_SM3 = 0.028316846592  # 1 ft^3 = 0.028316846592 m^3
CUFT_PER_BBL = 5.614583333333333  # exact 231 * 42 / 1728 = 5.6145833...
LBFT3_TO_KGM3 = 16.01846337396
ACRE_FT_TO_M3 = ACRE_TO_SQFT * (FT_TO_M**3)  # 1233.48183754752 m^3
DAYS_PER_YEAR = 365.0

# Standard conditions (SPE / API)
P_SC_PSIA = 14.696
T_SC_F = 60.0
T_SC_R = T_SC_F + 459.67  # 519.67 °R
R_GAS_FIELD = 10.731577  # psia·ft^3 / (lbmol·°R)
MW_AIR = 28.967  # lb / lbmol


def f_to_c(temp_f: float) -> float:
    return (temp_f - 32.0) * (5.0 / 9.0)


def c_to_f(temp_c: float) -> float:
    return temp_c * (9.0 / 5.0) + 32.0


def f_to_r(temp_f: float) -> float:
    return temp_f + 459.67


def r_to_f(temp_r: float) -> float:
    return temp_r - 459.67


def c_to_k(temp_c: float) -> float:
    return temp_c + 273.15


def k_to_c(temp_k: float) -> float:
    return temp_k - 273.15


def ft_to_m(ft: float) -> float:
    return ft * FT_TO_M


def m_to_ft(m: float) -> float:
    return m / FT_TO_M


def acre_to_ha(acre: float) -> float:
    return acre * ACRE_TO_HA


def ha_to_acre(ha: float) -> float:
    return ha / ACRE_TO_HA


def acre_ft_to_m3(acre_ft: float) -> float:
    return acre_ft * ACRE_FT_TO_M3


def psi_to_bar(psi: float) -> float:
    return psi * PSI_TO_BAR


def bar_to_psi(bar: float) -> float:
    return bar / PSI_TO_BAR


def psi_to_kpa(psi: float) -> float:
    return psi * PSI_TO_KPA


def kpa_to_psi(kpa: float) -> float:
    return kpa / PSI_TO_KPA


def stb_to_sm3(stb: float) -> float:
    return stb * BBL_TO_M3


def sm3_to_stb(sm3: float) -> float:
    return sm3 / BBL_TO_M3


def scf_to_sm3(scf: float) -> float:
    return scf * SCF_TO_SM3


def sm3_to_scf(sm3: float) -> float:
    return sm3 / SCF_TO_SM3


def mscf_to_e3sm3(mscf: float) -> float:
    """Convert Mscf (10^3 scf) to 10^3 sm^3."""
    return mscf * SCF_TO_SM3


def e3sm3_to_mscf(e3sm3: float) -> float:
    """Convert 10^3 sm^3 to Mscf (10^3 scf)."""
    return e3sm3 / SCF_TO_SM3


def mmscf_to_mm_sm3(mmscf: float) -> float:
    """Convert MMscf (10^6 scf) to 10^6 sm^3."""
    return mmscf * SCF_TO_SM3


def bcf_to_e6sm3(bcf: float) -> float:
    """Convert Bcf (10^9 scf) to 10^6 sm^3."""
    return bcf * 1000.0 * SCF_TO_SM3


def e6sm3_to_bcf(e6sm3: float) -> float:
    """Convert 10^6 sm^3 to Bcf (10^9 scf)."""
    return e6sm3 / (1000.0 * SCF_TO_SM3)


def lbft3_to_kgm3(lbft3: float) -> float:
    return lbft3 * LBFT3_TO_KGM3


def kgm3_to_lbft3(kgm3: float) -> float:
    return kgm3 / LBFT3_TO_KGM3


def inv_psi_to_inv_bar(c_psi: float) -> float:
    """Convert compressibility from 1/psi to 1/bar."""
    return c_psi / PSI_TO_BAR


def inv_bar_to_inv_psi(c_bar: float) -> float:
    """Convert compressibility from 1/bar to 1/psi."""
    return c_bar * PSI_TO_BAR


def pi_field_to_si(pi_stb_d_psi: float) -> float:
    """Convert productivity index from STB/(d·psi) to sm^3/(d·bar)."""
    return pi_stb_d_psi * (BBL_TO_M3 / PSI_TO_BAR)


def pi_si_to_field(pi_sm3_d_bar: float) -> float:
    """Convert productivity index from sm^3/(d·bar) to STB/(d·psi)."""
    return pi_sm3_d_bar * (PSI_TO_BAR / BBL_TO_M3)


def gor_field_to_si(gor_scf_stb: float) -> float:
    """Convert GOR from scf/STB to sm^3/sm^3."""
    return gor_scf_stb * (SCF_TO_SM3 / BBL_TO_M3)


def gor_si_to_field(gor_sm3_sm3: float) -> float:
    """Convert GOR from sm^3/sm^3 to scf/STB."""
    return gor_sm3_sm3 * (BBL_TO_M3 / SCF_TO_SM3)
