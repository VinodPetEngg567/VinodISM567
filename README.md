# PetroCalc — Oil & Gas Engineering Calculators

[![CI](https://github.com/VinodPetEngg567/VinodISM567/actions/workflows/ci.yml/badge.svg)](https://github.com/VinodPetEngg567/VinodISM567/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0b5d6b.svg)](LICENSE)
![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-blue.svg)
![Dual Units](https://img.shields.io/badge/Units-Oilfield%20%7C%20SI-1b7a54.svg)

A dual-unit (**Oilfield** & **SI / Metric**) petroleum engineering calculator suite built with **verified Python modules (`petrocalc`)** and an **interactive web app (`docs/`)** hosted on GitHub Pages.

> **Live Web App:** https://vinodpetengg567.github.io/VinodISM567/

---

## Calculators & Roadmap

- [x] **Phase 1 — Reservoir Engineering** (`petrocalc/reservoir/` + Web UI)
  - **Volumetrics (OOIP / OGIP)** — STOIIP, OGIP, recovery factor, EUR & ±% tornado sensitivity
  - **PVT Analysis (6 Fluid Types)** — Dry Gas, Wet Gas, Retrograde Gas Condensate (with indicative CVD liquid dropout curve & dew-point margin), Black Oil, Volatile Oil, and Near-Critical Oil using Sutton, Wichert-Aziz, DAK Z-factor, Lee-Gonzalez-Eakin viscosity, Standing, Beggs-Robinson & Vasquez-Beggs correlations
  - **Arps Decline Curve Analysis** — Exponential, Harmonic, Hyperbolic, and Modified Hyperbolic (`Dmin` tail) with log-rate toggle & CSV export
  - **Near-Wellbore Flow Model** — **Transient (`-Ei(-u)`)**, **Pseudo-Steady-State**, and **Steady-State** inflow for Oil & Dry Gas with **Hawkins (1956) skin formula** (`s = (k/ks - 1)·ln(rs/rw)`), radius of investigation, and composite skin-zone pressure profile
  - **MDT & General Calculations** — Multi-zone MDT gradient regression & GOC/OWC/GWC contact detection with **Excel (`.xlsx`/`.xls`) & CSV upload**, plus general PVT & field tools (API↔SG, gas gravity/MW, hydrostatic gradient, geothermal gradient, McCain fluid screening)
- [ ] **Phase 2 — Drilling Engineering** (`petrocalc/drilling/` — planned)
- [ ] **Phase 3 — Production Engineering** (`petrocalc/production/` — planned)

---

## Run Tests & Parity Check

```bash
pip install -e ".[dev]"
python -m pytest -v
python scripts/verify_parity.py
```

`scripts/verify_parity.py` executes both Python (`petrocalc`) and JavaScript (`docs/calculators.js`) across every active module and confirms numerical parity.

## Author & License

**Vinod Kumar Madem** — Petroleum Engineer · Mumbai · [@VinodPetEngg567](https://github.com/VinodPetEngg567)  
Released under the [MIT License](LICENSE).
