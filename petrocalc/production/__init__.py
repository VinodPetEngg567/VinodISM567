"""Production Engineering calculator modules (Phase 3)."""

from petrocalc.production.choke import CHOKE_CORRELATIONS, calculate_choke
from petrocalc.production.ipr import (
    IPRResult,
    calculate_gas_ipr_fetkovich,
    calculate_oil_ipr,
)
from petrocalc.production.separator import size_two_phase_separator
from petrocalc.production.tubing import calculate_production_and_tubing

__all__ = [
    "IPRResult",
    "calculate_oil_ipr",
    "calculate_gas_ipr_fetkovich",
    "CHOKE_CORRELATIONS",
    "calculate_choke",
    "calculate_production_and_tubing",
    "size_two_phase_separator",
]
