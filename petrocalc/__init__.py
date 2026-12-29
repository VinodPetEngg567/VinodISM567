"""petrocalc — Oil & Gas Engineering Calculators.

Phase 1 implements Reservoir Engineering modules with dual-unit (Oilfield & SI)
support and zero third-party runtime dependencies:

- ``petrocalc.units``: Bidirectional Oilfield ↔ SI conversions
- ``petrocalc.reservoir.volumetrics``: STOIIP (OOIP), OGIP, recovery & EUR
- ``petrocalc.reservoir.gas_properties``: Sutton, Wichert-Aziz & DAK Z-factor
- ``petrocalc.reservoir.decline_curve``: Arps & modified hyperbolic DCA
- ``petrocalc.reservoir.darcy_flow``: Steady-state & PSS radial oil/gas flow
- ``petrocalc.reservoir.material_balance``: Gas P/Z & Havlena-Odeh oil MBE
"""

__version__ = "0.1.0"
__all__ = ["__version__", "units", "reservoir"]
