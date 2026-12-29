# Oil & Gas Technical Calculator

[![CI](https://github.com/VinodPetEngg567/VinodISM567/actions/workflows/ci.yml/badge.svg)](https://github.com/VinodPetEngg567/VinodISM567/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0b5d6b.svg)](LICENSE)
![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-blue.svg)
![Dual Units](https://img.shields.io/badge/Units-Oilfield%20%7C%20SI-1b7a54.svg)

A dual-unit (**Oilfield** & **SI / Metric**) petroleum engineering calculator suite spanning **Reservoir**, **Drilling**, and **Production** engineering — backed by unit-tested Python modules (`petrocalc`) and an interactive web app (`docs/`) live on GitHub Pages.

> **Live Web App:** https://vinodpetengg567.github.io/VinodISM567/

---

## Disciplines & Calculators

### 1. Reservoir Engineering (`petrocalc/reservoir/`)
- **Volumetrics (OOIP / OGIP)** — STOIIP, OGIP, recovery factor, EUR & ±% tornado sensitivity
- **PVT Analysis (6 Fluid Types)** — Dry Gas, Wet Gas, Retrograde Gas Condensate (dew-point margin & CVD dropout curve), Black Oil, Volatile Oil, and Near-Critical Oil
- **Arps Decline Curve Analysis** — Exponential, Harmonic, Hyperbolic, and Modified Hyperbolic (`Dmin` tail) with log-rate toggle & CSV export
- **Near-Wellbore Flow Model** — Transient (`-Ei(-u)`), Pseudo-Steady-State & Steady-State inflow for Oil & Dry Gas with **Hawkins (1956) skin formula** & composite skin-zone pressure profile
- **MDT & General Calculations** — Multi-zone MDT gradient regression & GOC/OWC/GWC contact detection with **Excel (`.xlsx`/`.xls`) & CSV upload**, plus API↔SG, gas gravity/MW, hydrostatic gradient, geothermal gradient & McCain fluid screening

### 2. Drilling Engineering (`petrocalc/drilling/`)
- **Hydraulics & ECD** — Hydrostatic pressure, annular velocity, Bingham Plastic APL (API RP 13D slot), ECD, and TVD vs. Pore/Hydrostatic/ECD/Frac pressure window
- **Well Control / Kill Sheet** — Pore pressure, KMW, MAASP, ICP/FCP, strokes to bit & Wait-and-Weight drillpipe step-down schedule
- **Mud Weight & Mixing** — Barite (`4.20 SG`) & Hematite (`5.05 SG`) weighting-up, water/brine dilution, and two-mud blending
- **Directional Survey** — API Minimum Curvature Method (TVD, North, East, Closure, Closure Azimuth, DLS °/100ft) with vertical section trajectory chart & CSV export

### 3. Production Engineering (`petrocalc/production/`)
- **IPR & Nodal Analysis** — Vogel (saturated), Composite (Darcy + Vogel), and Fetkovich Gas backpressure IPR with tubing intake VLP nodal intersection
- **Choke Flow** — Critical multiphase choke solver (`Rate`, `WHP`, or `Choke Size`) comparing **Gilbert (1954)**, **Ros (1960)**, **Baxendell (1957)**, and **Achong (1961)**
- **Production & Tubing Gradient** — Water Cut, WOR, GOR, GLR, BOE/d, mixture gradient, Darcy-Weisbach friction & tubing pressure traverse
- **Two-Phase Separator Sizing (API 12J)** — Horizontal & vertical Souders-Brown gas velocity + liquid retention sizing with standard 6-inch ID recommendations

---

## Run Tests & Parity Check

```bash
pip install -e ".[dev]"
python -m pytest -v
python scripts/verify_parity.py
```

## Author & License

**Vinod Kumar Madem** — Petroleum Engineer · Mumbai · [@VinodPetEngg567](https://github.com/VinodPetEngg567)  
Released under the [MIT License](LICENSE).
