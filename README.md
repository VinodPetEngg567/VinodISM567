# Oil & Gas Calculators

[![CI](https://github.com/VinodPetEngg567/VinodISM567/actions/workflows/ci.yml/badge.svg)](https://github.com/VinodPetEngg567/VinodISM567/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-0b5d6b.svg)](LICENSE)
![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-blue.svg)
![Dual Units](https://img.shields.io/badge/Units-Oilfield%20%7C%20SI-1b7a54.svg)

A dual-unit (**Oilfield** & **SI / Metric**) commercial-grade petroleum engineering suite spanning **Reservoir**, **Drilling**, and **Production** engineering — featuring **Light & Dark Workstation themes**, **Study Metadata & Saved Cases (`.json` Project Export/Import)**, an **Equations & Standards Reference drawer**, **Print / PDF Calculation Sheets**, interactive hover readouts, and one-click **PNG / JPEG / Excel (`.xlsx`)** export on every plot, backed by unit-tested Python modules (`petrocalc`).

> **Live Web App:** https://vinodpetengg567.github.io/VinodISM567/

---

## Disciplines & Calculators

### 1. Reservoir Engineering (`petrocalc/reservoir/`)
- **Volumetrics (OOIP / OGIP)** — Deterministic STOIIP/OGIP, recovery factor, EUR & ±% tornado sensitivity; **Monte Carlo probabilistic simulation** (Triangular, truncated Normal, Uniform, **Lognormal P90/P10**) with seeded Mulberry32 PRNG, **Gaussian Copula input correlations** (`φ–Sw`, `φ–h`, `A–h`), SPE-PRMS P90/P50/P10 KPIs, interactive PDF histogram, Exceedance S-curve, **Spearman rank tornado** & CSV export
- **PVT Analysis (6 Fluid Types)** — Dry Gas, Wet Gas, Retrograde Gas Condensate (dew-point margin & CVD dropout curve), Black Oil, Volatile Oil, and Near-Critical Oil
- **Decline Curve Analysis (DCA)** — **Arps** (Exponential, Harmonic, Hyperbolic, Modified Hyperbolic w/ `Dmin` tail), **Power Law Exponential (PLE — Ilk et al.)**, and **Duong (2011)** models, plus **Excel (`.xlsx`/`.xls`) & CSV production-history import**, automated 4-model nonlinear fitting (`R²`, `RMSE`, `MAPE`, `AICc` ranking), Remaining Reserves forecasting, log-rate toggle & CSV export
- **Near-Wellbore Flow Model** — Transient (`-Ei(-u)`), Pseudo-Steady-State & Steady-State inflow for Oil & Dry Gas with **Hawkins (1956) skin formula** & composite skin-zone pressure profile
- **MDT & General Calculations** — Multi-zone MDT gradient regression & GOC/OWC/GWC contact detection with **Excel (`.xlsx`/`.xls`) & CSV upload**, plus API↔SG, gas gravity/MW, hydrostatic gradient, geothermal gradient & McCain fluid screening

### 2. Drilling Engineering (`petrocalc/drilling/`)
- **Hydraulics & ECD** — Hydrostatic pressure, annular velocity, Bingham Plastic APL (API RP 13D slot), ECD, and TVD vs. Pore/Hydrostatic/ECD/Frac pressure window
- **Well Control / Kill Sheet** — Pore pressure, KMW, MAASP, ICP/FCP, strokes to bit & Wait-and-Weight drillpipe step-down schedule
- **Mud Weight & Additives** — Multi-additive formulation builder (`Fresh Water`, `KCl`/`CaCl₂ Brines`, `Diesel/Base Oil`, `Barite`, `Hematite`, `CaCO₃`, `Bentonite`, `NaCl`) with exact mass/volume balance, OWR, solids % & CSV export; plus Weight Up, Dilute & Blend modes
- **Cementing** — Primary Lead/Tail casing cement job designer with open-hole excess, shoe track, mix water, displacement strokes, pump time, lift pressure & wellbore cross-section SVG schematic
- **Directional Survey** — **Minimum Curvature (API)**, **Average Angle**, **Radius of Curvature**, and **Tangential** methods with shortest-arc `0°/360°` azimuth wrap-around, **Excel (`.xlsx`/`.xls`) & CSV upload** (with `.xlsx` template download & multi-sheet support), 4-method overlay trajectory plot, TD comparison table (`ΔTVD` & `ΔDeparture` vs. Minimum Curvature), DLS (°/100ft) & CSV export

### 3. Production Engineering (`petrocalc/production/`)
- **IPR & Nodal Analysis** — 5 Oil IPR models (**Vogel**, **Composite Darcy+Vogel**, **Standing w/ FE**, **Wiggins 3-Phase**, **Fetkovich Oil**) + **Fetkovich Gas**, paired with 4 VLP tubing intake correlations (**Homogeneous**, **Poettmann-Carpenter**, **Hagedorn-Brown**, **Beggs & Brill**) and full 4-curve Nodal comparison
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

**Vinod Kumar Madem** — Petroleum Engineer · Mumbai · [LinkedIn](https://www.linkedin.com/in/vinod-kumar-madem-b60145179) · [GitHub (@VinodPetEngg567)](https://github.com/VinodPetEngg567)  
Released under the [MIT License](LICENSE).
