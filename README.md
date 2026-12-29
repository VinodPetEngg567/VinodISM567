# PetroCalc — Oil & Gas Engineering Calculators

[![CI](https://github.com/VinodPetEngg567/VinodISM567/actions/workflows/ci.yml/badge.svg)](https://github.com/VinodPetEngg567/VinodISM567/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0b5d6b.svg)](LICENSE)
![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-blue.svg)
![Dual Units](https://img.shields.io/badge/Units-Oilfield%20%7C%20SI-1b7a54.svg)

A dual-unit (**Oilfield** & **SI / Metric**) petroleum engineering calculator suite built with **verified Python modules (`petrocalc`)** and an **interactive zero-dependency web app (`docs/`)** ready for GitHub Pages.

> **Live Web App:** Enable **Settings → Pages → Source: GitHub Actions** to publish `docs/` at `https://vinodpetengg567.github.io/VinodISM567/`.

---

## Disciplines & Roadmap

- [x] **Phase 1 — Reservoir Engineering** (`petrocalc/reservoir/` + Web UI)
  - Volumetric Reserves (**OOIP / STOIIP**, **OGIP**, recovery factor, EUR & ±% sensitivity tornado)
  - Gas PVT & Z-Factor (**Sutton 1985**, **Wichert-Aziz 1972** sour gas correction, **Dranchuk-Abou-Kassem 1975** EOS, Papay cross-check, $B_g$, $E_g$, density, $c_g$)
  - Arps Decline Curve Analysis (**Exponential**, **Harmonic**, **Hyperbolic**, **Modified Hyperbolic** with terminal $D_{\min}$, log-rate toggle & CSV export)
  - Darcy Radial Flow (**Oil & Dry Gas**, Steady-State & Pseudo-Steady-State, Productivity Index, skin $\Delta P_s$, effective $r_{wa}$ & log-$r$ drawdown profile)
  - Material Balance (**Gas $P/Z$** OLS regression with Auto-Z & abandonment RF + **Oil Havlena-Odeh** expansion terms $F, E_o, E_g, E_{fw}$ & drive indices)
- [ ] **Phase 2 — Drilling Engineering** (`petrocalc/drilling/` — planned)
  - Hydrostatic pressure & ECD, kick/kill sheet & MAASP, mud weight/barite mixing, annular velocity & hydraulics, minimum curvature TVD/DLS
- [ ] **Phase 3 — Production Engineering** (`petrocalc/production/` — planned)
  - Vogel/Fetkovich IPR, tubing hydrostatic gradient & VLP, critical choke flow, GOR/water cut mixtures, basic ESP & separator sizing

---

## Repository Structure

```text
VinodISM567/
├── petrocalc/
│   ├── units.py                # Bidirectional Oilfield ↔ SI conversions
│   ├── reservoir/              # Phase 1: 5 verified Reservoir Engineering modules
│   ├── drilling/               # Phase 2 placeholder
│   └── production/             # Phase 3 placeholder
├── docs/                       # Interactive GitHub Pages web app (HTML/CSS/JS)
│   ├── index.html
│   ├── styles.css
│   ├── units.js                # Exact JS mirror of petrocalc/units.py
│   ├── calculators.js          # Exact JS mirror of petrocalc/reservoir/*.py
│   └── app.js                  # Live UI, SVG engineering charts, presets & CSV export
├── tests/                      # Pytest unit test suite
├── scripts/verify_parity.py    # Automated Python ↔ JS numerical parity check
└── .github/workflows/          # CI (pytest + parity) & GitHub Pages deploy
```

---

## Quickstart (Python)

No runtime dependencies required (`Python >= 3.10`).

```python
from petrocalc.reservoir import (
    calculate_ooip,
    calculate_gas_properties,
    arps_decline_analysis,
    radial_oil_flow,
    gas_pz_material_balance,
)

# 1. Volumetric Oil (STOIIP / OOIP)
oil = calculate_ooip(area_acres=640, net_pay_ft=35, porosity=0.21, sw=0.24, bo_rb_stb=1.28, recovery_factor=0.35)
print(f"STOIIP: {oil.ooip_mmstb:.2f} MMSTB | EUR: {oil.recoverable_mmstb:.2f} MMSTB")

# 2. Sour Gas Z-factor (Sutton + Wichert-Aziz + Dranchuk-Abou-Kassem)
pvt = calculate_gas_properties(pressure_psia=3200, temperature_f=190, gas_gravity=0.72, y_co2=0.03, y_h2s=0.005)
print(f"Z = {pvt.z_factor:.4f} | Bg = {pvt.bg_rcf_scf:.5f} rcf/scf")

# 3. Modified Hyperbolic Decline Curve
dca = arps_decline_analysis(qi=1200, di_annual=0.62, b=1.0, q_econ=25, t_max_yr=25, d_min_annual=0.08)
print(f"EUR: {dca.eur:,.0f} STB | Econ limit: {dca.time_to_econ_limit_yr:.1f} yr")

# 4. Pseudo-Steady-State Radial Oil Inflow
flow = radial_oil_flow(k_md=45, h_ft=32, pe_or_pavg_psia=3200, pwf_psia=2100, mu_cp=1.4, bo_rb_stb=1.25, re_ft=1050, rw_ft=0.354, skin=2.0)
print(f"q = {flow.rate_stb_d:.1f} STB/d | PI = {flow.productivity_index:.3f} STB/(d·psi)")
```

## Run Tests & Parity Check

```bash
pip install -e ".[dev]"
python -m pytest -v
python scripts/verify_parity.py
```

`scripts/verify_parity.py` executes both Python (`petrocalc`) and JavaScript (`docs/calculators.js`) on the same inputs and verifies numerical agreement within `1e-9` relative tolerance.

---

## Author

**Vinod Kumar Madem** — Petroleum Engineer · Mumbai  
GitHub: [@VinodPetEngg567](https://github.com/VinodPetEngg567)

## License

Released under the [MIT License](LICENSE).
