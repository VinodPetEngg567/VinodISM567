"""Production Engineering calculator modules (Phase 3 & v0.4 upgrades)."""

from petrocalc.production.choke import CHOKE_CORRELATIONS, calculate_choke
from petrocalc.production.ipr import (
    IPR_OIL_MODELS,
    VLP_MODELS,
    IPRResult,
    calculate_gas_ipr_fetkovich,
    calculate_oil_ipr,
    compute_vlp_curve,
)
from petrocalc.production.separator import size_two_phase_separator
from petrocalc.production.tubing import calculate_production_and_tubing

__all__ = [
    "IPRResult",
    "IPR_OIL_MODELS",
    "VLP_MODELS",
    "calculate_oil_ipr",
    "calculate_gas_ipr_fetkovich",
    "compute_vlp_curve",
    "CHOKE_CORRELATIONS",
    "calculate_choke",
    "calculate_production_and_tubing",
    "size_two_phase_separator",
]
