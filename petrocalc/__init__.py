"""petrocalc — Oil & Gas Engineering Calculators.

Phase 1 implements Reservoir Engineering modules with dual-unit (Oilfield & SI)
support and zero third-party runtime dependencies:

- ``petrocalc.units``: Bidirectional Oilfield ↔ SI conversions
- ``petrocalc.reservoir.volumetrics``: STOIIP (OOIP), OGIP, recovery & EUR
- ``petrocalc.reservoir.pvt_analysis``: 6-fluid PVT analysis (Dry Gas, Wet Gas,
  Retrograde Gas Condensate, Black Oil, Volatile Oil, Near-Critical Oil)
- ``petrocalc.reservoir.decline_curve``: Arps & modified hyperbolic DCA
- ``petrocalc.reservoir.near_wellbore``: Transient, PSS & Steady-State inflow + Hawkins skin
- ``petrocalc.reservoir.mdt_analysis``: MDT gradient regression & contact detection
- ``petrocalc.reservoir.general_pvt``: API/SG, gas gravity, hydrostatic & geothermal utilities
"""

__version__ = "0.3.0"
__all__ = ["__version__", "units", "reservoir"]
