/* Commercial Engineering Workspace — Study Metadata, Saved Cases, Theme, Print Sheet & Equations Reference */
(function () {
  'use strict';

  const STORAGE_META = 'ogtc_study_meta_v1';
  const STORAGE_CASES = 'ogtc_saved_cases_v1';
  const STORAGE_THEME = 'ogtc_theme_v1';

  const DEFAULT_META = {
    field: 'Offshore Block A-4',
    well: 'DEV-07',
    engineer: 'Vinod Kumar Madem',
    email: '',
    company: 'Reservoir & Drilling Study',
  };

  const EQUATION_DOCS = {
    volumetrics: [
      {
        title: 'Oil Stock-Tank Initially in Place (STOIIP / OOIP)',
        math: 'STOIIP [STB] = 7758 × A [ac] × h [ft] × φ × (1 − Sw) / Bo [rb/STB]   |   EUR = STOIIP × RF',
        ref: '7758 = 43,560 ft²/ac ÷ 5.61458 ft³/bbl. SI metric equivalent uses 10⁴ × A [ha] × h [m].',
      },
      {
        title: 'Gas Initially in Place (OGIP / GIIP)',
        math: 'OGIP [scf] = 43560 × A [ac] × h [ft] × φ × (1 − Sw) / Bg [rcf/scf]   |   Bg = 0.02827 × Z × T [°R] / P [psia]',
        ref: 'Standard conditions: Psc = 14.696 psia, Tsc = 519.67 °R (60 °F).',
      },
      {
        title: 'Probabilistic Monte Carlo, Copula & SPE-PRMS',
        math: 'Lognormal (P90, P10): μ_ln = ½(ln P90 + ln P10), σ_ln = (ln P10 − ln P90) / (2 × 1.28155)  |  Y = L·Z (Cholesky)',
        ref: 'SPE-PRMS Exceedance: P90 = 10th percentile (high confidence), P50 = median, P10 = 90th percentile. Rank sensitivity via Spearman ρs.',
      },
    ],
    pvt: [
      {
        title: 'Gas Pseudocritical Properties & Sour Correction',
        math: 'Sutton (1985) Ppc, Tpc = f(γg)   |   Wichert-Aziz (1972) ε = 120(A^0.9 − A^1.6) + 15(B^0.5 − B^4)',
        ref: 'Dranchuk-Abu-Kassem (1975) 11-constant Starling-Carnahan EOS solved via Newton-Raphson for Z-factor; Lee-Gonzalez-Eakin (1966) for μg.',
      },
      {
        title: 'Black Oil, Volatile Oil & Near-Critical Correlations',
        math: 'Standing (1947): Pb = 18.2[(Rs/γg)^0.83 × 10^(0.00091T − 0.0125 API) − 1.4]',
        ref: 'Standing Bo & Rs; Vasquez-Beggs (1980) undersaturated Co; Beggs-Robinson (1975) dead/live/undersaturated oil viscosity; McCain fluid classification.',
      },
    ],
    dca: [
      {
        title: 'Arps Decline Family (Exponential, Harmonic, Hyperbolic)',
        math: 'q(t) = qi / (1 + b · Di · t)^(1/b)   [b > 0]   |   q(t) = qi · exp(−Di · t)   [b = 0]',
        ref: 'Arps (1945) empirical rate-time relations. Nominal Di (1/yr) relates to effective annual decline via De = 1 − (1 + b·Di)^(−1/b).',
      },
      {
        title: 'Modified Hyperbolic (Terminal Decline Switch)',
        math: 'Switch time t_sw = (Di / D_min − 1) / (b · Di)  ⇒  Exponential tail q(t) = q_sw · exp(−D_min·(t − t_sw))',
        ref: 'Prevents unbounded EUR for b ≥ 1.0 in unconventional/tight reservoirs by transitioning to terminal exponential decline D_min.',
      },
      {
        title: 'Power Law Exponential — PLE (Ilk et al., 2008)',
        math: 'q(τ) = qi · exp(−D_∞·τ − (D1 / n)·τ^n)   |   D(τ) = D_∞ + D1·τ^(n − 1)   (τ in days)',
        ref: 'Captures transient linear/bilinear decline in tight oil and shale gas (0 < n < 1) transitioning smoothly to late-time terminal exponential decline D_∞.',
      },
      {
        title: 'Duong (2011) Unconventional Fracture Flow',
        math: 'q(τ) = q1 · τ^(−m) · exp[(a / (1 − m)) · (τ^(1 − m) − 1)]   |   Np(τ) = (q1 / a) · [exp(…) − 1]',
        ref: 'Derived from log-log linear q/Np = a·τ^(−m) (SPE-137748, m > 1, τ ≥ 1 day). Yields finite analytical reserves Np_max = (q1/a)·[exp(a/(m − 1)) − 1].',
      },
      {
        title: 'History Matching & AICc Model Selection',
        math: 'AICc = N·ln(SSE_ln / N) + 2k + 2k(k + 1) / (N − k − 1)   |   EUR = Np_hist,pre + EUR_model   |   Rem = EUR − Np_hist',
        ref: 'Ranks 2-param Arps Exp (b=0), 3-param Arps Hyp/ModHyp, 2-param Arps Harmonic (b=1), 4-param PLE, and 3-param Duong by bias-corrected AICc while tracking Remaining Reserves.',
      },
    ],
    wellbore: [
      {
        title: 'Hawkins (1956) Skin Factor',
        math: 's = (k / k_skin − 1) · ln(r_skin / rw)',
        ref: 'Positive skin (k_skin < k) reflects formation damage; negative skin indicates acidizing/stimulation.',
      },
      {
        title: 'Transient, Pseudo-Steady & Steady-State Inflow',
        math: 'Transient: p(r,t) = pi − (70.6·q·B·μ / kh)·[−Ei(−r² / (0.0002637·k·t/(φ·μ·ct)))]   |   PSS: ln(re/rw) − 0.75 + s',
        ref: 'Radius of investigation r_inv = 0.03248 · √(k·t / (φ·μ·ct)). Gas uses real-gas pseudopressure / P² approximation.',
      },
    ],
    general: [
      {
        title: 'MDT Linear Pressure Gradient & Fluid Contacts',
        math: 'dp/dTVD [psi/ft] ⇒ ρ_fluid [g/cc] = (dp/dTVD) / 0.4335   |   Contact TVD = (b2 − b1) / (m1 − m2)',
        ref: 'Ordinary least-squares regression per reservoir leg; GOC/OWC/GWC computed from intersection of neighboring linear gradient trends.',
      },
      {
        title: 'Gravity & Gradient Utilities',
        math: 'γ_o = 141.5 / (131.5 + °API)   |   MW_gas = 28.9647 × γg   |   P_hyd [psi] = 0.052 × MW [ppg] × TVD [ft]',
        ref: 'Standard petroleum unit conversions and McCain (1990) reservoir fluid type screening thresholds.',
      },
    ],
    hydraulics: [
      {
        title: 'Hydrostatic & Equivalent Circulating Density (ECD)',
        math: 'P_hyd = 0.052 × MW × TVD   |   ECD [ppg] = MW + ΔP_annulus / (0.052 × TVD)',
        ref: 'API RP 13D narrow-slot Bingham Plastic annular pressure loss model using PV (cP), YP (lb/100ft²), and annular velocity.',
      },
    ],
    'well-control': [
      {
        title: 'Wait-and-Weight Kill Sheet Calculations',
        math: 'KMW = OMW + SIDPP / (0.052 × TVD)   |   ICP = SCR + SIDPP   |   FCP = SCR × (KMW / OMW)',
        ref: 'MAASP = (LOT_EMW − OMW) × 0.052 × TVD_shoe. Drillpipe pressure steps linearly from ICP to FCP over surface-to-bit strokes.',
      },
    ],
    'mud-mixing': [
      {
        title: 'Material Balance Weight-Up & Multi-Additive Formulation',
        math: 'W_additive = Σ m_i   |   V_total = Σ (m_i / (8.3454 × SG_i × 42)) + V_base   |   MW_final = W_total / (42 × V_total)',
        ref: 'Exact mass and volume conservation across fresh water, brines (KCl, CaCl₂), diesel, barite (SG 4.20), hematite (5.05), CaCO₃ (2.70), bentonite (2.60), and NaCl.',
      },
    ],
    cementing: [
      {
        title: 'Primary Casing Cementing Design & Lift Pressure',
        math: 'V_oh = C_oh × L_oh × (1 + Excess%)   |   Sacks = V_slurry [ft³] / Yield [ft³/sk]   |   ΔP_lift = (P_hyd,annulus − P_hyd,disp)',
        ref: 'Accounts for open-hole excess, previous-casing overlap, Lead/Tail split, shoe track volume, mix water requirement, and displacement strokes.',
      },
    ],
    directional: [
      {
        title: 'API Minimum Curvature Survey Method',
        math: 'β = arccos[cos(I2 − I1) − sin(I1)·sin(I2)·(1 − cos(ΔA))]   |   RF = (2 / β)·tan(β / 2)',
        ref: 'Dogleg Severity DLS [°/100ft] = (β_deg / ΔMD) × 100. Smooth spherical arc assumption between survey stations.',
      },
      {
        title: 'Average Angle, Radius of Curvature & Tangential',
        math: 'Avg Angle: Ī = (I1+I2)/2, Ā = A1 + ΔA/2   |   Radius of Curv.: ΔN = ΔMD·(cos I1−cos I2)·(sin A2−sin A1)/(ΔI·ΔA)   |   Tangential: uses (I2, A2)',
        ref: 'Azimuth difference ΔA uses shortest-arc wrap (−π, π] across 0°/360°. Radius of Curvature matches Minimum Curvature when azimuth is constant; Tangential over-predicts departure on build curves.',
      },
    ],
    ipr: [
      {
        key: 'vogel',
        group: 'IPR',
        title: '1. Vogel (1968) — Saturated Oil IPR',
        math: 'q / q_max = 1 − 0.2·(Pwf / P̄r) − 0.8·(Pwf / P̄r)²   |   J = 1.8·q_max / P̄r',
        ref: 'Solution-gas drive below bubble point (P̄r ≤ Pb). q_max calibrated from a single stabilized (q_test, Pwf,test) point.',
      },
      {
        key: 'composite',
        group: 'IPR',
        title: '2. Composite (Darcy + Vogel) — Undersaturated Oil IPR',
        math: 'Pwf ≥ Pb: q = J·(P̄r − Pwf)   |   Pwf < Pb: q = qb + (J·Pb / 1.8)·[1 − 0.2·(Pwf/Pb) − 0.8·(Pwf/Pb)²]',
        ref: 'qb = J·(P̄r − Pb). Uses constant-PI linear Darcy inflow above bubble point Pb and Vogel curvature below Pb.',
      },
      {
        key: 'standing',
        group: 'IPR',
        title: '3. Standing (1970) — Flow-Efficiency Adjusted IPR',
        math: 'q / q_max = 1.8·FE·(1 − Pwf/P̄r) − 0.8·FE²·(1 − Pwf/P̄r)²',
        ref: 'Incorporates completion damage or stimulation via Flow Efficiency FE = ΔP_ideal / ΔP_actual (clamped at zero-slope peak when FE > 1).',
      },
      {
        key: 'wiggins',
        group: 'IPR',
        title: '4. Wiggins (1994) — Generalized Three-Phase Oil IPR',
        math: 'q / q_max = 1 − 0.52·(Pwf / P̄r) − 0.48·(Pwf / P̄r)²   |   J = 1.48·q_max / P̄r',
        ref: 'Generalized three-phase (oil-water-gas) inflow relation capturing relative-permeability curvature below bubble point.',
      },
      {
        key: 'fetkovich_oil',
        group: 'IPR',
        title: '5. Fetkovich — Backpressure IPR (Oil & Gas)',
        math: 'q = C·(P̄r² − Pwf²)^n   |   C = q_test / (P̄r² − Pwf,test²)^n   (0.5 ≤ n ≤ 1.0)',
        ref: 'Applied to Gas (Mscf/d) and high-rate/turbulent Oil wells: n = 1 represents laminar Darcy flow, n → 0.5 indicates non-Darcy turbulence.',
      },
      {
        key: 'vlp_basis',
        group: 'VLP',
        title: '6. Multiphase Superficial Velocities & No-Slip Basis (VLP)',
        math: 'v_sl = q_L / A_p   |   v_sg = (q_L·GLR·Bg) / A_p   |   v_m = v_sl + v_sg   |   λ_L = v_sl / v_m',
        ref: 'A_p = π·D²/4, SG_mix = (1 − wc)·SG_o + wc·1.03, sin θ = TVD / MD, and mid-tubing gas density ρ_g = P_mid·γg·28.967 / (Z·R·T_mid).',
      },
      {
        key: 'homogeneous',
        group: 'VLP',
        title: '7. Homogeneous (No-Slip) VLP',
        math: 'ρ_m = λ_L·ρ_L + (1 − λ_L)·ρ_g   |   Pwf = WHP + ρ_m·TVD/144 + f·(MD/D)·ρ_m·v_m² / (2·gc·144)',
        ref: 'Zero-slip assumption (H_L = λ_L) combining homogeneous mixture hydrostatic head with Darcy-Weisbach friction (f = 0.022).',
      },
      {
        key: 'poettmann_carpenter',
        group: 'VLP',
        title: '8. Poettmann–Carpenter (1952) VLP',
        math: 'D·ρ·v = M_tot / D   |   f_PC = 1.45·(D·ρ·v)^−0.35   |   ΔP_fric = 4·f_PC·(MD/D)·ρ_m·v_m² / (2·gc·144)',
        ref: 'Empirical energy-loss correlation relating Fanning friction factor f_PC (bounded [0.005, 0.06]) to total mass flux divided by tubing ID.',
      },
      {
        key: 'hagedorn_brown',
        group: 'VLP',
        title: '9. Hagedorn–Brown (1965) Slip Holdup VLP',
        math: 'N_Lv = 1.938·v_sl·(ρ_L/30)^0.25   |   H_L ≥ λ_L   |   ρ_s = H_L·ρ_L + (1 − H_L)·ρ_g   |   ΔP_fric ∝ (ρ_ns²/ρ_s)·v_m²',
        ref: 'Accounts for liquid-gas velocity slip (H_L > λ_L) at low gas velocity numbers N_gv, raising hydrostatic pressure gradient ρ_s.',
      },
      {
        key: 'beggs_brill',
        group: 'VLP',
        title: '10. Beggs & Brill (1973) Inclination-Aware VLP & Nodal Pt',
        math: 'N_Fr = v_m²/(g·D)   |   H_L(0) = a·λ_L^b / N_Fr^c   |   H_L(θ) = H_L(0)·[1 + 0.3·(sin 1.8θ − ⅓ sin³ 1.8θ)]   |   f_tp = f_ns·e^S',
        ref: 'Maps Segregated, Transition, Intermittent, and Distributed flow regimes via L1–L4, applies two-phase friction multiplier e^S (y = λ_L/H_L²), and solves Nodal Pwf,IPR(q*) = Pwf,VLP(q*).',
      },
    ],
    choke: [
      {
        title: 'Critical Multiphase Choke Flow Family',
        math: 'P_wh = C · q_L · GLR^m / S^n   (Gilbert: C=10, m=0.546, n=1.89)',
        ref: 'Critical sonic flow assumed when downstream/upstream pressure ratio < ~0.55. Compares Gilbert (1954), Ros (1960), Baxendell (1957), and Achong (1961).',
      },
    ],
    tubing: [
      {
        title: 'Production Ratios & Multiphase Tubing Traverse',
        math: 'dP/dL = ρ_mix·g·cos(θ) + f·ρ_mix·v_m² / (2·ID)   |   BOE/d = q_oil + q_gas [Mscf/d] / 6',
        ref: 'Homogeneous no-slip holdup density combined with Darcy-Weisbach friction factor integrated along tubing MD/TVD.',
      },
    ],
    separator: [
      {
        title: 'API Spec 12J Two-Phase Separator Sizing',
        math: 'v_g,max = K · √[(ρ_L − ρ_g) / ρ_g]   (Souders-Brown)   |   V_liq = q_L · t_retention',
        ref: 'Checks both gas mist-extraction velocity and liquid residence time; rounds up to standard 6-inch shell ID increments.',
      },
    ],
  };

  let studyMeta = { ...DEFAULT_META };
  let savedCases = [];

  function loadStorage() {
    try {
      const m = JSON.parse(localStorage.getItem(STORAGE_META) || 'null');
      if (m && typeof m === 'object') studyMeta = { ...DEFAULT_META, ...m };
    } catch (_) { /* ignore */ }
    try {
      const c = JSON.parse(localStorage.getItem(STORAGE_CASES) || '[]');
      if (Array.isArray(c)) savedCases = c;
    } catch (_) { savedCases = []; }
  }

  function persistMeta() {
    try { localStorage.setItem(STORAGE_META, JSON.stringify(studyMeta)); } catch (_) { /* ignore */ }
  }

  function persistCases() {
    try { localStorage.setItem(STORAGE_CASES, JSON.stringify(savedCases)); } catch (_) { /* ignore */ }
    updateCaseCount();
  }

  const MOON_SVG = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 10.2A5.8 5.8 0 0 1 5.8 2.5a5.8 5.8 0 1 0 7.7 7.7Z"/></svg>';
  const SUN_SVG = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M12.6 3.4l-1.1 1.1M4.5 11.5l-1.1 1.1"/></svg>';

  let themeSwitchTimer = null;
  let drawerCloseTimer = null;

  function applyTheme(theme, reRender = false) {
    const t = theme === 'dark' ? 'dark' : 'light';
    if (reRender) {
      clearTimeout(themeSwitchTimer);
      document.documentElement.classList.add('theme-switching');
      themeSwitchTimer = setTimeout(() => {
        document.documentElement.classList.remove('theme-switching');
      }, 280);
    }
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem(STORAGE_THEME, t); } catch (_) { /* ignore */ }
    const btn = document.getElementById('btn-theme-toggle');
    if (btn) {
      const icon = document.getElementById('theme-icon');
      const lbl = btn.querySelector('.theme-label');
      if (icon) icon.innerHTML = t === 'dark' ? SUN_SVG : MOON_SVG;
      if (lbl) lbl.textContent = t === 'dark' ? 'Dawn' : 'Dark';
    }
    if (reRender && window.PetroApp && window.PetroApp.render) {
      window.PetroApp.render();
    }
  }

  function updateCaseCount() {
    const el = document.getElementById('cases-count');
    if (el) el.textContent = String(savedCases.length);
  }

  function activeToolLabel() {
    const A = window.PetroApp;
    if (!A) return '';
    const dMeta = A.DISCIPLINES[A.state.disc];
    const tMeta = dMeta?.tabs.find((x) => x.id === A.state.tool);
    return `${dMeta ? dMeta.title.replace(' Calculators', '') : ''} · ${tMeta ? tMeta.label : A.state.tool}`;
  }

  function renderStudyMetaBar() {
    const bar = document.getElementById('study-meta-bar');
    const A = window.PetroApp;
    if (!bar || !A) return;
    const esc = A.escapeHtml;
    const emailPart = studyMeta.email ? ` <span class="meta-k">(${esc(studyMeta.email)})</span>` : '';
    bar.innerHTML = `
      <span><span class="meta-k">Field:</span> <strong>${esc(studyMeta.field)}</strong></span>
      <span class="meta-sep">·</span>
      <span><span class="meta-k">Well:</span> <strong>${esc(studyMeta.well)}</strong></span>
      <span class="meta-sep">·</span>
      <span><span class="meta-k">Engineer:</span> ${esc(studyMeta.engineer)}${emailPart}</span>
      <button class="meta-edit-btn" type="button" data-open-meta>Edit</button>
      <button class="meta-edit-btn" type="button" data-lock-suite title="Lock suite and return to Home">Lock</button>
    `;
    bar.querySelectorAll('[data-open-meta]').forEach((el) => {
      el.addEventListener('click', openMetaDrawer);
    });
    bar.querySelectorAll('[data-lock-suite]').forEach((el) => {
      el.addEventListener('click', () => {
        if (window.PetroApp?.lockSuite) window.PetroApp.lockSuite();
      });
    });
  }

  function updatePrintHeader() {
    const ph = document.getElementById('print-report-header');
    const A = window.PetroApp;
    if (!ph || !A) return;
    const esc = A.escapeHtml;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
    const emailSuffix = studyMeta.email ? ` (${esc(studyMeta.email)})` : '';
    ph.innerHTML = `
      <div>
        <div class="print-title">Oil &amp; Gas Technical Calculator — Engineering Calculation Sheet</div>
        <div class="print-sub">${esc(activeToolLabel())} &nbsp;|&nbsp; Units: ${A.isSI() ? 'SI / Metric' : 'Oilfield'}</div>
      </div>
      <div style="text-align:right;" class="print-sub">
        <div><strong>Field:</strong> ${esc(studyMeta.field)} &nbsp;·&nbsp; <strong>Well:</strong> ${esc(studyMeta.well)}</div>
        <div><strong>Engineer:</strong> ${esc(studyMeta.engineer)}${emailSuffix} &nbsp;·&nbsp; ${nowStr}</div>
      </div>
    `;
  }

  /* ── Drawer Shell ──────────────────────────────────────────────── */
  function openDrawer(title, bodyHtml, bindFn) {
    const backdrop = document.getElementById('drawer-backdrop');
    const drawer = document.getElementById('workspace-drawer');
    const titleEl = document.getElementById('drawer-title');
    const bodyEl = document.getElementById('drawer-body');
    if (!backdrop || !drawer || !titleEl || !bodyEl) return;
    clearTimeout(drawerCloseTimer);
    titleEl.textContent = title;
    bodyEl.innerHTML = bodyHtml;
    backdrop.hidden = false;
    drawer.hidden = false;
    void drawer.offsetWidth;
    backdrop.classList.add('is-open');
    drawer.classList.add('is-open');
    if (bindFn) bindFn(bodyEl);
  }

  function closeDrawer() {
    const backdrop = document.getElementById('drawer-backdrop');
    const drawer = document.getElementById('workspace-drawer');
    if (!backdrop || !drawer) return;
    clearTimeout(drawerCloseTimer);
    backdrop.classList.remove('is-open');
    drawer.classList.remove('is-open');
    drawerCloseTimer = setTimeout(() => {
      if (!drawer.classList.contains('is-open')) {
        backdrop.hidden = true;
        drawer.hidden = true;
      }
    }, 230);
  }

  function openMetaDrawer() {
    const A = window.PetroApp;
    const esc = A.escapeHtml;
    openDrawer('Project & Well Metadata', `
      <div class="drawer-section">
        <h3 class="drawer-section-title">Study Identification (Printed on Reports &amp; Exports)</h3>
        <div class="form-grid">
          <div class="field"><label for="meta-field">Field / Asset</label><input id="meta-field" type="text" value="${esc(studyMeta.field)}" /></div>
          <div class="field"><label for="meta-well">Well Name</label><input id="meta-well" type="text" value="${esc(studyMeta.well)}" /></div>
          <div class="field"><label for="meta-eng">Engineer</label><input id="meta-eng" type="text" value="${esc(studyMeta.engineer)}" /></div>
          <div class="field"><label for="meta-comp">Study / Dept</label><input id="meta-comp" type="text" value="${esc(studyMeta.company)}" /></div>
          <div class="field full"><label for="meta-email">Email ID</label><input id="meta-email" type="email" value="${esc(studyMeta.email || '')}" readonly style="opacity:0.75;" /></div>
        </div>
        <div class="btn-row" style="margin-top:6px;">
          <button id="btn-save-meta" class="btn btn-primary btn-sm" type="button">Apply Metadata</button>
        </div>
      </div>
    `, (body) => {
      body.querySelector('#btn-save-meta')?.addEventListener('click', () => {
        studyMeta.field = body.querySelector('#meta-field').value.trim() || DEFAULT_META.field;
        studyMeta.well = body.querySelector('#meta-well').value.trim() || DEFAULT_META.well;
        studyMeta.engineer = body.querySelector('#meta-eng').value.trim() || DEFAULT_META.engineer;
        studyMeta.company = body.querySelector('#meta-comp').value.trim() || DEFAULT_META.company;
        persistMeta();
        renderStudyMetaBar();
        updatePrintHeader();
        closeDrawer();
        A.showToast('Updated study metadata');
      });
    });
  }

  function openCasesDrawer() {
    const A = window.PetroApp;
    const esc = A.escapeHtml;
    const curDisc = A.state.disc;
    const curTool = A.state.tool;
    const matching = savedCases.filter((c) => c.disc === curDisc && c.tool === curTool);
    const others = savedCases.filter((c) => !(c.disc === curDisc && c.tool === curTool));

    const cardHtml = (c) => `
      <div class="case-card">
        <div class="case-card-top">
          <span class="case-name">${esc(c.name)}</span>
          <span class="case-meta">${esc(c.disc)}/${esc(c.tool)} · ${esc(c.unit === 'si' ? 'SI' : 'Field')}</span>
        </div>
        <div class="case-meta">${esc(c.field || '')} · ${esc(c.well || '')} · ${esc(c.savedAt || '')}</div>
        ${c.note ? `<div class="case-note">${esc(c.note)}</div>` : ''}
        <div class="btn-row" style="margin-top:4px;">
          <button class="btn btn-sm btn-primary" data-case-load="${esc(c.id)}" type="button">Load Case</button>
          <button class="btn btn-sm" data-case-del="${esc(c.id)}" type="button">Delete</button>
        </div>
      </div>
    `;

    openDrawer('Saved Cases & Project File', `
      <div class="drawer-section">
        <h3 class="drawer-section-title">Save Active Module Snapshot</h3>
        <div style="font-size:12px;color:var(--text-secondary);">Active: <strong>${esc(activeToolLabel())}</strong> (${A.isSI() ? 'SI / Metric' : 'Oilfield'})</div>
        <div class="field"><label for="case-name-inp">Case Name</label><input id="case-name-inp" type="text" placeholder="e.g. Base Case — Lower Sand" /></div>
        <div class="field"><label for="case-note-inp">Engineering Notes (optional)</label><input id="case-note-inp" type="text" placeholder="Assumptions, well test date, etc." /></div>
        <div class="btn-row">
          <button id="btn-case-save" class="btn btn-primary btn-sm" type="button">Save Current Case</button>
        </div>
      </div>

      <div class="drawer-section">
        <h3 class="drawer-section-title">Cases for Current Module (${matching.length})</h3>
        ${matching.length ? matching.map(cardHtml).join('') : '<div style="font-size:12px;color:var(--text-muted);">No saved cases for this calculator yet.</div>'}
      </div>

      ${others.length ? `
        <div class="drawer-section">
          <h3 class="drawer-section-title">Other Saved Cases (${others.length})</h3>
          ${others.map(cardHtml).join('')}
        </div>
      ` : ''}

      <div class="drawer-section">
        <h3 class="drawer-section-title">Project Workspace File (.json)</h3>
        <div style="font-size:12px;color:var(--text-secondary);">Export or reload your complete Reservoir + Drilling + Production study, metadata, and saved cases.</div>
        <div class="btn-row">
          <button id="btn-proj-export" class="btn btn-sm" type="button">Export Project (.json)</button>
          <button id="btn-proj-import" class="btn btn-sm" type="button">Import Project (.json)</button>
          <input id="inp-proj-import" type="file" accept=".json,application/json" hidden />
        </div>
      </div>
    `, (body) => {
      body.querySelector('#btn-case-save')?.addEventListener('click', () => {
        const nameInp = body.querySelector('#case-name-inp');
        const noteInp = body.querySelector('#case-note-inp');
        const snap = A.getToolSnapshot(curDisc, curTool);
        if (!snap) return;
        const name = (nameInp.value || '').trim() || `${curTool} case #${matching.length + 1}`;
        savedCases.unshift({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name,
          note: (noteInp.value || '').trim(),
          disc: curDisc,
          tool: curTool,
          unit: A.state.unit,
          field: studyMeta.field,
          well: studyMeta.well,
          savedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          data: snap,
        });
        persistCases();
        A.showToast(`Saved case: ${name}`);
        openCasesDrawer();
      });

      body.querySelectorAll('[data-case-load]').forEach((b) => {
        b.addEventListener('click', () => {
          const item = savedCases.find((x) => x.id === b.dataset.caseLoad);
          if (!item) return;
          A.state.disc = item.disc;
          A.state.tool = item.tool;
          if (item.unit === 'field' || item.unit === 'si') A.state.unit = item.unit;
          A.applyToolSnapshot(item.disc, item.tool, item.data);
          history.replaceState(null, '', `#${A.state.disc}/${A.state.tool}`);
          A.render();
          closeDrawer();
          A.showToast(`Loaded case: ${item.name}`);
        });
      });

      body.querySelectorAll('[data-case-del]').forEach((b) => {
        b.addEventListener('click', () => {
          savedCases = savedCases.filter((x) => x.id !== b.dataset.caseDel);
          persistCases();
          A.showToast('Deleted saved case');
          openCasesDrawer();
        });
      });

      body.querySelector('#btn-proj-export')?.addEventListener('click', () => {
        const payload = {
          app: 'Oil & Gas Calculators',
          version: '1.0',
          exportedAt: new Date().toISOString(),
          studyMeta,
          workspace: A.getAllSnapshot(),
          savedCases,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const slug = `${studyMeta.field}_${studyMeta.well}`.toLowerCase().replace(/[^a-z0-9]+/g, '_');
        a.href = url;
        a.download = `${slug || 'petro_study'}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        A.showToast(`Exported ${a.download}`);
      });

      const fileInp = body.querySelector('#inp-proj-import');
      body.querySelector('#btn-proj-import')?.addEventListener('click', () => fileInp?.click());
      fileInp?.addEventListener('change', (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result || '{}'));
            if (parsed.studyMeta) {
              studyMeta = { ...DEFAULT_META, ...parsed.studyMeta };
              persistMeta();
              renderStudyMetaBar();
            }
            if (Array.isArray(parsed.savedCases)) {
              savedCases = parsed.savedCases;
              persistCases();
            }
            if (parsed.workspace) A.applyAllSnapshot(parsed.workspace);
            closeDrawer();
            A.showToast(`Imported study: ${f.name}`);
          } catch (err) {
            A.showToast(`Invalid project JSON: ${err.message}`);
          }
        };
        reader.readAsText(f);
      });
    });
  }

  function openEquationsDrawer() {
    const A = window.PetroApp;
    const esc = A.escapeHtml;
    const tool = A.state.tool;
    const list = EQUATION_DOCS[tool] || [];
    openDrawer(`Equations & Standards — ${activeToolLabel()}`, `
      <div class="drawer-section">
        <h3 class="drawer-section-title">Governing Equations &amp; Correlation Basis</h3>
        ${list.map((eq) => `
          <div class="eq-card">
            <div class="eq-title">${esc(eq.title)}</div>
            <div class="eq-math">${esc(eq.math)}</div>
            <div class="eq-ref">${esc(eq.ref)}</div>
          </div>
        `).join('')}
      </div>
      <div class="drawer-section">
        <h3 class="drawer-section-title">Quality Assurance &amp; Unit Consistency</h3>
        <div style="font-size:12px;color:var(--text-secondary);line-height:1.5;">
          All calculations store canonical Oilfield values internally to avoid round-trip conversion drift when toggling <strong>Oilfield ↔ SI / Metric</strong>, and are automatically verified against the Python <code>petrocalc</code> test suite via CI parity checks.
        </div>
      </div>
    `);
  }

  function init() {
    loadStorage();
    let savedTheme = 'light';
    try { savedTheme = localStorage.getItem(STORAGE_THEME) || 'light'; } catch (_) { /* ignore */ }
    applyTheme(savedTheme, false);
    updateCaseCount();

    document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
      window.PetroApp?.showToast(`Switched to ${next === 'dark' ? 'Dark Workstation' : 'Light'} mode`);
    });

    document.getElementById('btn-cases')?.addEventListener('click', openCasesDrawer);
    document.getElementById('btn-equations')?.addEventListener('click', openEquationsDrawer);
    document.getElementById('btn-print')?.addEventListener('click', () => {
      updatePrintHeader();
      window.print();
    });
    document.getElementById('btn-reset-tool')?.addEventListener('click', () => {
      if (window.PetroApp?.resetCurrentTool()) {
        window.PetroApp.showToast(`Restored defaults for ${activeToolLabel()}`);
      }
    });
    document.getElementById('drawer-close')?.addEventListener('click', closeDrawer);
    document.getElementById('drawer-backdrop')?.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDrawer();
    });

    window.addEventListener('beforeprint', updatePrintHeader);
    renderStudyMetaBar();
    updatePrintHeader();
  }

  window.PetroWorkspace = {
    init,
    hasCustomMeta() {
      try { return Boolean(localStorage.getItem(STORAGE_META)); } catch (_) { return false; }
    },
    getMeta() {
      return { ...studyMeta };
    },
    setMeta(nextMeta = {}) {
      studyMeta = {
        field: (nextMeta.field || '').trim() || DEFAULT_META.field,
        well: (nextMeta.well || '').trim() || DEFAULT_META.well,
        engineer: (nextMeta.engineer || '').trim() || DEFAULT_META.engineer,
        email: (nextMeta.email || '').trim(),
        company: (nextMeta.company || '').trim() || DEFAULT_META.company,
      };
      persistMeta();
      renderStudyMetaBar();
      updatePrintHeader();
      return { ...studyMeta };
    },
    getEquations(tool) {
      return EQUATION_DOCS[tool] || [];
    },
    onRender() {
      renderStudyMetaBar();
      updatePrintHeader();
    },
  };
})();
