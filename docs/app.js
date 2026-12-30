/* Oil & Gas Technical Calculator v0.2 — Interactive Reservoir Engineering Workbench */
(function () {
  'use strict';

  const U = window.PetroUnits;
  const C = window.PetroCalc;

  const FLUID_META = {
    dry_gas: { label: 'Dry Gas', color: '#1b7a54', kind: 'gas' },
    wet_gas: { label: 'Wet Gas', color: '#0b7d72', kind: 'gas' },
    retrograde_condensate: { label: 'Retrograde Condensate', color: '#0b5d6b', kind: 'gas' },
    black_oil: { label: 'Black Oil', color: '#b2630e', kind: 'oil' },
    volatile_oil: { label: 'Volatile Oil', color: '#c44d1e', kind: 'oil' },
    near_critical_oil: { label: 'Near-Critical Oil', color: '#9c2d41', kind: 'oil' },
  };

  const state = {
    view: 'home', // 'home' | 'app'
    homeStartDisc: 'reservoir',
    unit: 'field', // 'field' | 'si'
    tool: 'volumetrics',

    vol: {
      fluid: 'oil',
      areaAcres: 640,
      netPayFt: 35,
      porosityPct: 21,
      swPct: 24,
      bo: 1.28,
      rfPct: 35,
      gasBgMode: 'ptz',
      pressurePsia: 3500,
      temperatureF: 185,
      zFactor: 0.89,
      bgRcfScf: 0.0048,
      gasRfPct: 78,
      sensitivityPct: 15,
      mode: 'deterministic', // 'deterministic' | 'monte_carlo'
      mcTarget: 'recoverable', // 'recoverable' | 'in_place'
      mcIterations: 5000,
      mcSeed: 42,
      mcBins: 24,
      mcCorr: { phiSw: 0.0, phiH: 0.0, aH: 0.0 },
      mc: {
        area: { dist: 'triangular', low: 500, mode: 640, high: 820 },
        netPay: { dist: 'triangular', low: 25, mode: 35, high: 48 },
        porosity: { dist: 'normal', low: 16, mode: 21, high: 26 },
        sw: { dist: 'triangular', low: 18, mode: 24, high: 30 },
        bo: { dist: 'triangular', low: 1.20, mode: 1.28, high: 1.38 },
        oilRf: { dist: 'triangular', low: 25, mode: 35, high: 45 },
        bg: { dist: 'triangular', low: 0.0040, mode: 0.0045, high: 0.0052 },
        gasRf: { dist: 'triangular', low: 65, mode: 78, high: 88 },
      },
    },

    pvt: {
      fluidType: 'black_oil',
      // Gas params
      pressurePsia: 3200,
      temperatureF: 190,
      gasGravity: 0.72,
      yCo2Pct: 2.0,
      yH2sPct: 0.0,
      cgrStbMmscf: 35,
      condensateApi: 54,
      dewPointPsia: 3800,
      // Oil params
      api: 34,
      rsInitial: 620,
      pMaxPsia: 6500,
    },

    dca: {
      model: 'arps_hyp', // 'arps_exp' | 'arps_hyp' | 'arps_harm' | 'ple' | 'duong'
      fluid: 'oil',
      qi: 1000,
      diPct: 38,
      b: 0.65,
      dMinPct: 7,
      d1Day: 0.035,
      pleN: 0.35,
      dInfDay: 0.00015,
      duongA: 1.10,
      duongM: 1.14,
      qEcon: 25,
      tMaxYr: 20,
      logScale: false,
      showCum: true,
      fitFromPeak: true,
      overlayFits: true,
      visibleFits: { arps_exp: true, arps_hyp: true, arps_harm: true, ple: true, duong: true },
      history: null, // null or [{ tYr, rate }]
      uploadStatus: '',
      sheetNames: [],
      sheetIndex: 0,
    },

    wb: {
      fluid: 'oil',
      regime: 'transient', // 'transient' | 'pseudo_steady_state' | 'steady_state'
      skinMode: 'hawkins', // 'hawkins' | 'direct'
      kMd: 45,
      hFt: 32,
      pResPsia: 3200,
      pwfPsia: 2100,
      muCp: 1.4,
      bo: 1.25,
      muGCp: 0.019,
      zAvg: 0.88,
      temperatureF: 185,
      reFt: 1050,
      rwFt: 0.354,
      skin: 2.0,
      kSkinMd: 12,
      rSkinFt: 4.5,
      timeHr: 72,
      porosityPct: 20,
      ct1Psi: 1.5e-5,
    },

    gen: {
      mode: 'mdt', // 'mdt' | 'pvt_utils'
      uploadStatus: '',
      mdtPoints: [
        { zone: 'Gas Cap', tvdFt: 7380, pressurePsia: 3488, mobility: 82 },
        { zone: 'Gas Cap', tvdFt: 7450, pressurePsia: 3495, mobility: 95 },
        { zone: 'Gas Cap', tvdFt: 7530, pressurePsia: 3503, mobility: 78 },
        { zone: 'Oil Leg', tvdFt: 7660, pressurePsia: 3529, mobility: 28 },
        { zone: 'Oil Leg', tvdFt: 7740, pressurePsia: 3555, mobility: 34 },
        { zone: 'Oil Leg', tvdFt: 7830, pressurePsia: 3584, mobility: 24 },
        { zone: 'Aquifer', tvdFt: 7980, pressurePsia: 3642, mobility: 45 },
        { zone: 'Aquifer', tvdFt: 8060, pressurePsia: 3678, mobility: 51 },
        { zone: 'Aquifer', tvdFt: 8140, pressurePsia: 3714, mobility: 48 },
      ],
      utils: {
        api: 35.0,
        sg: 141.5 / (35.0 + 131.5),
        gasGravity: 0.72,
        mwPpg: 10.2,
        hydTvdFt: 9500,
        tSurfF: 78,
        bhtF: 235,
        totalTvdFt: 10000,
        targetTvdFt: 7800,
        screenGor: 1950,
        screenApi: 42,
        screenBo: 1.65,
      },
    },
  };

  const cloneData = (obj) => JSON.parse(JSON.stringify(obj));
  const DEFAULT_RES_SNAPSHOT = cloneData({
    vol: state.vol, pvt: state.pvt, dca: state.dca, wb: state.wb, gen: state.gen,
  });
  const RES_TOOL_KEY = { volumetrics: 'vol', pvt: 'pvt', dca: 'dca', wellbore: 'wb', general: 'gen' };

  /* ── Presets ───────────────────────────────────────────────────── */
  const FLUID_DEFAULTS = {
    dry_gas: { pressurePsia: 2800, temperatureF: 175, gasGravity: 0.62, yCo2Pct: 1.0, yH2sPct: 0, cgrStbMmscf: 0, pMaxPsia: 5500 },
    wet_gas: { pressurePsia: 3600, temperatureF: 210, gasGravity: 0.68, yCo2Pct: 1.5, yH2sPct: 0, cgrStbMmscf: 35, condensateApi: 55, pMaxPsia: 6500 },
    retrograde_condensate: { pressurePsia: 3200, temperatureF: 230, gasGravity: 0.73, yCo2Pct: 3.0, yH2sPct: 0.5, cgrStbMmscf: 110, condensateApi: 50, dewPointPsia: 4100, pMaxPsia: 7000 },
    black_oil: { pressurePsia: 3200, temperatureF: 185, api: 34, gasGravity: 0.72, rsInitial: 620, pMaxPsia: 6000 },
    volatile_oil: { pressurePsia: 4100, temperatureF: 225, api: 43, gasGravity: 0.79, rsInitial: 1900, pMaxPsia: 7000 },
    near_critical_oil: { pressurePsia: 4500, temperatureF: 245, api: 48, gasGravity: 0.84, rsInitial: 2650, pMaxPsia: 7500 },
  };

  const PRESETS = {
    volumetrics: [
      { label: 'Onshore Sandstone Oil', apply: () => Object.assign(state.vol, { fluid: 'oil', areaAcres: 640, netPayFt: 35, porosityPct: 21, swPct: 24, bo: 1.28, rfPct: 35 }) },
      { label: 'Carbonate Fractured Oil', apply: () => Object.assign(state.vol, { fluid: 'oil', areaAcres: 1200, netPayFt: 65, porosityPct: 12, swPct: 20, bo: 1.38, rfPct: 28 }) },
      { label: 'Offshore Dry Gas', apply: () => Object.assign(state.vol, { fluid: 'gas', gasBgMode: 'ptz', areaAcres: 1600, netPayFt: 52, porosityPct: 18, swPct: 22, pressurePsia: 4100, temperatureF: 205, zFactor: 0.92, gasRfPct: 80 }) },
    ],
    dca: [
      { label: 'Arps Exponential (b = 0)', apply: () => Object.assign(state.dca, { model: 'arps_exp', fluid: 'oil', qi: 650, diPct: 22, b: 0.0, dMinPct: 0, qEcon: 20, tMaxYr: 20 }) },
      { label: 'Arps Hyperbolic (0 < b < 1)', apply: () => Object.assign(state.dca, { model: 'arps_hyp', fluid: 'gas', qi: 4500, diPct: 40, b: 0.65, dMinPct: 6, qEcon: 150, tMaxYr: 20 }) },
      { label: 'Arps Harmonic (b = 1)', apply: () => Object.assign(state.dca, { model: 'arps_harm', fluid: 'oil', qi: 1100, diPct: 45, b: 1.0, dMinPct: 0, qEcon: 25, tMaxYr: 25 }) },
      { label: 'Arps Mod. Hyperbolic (Tight Oil)', apply: () => Object.assign(state.dca, { model: 'arps_hyp', fluid: 'oil', qi: 1200, diPct: 62, b: 0.85, dMinPct: 8, qEcon: 25, tMaxYr: 25 }) },
      { label: 'Shale Oil (PLE — Ilk)', apply: () => Object.assign(state.dca, { model: 'ple', fluid: 'oil', qi: 1200, d1Day: 0.035, pleN: 0.35, dInfDay: 0.00015, qEcon: 25, tMaxYr: 20 }) },
      { label: 'Tight Gas (Duong 2011)', apply: () => Object.assign(state.dca, { model: 'duong', fluid: 'gas', qi: 5500, duongA: 1.10, duongM: 1.14, qEcon: 150, tMaxYr: 20 }) },
    ],
    wellbore: [
      { label: 'Damaged Oil (Hawkins s>0)', apply: () => Object.assign(state.wb, { fluid: 'oil', regime: 'transient', skinMode: 'hawkins', kMd: 45, kSkinMd: 12, rSkinFt: 4.5, hFt: 32, pResPsia: 3200, pwfPsia: 2100, muCp: 1.4, bo: 1.25, reFt: 1050, rwFt: 0.354, timeHr: 72 }) },
      { label: 'Acidized Oil (Hawkins s<0)', apply: () => Object.assign(state.wb, { fluid: 'oil', regime: 'pseudo_steady_state', skinMode: 'hawkins', kMd: 18, kSkinMd: 75, rSkinFt: 8.0, hFt: 40, pResPsia: 3000, pwfPsia: 1900, muCp: 1.8, bo: 1.22, reFt: 1000, rwFt: 0.354 }) },
      { label: 'Transient Gas Well', apply: () => Object.assign(state.wb, { fluid: 'gas', regime: 'transient', skinMode: 'hawkins', kMd: 8, kSkinMd: 35, rSkinFt: 10.0, hFt: 48, pResPsia: 3600, pwfPsia: 1850, muGCp: 0.019, zAvg: 0.89, temperatureF: 195, reFt: 1500, rwFt: 0.354, timeHr: 120, porosityPct: 16, ct1Psi: 2.5e-4 }) },
    ],
  };

  /* ── Formatting & Unit Helpers ─────────────────────────────────── */
  const isSI = () => state.unit === 'si';

  const unitLabel = {
    area: () => (isSI() ? 'ha' : 'acres'),
    len: () => (isSI() ? 'm' : 'ft'),
    press: () => (isSI() ? 'bar' : 'psia'),
    dp: () => (isSI() ? 'bar' : 'psi'),
    temp: () => (isSI() ? '°C' : '°F'),
    bo: () => (isSI() ? 'rm³/sm³' : 'rb/STB'),
    bg: () => (isSI() ? 'rm³/sm³' : 'rcf/scf'),
    mu: () => (isSI() ? 'mPa·s' : 'cP'),
    oilRate: () => (isSI() ? 'sm³/d' : 'STB/d'),
    gasRate: () => (isSI() ? '10³ sm³/d' : 'Mscf/d'),
    oilVolMM: () => (isSI() ? '10⁶ sm³' : 'MMSTB'),
    gasVolBcf: () => (isSI() ? '10⁶ sm³' : 'Bcf'),
    oilVol: () => (isSI() ? 'sm³' : 'STB'),
    density: () => (isSI() ? 'kg/m³' : 'lb/ft³'),
    comp: () => (isSI() ? '1/bar' : '1/psi'),
    pi: () => (isSI() ? 'sm³/(d·bar)' : 'STB/(d·psi)'),
    gor: () => (isSI() ? 'sm³/sm³' : 'scf/STB'),
    grad: () => (isSI() ? 'bar/m' : 'psi/ft'),
  };

  const toDisp = {
    area: (v) => (isSI() ? U.acreToHa(v) : v),
    len: (v) => (isSI() ? U.ftToM(v) : v),
    press: (v) => (isSI() ? U.psiToBar(v) : v),
    temp: (v) => (isSI() ? U.fToC(v) : v),
    oilRate: (v) => (isSI() ? U.stbToSm3(v) : v),
    gasRate: (v) => (isSI() ? U.mscfToE3Sm3(v) : v),
    oilVol: (v) => (isSI() ? U.stbToSm3(v) : v),
    oilVolMM: (v) => (isSI() ? U.stbToSm3(v) : v),
    gasVolBcf: (v) => (isSI() ? U.bcfToE6Sm3(v) : v),
    density: (v) => (isSI() ? U.lbft3ToKgm3(v) : v),
    comp: (v) => (isSI() ? U.invPsiToInvBar(v) : v),
    pi: (v) => (isSI() ? U.piFieldToSi(v) : v),
    gor: (v) => (isSI() ? U.gorFieldToSi(v) : v),
    grad: (v) => (isSI() ? v * (U.PSI_TO_BAR / U.FT_TO_M) : v),
  };

  const fromDisp = {
    area: (v) => (isSI() ? U.haToAcre(v) : v),
    len: (v) => (isSI() ? U.mToFt(v) : v),
    press: (v) => (isSI() ? U.barToPsi(v) : v),
    temp: (v) => (isSI() ? U.cToF(v) : v),
    oilRate: (v) => (isSI() ? U.sm3ToStb(v) : v),
    gasRate: (v) => (isSI() ? U.e3Sm3ToMscf(v) : v),
    oilVolMM: (v) => (isSI() ? U.sm3ToStb(v) : v),
    gasVolBcf: (v) => (isSI() ? U.e6Sm3ToBcf(v) : v),
    comp: (v) => (isSI() ? U.invBarToInvPsi(v) : v),
    gor: (v) => (isSI() ? U.gorSiToField(v) : v),
  };

  function fmt(n, digits = 2) {
    if (n === null || n === undefined || !Number.isFinite(n)) return '—';
    const abs = Math.abs(n);
    if (abs > 0 && (abs < 1e-4 || abs >= 1e9)) return n.toExponential(3);
    return n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  }

  function fmtInput(n, digits = 4) {
    if (!Number.isFinite(n)) return '';
    return Number(n.toPrecision(digits < 4 ? 4 : 5)).toString();
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function downloadCsv(filename, rows) {
    const csv = rows.map((r) => r.map((v) => (typeof v === 'string' && v.includes(',') ? `"${v}"` : v)).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${filename}`);
  }

  function copySummary(lines) {
    navigator.clipboard?.writeText(lines.join('\n')).then(
      () => showToast('Summary copied to clipboard'),
      () => showToast('Copy not permitted in this browser context')
    );
  }

  /* ── SVG Chart Helpers ─────────────────────────────────────────── */
  function svgTicks(min, max, count = 5) {
    if (max <= min) return [min];
    const rawStep = (max - min) / Math.max(1, count - 1);
    const mag = 10 ** Math.floor(Math.log10(rawStep));
    const norm = rawStep / mag;
    let niceNorm = 1;
    if (norm <= 1) niceNorm = 1;
    else if (norm <= 2) niceNorm = 2;
    else if (norm <= 2.5) niceNorm = 2.5;
    else if (norm <= 5) niceNorm = 5;
    else niceNorm = 10;
    const step = niceNorm * mag;
    const start = Math.floor(min / step) * step;
    const end = Math.ceil(max / step) * step;
    const ticks = [];
    for (let v = start; v <= end + step * 0.001; v += step) ticks.push(Math.abs(v) < 1e-12 ? 0 : v);
    return ticks;
  }

  const chartRegistry = new Map();
  let chartSeq = 0;
  const chartDataRegistry = new Map();
  let chartExportSeq = 0;

  function registerChartExport(sheets, suggestedName) {
    const id = `ce-${++chartExportSeq}`;
    chartDataRegistry.set(id, { sheets, suggestedName });
    return id;
  }

  function buildLineChartSheets({ xLabel, yLabel, series, scatter, secondary }) {
    const namedSeries = series.map((s, idx) => ({
      name: s.name || (series.length === 1 ? yLabel : `Series ${idx + 1}`),
      points: s.points || [],
    }));
    const allLineSeries = secondary
      ? [...namedSeries, { name: secondary.label || 'Secondary', points: secondary.points || [] }]
      : namedSeries;

    const first = allLineSeries[0];
    const sharedX = first && allLineSeries.every((s) =>
      s.points.length === first.points.length
      && s.points.every((p, i) => Math.abs(p.x - first.points[i].x) <= 1e-9 * Math.max(1, Math.abs(p.x)))
    );

    const sheets = [];
    if (sharedX && first && first.points.length > 0) {
      const headers = [xLabel || 'X', ...allLineSeries.map((s) => s.name)];
      const rows = first.points.map((p, i) => [p.x, ...allLineSeries.map((s) => s.points[i].y)]);
      sheets.push({ name: 'Plot Data', rows: [headers, ...rows] });
    } else {
      allLineSeries.forEach((s) => {
        if (!s.points.length) return;
        const headers = [xLabel || 'X', s.name];
        const rows = s.points.map((p) => [p.x, p.y]);
        sheets.push({ name: s.name, rows: [headers, ...rows] });
      });
    }

    if (scatter && scatter.length > 0) {
      const sRows = scatter.map((p) => [p.x, p.y]);
      sheets.push({ name: 'Data Points', rows: [[xLabel || 'X', yLabel || 'Y'], ...sRows] });
    }
    return sheets;
  }

  function injectChartExportBars(ws) {
    const EX = window.PetroExport;
    if (!ws || !EX) return;
    ws.querySelectorAll('.chart-wrap').forEach((wrap) => {
      const svg = wrap.querySelector('svg');
      if (!svg) return;
      if (wrap.nextElementSibling && wrap.nextElementSibling.classList?.contains('chart-export-bar')) return;

      const panel = wrap.closest('.panel');
      const titleEl = panel?.querySelector('.panel-title');
      const titleText = (titleEl?.textContent || svg.getAttribute('aria-label') || 'Chart').trim();
      const exportId = svg.dataset.exportId || '';
      const exportEntry = exportId ? chartDataRegistry.get(exportId) : null;
      const baseName = `${state.disc}_${state.tool}_${titleText}`;

      const bar = document.createElement('div');
      bar.className = 'chart-export-bar';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'Export plot');

      const lbl = document.createElement('span');
      lbl.className = 'chart-export-label';
      lbl.textContent = 'Export:';
      bar.appendChild(lbl);

      const makeBtn = (text, cls, title, onClick) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `chart-export-btn ${cls}`;
        b.textContent = text;
        b.title = title;
        b.addEventListener('click', onClick);
        return b;
      };

      bar.appendChild(makeBtn('PNG', 'png', 'Export plot as crisp 2× PNG image', async () => {
        try {
          const fname = await EX.exportSvgToImage(svg, 'png', baseName, titleText);
          showToast(`Saved ${fname}`);
        } catch (err) {
          showToast(`PNG export failed: ${err.message}`);
        }
      }));

      bar.appendChild(makeBtn('JPG', 'jpg', 'Export plot as JPEG image (white background)', async () => {
        try {
          const fname = await EX.exportSvgToImage(svg, 'jpeg', baseName, titleText);
          showToast(`Saved ${fname}`);
        } catch (err) {
          showToast(`JPEG export failed: ${err.message}`);
        }
      }));

      if (exportEntry && exportEntry.sheets && exportEntry.sheets.length) {
        bar.appendChild(makeBtn('Excel (.xlsx)', 'xlsx', 'Export plot data as Excel workbook (.xlsx)', () => {
          try {
            const fname = EX.exportSheetsToXlsx(`${EX.slugify(baseName)}.xlsx`, exportEntry.sheets);
            showToast(`Saved ${fname}`);
          } catch (err) {
            showToast(`Excel export failed: ${err.message}`);
          }
        }));
      }

      wrap.insertAdjacentElement('afterend', bar);
    });
  }

  function getTooltipEl() {
    return document.getElementById('chart-tooltip');
  }

  function hideChartTooltip() {
    const tt = getTooltipEl();
    if (tt) {
      tt.classList.remove('show');
      tt.setAttribute('aria-hidden', 'true');
    }
    document.querySelectorAll('.chart-hover').forEach((g) => { g.innerHTML = ''; });
  }

  function positionTooltip(clientX, clientY, html) {
    const tt = getTooltipEl();
    if (!tt) return;
    tt.innerHTML = html;
    tt.classList.add('show');
    tt.setAttribute('aria-hidden', 'false');
    const pad = 14;
    const rect = tt.getBoundingClientRect();
    let left = clientX + pad;
    let top = clientY + pad;
    if (left + rect.width > window.innerWidth - 10) left = Math.max(8, clientX - rect.width - pad);
    if (top + rect.height > window.innerHeight - 10) top = Math.max(8, clientY - rect.height - pad);
    tt.style.left = `${left}px`;
    tt.style.top = `${top}px`;
  }

  function interpSeries(points, target, key = 'x', valKey = 'y') {
    if (!points || !points.length) return null;
    if (points.length === 1) return points[0][valKey];
    const asc = points[points.length - 1][key] >= points[0][key];
    const sorted = asc ? points : [...points].reverse();
    if (target <= sorted[0][key]) return sorted[0][valKey];
    if (target >= sorted[sorted.length - 1][key]) return sorted[sorted.length - 1][valKey];
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i], b = sorted[i + 1];
      if (target >= a[key] && target <= b[key]) {
        const span = b[key] - a[key];
        const t = span > 0 ? (target - a[key]) / span : 0;
        return a[valKey] + t * (b[valKey] - a[valKey]);
      }
    }
    return sorted[sorted.length - 1][valKey];
  }

  function fmtSmart(v) {
    if (!Number.isFinite(v)) return '—';
    const abs = Math.abs(v);
    if (abs === 0) return '0';
    if (abs < 0.01) return v.toExponential(2);
    if (abs < 2) return v.toFixed(4);
    if (abs < 20) return v.toFixed(2);
    if (abs < 1000) return v.toFixed(1);
    return Math.round(v).toLocaleString('en-US');
  }

  function isDarkTheme() {
    return document.documentElement.dataset.theme === 'dark';
  }

  function svgPalette() {
    if (isDarkTheme()) {
      return {
        canvas: '#121c25',
        frame: '#263645',
        gridY: '#1d2b38',
        gridX: '#1d2b38',
        axis: '#b7c5d1',
        tick: '#899aa8',
        ink: '#e6ecf2',
        accent: '#3a9ab0',
        amberText: '#e0ac48',
        tealText: '#58bcd0',
        casing: '#243442',
        mud: '#1a2733',
        formation: '#1f2a33',
      };
    }
    return {
      canvas: '#faf8f2',
      frame: '#dcd5c7',
      gridY: '#ebe6da',
      gridX: '#f2eee4',
      axis: '#4c5a65',
      tick: '#74808a',
      ink: '#1c262e',
      accent: '#1d5a6d',
      amberText: '#7c4514',
      tealText: '#1d5a6d',
      casing: '#d6dce0',
      mud: '#eef2f5',
      formation: '#e6dfd1',
    };
  }

  function renderTornadoChart(items, unitStr, baseVal) {
    const pal = svgPalette();
    const W = 620, H = 250, padL = 128, padR = 26, padT = 26, padB = 38;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const allMin = Math.min(...items.map((d) => d.low)), allMax = Math.max(...items.map((d) => d.high));
    const span = Math.max(1e-6, allMax - allMin);
    const xMin = Math.max(0, allMin - span * 0.1), xMax = allMax + span * 0.1;
    const sx = (v) => padL + ((v - xMin) / (xMax - xMin)) * plotW;
    const ticks = svgTicks(xMin, xMax, 5).filter((t) => t >= xMin && t <= xMax);
    const rowH = plotH / items.length, barH = Math.min(22, rowH * 0.62);

    const gridLines = ticks.map((t) => `
      <line x1="${sx(t).toFixed(1)}" y1="${padT}" x2="${sx(t).toFixed(1)}" y2="${H - padB}" stroke="${pal.gridY}" stroke-width="1"/>
      <text x="${sx(t).toFixed(1)}" y="${H - padB + 16}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10.5" fill="${pal.tick}">${fmt(t, t < 10 ? 2 : 1)}</text>
    `).join('');

    const bars = items.map((d, i) => {
      const cy = padT + i * rowH + rowH / 2, y = cy - barH / 2;
      const bx = sx(baseVal), lx = sx(d.low), hx = sx(d.high);
      const swing = Math.abs(d.high - d.low);
      return `
        <g class="tornado-row" data-t-param="${escapeHtml(d.parameter)}" data-t-low="${fmt(d.low, 2)}" data-t-base="${fmt(baseVal, 2)}" data-t-high="${fmt(d.high, 2)}" data-t-swing="${fmt(swing, 2)}" data-t-unit="${escapeHtml(unitStr)}">
          <rect class="tornado-hit" x="4" y="${(cy - rowH / 2).toFixed(1)}" width="${W - 8}" height="${rowH.toFixed(1)}" fill="transparent" rx="3"/>
          <text x="${padL - 10}" y="${cy + 4}" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="12" fill="${pal.axis}">${escapeHtml(d.parameter)}</text>
          <rect x="${Math.min(lx, bx).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.abs(bx - lx).toFixed(1)}" height="${barH.toFixed(1)}" rx="2" fill="#c97d2f" opacity="0.88"/>
          <rect x="${Math.min(bx, hx).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.abs(hx - bx).toFixed(1)}" height="${barH.toFixed(1)}" rx="2" fill="#0b5d6b" opacity="0.92"/>
          <text x="${(lx - 4).toFixed(1)}" y="${cy + 3.5}" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="9.5" fill="${pal.amberText}">${fmt(d.low, 2)}</text>
          <text x="${(hx + 4).toFixed(1)}" y="${cy + 3.5}" text-anchor="start" font-family="Arial, Helvetica, sans-serif" font-size="9.5" fill="${pal.tealText}">${fmt(d.high, 2)}</text>
        </g>
      `;
    }).join('');

    const exportId = registerChartExport([{
      name: 'Sensitivity Tornado',
      rows: [
        ['Parameter', `Downside (${unitStr})`, `Base (${unitStr})`, `Upside (${unitStr})`, `Total Swing (${unitStr})`],
        ...items.map((d) => [d.parameter, d.low, baseVal, d.high, Math.abs(d.high - d.low)]),
      ],
    }], 'tornado_sensitivity');

    return `
      <svg class="tornado-svg" data-export-id="${exportId}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Tornado sensitivity chart">
        ${gridLines}
        <line x1="${sx(baseVal).toFixed(1)}" y1="${padT - 4}" x2="${sx(baseVal).toFixed(1)}" y2="${H - padB}" stroke="${pal.ink}" stroke-width="1.5" stroke-dasharray="3 3"/>
        <text x="${sx(baseVal).toFixed(1)}" y="${padT - 9}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10" font-weight="600" fill="${pal.ink}">Base ${fmt(baseVal, 2)}</text>
        ${bars}
        <text x="${padL + plotW / 2}" y="${H - 6}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10.5" fill="${pal.tick}">Recoverable Oil (${unitStr})</text>
      </svg>
    `;
  }

  function renderHistogramChart(hist, stats, unitStr, xLabel, barColor = '#0b5d6b') {
    const pal = svgPalette();
    const W = 620, H = 256, padL = 52, padR = 24, padT = 38, padB = 40;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const xMin = hist[0].x0;
    const xMax = Math.max(xMin + 1e-6, hist[hist.length - 1].x1);
    const maxPct = Math.max(1, ...hist.map((b) => b.freqPct)) * 1.15;

    const sx = (v) => padL + ((v - xMin) / (xMax - xMin)) * plotW;
    const sy = (p) => padT + plotH - (p / maxPct) * plotH;

    const yTicks = svgTicks(0, maxPct, 5).filter((t) => t >= 0 && t <= maxPct);
    const xTicks = svgTicks(xMin, xMax, 6).filter((t) => t >= xMin - 1e-9 && t <= xMax + 1e-9);

    const grid = [
      ...yTicks.map((t) => `
        <line x1="${padL}" y1="${sy(t).toFixed(1)}" x2="${W - padR}" y2="${sy(t).toFixed(1)}" stroke="${pal.gridY}" stroke-width="1"/>
        <text x="${padL - 8}" y="${(sy(t) + 3.5).toFixed(1)}" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="10" fill="${pal.tick}">${fmt(t, t < 10 ? 1 : 0)}%</text>
      `),
      ...xTicks.map((t) => `
        <text x="${sx(t).toFixed(1)}" y="${H - padB + 15}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10" fill="${pal.tick}">${fmt(t, t < 10 ? 2 : 1)}</text>
      `),
    ].join('');

    const bars = hist.map((b) => {
      const bx = sx(b.x0);
      const bw = Math.max(1.5, sx(b.x1) - bx - 1.5);
      const by = sy(b.freqPct);
      const bh = Math.max(0, padT + plotH - by);
      return `
        <g class="hist-bar-group" data-h-lo="${fmt(b.x0, 2)}" data-h-hi="${fmt(b.x1, 2)}" data-h-cnt="${b.count.toLocaleString('en-US')}" data-h-pct="${fmt(b.freqPct, 2)}" data-h-exc="${fmt(b.exceedPct, 1)}" data-h-unit="${escapeHtml(unitStr)}">
          <rect x="${bx.toFixed(1)}" y="${padT}" width="${Math.max(1.5, sx(b.x1) - bx).toFixed(1)}" height="${plotH}" fill="transparent"/>
          <rect class="hist-bar" x="${(bx + 0.75).toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}" rx="1.5" fill="${barColor}" opacity="0.86"/>
        </g>
      `;
    }).join('');

    // Place vertical markers with two-tier collision-avoiding labels
    const rawMarkers = [
      { key: 'P90', val: stats.p90, color: '#c97d2f', dash: '4 3' },
      { key: 'P50', val: stats.p50, color: pal.ink, dash: '4 3' },
      { key: 'Mean', val: stats.mean, color: isDarkTheme() ? '#b794f4' : '#6b3fa0', dash: '2 2' },
      { key: 'P10', val: stats.p10, color: isDarkTheme() ? '#34b27b' : '#1b7a54', dash: '4 3' },
    ].filter((m) => Number.isFinite(m.val) && m.val >= xMin && m.val <= xMax)
     .sort((a, b) => a.val - b.val);

    const rowLastX = [-1000, -1000];
    const markersSvg = rawMarkers.map((m) => {
      const mx = sx(m.val);
      const label = `${m.key} ${fmt(m.val, m.val < 10 ? 2 : 1)}`;
      const estW = label.length * 5.6 + 8;
      let row = 0;
      if (mx - estW / 2 < rowLastX[0] + 6) {
        if (mx - estW / 2 >= rowLastX[1] + 6) row = 1;
        else row = rowLastX[0] <= rowLastX[1] ? 0 : 1;
      }
      const lx = Math.min(W - padR - estW / 2, Math.max(padL + estW / 2, mx));
      rowLastX[row] = lx + estW / 2;
      const ly = row === 0 ? 13 : 27;
      return `
        <line x1="${mx.toFixed(1)}" y1="${padT}" x2="${mx.toFixed(1)}" y2="${H - padB}" stroke="${m.color}" stroke-width="1.5" stroke-dasharray="${m.dash}"/>
        <line x1="${mx.toFixed(1)}" y1="${ly + 3}" x2="${mx.toFixed(1)}" y2="${padT}" stroke="${m.color}" stroke-width="0.9" opacity="0.5"/>
        <text x="${lx.toFixed(1)}" y="${ly}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="9.5" font-weight="600" fill="${m.color}">${escapeHtml(label)}</text>
      `;
    }).join('');

    const exportId = registerChartExport([
      {
        name: 'Histogram (PDF)',
        rows: [
          [`Bin Low (${unitStr})`, `Bin High (${unitStr})`, `Midpoint (${unitStr})`, 'Trials (Count)', 'Frequency (%)', 'Exceedance Mid (%)'],
          ...hist.map((b) => [b.x0, b.x1, b.mid, b.count, b.freqPct, b.exceedPct]),
        ],
      },
      {
        name: 'SPE-PRMS Summary',
        rows: [
          ['Metric', `Value (${unitStr})`],
          ['P99 (Min 1%)', stats.p99],
          ['P90 (Low / 1P)', stats.p90],
          ['P75', stats.p75],
          ['P50 (Median / 2P)', stats.p50],
          ['P25', stats.p25],
          ['P10 (High / 3P)', stats.p10],
          ['P01 (Max 1%)', stats.p01],
          ['Mean', stats.mean],
          ['Std Dev', stats.std],
          ['Min', stats.min],
          ['Max', stats.max],
          ['P10 / P90 Ratio', stats.p10P90Ratio],
        ],
      },
    ], 'mc_histogram');

    return `
      <svg class="chart-interactive" data-export-id="${exportId}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Monte Carlo probability histogram">
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="${pal.canvas}" stroke="${pal.frame}" stroke-width="1"/>
        ${grid}
        ${bars}
        ${markersSvg}
        <text x="${padL + plotW / 2}" y="${H - 7}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10.5" fill="${pal.axis}">${escapeHtml(xLabel)}</text>
        <text transform="translate(14,${padT + plotH / 2}) rotate(-90)" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10.5" fill="${pal.axis}">Frequency (%)</text>
      </svg>
    `;
  }

  function renderSpearmanTornadoChart(items, posColor = '#0b5d6b') {
    const pal = svgPalette();
    const W = 620, padL = 128, padR = 32, padT = 24, padB = 38;
    const H = Math.max(195, padT + padB + items.length * 32);
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const sx = (v) => padL + ((v + 1.0) / 2.0) * plotW;
    const zeroX = sx(0);
    const ticks = [-1.0, -0.5, 0.0, 0.5, 1.0];
    const rowH = plotH / Math.max(1, items.length);
    const barH = Math.min(20, rowH * 0.62);

    const grid = ticks.map((t) => `
      <line x1="${sx(t).toFixed(1)}" y1="${padT}" x2="${sx(t).toFixed(1)}" y2="${H - padB}" stroke="${t === 0 ? pal.ink : pal.gridY}" stroke-width="${t === 0 ? '1.4' : '1'}" ${t === 0 ? '' : 'stroke-dasharray="3 3"'}/>
      <text x="${sx(t).toFixed(1)}" y="${H - padB + 15}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10" fill="${pal.tick}">${t > 0 ? `+${t.toFixed(1)}` : t.toFixed(1)}</text>
    `).join('');

    const bars = items.map((d, i) => {
      const cy = padT + i * rowH + rowH / 2;
      const y = cy - barH / 2;
      const rx = sx(Math.max(-1, Math.min(1, d.rho)));
      const bx = Math.min(rx, zeroX);
      const bw = Math.max(2, Math.abs(rx - zeroX));
      const isPos = d.rho >= 0;
      const fill = isPos ? posColor : '#c97d2f';
      const lbl = `${isPos ? '+' : ''}${d.rho.toFixed(2)} (${d.variancePct.toFixed(0)}%)`;
      const lx = isPos ? Math.min(W - padR - 4, rx + 6) : Math.max(padL + 4, rx - 6);
      const anchor = isPos ? (rx + 78 > W - padR ? 'end' : 'start') : (rx - 78 < padL ? 'start' : 'end');
      const finalLx = isPos && anchor === 'end' ? rx - 6 : (!isPos && anchor === 'start' ? rx + 6 : lx);
      const textFill = (isPos && anchor === 'end') || (!isPos && anchor === 'start') ? '#ffffff' : (isPos ? pal.tealText : pal.amberText);
      return `
        <g class="spearman-row" data-s-param="${escapeHtml(d.parameter)}" data-s-rho="${(isPos ? '+' : '') + d.rho.toFixed(3)}" data-s-var="${d.variancePct.toFixed(1)}" data-s-dir="${isPos ? 'Positive (Direct)' : 'Negative (Inverse)'}">
          <rect class="tornado-hit" x="4" y="${(cy - rowH / 2).toFixed(1)}" width="${W - 8}" height="${rowH.toFixed(1)}" fill="transparent" rx="3"/>
          <text x="${padL - 10}" y="${cy + 4}" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="11.5" fill="${pal.axis}">${escapeHtml(d.parameter)}</text>
          <rect x="${bx.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${barH.toFixed(1)}" rx="2" fill="${fill}" opacity="0.90"/>
          <text x="${finalLx.toFixed(1)}" y="${cy + 3.5}" text-anchor="${anchor}" font-family="Arial, Helvetica, sans-serif" font-size="9.5" font-weight="600" fill="${textFill}">${lbl}</text>
        </g>
      `;
    }).join('');

    const exportId = registerChartExport([{
      name: 'Spearman Sensitivity',
      rows: [
        ['Parameter', 'Spearman rho_s', 'Variance Contribution (%)', 'Direction'],
        ...items.map((d) => [d.parameter, d.rho, d.variancePct, d.rho >= 0 ? 'Positive (Direct)' : 'Negative (Inverse)']),
      ],
    }], 'spearman_tornado');

    return `
      <svg class="tornado-svg" data-export-id="${exportId}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Spearman rank sensitivity tornado chart">
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="${pal.canvas}" stroke="${pal.frame}" stroke-width="1"/>
        ${grid}
        ${bars}
        <text x="${padL + plotW / 2}" y="${H - 7}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10.5" fill="${pal.axis}">Spearman Rank Correlation (ρs) · % of Total Variance</text>
      </svg>
    `;
  }

  function renderLineChart({
    width = 620, height = 260, series = [], xLabel, yLabel, xMin, xMax, yMin, yMax,
    scatter = [], scatterBehind = false, marker = null, hLines = [], vBand = null, vLine = null,
    yFormat = (v) => fmt(v, 2), xFormat = (v) => fmt(v, 0),
    secondary = null, logX = false, logY = false, invertY = false, readoutMode = 'auto',
  }) {
    const pal = svgPalette();
    const padL = 64, padR = secondary ? 64 : 24, padT = 20, padB = 42;
    const plotW = width - padL - padR, plotH = height - padT - padB;

    const mapX = (v) => {
      if (logX) {
        const a = Math.log10(Math.max(xMin, 1e-6)), b = Math.log10(Math.max(xMax, 1e-5));
        return padL + ((Math.log10(Math.max(v, 1e-6)) - a) / (b - a)) * plotW;
      }
      return padL + ((v - xMin) / Math.max(1e-9, xMax - xMin)) * plotW;
    };
    const mapY = (v) => {
      if (logY) {
        const a = Math.log10(Math.max(yMin, 1e-3)), b = Math.log10(Math.max(yMax, 1e-2));
        return padT + plotH - ((Math.log10(Math.max(v, 1e-3)) - a) / (b - a)) * plotH;
      }
      const norm = (v - yMin) / Math.max(1e-9, yMax - yMin);
      return invertY ? padT + norm * plotH : padT + plotH - norm * plotH;
    };
    const mapY2 = secondary
      ? (v) => padT + plotH - ((v - secondary.yMin) / Math.max(1e-9, secondary.yMax - secondary.yMin)) * plotH
      : null;

    const chartId = `ch-${++chartSeq}`;
    chartRegistry.set(chartId, {
      width, height, padL, padR, padT, padB, plotW, plotH,
      xMin, xMax, yMin, yMax, logX, logY, invertY, xLabel, yLabel,
      series: series.map((s, idx) => ({ name: s.name || (series.length === 1 ? yLabel : `Series ${idx + 1}`), color: s.color, points: s.points })),
      scatter,
      secondary: secondary ? { name: secondary.label, color: secondary.color, points: secondary.points, yMin: secondary.yMin, yMax: secondary.yMax } : null,
      readoutMode: readoutMode === 'auto' ? (invertY ? 'y' : 'x') : readoutMode,
      mapX, mapY, mapY2,
    });

    const yTicks = logY
      ? [0.1, 1, 10, 100, 1000, 10000, 100000].filter((t) => t >= yMin * 0.9 && t <= yMax * 1.1)
      : svgTicks(yMin, yMax, 5).filter((t) => t >= yMin - 1e-9 && t <= yMax + 1e-9);
    const xTicks = logX
      ? [0.1, 0.3, 1, 3, 10, 30, 100, 300, 1000, 3000, 10000].filter((t) => t >= xMin * 0.95 && t <= xMax * 1.05)
      : svgTicks(xMin, xMax, 6).filter((t) => t >= xMin - 1e-9 && t <= xMax + 1e-9);

    let bandSvg = '';
    if (vBand && vBand.x2 > vBand.x1) {
      const bx1 = Math.max(padL, mapX(vBand.x1));
      const bx2 = Math.min(width - padR, mapX(vBand.x2));
      if (bx2 > bx1) {
        bandSvg = `
          <rect x="${bx1.toFixed(1)}" y="${padT}" width="${(bx2 - bx1).toFixed(1)}" height="${plotH}" fill="${vBand.color}" opacity="${vBand.opacity ?? 0.16}"/>
          <text x="${((bx2 - bx1) >= 88 ? bx1 + (bx2 - bx1) / 2 : bx1 + 5).toFixed(1)}" y="${padT + 13}" text-anchor="${(bx2 - bx1) >= 88 ? 'middle' : 'start'}" font-family="Arial, Helvetica, sans-serif" font-size="9" font-weight="700" letter-spacing="0.04em" fill="${vBand.textColor || vBand.color}">${escapeHtml(vBand.label)}</text>
        `;
      }
    }

    const grid = [
      ...yTicks.map((t) => `
        <line x1="${padL}" y1="${mapY(t).toFixed(1)}" x2="${width - padR}" y2="${mapY(t).toFixed(1)}" stroke="${pal.gridY}" stroke-width="1"/>
        <text x="${padL - 8}" y="${(mapY(t) + 3.5).toFixed(1)}" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="10.5" fill="${pal.tick}">${yFormat(t)}</text>
      `),
      ...xTicks.map((t) => `
        <line x1="${mapX(t).toFixed(1)}" y1="${padT}" x2="${mapX(t).toFixed(1)}" y2="${height - padB}" stroke="${pal.gridX}" stroke-width="1"/>
        <text x="${mapX(t).toFixed(1)}" y="${height - padB + 16}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10.5" fill="${pal.tick}">${xFormat(t)}</text>
      `),
    ].join('');

    const hLineSvg = hLines.map((hl) => {
      const isLeft = hl.align === 'left';
      const hx = isLeft ? padL + 6 : width - padR - 4;
      const anchor = isLeft ? 'start' : 'end';
      return `
      <line x1="${padL}" y1="${mapY(hl.y).toFixed(1)}" x2="${width - padR}" y2="${mapY(hl.y).toFixed(1)}" stroke="${hl.color}" stroke-width="1.4" stroke-dasharray="4 3"/>
      <text x="${hx.toFixed(1)}" y="${(mapY(hl.y) - 4).toFixed(1)}" text-anchor="${anchor}" font-family="Arial, Helvetica, sans-serif" font-size="9.5" font-weight="600" fill="${hl.color}" stroke="${pal.canvas}" stroke-width="3" paint-order="stroke">${escapeHtml(hl.label)}</text>
    `;
    }).join('');

    let vLineSvg = '';
    if (vLine && vLine.x >= xMin && vLine.x <= xMax) {
      const vx = mapX(vLine.x);
      const flipLeft = vx > width - padR - 105;
      const lx = flipLeft ? vx - 5 : vx + 5;
      const anchor = flipLeft ? 'end' : 'start';
      const vyOffset = (vBand && vBand.label && !flipLeft && (vx - padL) < 68) ? 26 : 13;
      vLineSvg = `
        <line x1="${vx.toFixed(1)}" y1="${padT}" x2="${vx.toFixed(1)}" y2="${height - padB}" stroke="${vLine.color}" stroke-width="1.4" stroke-dasharray="4 3"/>
        <text x="${lx.toFixed(1)}" y="${padT + vyOffset}" text-anchor="${anchor}" font-family="Arial, Helvetica, sans-serif" font-size="9.5" font-weight="600" fill="${vLine.color}" stroke="${pal.canvas}" stroke-width="3" paint-order="stroke">${escapeHtml(vLine.label)}</text>
      `;
    }

    let secondaryAxis = '';
    if (secondary) {
      const y2Ticks = svgTicks(secondary.yMin, secondary.yMax, 5).filter((t) => t >= secondary.yMin && t <= secondary.yMax);
      secondaryAxis = y2Ticks.map((t) => `<text x="${width - padR + 8}" y="${(mapY2(t) + 3.5).toFixed(1)}" text-anchor="start" font-family="Arial, Helvetica, sans-serif" font-size="10" fill="${secondary.color}">${secondary.format(t)}</text>`).join('');
      const path2 = secondary.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${mapX(p.x).toFixed(1)},${mapY2(p.y).toFixed(1)}`).join(' ');
      secondaryAxis += `<path d="${path2}" fill="none" stroke="${secondary.color}" stroke-width="${secondary.width || 1.7}" stroke-dasharray="${secondary.dash || '2 3'}" opacity="${secondary.opacity ?? 0.85}"/>`;
      secondaryAxis += `<text transform="translate(${width - 12},${padT + plotH / 2}) rotate(90)" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10.5" fill="${secondary.color}">${escapeHtml(secondary.label)}</text>`;
    }

    const paths = series.map((s) => {
      const d = s.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`).join(' ');
      return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.2}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} ${s.opacity !== undefined ? `stroke-opacity="${s.opacity}"` : ''} stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join('');

    const labelCandidates = series
      .filter((s) => s.endLabel && s.points && s.points.length)
      .map((s) => {
        const lastP = s.points[s.points.length - 1];
        return {
          text: s.endLabel,
          color: s.color,
          x: Math.min(width - padR - 4, mapX(lastP.x) - 3),
          y: Math.max(padT + 11, Math.min(height - padB - 8, mapY(lastP.y))),
        };
      })
      .sort((a, b) => a.y - b.y);
    for (let i = 1; i < labelCandidates.length; i++) {
      if (labelCandidates[i].y - labelCandidates[i - 1].y < 13) {
        labelCandidates[i].y = labelCandidates[i - 1].y + 13;
      }
    }
    for (let i = labelCandidates.length - 2; i >= 0; i--) {
      if (labelCandidates[i + 1].y > height - padB - 6) {
        labelCandidates[i + 1].y = height - padB - 6;
      }
      if (labelCandidates[i + 1].y - labelCandidates[i].y < 13) {
        labelCandidates[i].y = labelCandidates[i + 1].y - 13;
      }
    }
    const endLabelsSvg = labelCandidates.map((lb) => `
      <text x="${lb.x.toFixed(1)}" y="${(lb.y - 3).toFixed(1)}" text-anchor="end" font-family="Arial, Helvetica, sans-serif" font-size="9.5" font-weight="600" fill="${lb.color}" stroke="${pal.canvas}" stroke-width="3" paint-order="stroke">${escapeHtml(lb.text)}</text>
    `).join('');

    const dots = scatter.map((p) => {
      const r = p.r ?? 4.5;
      const fill = p.fill !== undefined ? p.fill : (p.color || '#1b7a54');
      const stroke = p.stroke !== undefined ? p.stroke : '#fff';
      const sw = p.strokeWidth ?? 1.5;
      const op = p.opacity ?? 1;
      return `<circle cx="${mapX(p.x).toFixed(1)}" cy="${mapY(p.y).toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${op}"/>`;
    }).join('');

    let markSvg = '';
    if (marker) {
      const mx = mapX(marker.x), my = mapY(marker.y);
      const bx = Math.min(width - padR - 124, Math.max(padL + 2, mx + 8));
      const by = Math.max(padT + 2, my - 22);
      markSvg = `
        <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="5" fill="${marker.color}" stroke="#fff" stroke-width="2"/>
        <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="120" height="20" rx="4" fill="#13202a" opacity="0.92"/>
        <text x="${(bx + 60).toFixed(1)}" y="${(by + 13.5).toFixed(1)}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="9.5" fill="#fff">${escapeHtml(marker.label)}</text>
      `;
    }

    const exportSheets = buildLineChartSheets({ xLabel, yLabel, series, scatter, secondary });
    const exportId = registerChartExport(exportSheets, `${yLabel}_vs_${xLabel}`);

    return `
      <svg class="chart-interactive" data-chart-id="${chartId}" data-export-id="${exportId}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(yLabel)} vs ${escapeHtml(xLabel)}">
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="${pal.canvas}" stroke="${pal.frame}" stroke-width="1"/>
        ${bandSvg}
        ${grid}
        ${hLineSvg}
        ${vLineSvg}
        ${scatterBehind ? dots : ''}
        ${paths}
        ${secondaryAxis}
        ${scatterBehind ? '' : dots}
        ${endLabelsSvg}
        ${markSvg}
        <g class="chart-hover" pointer-events="none"></g>
        <text x="${padL + plotW / 2}" y="${height - 8}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10.5" fill="${pal.axis}">${escapeHtml(xLabel)}</text>
        <text transform="translate(16,${padT + plotH / 2}) rotate(-90)" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="10.5" fill="${pal.axis}">${escapeHtml(yLabel)}</text>
      </svg>
    `;
  }

  /* Global delegated mouse/pointer readout handler */
  document.addEventListener('pointermove', (e) => {
    const tRow = e.target.closest?.('.tornado-row');
    if (tRow) {
      const unit = tRow.dataset.tUnit;
      positionTooltip(e.clientX, e.clientY, `
        <div class="tt-head">${escapeHtml(tRow.dataset.tParam)}</div>
        <div class="tt-row"><span class="tt-label"><span class="tt-dot" style="background:#c97d2f;"></span>Downside</span><span class="tt-val">${tRow.dataset.tLow} ${unit}</span></div>
        <div class="tt-row"><span class="tt-label"><span class="tt-dot" style="background:#ffffff;"></span>Base</span><span class="tt-val">${tRow.dataset.tBase} ${unit}</span></div>
        <div class="tt-row"><span class="tt-label"><span class="tt-dot" style="background:#4dd0e1;"></span>Upside</span><span class="tt-val">${tRow.dataset.tHigh} ${unit}</span></div>
        <div class="tt-row"><span class="tt-label">Total Swing</span><span class="tt-val">${tRow.dataset.tSwing} ${unit}</span></div>
      `);
      return;
    }

    const hBar = e.target.closest?.('.hist-bar-group');
    if (hBar) {
      const unit = hBar.dataset.hUnit;
      positionTooltip(e.clientX, e.clientY, `
        <div class="tt-head">${hBar.dataset.hLo} – ${hBar.dataset.hHi} ${escapeHtml(unit)}</div>
        <div class="tt-row"><span class="tt-label"><span class="tt-dot" style="background:#4dd0e1;"></span>Trials</span><span class="tt-val">${hBar.dataset.hCnt}</span></div>
        <div class="tt-row"><span class="tt-label"><span class="tt-dot" style="background:#e59d45;"></span>Frequency</span><span class="tt-val">${hBar.dataset.hPct}%</span></div>
        <div class="tt-row"><span class="tt-label">Exceedance (mid)</span><span class="tt-val">P${hBar.dataset.hExc}</span></div>
      `);
      return;
    }

    const sRow = e.target.closest?.('.spearman-row');
    if (sRow) {
      const isPos = sRow.dataset.sRho.startsWith('+');
      positionTooltip(e.clientX, e.clientY, `
        <div class="tt-head">${escapeHtml(sRow.dataset.sParam)}</div>
        <div class="tt-row"><span class="tt-label"><span class="tt-dot" style="background:${isPos ? '#4dd0e1' : '#e59d45'};"></span>Spearman ρs</span><span class="tt-val">${sRow.dataset.sRho}</span></div>
        <div class="tt-row"><span class="tt-label">Variance Contrib.</span><span class="tt-val">${sRow.dataset.sVar}%</span></div>
        <div class="tt-row"><span class="tt-label">Relationship</span><span class="tt-val">${escapeHtml(sRow.dataset.sDir)}</span></div>
      `);
      return;
    }

    const svg = e.target.closest?.('svg[data-chart-id]');
    if (!svg) { hideChartTooltip(); return; }
    const cfg = chartRegistry.get(svg.dataset.chartId);
    if (!cfg) { hideChartTooltip(); return; }
    const hoverG = svg.querySelector('.chart-hover');
    const ctm = svg.getScreenCTM();
    if (!ctm || !hoverG) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const loc = pt.matrixTransform(ctm.inverse());
    const { padL, padR, padT, padB, plotW, plotH, width, height } = cfg;

    if (loc.x < padL || loc.x > width - padR || loc.y < padT || loc.y > height - padB) {
      hideChartTooltip();
      return;
    }

    const invX = (px) => {
      const f = (px - padL) / plotW;
      if (cfg.logX) {
        const a = Math.log10(Math.max(cfg.xMin, 1e-6)), b = Math.log10(Math.max(cfg.xMax, 1e-5));
        return 10 ** (a + f * (b - a));
      }
      return cfg.xMin + f * (cfg.xMax - cfg.xMin);
    };
    const invY = (py) => {
      const f = cfg.invertY ? (py - padT) / plotH : (padT + plotH - py) / plotH;
      if (cfg.logY) {
        const a = Math.log10(Math.max(cfg.yMin, 1e-3)), b = Math.log10(Math.max(cfg.yMax, 1e-2));
        return 10 ** (a + f * (b - a));
      }
      return cfg.yMin + f * (cfg.yMax - cfg.yMin);
    };

    const cross = [
      `<line x1="${loc.x.toFixed(1)}" y1="${padT}" x2="${loc.x.toFixed(1)}" y2="${height - padB}" stroke="#6f7e89" stroke-width="1" stroke-dasharray="3 3" opacity="0.65"/>`,
      `<line x1="${padL}" y1="${loc.y.toFixed(1)}" x2="${width - padR}" y2="${loc.y.toFixed(1)}" stroke="#6f7e89" stroke-width="1" stroke-dasharray="3 3" opacity="0.45"/>`,
    ];

    const rows = [];
    let head = '';

    if (cfg.readoutMode === 'y') {
      const yVal = invY(loc.y);
      head = `${escapeHtml(cfg.yLabel)}: ${fmtSmart(yVal)}`;
      cfg.series.forEach((s) => {
        if (!s.points.length) return;
        const ys = s.points.map((p) => p.y);
        const lo = Math.min(...ys), hi = Math.max(...ys);
        if (yVal < lo - (hi - lo) * 0.02 || yVal > hi + (hi - lo) * 0.02) return;
        const xv = interpSeries(s.points, yVal, 'y', 'x');
        if (xv === null || !Number.isFinite(xv)) return;
        const px = cfg.mapX(xv);
        if (px >= padL - 2 && px <= width - padR + 2) {
          cross.push(`<circle cx="${px.toFixed(1)}" cy="${loc.y.toFixed(1)}" r="4" fill="${s.color}" stroke="#fff" stroke-width="1.5"/>`);
        }
        rows.push(`<div class="tt-row"><span class="tt-label"><span class="tt-dot" style="background:${s.color};"></span>${escapeHtml(s.name)}</span><span class="tt-val">${fmtSmart(xv)}</span></div>`);
      });
      // Snap to nearest scatter station if very close
      if (cfg.scatter && cfg.scatter.length) {
        let best = null, bestD = 16;
        cfg.scatter.forEach((sp) => {
          const d = Math.hypot(cfg.mapX(sp.x) - loc.x, cfg.mapY(sp.y) - loc.y);
          if (d < bestD) { bestD = d; best = sp; }
        });
        if (best && best.title) {
          rows.unshift(`<div class="tt-row"><span class="tt-label"><span class="tt-dot" style="background:${best.color};"></span>Station</span><span class="tt-val">${escapeHtml(best.title)}</span></div>`);
        }
      }
    } else {
      const xVal = invX(loc.x);
      head = `${escapeHtml(cfg.xLabel)}: ${fmtSmart(xVal)}`;
      cfg.series.forEach((s) => {
        const yv = interpSeries(s.points, xVal, 'x', 'y');
        if (yv === null || !Number.isFinite(yv)) return;
        const py = cfg.mapY(yv);
        if (py >= padT - 2 && py <= height - padB + 2) {
          cross.push(`<circle cx="${loc.x.toFixed(1)}" cy="${py.toFixed(1)}" r="4" fill="${s.color}" stroke="#fff" stroke-width="1.5"/>`);
        }
        rows.push(`<div class="tt-row"><span class="tt-label"><span class="tt-dot" style="background:${s.color};"></span>${escapeHtml(s.name)}</span><span class="tt-val">${fmtSmart(yv)}</span></div>`);
      });
      if (cfg.secondary) {
        const y2v = interpSeries(cfg.secondary.points, xVal, 'x', 'y');
        if (y2v !== null && Number.isFinite(y2v)) {
          const py2 = cfg.mapY2(y2v);
          if (py2 >= padT - 2 && py2 <= height - padB + 2) {
            cross.push(`<circle cx="${loc.x.toFixed(1)}" cy="${py2.toFixed(1)}" r="4" fill="${cfg.secondary.color}" stroke="#fff" stroke-width="1.5"/>`);
          }
          rows.push(`<div class="tt-row"><span class="tt-label"><span class="tt-dot" style="background:${cfg.secondary.color};"></span>${escapeHtml(cfg.secondary.name)}</span><span class="tt-val">${fmtSmart(y2v)}</span></div>`);
        }
      }
    }

    if (!rows.length) {
      rows.push(`<div class="tt-row"><span class="tt-label">${escapeHtml(cfg.yLabel)}</span><span class="tt-val">${fmtSmart(invY(loc.y))}</span></div>`);
    }

    hoverG.innerHTML = cross.join('');
    positionTooltip(e.clientX, e.clientY, `<div class="tt-head">${head}</div>${rows.join('')}`);
  });

  document.addEventListener('pointerleave', hideChartTooltip, true);
  window.addEventListener('scroll', hideChartTooltip, { passive: true });

  function fieldHtml(id, label, value, unit, attrs = '') {
    return `
      <div class="field">
        <label for="${id}">${label}${unit ? `<span class="field-unit">${unit}</span>` : ''}</label>
        <input id="${id}" type="number" step="any" value="${value}" ${attrs} />
      </div>
    `;
  }

  function presetSelectHtml(tool) {
    const list = PRESETS[tool] || [];
    if (!list.length) return '';
    return `
      <select id="preset-select" class="preset-select" aria-label="Load preset">
        <option value="">Load preset…</option>
        ${list.map((p, i) => `<option value="${i}">${escapeHtml(p.label)}</option>`).join('')}
      </select>
    `;
  }

  /* ── Tool 1: Volumetrics ───────────────────────────────────────── */
  function syncVolMcFromDet() {
    const v = state.vol;
    const clamp = (val, lo, hi) => Math.min(hi, Math.max(lo, val));
    const roundTo = (val, dp) => Number(val.toFixed(dp));
    const tri = (center, frac, loB, hiB, dp = 2) => {
      const c = clamp(center, loB, hiB);
      return {
        low: roundTo(clamp(c * (1 - frac), loB, hiB), dp),
        mode: roundTo(c, dp),
        high: roundTo(clamp(c * (1 + frac), loB, hiB), dp),
      };
    };
    Object.assign(v.mc.area, tri(v.areaAcres, 0.20, 1, 1e8, 0));
    Object.assign(v.mc.netPay, tri(v.netPayFt, 0.20, 1, 1e5, 1));
    Object.assign(v.mc.porosity, tri(v.porosityPct, 0.15, 0.5, 50, 1));
    Object.assign(v.mc.sw, tri(v.swPct, 0.15, 0, 95, 1));
    Object.assign(v.mc.bo, tri(v.bo, 0.08, 0.8, 5.0, 3));
    Object.assign(v.mc.oilRf, tri(v.rfPct, 0.15, 1, 95, 1));
    let bgCenter = v.bgRcfScf;
    if (v.gasBgMode === 'ptz') {
      try {
        bgCenter = C.calculateOGIP({
          areaAcres: v.areaAcres, netPayFt: v.netPayFt,
          porosity: v.porosityPct / 100, sw: v.swPct / 100,
          bgRcfScf: null, pressurePsia: v.pressurePsia,
          temperatureF: v.temperatureF, zFactor: v.zFactor,
          recoveryFactor: v.gasRfPct / 100,
        }).bgRcfScf;
      } catch (_) { /* keep existing bgRcfScf */ }
    }
    Object.assign(v.mc.bg, tri(bgCenter, 0.08, 0.0001, 0.5, 5));
    Object.assign(v.mc.gasRf, tri(v.gasRfPct, 0.15, 5, 98, 1));
  }

  function renderVolumetrics(ws) {
    const v = state.vol, isOil = v.fluid === 'oil', isMC = v.mode === 'monte_carlo';
    let resultsHtml = '';
    let inputsHtml = '';
    let mcResultDisp = null;
    let mcActiveDisp = null;
    let mcUnitStr = isOil ? unitLabel.oilVolMM() : unitLabel.gasVolBcf();

    if (!isMC) {
      try {
        if (isOil) {
          const params = { areaAcres: v.areaAcres, netPayFt: v.netPayFt, porosity: v.porosityPct / 100, sw: v.swPct / 100, boRbStb: v.bo, recoveryFactor: v.rfPct / 100 };
          const r = C.calculateOOIP(params);
          const sens = C.ooipSensitivity(params, v.sensitivityPct / 100).map((s) => ({ parameter: s.parameter, low: toDisp.oilVolMM(s.lowCaseMmstb), high: toDisp.oilVolMM(s.highCaseMmstb) }));
          const ooipDisp = toDisp.oilVolMM(r.ooipMmstb), recDisp = toDisp.oilVolMM(r.recoverableMmstb);
          const hcpvDisp = isSI() ? U.acreFtToM3(r.hydrocarbonPoreVolumeAcft) / 1e6 : r.hydrocarbonPoreVolumeRb / 1e6;
          const brvDisp = isSI() ? U.acreFtToM3(r.bulkRockVolumeAcft) / 1e6 : r.bulkRockVolumeAcft;
          const brvUnit = isSI() ? '10⁶ m³' : 'acre-ft';

          resultsHtml = `
            <div class="kpi-grid">
              <div class="kpi-card oil"><div class="kpi-label">OOIP / STOIIP</div><div class="kpi-value">${fmt(ooipDisp, 2)}</div><div class="kpi-unit">${unitLabel.oilVolMM()}</div></div>
              <div class="kpi-card primary"><div class="kpi-label">Recoverable Reserves (EUR)</div><div class="kpi-value">${fmt(recDisp, 2)}</div><div class="kpi-unit">${unitLabel.oilVolMM()} (${fmt(v.rfPct, 1)}% RF)</div></div>
              <div class="kpi-card"><div class="kpi-label">Hydrocarbon Pore Volume</div><div class="kpi-value">${fmt(hcpvDisp, 2)}</div><div class="kpi-unit">${isSI() ? '10⁶ rm³' : 'MMrb'}</div></div>
              <div class="kpi-card"><div class="kpi-label">Oil Saturation (So)</div><div class="kpi-value">${fmt(r.hydrocarbonSaturation * 100, 1)}%</div><div class="kpi-unit">${isSI() ? `${fmt(r.stbPerAcft * (U.BBL_TO_M3 / U.ACRE_FT_TO_M3) * 1000, 1)} sm³/10³ m³` : `${fmt(r.stbPerAcft, 0)} STB/ac-ft`}</div></div>
            </div>
            <div class="panel">
              <div class="panel-header"><h2 class="panel-title">Sensitivity Tornado (±${fmt(v.sensitivityPct, 0)}% on Recoverable Oil)</h2><button class="btn btn-sm" id="btn-copy-vol" type="button">Copy summary</button></div>
              <div class="panel-body">
                <div class="chart-wrap">${renderTornadoChart(sens, unitLabel.oilVolMM(), recDisp)}</div>
                <div class="chart-legend">
                  <span class="legend-item"><span class="legend-swatch" style="background:#c97d2f;height:8px;"></span>Downside (−${fmt(v.sensitivityPct, 0)}%)</span>
                  <span class="legend-item"><span class="legend-swatch" style="background:#0b5d6b;height:8px;"></span>Upside (+${fmt(v.sensitivityPct, 0)}%)</span>
                </div>
                <div class="specs-grid" style="margin-top:12px;">
                  <div class="spec-row"><span class="spec-key">Bulk Rock Volume</span><span class="spec-val">${fmt(brvDisp, isSI() ? 2 : 0)} ${brvUnit}</span></div>
                  <div class="spec-row"><span class="spec-key">Pore Volume</span><span class="spec-val">${fmt(isSI() ? U.acreFtToM3(r.poreVolumeAcft) / 1e6 : r.poreVolumeAcft, isSI() ? 2 : 0)} ${brvUnit}</span></div>
                  <div class="spec-row"><span class="spec-key">Total STOIIP</span><span class="spec-val">${fmt(toDisp.oilVol(r.ooipStb), 0)} ${unitLabel.oilVol()}</span></div>
                  <div class="spec-row"><span class="spec-key">Total Recoverable</span><span class="spec-val">${fmt(toDisp.oilVol(r.recoverableStb), 0)} ${unitLabel.oilVol()}</span></div>
                </div>
              </div>
            </div>
            <div class="formula-strip"><div class="formula-eq">STOIIP [STB] = 7758 × A [ac] × h [ft] × φ × (1 − Sw) / Bo [rb/STB] &nbsp;·&nbsp; EUR = STOIIP × RF</div><div class="formula-ref">Mirrored by petrocalc/reservoir/volumetrics.py</div></div>
          `;
        } else {
          const res = C.calculateOGIP({ areaAcres: v.areaAcres, netPayFt: v.netPayFt, porosity: v.porosityPct / 100, sw: v.swPct / 100, bgRcfScf: v.gasBgMode === 'bg' ? v.bgRcfScf : null, pressurePsia: v.gasBgMode === 'ptz' ? v.pressurePsia : null, temperatureF: v.gasBgMode === 'ptz' ? v.temperatureF : null, zFactor: v.gasBgMode === 'ptz' ? v.zFactor : null, recoveryFactor: v.gasRfPct / 100 });
          const ogipDisp = toDisp.gasVolBcf(res.ogipBcf), recDisp = toDisp.gasVolBcf(res.recoverableBcf);
          resultsHtml = `
            <div class="kpi-grid">
              <div class="kpi-card gas"><div class="kpi-label">OGIP / GIIP</div><div class="kpi-value">${fmt(ogipDisp, 2)}</div><div class="kpi-unit">${unitLabel.gasVolBcf()}</div></div>
              <div class="kpi-card primary"><div class="kpi-label">Recoverable Gas (EUR)</div><div class="kpi-value">${fmt(recDisp, 2)}</div><div class="kpi-unit">${unitLabel.gasVolBcf()} (${fmt(v.gasRfPct, 1)}% RF)</div></div>
              <div class="kpi-card"><div class="kpi-label">Gas FVF (Bg)</div><div class="kpi-value">${res.bgRcfScf.toFixed(5)}</div><div class="kpi-unit">${unitLabel.bg()}</div></div>
              <div class="kpi-card"><div class="kpi-label">Expansion Factor (Eg)</div><div class="kpi-value">${fmt(res.expansionFactorScfRcf, 1)}</div><div class="kpi-unit">scf/rcf (sm³/rm³)</div></div>
            </div>
            <div class="panel">
              <div class="panel-header"><h2 class="panel-title">Reservoir Volume Summary</h2><button class="btn btn-sm" id="btn-copy-vol" type="button">Copy summary</button></div>
              <div class="panel-body">
                <div class="specs-grid">
                  <div class="spec-row"><span class="spec-key">Bulk Rock Volume</span><span class="spec-val">${fmt(isSI() ? U.acreFtToM3(res.bulkRockVolumeAcft) / 1e6 : res.bulkRockVolumeAcft, isSI() ? 2 : 0)} ${isSI() ? '10⁶ m³' : 'acre-ft'}</span></div>
                  <div class="spec-row"><span class="spec-key">Hydrocarbon Pore Volume</span><span class="spec-val">${fmt(isSI() ? U.acreFtToM3(res.hydrocarbonPoreVolumeAcft) / 1e6 : res.hydrocarbonPoreVolumeAcft, isSI() ? 2 : 0)} ${isSI() ? '10⁶ m³' : 'acre-ft'}</span></div>
                  <div class="spec-row"><span class="spec-key">Gas Saturation (Sg)</span><span class="spec-val">${fmt(res.hydrocarbonSaturation * 100, 1)}%</span></div>
                  <div class="spec-row"><span class="spec-key">Unit Recovery Density</span><span class="spec-val">${isSI() ? `${fmt(res.mscfPerAcft * 1000 * (U.SCF_TO_SM3 / U.ACRE_FT_TO_M3), 1)} sm³/m³` : `${fmt(res.mscfPerAcft, 1)} Mscf/ac-ft`}</span></div>
                </div>
                <div style="margin-top:16px;">
                  <div class="drive-bar">
                    <div class="drive-seg" style="width:${Math.min(100, Math.max(0, v.gasRfPct))}%;background:#1b7a54;">${v.gasRfPct >= 14 ? `EUR ${fmt(recDisp, 1)}` : ''}</div>
                    <div class="drive-seg" style="width:${Math.max(0, 100 - v.gasRfPct)}%;background:#b8c4cc;color:#13202a;">${(100 - v.gasRfPct) >= 14 ? `Residual ${fmt(ogipDisp - recDisp, 1)}` : ''}</div>
                  </div>
                </div>
              </div>
            </div>
            <div class="formula-strip"><div class="formula-eq">OGIP [scf] = 43560 × A [ac] × h [ft] × φ × (1 − Sw) / Bg [rcf/scf]</div><div class="formula-ref">Mirrored by petrocalc/reservoir/volumetrics.py</div></div>
          `;
        }
      } catch (err) {
        resultsHtml = `<div class="notice error">${escapeHtml(err.message)}</div>`;
      }

      inputsHtml = `
        <div class="form-grid">
          ${fieldHtml('v-area', 'Productive Area', fmtInput(toDisp.area(v.areaAcres)), unitLabel.area())}
          ${fieldHtml('v-pay', 'Net Pay Thickness', fmtInput(toDisp.len(v.netPayFt)), unitLabel.len())}
          ${fieldHtml('v-phi', 'Porosity (φ)', v.porosityPct, '%')}
          ${fieldHtml('v-sw', 'Water Saturation (Sw)', v.swPct, '%')}
          ${isOil ? `
            ${fieldHtml('v-bo', 'Oil FVF (Bo)', v.bo, unitLabel.bo())}
            ${fieldHtml('v-rf', 'Recovery Factor', v.rfPct, '%')}
            <div class="divider-label">Sensitivity</div>
            <div class="field full"><label for="v-sens">Parameter Swing (±%) <span class="field-unit">${v.sensitivityPct}%</span></label><input id="v-sens" type="range" min="5" max="35" step="5" value="${v.sensitivityPct}" /></div>
          ` : `
            <div class="field full"><div class="seg-control" style="margin:4px 0 0;">
              <button class="seg-btn ${v.gasBgMode === 'ptz' ? 'active' : ''}" data-bg-mode="ptz" type="button">From P, T, Z</button>
              <button class="seg-btn ${v.gasBgMode === 'bg' ? 'active' : ''}" data-bg-mode="bg" type="button">Direct Bg</button>
            </div></div>
            ${v.gasBgMode === 'ptz' ? `${fieldHtml('v-p', 'Reservoir Pressure', fmtInput(toDisp.press(v.pressurePsia)), unitLabel.press())}${fieldHtml('v-t', 'Reservoir Temp', fmtInput(toDisp.temp(v.temperatureF)), unitLabel.temp())}${fieldHtml('v-z', 'Z-Factor', v.zFactor, 'dimless')}` : fieldHtml('v-bg', 'Gas FVF (Bg)', v.bgRcfScf, unitLabel.bg())}
            ${fieldHtml('v-grf', 'Recovery Factor', v.gasRfPct, '%')}
          `}
        </div>
      `;
    } else {
      // Monte Carlo mode
      const mcRows = [
        { key: 'area', label: 'Area', unit: unitLabel.area(), conv: toDisp.area, step: 'any' },
        { key: 'netPay', label: 'Net Pay', unit: unitLabel.len(), conv: toDisp.len, step: 'any' },
        { key: 'porosity', label: 'Porosity (φ)', unit: '%', conv: (x) => x, step: '0.1' },
        { key: 'sw', label: 'Water Sat (Sw)', unit: '%', conv: (x) => x, step: '0.1' },
        ...(isOil ? [
          { key: 'bo', label: 'Oil FVF (Bo)', unit: unitLabel.bo(), conv: (x) => x, step: '0.01' },
          { key: 'oilRf', label: 'Recovery Factor', unit: '%', conv: (x) => x, step: '0.5' },
        ] : [
          { key: 'bg', label: 'Gas FVF (Bg)', unit: unitLabel.bg(), conv: (x) => x, step: '0.0001' },
          { key: 'gasRf', label: 'Recovery Factor', unit: '%', conv: (x) => x, step: '0.5' },
        ]),
      ];

      inputsHtml = `
        <div class="table-wrap">
          <table class="mc-table">
            <thead>
              <tr><th>Parameter</th><th>Dist.</th><th>Low</th><th>Mode / <span style="text-transform:none;">μ</span></th><th>High</th></tr>
            </thead>
            <tbody>
              ${mcRows.map((row) => {
                const sp = v.mc[row.key];
                const noMode = sp.dist === 'uniform' || sp.dist === 'lognormal';
                const modeTitle = sp.dist === 'lognormal' ? 'Lognormal uses Low = P90 and High = P10' : 'Not used for Uniform distribution';
                return `
                  <tr>
                    <td><span class="mc-param-name">${row.label}</span><span class="mc-param-unit">${row.unit}</span></td>
                    <td>
                      <select data-mc-dist="${row.key}" aria-label="${row.label} distribution">
                        <option value="triangular" ${sp.dist === 'triangular' ? 'selected' : ''}>Triangular</option>
                        <option value="normal" ${sp.dist === 'normal' ? 'selected' : ''}>Normal</option>
                        <option value="lognormal" ${sp.dist === 'lognormal' ? 'selected' : ''}>Lognormal</option>
                        <option value="uniform" ${sp.dist === 'uniform' ? 'selected' : ''}>Uniform</option>
                      </select>
                    </td>
                    <td><input type="number" step="${row.step}" data-mc-val="${row.key}:low" value="${fmtInput(row.conv(sp.low), 5)}" aria-label="${row.label} low" /></td>
                    <td><input type="number" step="${row.step}" data-mc-val="${row.key}:mode" value="${fmtInput(row.conv(sp.mode), 5)}" ${noMode ? `disabled title="${modeTitle}"` : ''} aria-label="${row.label} mode" /></td>
                    <td><input type="number" step="${row.step}" data-mc-val="${row.key}:high" value="${fmtInput(row.conv(sp.high), 5)}" aria-label="${row.label} high" /></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
        <div class="mc-corr-box">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-size:11.5px;font-weight:600;color:var(--text-primary);">Input Correlations (Gaussian Copula)</span>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm" id="btn-corr-typ" type="button" style="padding:3px 7px;font-size:10.5px;">Typical Rock</button>
              <button class="btn btn-sm" id="btn-corr-rst" type="button" style="padding:3px 7px;font-size:10.5px;">Reset (0)</button>
            </div>
          </div>
          <div class="mc-corr-grid">
            <label for="corr-phi-sw">φ ↔ Sw<input id="corr-phi-sw" type="number" step="0.05" min="-0.95" max="0.95" value="${v.mcCorr.phiSw}" /></label>
            <label for="corr-phi-h">φ ↔ Net Pay<input id="corr-phi-h" type="number" step="0.05" min="-0.95" max="0.95" value="${v.mcCorr.phiH}" /></label>
            <label for="corr-a-h">Area ↔ Pay<input id="corr-a-h" type="number" step="0.05" min="-0.95" max="0.95" value="${v.mcCorr.aH}" /></label>
          </div>
        </div>
        <div class="mc-controls-row">
          <div class="field">
            <label for="mc-iter">Trials (N)</label>
            <select id="mc-iter" style="width:100%;padding:7px 8px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--bg-input);font-family:var(--font-mono);font-size:12.5px;">
              ${[1000, 5000, 10000, 25000].map((n) => `<option value="${n}" ${v.mcIterations === n ? 'selected' : ''}>${n.toLocaleString('en-US')}</option>`).join('')}
            </select>
          </div>
          ${fieldHtml('mc-seed', 'PRNG Seed', v.mcSeed, '', 'step="1"')}
        </div>
        <div class="mc-btn-row">
          <button class="btn btn-sm" id="btn-mc-rand" type="button">Randomize Seed</button>
          <button class="btn btn-sm" id="btn-mc-sync" type="button">Sync from Det.</button>
        </div>
        <p style="font-size:11px;color:var(--text-muted);margin:10px 0 0;line-height:1.4;">
          Normal truncated to [Low, High] (σ = (High − Low) / 4). Lognormal uses Low = P90 (&gt;0), High = P10. Seeded Mulberry32 PRNG matches <code>petrocalc/reservoir/volumetrics.py</code>.
        </p>
      `;

      try {
        const scaleSpec = (sp, factor) => ({ dist: sp.dist, low: sp.low * factor, mode: sp.mode * factor, high: sp.high * factor });
        const hasCorr = v.mcCorr.phiSw !== 0 || v.mcCorr.phiH !== 0 || v.mcCorr.aH !== 0;
        const corrArg = hasCorr ? { phiSw: v.mcCorr.phiSw, phiH: v.mcCorr.phiH, aH: v.mcCorr.aH } : null;
        const rawMc = isOil
          ? C.monteCarloOilVolumetrics({
              areaAcres: v.mc.area,
              netPayFt: v.mc.netPay,
              porosity: scaleSpec(v.mc.porosity, 0.01),
              sw: scaleSpec(v.mc.sw, 0.01),
              boRbStb: v.mc.bo,
              recoveryFactor: scaleSpec(v.mc.oilRf, 0.01),
              iterations: v.mcIterations,
              seed: v.mcSeed,
              bins: v.mcBins,
              correlations: corrArg,
            })
          : C.monteCarloGasVolumetrics({
              areaAcres: v.mc.area,
              netPayFt: v.mc.netPay,
              porosity: scaleSpec(v.mc.porosity, 0.01),
              sw: scaleSpec(v.mc.sw, 0.01),
              bgRcfScf: v.mc.bg,
              recoveryFactor: scaleSpec(v.mc.gasRf, 0.01),
              iterations: v.mcIterations,
              seed: v.mcSeed,
              bins: v.mcBins,
              correlations: corrArg,
            });

        const convVol = isOil ? toDisp.oilVolMM : toDisp.gasVolBcf;
        const mapStats = (s) => ({
          mean: convVol(s.mean), std: convVol(s.std), min: convVol(s.min), max: convVol(s.max),
          p99: convVol(s.p99), p90: convVol(s.p90), p75: convVol(s.p75), p50: convVol(s.p50),
          p25: convVol(s.p25), p10: convVol(s.p10), p01: convVol(s.p01),
          p10P90Ratio: s.p10P90Ratio,
          histogram: s.histogram.map((b) => ({
            x0: convVol(b.x0), x1: convVol(b.x1), mid: convVol(b.mid),
            count: b.count, freqPct: b.freqPct, exceedPct: b.exceedPct,
          })),
          exceedanceCurve: s.exceedanceCurve.map((pt) => ({ x: convVol(pt.value), y: pt.exceedPct })),
          sensitivity: s.sensitivity || [],
        });

        mcResultDisp = {
          iterations: rawMc.iterations, seed: rawMc.seed,
          correlations: rawMc.correlations,
          inPlace: mapStats(rawMc.inPlace),
          recoverable: mapStats(rawMc.recoverable),
        };
        const isRec = v.mcTarget === 'recoverable';
        mcActiveDisp = isRec ? mcResultDisp.recoverable : mcResultDisp.inPlace;
        const targetLabel = isRec ? (isOil ? 'Recoverable Oil (EUR)' : 'Recoverable Gas (EUR)') : (isOil ? 'STOIIP / OOIP' : 'OGIP / GIIP');
        const accentColor = isOil ? '#0b5d6b' : '#1b7a54';
        const dDigits = mcActiveDisp.p50 < 10 ? 2 : 1;

        const excXMin = mcActiveDisp.exceedanceCurve[0].x;
        const excXMax = Math.max(excXMin + 1e-6, mcActiveDisp.exceedanceCurve[mcActiveDisp.exceedanceCurve.length - 1].x);
        const corrBadge = hasCorr
          ? ` · <span title="Gaussian Copula: φ↔Sw=${v.mcCorr.phiSw}, φ↔h=${v.mcCorr.phiH}, A↔h=${v.mcCorr.aH}" style="cursor:help;text-decoration:underline dotted;">Correlated</span>`
          : '';

        resultsHtml = `
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
            <div class="seg-control" style="margin:0;min-width:260px;">
              <button class="seg-btn ${isRec ? 'active' : ''}" data-mc-target="recoverable" type="button">Recoverable (EUR)</button>
              <button class="seg-btn ${!isRec ? 'active' : ''}" data-mc-target="in_place" type="button">${isOil ? 'In-Place (STOIIP)' : 'In-Place (OGIP)'}</button>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              <button class="btn btn-sm" id="btn-mc-csv" type="button">Export CSV</button>
              <button class="btn btn-sm" id="btn-copy-vol" type="button">Copy summary</button>
            </div>
          </div>
          <div class="kpi-grid">
            <div class="kpi-card oil"><div class="kpi-label">P90 (Low / 1P)</div><div class="kpi-value">${fmt(mcActiveDisp.p90, dDigits)}</div><div class="kpi-unit">${mcUnitStr} · 90% prob. ≥</div></div>
            <div class="kpi-card primary"><div class="kpi-label">P50 (Median / 2P)</div><div class="kpi-value">${fmt(mcActiveDisp.p50, dDigits)}</div><div class="kpi-unit">${mcUnitStr} · 50% prob. ≥</div></div>
            <div class="kpi-card gas"><div class="kpi-label">P10 (High / 3P)</div><div class="kpi-value">${fmt(mcActiveDisp.p10, dDigits)}</div><div class="kpi-unit">${mcUnitStr} · 10% prob. ≥</div></div>
            <div class="kpi-card"><div class="kpi-label">Mean ± Std Dev</div><div class="kpi-value">${fmt(mcActiveDisp.mean, dDigits)}</div><div class="kpi-unit">±${fmt(mcActiveDisp.std, dDigits)} ${mcUnitStr} · ${fmt(mcActiveDisp.p10P90Ratio, 2)}×</div></div>
          </div>
          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">Probability Distribution (PDF) — ${targetLabel}</h2><span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">N = ${mcResultDisp.iterations.toLocaleString('en-US')} · seed ${mcResultDisp.seed}${corrBadge}</span></div>
            <div class="panel-body">
              <div class="chart-wrap">${renderHistogramChart(mcActiveDisp.histogram, mcActiveDisp, mcUnitStr, `${targetLabel} (${mcUnitStr})`, accentColor)}</div>
              <div class="chart-legend">
                <span class="legend-item"><span class="legend-swatch" style="background:#c97d2f;"></span>P90 (Low)</span>
                <span class="legend-item"><span class="legend-swatch" style="background:${svgPalette().ink};"></span>P50 (Median)</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#6b3fa0;"></span>Mean</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#1b7a54;"></span>P10 (High)</span>
              </div>
            </div>
          </div>
          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">Exceedance Probability S-Curve (Reverse CDF)</h2><span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">Hover for P-value readout</span></div>
            <div class="panel-body">
              <div class="chart-wrap">${renderLineChart({
                height: 248,
                series: [{ name: 'Exceedance Prob. (%)', color: accentColor, width: 2.4, points: mcActiveDisp.exceedanceCurve }],
                xLabel: `${targetLabel} (${mcUnitStr})`,
                yLabel: 'Probability of Exceedance (%)',
                xMin: excXMin,
                xMax: excXMax,
                yMin: 0,
                yMax: 100,
                xFormat: (x) => fmt(x, x < 10 ? 2 : 1),
                yFormat: (y) => `${fmt(y, 0)}%`,
                hLines: [
                  { y: 90, color: '#c97d2f', label: `P90: ${fmt(mcActiveDisp.p90, dDigits)}` },
                  { y: 50, color: svgPalette().ink, label: `P50: ${fmt(mcActiveDisp.p50, dDigits)}` },
                  { y: 10, color: isDarkTheme() ? '#34b27b' : '#1b7a54', label: `P10: ${fmt(mcActiveDisp.p10, dDigits)}` },
                ],
              })}</div>
            </div>
          </div>
          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">Monte Carlo Sensitivity Tornado (Spearman Rank)</h2><span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">Hover bar for ρs &amp; variance share</span></div>
            <div class="panel-body">
              <div class="chart-wrap">${renderSpearmanTornadoChart(mcActiveDisp.sensitivity, accentColor)}</div>
              <div class="chart-legend">
                <span class="legend-item"><span class="legend-swatch" style="background:#c97d2f;height:8px;"></span>Inverse Driver (ρs &lt; 0)</span>
                <span class="legend-item"><span class="legend-swatch" style="background:${accentColor};height:8px;"></span>Direct Driver (ρs &gt; 0)</span>
              </div>
            </div>
          </div>
          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">SPE-PRMS Percentile Summary (${mcUnitStr})</h2><span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);">${targetLabel}</span></div>
            <div class="panel-body">
              <div class="mc-pct-grid">
                <div class="mc-pct-cell"><span class="mc-pct-label">P99 (Min 1%)</span><span class="mc-pct-val">${fmt(mcActiveDisp.p99, dDigits)}</span></div>
                <div class="mc-pct-cell highlight"><span class="mc-pct-label">P90 (Low)</span><span class="mc-pct-val">${fmt(mcActiveDisp.p90, dDigits)}</span></div>
                <div class="mc-pct-cell"><span class="mc-pct-label">P75</span><span class="mc-pct-val">${fmt(mcActiveDisp.p75, dDigits)}</span></div>
                <div class="mc-pct-cell highlight"><span class="mc-pct-label">P50 (Median)</span><span class="mc-pct-val">${fmt(mcActiveDisp.p50, dDigits)}</span></div>
                <div class="mc-pct-cell"><span class="mc-pct-label">P25</span><span class="mc-pct-val">${fmt(mcActiveDisp.p25, dDigits)}</span></div>
                <div class="mc-pct-cell highlight"><span class="mc-pct-label">P10 (High)</span><span class="mc-pct-val">${fmt(mcActiveDisp.p10, dDigits)}</span></div>
                <div class="mc-pct-cell"><span class="mc-pct-label">P01 (Max 1%)</span><span class="mc-pct-val">${fmt(mcActiveDisp.p01, dDigits)}</span></div>
                <div class="mc-pct-cell"><span class="mc-pct-label">Mean</span><span class="mc-pct-val">${fmt(mcActiveDisp.mean, dDigits)}</span></div>
                <div class="mc-pct-cell"><span class="mc-pct-label">Std Dev (<span style="text-transform:none;">σ</span>)</span><span class="mc-pct-val">${fmt(mcActiveDisp.std, dDigits)}</span></div>
                <div class="mc-pct-cell"><span class="mc-pct-label">CV (<span style="text-transform:none;">σ/μ</span>)</span><span class="mc-pct-val">${mcActiveDisp.mean > 0 ? `${fmt((mcActiveDisp.std / mcActiveDisp.mean) * 100, 1)}%` : '—'}</span></div>
                <div class="mc-pct-cell"><span class="mc-pct-label">Min / Max</span><span class="mc-pct-val">${fmt(mcActiveDisp.min, 1)}–${fmt(mcActiveDisp.max, 1)}</span></div>
                <div class="mc-pct-cell"><span class="mc-pct-label">P10 / P90</span><span class="mc-pct-val">${fmt(mcActiveDisp.p10P90Ratio, 2)}×</span></div>
              </div>
            </div>
          </div>
          <div class="formula-strip"><div class="formula-eq">SPE-PRMS: P90 = 10th percentile · P50 = median · P10 = 90th percentile &nbsp;·&nbsp; Rank sensitivity: Spearman ρs (variance share = ρs² / Σρs²)</div><div class="formula-ref">Bit-exact Mulberry32 PRNG + Gaussian Copula mirrored by petrocalc/reservoir/volumetrics.py</div></div>
        `;
      } catch (err) {
        resultsHtml = `<div class="notice error">${escapeHtml(err.message)}</div>`;
      }
    }

    ws.innerHTML = `
      <div class="workbench ${isMC ? 'mc-wide' : ''}">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">${isMC ? 'Probabilistic Inputs' : 'Inputs'}</h2>${presetSelectHtml('volumetrics')}</div>
          <div class="panel-body">
            <div class="seg-control">
              <button class="seg-btn ${!isMC ? 'active' : ''}" data-vol-mode="deterministic" type="button">Deterministic</button>
              <button class="seg-btn ${isMC ? 'active' : ''}" data-vol-mode="monte_carlo" type="button">Monte Carlo</button>
            </div>
            <div class="seg-control" style="margin-top:8px;">
              <button class="seg-btn ${isOil ? 'active' : ''}" data-vol-fluid="oil" type="button">Oil (STOIIP)</button>
              <button class="seg-btn ${!isOil ? 'active' : ''}" data-vol-fluid="gas" type="button">Gas (OGIP)</button>
            </div>
            ${inputsHtml}
          </div>
        </div>
        <div class="results-stack">${resultsHtml}</div>
      </div>
    `;

    // Custom preset binding so presets also sync MC ranges while in Monte Carlo mode
    const sel = document.getElementById('preset-select');
    if (sel) {
      sel.addEventListener('change', () => {
        if (sel.value === '') return;
        const preset = (PRESETS.volumetrics || [])[Number(sel.value)];
        if (preset) {
          preset.apply();
          if (v.mode === 'monte_carlo') syncVolMcFromDet();
          showToast(`Loaded: ${preset.label}`);
          render();
        }
      });
    }

    ws.querySelectorAll('[data-vol-mode]').forEach((b) => b.onclick = () => { v.mode = b.dataset.volMode; render(); });
    ws.querySelectorAll('[data-vol-fluid]').forEach((b) => b.onclick = () => { v.fluid = b.dataset.volFluid; render(); });

    if (!isMC) {
      ws.querySelectorAll('[data-bg-mode]').forEach((b) => b.onclick = () => { v.gasBgMode = b.dataset.bgMode; render(); });
      bindNum('v-area', (x) => { v.areaAcres = fromDisp.area(x); });
      bindNum('v-pay', (x) => { v.netPayFt = fromDisp.len(x); });
      bindNum('v-phi', (x) => { v.porosityPct = x; });
      bindNum('v-sw', (x) => { v.swPct = x; });
      bindNum('v-bo', (x) => { v.bo = x; });
      bindNum('v-rf', (x) => { v.rfPct = x; });
      bindNum('v-sens', (x) => { v.sensitivityPct = x; });
      bindNum('v-p', (x) => { v.pressurePsia = fromDisp.press(x); });
      bindNum('v-t', (x) => { v.temperatureF = fromDisp.temp(x); });
      bindNum('v-z', (x) => { v.zFactor = x; });
      bindNum('v-bg', (x) => { v.bgRcfScf = x; });
      bindNum('v-grf', (x) => { v.gasRfPct = x; });
      document.getElementById('btn-copy-vol')?.addEventListener('click', () => copySummary([`Oil & Gas Calculators — Volumetrics (${isOil ? 'Oil' : 'Gas'})`]));
    } else {
      ws.querySelectorAll('[data-mc-target]').forEach((b) => b.onclick = () => { v.mcTarget = b.dataset.mcTarget; render(); });
      ws.querySelectorAll('[data-mc-dist]').forEach((s) => s.addEventListener('change', () => {
        v.mc[s.dataset.mcDist].dist = s.value;
        render();
      }));
      ws.querySelectorAll('[data-mc-val]').forEach((inp) => inp.addEventListener('change', () => {
        const [key, field] = inp.dataset.mcVal.split(':');
        const num = Number(inp.value);
        if (!Number.isFinite(num)) return;
        const val = key === 'area' ? fromDisp.area(num) : key === 'netPay' ? fromDisp.len(num) : num;
        v.mc[key][field] = val;
        render();
      }));
      bindNum('corr-phi-sw', (x) => { v.mcCorr.phiSw = Math.max(-0.95, Math.min(0.95, x)); });
      bindNum('corr-phi-h', (x) => { v.mcCorr.phiH = Math.max(-0.95, Math.min(0.95, x)); });
      bindNum('corr-a-h', (x) => { v.mcCorr.aH = Math.max(-0.95, Math.min(0.95, x)); });
      document.getElementById('btn-corr-typ')?.addEventListener('click', () => {
        v.mcCorr = { phiSw: -0.55, phiH: 0.35, aH: 0.25 };
        showToast('Loaded typical rock correlations');
        render();
      });
      document.getElementById('btn-corr-rst')?.addEventListener('click', () => {
        v.mcCorr = { phiSw: 0.0, phiH: 0.0, aH: 0.0 };
        render();
      });
      document.getElementById('mc-iter')?.addEventListener('change', (e) => {
        v.mcIterations = Number(e.target.value) || 5000;
        render();
      });
      bindNum('mc-seed', (x) => { v.mcSeed = Math.max(0, Math.round(x)); });
      document.getElementById('btn-mc-rand')?.addEventListener('click', () => {
        v.mcSeed = Math.floor(Math.random() * 1e6);
        render();
      });
      document.getElementById('btn-mc-sync')?.addEventListener('click', () => {
        syncVolMcFromDet();
        showToast('Synced ranges from deterministic inputs');
        render();
      });
      document.getElementById('btn-mc-csv')?.addEventListener('click', () => {
        if (!mcResultDisp || !mcActiveDisp) return;
        const metricLabel = v.mcTarget === 'recoverable' ? 'Recoverable' : 'In-Place';
        const rows = [
          ['Oil & Gas Calculators — Monte Carlo Volumetrics', isOil ? 'Oil' : 'Gas', `N=${mcResultDisp.iterations}`, `seed=${mcResultDisp.seed}`, `corr_phi_sw=${v.mcCorr.phiSw}`, `corr_phi_h=${v.mcCorr.phiH}`, `corr_a_h=${v.mcCorr.aH}`],
          [],
          ['Metric', `P99 (${mcUnitStr})`, `P90 (${mcUnitStr})`, `P75 (${mcUnitStr})`, `P50 (${mcUnitStr})`, `P25 (${mcUnitStr})`, `P10 (${mcUnitStr})`, `P01 (${mcUnitStr})`, `Mean (${mcUnitStr})`, `StdDev (${mcUnitStr})`, 'P10/P90'],
          ['In-Place', mcResultDisp.inPlace.p99.toFixed(4), mcResultDisp.inPlace.p90.toFixed(4), mcResultDisp.inPlace.p75.toFixed(4), mcResultDisp.inPlace.p50.toFixed(4), mcResultDisp.inPlace.p25.toFixed(4), mcResultDisp.inPlace.p10.toFixed(4), mcResultDisp.inPlace.p01.toFixed(4), mcResultDisp.inPlace.mean.toFixed(4), mcResultDisp.inPlace.std.toFixed(4), mcResultDisp.inPlace.p10P90Ratio.toFixed(4)],
          ['Recoverable', mcResultDisp.recoverable.p99.toFixed(4), mcResultDisp.recoverable.p90.toFixed(4), mcResultDisp.recoverable.p75.toFixed(4), mcResultDisp.recoverable.p50.toFixed(4), mcResultDisp.recoverable.p25.toFixed(4), mcResultDisp.recoverable.p10.toFixed(4), mcResultDisp.recoverable.p01.toFixed(4), mcResultDisp.recoverable.mean.toFixed(4), mcResultDisp.recoverable.std.toFixed(4), mcResultDisp.recoverable.p10P90Ratio.toFixed(4)],
          [],
          [`Spearman Sensitivity (${metricLabel})`, 'SpearmanRho', 'VarianceContribPct'],
          ...mcActiveDisp.sensitivity.map((s) => [s.parameter, s.rho.toFixed(4), s.variancePct.toFixed(2)]),
          [],
          [`Histogram (${metricLabel})`, `BinLow (${mcUnitStr})`, `BinHigh (${mcUnitStr})`, 'Count', 'FrequencyPct', 'ExceedancePct'],
          ...mcActiveDisp.histogram.map((b, idx) => [idx + 1, b.x0.toFixed(4), b.x1.toFixed(4), b.count, b.freqPct.toFixed(3), b.exceedPct.toFixed(2)]),
        ];
        downloadCsv(`monte_carlo_${isOil ? 'oil' : 'gas'}_${v.mcTarget}_seed${mcResultDisp.seed}.csv`, rows);
      });
      document.getElementById('btn-copy-vol')?.addEventListener('click', () => {
        if (!mcActiveDisp) return;
        const t = v.mcTarget === 'recoverable' ? 'EUR' : (isOil ? 'STOIIP' : 'OGIP');
        const cTxt = (v.mcCorr.phiSw || v.mcCorr.phiH || v.mcCorr.aH)
          ? ` | Corr(φ-Sw=${v.mcCorr.phiSw}, φ-h=${v.mcCorr.phiH}, A-h=${v.mcCorr.aH})`
          : '';
        copySummary([
          `Oil & Gas Calculators — Monte Carlo Volumetrics (${isOil ? 'Oil' : 'Gas'} ${t})`,
          `Trials: ${mcResultDisp.iterations} | Seed: ${mcResultDisp.seed}${cTxt}`,
          `P90: ${fmt(mcActiveDisp.p90, 2)} ${mcUnitStr} | P50: ${fmt(mcActiveDisp.p50, 2)} ${mcUnitStr} | P10: ${fmt(mcActiveDisp.p10, 2)} ${mcUnitStr}`,
          `Mean: ${fmt(mcActiveDisp.mean, 2)} ± ${fmt(mcActiveDisp.std, 2)} ${mcUnitStr} | P10/P90: ${fmt(mcActiveDisp.p10P90Ratio, 2)}×`,
        ]);
      });
    }
  }

  /* ── Tool 2: 6-Fluid PVT Analysis ──────────────────────────────── */
  function renderPvt(ws) {
    const g = state.pvt;
    const meta = FLUID_META[g.fluidType];
    const isGasKind = meta.kind === 'gas';
    let resultsHtml = '';

    try {
      if (isGasKind) {
        const r = C.analyzeGasFluid({
          fluidType: g.fluidType, pressurePsia: g.pressurePsia, temperatureF: g.temperatureF,
          gasGravity: g.gasGravity, yCo2: g.yCo2Pct / 100, yH2s: g.yH2sPct / 100,
          cgrStbMmscf: g.cgrStbMmscf, condensateApi: g.condensateApi,
          dewPointPsia: g.dewPointPsia, pMaxPsia: g.pMaxPsia,
        });
        const zPts = r.curve.map((c) => ({ x: toDisp.press(c.pressurePsia), y: c.zFactor }));
        const zVals = zPts.map((p) => p.y);
        const yMin = Math.max(0.2, Math.floor((Math.min(...zVals) - 0.05) * 10) / 10);
        const yMax = Math.ceil((Math.max(...zVals, 1.0) + 0.05) * 10) / 10;

        let secondary = null, vLine = null;
        if (g.fluidType === 'retrograde_condensate') {
          secondary = {
            points: r.curve.map((c) => ({ x: toDisp.press(c.pressurePsia), y: c.liquidDropoutPct || 0 })),
            yMin: 0, yMax: Math.max(10, (r.maxDropoutPct || 10) * 1.2),
            color: '#b2630e', label: 'Liquid Dropout (%)', format: (v) => fmt(v, 0) + '%',
          };
          vLine = { x: toDisp.press(g.dewPointPsia), color: '#b42318', label: `Pdew ${fmt(toDisp.press(g.dewPointPsia), 0)}` };
        }

        const chart = renderLineChart({
          series: [{ points: zPts, color: meta.color }],
          secondary, vLine,
          xLabel: `Pressure (${unitLabel.press()})`,
          yLabel: 'Compressibility Factor Z',
          xMin: 0, xMax: toDisp.press(Math.max(g.pMaxPsia, g.pressurePsia * 1.15)),
          yMin, yMax, yFormat: (v) => v.toFixed(2), xFormat: (v) => fmt(v, 0),
          marker: { x: toDisp.press(g.pressurePsia), y: r.zFactor, color: '#b2630e', label: `Z = ${r.zFactor.toFixed(4)}` },
        });

        resultsHtml = `
          <div class="notice ${r.phaseState.includes('Two-Phase') ? 'warn' : 'info'}"><strong>${meta.label}</strong> — ${escapeHtml(r.phaseState)}${r.dewMarginPsi !== null ? ` · Dew-point margin: ${fmt(toDisp.press(r.dewMarginPsi), 0)} ${unitLabel.dp()}` : ''}</div>
          ${r.warning ? `<div class="notice warn">${escapeHtml(r.warning)}</div>` : ''}
          <div class="kpi-grid">
            <div class="kpi-card primary"><div class="kpi-label">DAK Z-Factor</div><div class="kpi-value">${r.zFactor.toFixed(4)}</div><div class="kpi-unit">Papay check: ${r.zPapay.toFixed(4)}</div></div>
            <div class="kpi-card gas"><div class="kpi-label">Gas FVF (Bg)</div><div class="kpi-value">${r.bgRcfScf.toFixed(5)}</div><div class="kpi-unit">${unitLabel.bg()}</div></div>
            <div class="kpi-card"><div class="kpi-label">Gas Viscosity (μg)</div><div class="kpi-value">${r.gasViscosityCp.toFixed(4)}</div><div class="kpi-unit">${unitLabel.mu()} (Lee-Gonzalez)</div></div>
            <div class="kpi-card"><div class="kpi-label">Compressibility (cg)</div><div class="kpi-value">${toDisp.comp(r.cg1Psi).toExponential(2)}</div><div class="kpi-unit">${unitLabel.comp()}</div></div>
          </div>
          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">${g.fluidType === 'retrograde_condensate' ? 'Z-Factor &amp; Indicative Liquid Dropout Curve' : `Z-Factor Isotherm at ${fmt(toDisp.temp(g.temperatureF), 1)} ${unitLabel.temp()}`}</h2></div>
            <div class="panel-body">
              <div class="chart-wrap">${chart}</div>
              <div class="specs-grid" style="margin-top:12px;">
                <div class="spec-row"><span class="spec-key">Wellstream Gravity (γw)</span><span class="spec-val">${r.wellstreamGravity.toFixed(4)}</span></div>
                <div class="spec-row"><span class="spec-key">Gas Density (ρg)</span><span class="spec-val">${fmt(toDisp.density(r.gasDensityLbFt3), 2)} ${unitLabel.density()}</span></div>
                <div class="spec-row"><span class="spec-key">Ppc' / Tpc'</span><span class="spec-val">${fmt(toDisp.press(r.pPcPsia), 0)} ${unitLabel.press()} / ${fmt(isSI() ? U.rToK(r.tPcR) : r.tPcR, 0)} ${isSI() ? 'K' : '°R'}</span></div>
                <div class="spec-row"><span class="spec-key">Expansion Factor (Eg)</span><span class="spec-val">${fmt(r.expansionFactorScfRcf, 1)} scf/rcf</span></div>
                ${g.fluidType !== 'dry_gas' ? `
                  <div class="spec-row"><span class="spec-key">CGR Yield</span><span class="spec-val">${fmt(r.cgrStbMmscf, 1)} STB/MMscf</span></div>
                  <div class="spec-row"><span class="spec-key">Producing GOR</span><span class="spec-val">${fmt(toDisp.gor(r.gorScfStb), 0)} ${unitLabel.gor()}</span></div>
                  <div class="spec-row"><span class="spec-key">Vapor Equiv. (Veq)</span><span class="spec-val">${fmt(r.vaporEquivScfStb, 0)} scf/STB</span></div>
                  <div class="spec-row"><span class="spec-key">Condensate MW</span><span class="spec-val">${fmt(r.condensateMw, 1)} lb/lbmol</span></div>
                ` : ''}
              </div>
            </div>
          </div>
          <div class="formula-strip"><div class="formula-eq">Sutton (1985) + Wichert-Aziz (1972) → DAK Z-factor · Lee-Gonzalez-Eakin (1966) μg · Cragoe/McCain wellstream γw</div><div class="formula-ref">Mirrored by petrocalc/reservoir/pvt_analysis.py</div></div>
        `;
      } else {
        const r = C.analyzeOilFluid({
          fluidType: g.fluidType, pressurePsia: g.pressurePsia, temperatureF: g.temperatureF,
          api: g.api, gasGravity: g.gasGravity, rsInitialScfStb: g.rsInitial, pMaxPsia: g.pMaxPsia,
        });
        const boPts = r.curve.map((c) => ({ x: toDisp.press(c.pressurePsia), y: c.boRbStb }));
        const rsPts = r.curve.map((c) => ({ x: toDisp.press(c.pressurePsia), y: toDisp.gor(c.rsScfStb) }));
        const chart = renderLineChart({
          series: [{ points: boPts, color: meta.color }],
          secondary: {
            points: rsPts, yMin: 0, yMax: toDisp.gor(g.rsInitial) * 1.15,
            color: '#0b5d6b', label: `Rs (${unitLabel.gor()})`, format: (v) => fmt(v, 0),
          },
          vLine: { x: toDisp.press(r.pbPsia), color: '#b42318', label: `Pb ${fmt(toDisp.press(r.pbPsia), 0)}` },
          xLabel: `Pressure (${unitLabel.press()})`,
          yLabel: `Oil FVF Bo (${unitLabel.bo()})`,
          xMin: 0, xMax: toDisp.press(Math.max(g.pMaxPsia, r.pbPsia * 1.35, g.pressurePsia * 1.1)),
          yMin: 1.0, yMax: Math.max(...boPts.map((p) => p.y)) * 1.08,
          yFormat: (v) => v.toFixed(2), xFormat: (v) => fmt(v, 0),
          marker: { x: toDisp.press(g.pressurePsia), y: r.boRbStb, color: svgPalette().ink, label: `Bo = ${r.boRbStb.toFixed(3)}` },
        });

        resultsHtml = `
          <div class="notice ${r.phaseState.includes('Two Phase') ? 'warn' : 'info'}"><strong>${meta.label}</strong> — ${escapeHtml(r.phaseState)} · Screened: <strong>${escapeHtml(r.screenedClassification)}</strong></div>
          ${r.warning ? `<div class="notice warn">${escapeHtml(r.warning)}</div>` : ''}
          <div class="kpi-grid">
            <div class="kpi-card oil"><div class="kpi-label">Bubble Point (Pb)</div><div class="kpi-value">${fmt(toDisp.press(r.pbPsia), 0)}</div><div class="kpi-unit">${unitLabel.press()} (Standing)</div></div>
            <div class="kpi-card primary"><div class="kpi-label">Oil FVF (Bo)</div><div class="kpi-value">${r.boRbStb.toFixed(4)}</div><div class="kpi-unit">${unitLabel.bo()} (Bob: ${r.boPbRbStb.toFixed(3)})</div></div>
            <div class="kpi-card"><div class="kpi-label">Live Oil Viscosity (μo)</div><div class="kpi-value">${r.muOCp.toFixed(3)}</div><div class="kpi-unit">${unitLabel.mu()} (dead: ${r.muOdCp.toFixed(2)})</div></div>
            <div class="kpi-card"><div class="kpi-label">Solution GOR (Rs)</div><div class="kpi-value">${fmt(toDisp.gor(r.rsScfStb), 0)}</div><div class="kpi-unit">${unitLabel.gor()}</div></div>
          </div>
          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">Oil FVF (Bo) &amp; Solution GOR (Rs) vs. Pressure</h2></div>
            <div class="panel-body">
              <div class="chart-wrap">${chart}</div>
              <div class="chart-legend">
                <span class="legend-item"><span class="legend-swatch" style="background:${meta.color};"></span>Oil FVF Bo (${unitLabel.bo()})</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#0b5d6b;"></span>Solution GOR Rs (${unitLabel.gor()})</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#b42318;"></span>Bubble Point Pb</span>
              </div>
              <div class="specs-grid" style="margin-top:12px;">
                <div class="spec-row"><span class="spec-key">Oil Density (ρo)</span><span class="spec-val">${fmt(toDisp.density(r.oilDensityLbFt3), 2)} ${unitLabel.density()}</span></div>
                <div class="spec-row"><span class="spec-key">Oil Compressibility (co)</span><span class="spec-val">${toDisp.comp(r.co1Psi).toExponential(2)} ${unitLabel.comp()}</span></div>
                <div class="spec-row"><span class="spec-key">Shrinkage Factor (1/Bo)</span><span class="spec-val">${r.shrinkageStbRb.toFixed(4)} STB/rb</span></div>
                <div class="spec-row"><span class="spec-key">Free Gas Z / Bg</span><span class="spec-val">${r.freeGasZ.toFixed(3)} / ${r.freeGasBgRcfScf.toFixed(5)}</span></div>
                ${r.rvStbMmscf > 0 ? `<div class="spec-row"><span class="spec-key">Vaporized Oil Ratio (Rv)</span><span class="spec-val">${fmt(r.rvStbMmscf, 1)} STB/MMscf (est.)</span></div>` : ''}
                <div class="spec-row"><span class="spec-key">Stock-Tank SG</span><span class="spec-val">${r.oilSg.toFixed(4)} (${fmt(g.api, 1)} °API)</span></div>
              </div>
            </div>
          </div>
          <div class="formula-strip"><div class="formula-eq">Standing (1947) Pb, Rs, Bo · Beggs-Robinson (1975) μod/μob · Vasquez-Beggs (1980) co &amp; undersaturated μo</div><div class="formula-ref">Mirrored by petrocalc/reservoir/pvt_analysis.py</div></div>
        `;
      }
    } catch (err) {
      resultsHtml = `<div class="notice error">${escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Fluid Type &amp; Conditions</h2></div>
          <div class="panel-body">
            <div class="fluid-grid">
              ${Object.entries(FLUID_META).map(([key, m]) => `
                <button class="fluid-btn ${g.fluidType === key ? 'active' : ''}" data-fluid="${key}" type="button">
                  <span class="fluid-dot" style="background:${m.color};"></span>${escapeHtml(m.label)}
                </button>
              `).join('')}
            </div>
            <div class="form-grid">
              ${fieldHtml('pvt-p', 'Reservoir Pressure', fmtInput(toDisp.press(g.pressurePsia)), unitLabel.press())}
              ${fieldHtml('pvt-t', 'Reservoir Temp', fmtInput(toDisp.temp(g.temperatureF)), unitLabel.temp())}
              ${fieldHtml('pvt-sg', isGasKind ? 'Sep. Gas Gravity (γg)' : 'Gas Gravity (γg)', g.gasGravity, 'air=1')}
              ${isGasKind ? `
                ${fieldHtml('pvt-pmax', 'Chart Max P', fmtInput(toDisp.press(g.pMaxPsia)), unitLabel.press())}
                <div class="divider-label">Sour Gas (Wichert-Aziz)</div>
                ${fieldHtml('pvt-co2', 'CO₂ Fraction', g.yCo2Pct, '%')}
                ${fieldHtml('pvt-h2s', 'H₂S Fraction', g.yH2sPct, '%')}
                ${g.fluidType !== 'dry_gas' ? `
                  <div class="divider-label">Condensate / Liquids</div>
                  ${fieldHtml('pvt-cgr', 'CGR Yield', g.cgrStbMmscf, 'STB/MMscf')}
                  ${fieldHtml('pvt-capi', 'Condensate API', g.condensateApi, '°API')}
                ` : ''}
                ${g.fluidType === 'retrograde_condensate' ? fieldHtml('pvt-pdew', 'Dew-Point (Pdew)', fmtInput(toDisp.press(g.dewPointPsia)), unitLabel.press()) : ''}
              ` : `
                ${fieldHtml('pvt-api', 'Oil Gravity', g.api, '°API')}
                ${fieldHtml('pvt-rsi', 'Initial GOR (Rsi)', fmtInput(toDisp.gor(g.rsInitial)), unitLabel.gor())}
                ${fieldHtml('pvt-pmax', 'Chart Max P', fmtInput(toDisp.press(g.pMaxPsia)), unitLabel.press())}
              `}
            </div>
          </div>
        </div>
        <div class="results-stack">${resultsHtml}</div>
      </div>
    `;

    ws.querySelectorAll('[data-fluid]').forEach((b) => b.onclick = () => {
      const next = b.dataset.fluid;
      g.fluidType = next;
      Object.assign(g, FLUID_DEFAULTS[next]);
      showToast(`Switched to ${FLUID_META[next].label} preset`);
      render();
    });
    bindNum('pvt-p', (x) => { g.pressurePsia = fromDisp.press(x); });
    bindNum('pvt-t', (x) => { g.temperatureF = fromDisp.temp(x); });
    bindNum('pvt-sg', (x) => { g.gasGravity = x; });
    bindNum('pvt-pmax', (x) => { g.pMaxPsia = fromDisp.press(x); });
    bindNum('pvt-co2', (x) => { g.yCo2Pct = x; });
    bindNum('pvt-h2s', (x) => { g.yH2sPct = x; });
    bindNum('pvt-cgr', (x) => { g.cgrStbMmscf = x; });
    bindNum('pvt-capi', (x) => { g.condensateApi = x; });
    bindNum('pvt-pdew', (x) => { g.dewPointPsia = fromDisp.press(x); });
    bindNum('pvt-api', (x) => { g.api = x; });
    bindNum('pvt-rsi', (x) => { g.rsInitial = fromDisp.gor(x); });
  }

  /* ── Tool 3: Decline Curve Analysis (Arps, PLE, Duong + History Fit) */
  let dcaImportCache = null;

  function parseDcaHistoryRows(rawRows, fluid, rateInvFn) {
    if (!rawRows || rawRows.length < 5) {
      throw new Error('File needs a header row plus at least 4 positive-rate history rows.');
    }
    const cleanCell = (v) => String(v ?? '').trim();
    const numVal = (v) => {
      const s = cleanCell(v).replace(/,/g, '');
      if (!s) return NaN;
      const n = Number(s);
      return Number.isFinite(n) ? n : NaN;
    };

    const matchCols = (hdrs) => {
      const find = (pats) => {
        for (const p of pats) {
          const idx = hdrs.findIndex((h) => p.test(h));
          if (idx >= 0) return idx;
        }
        return -1;
      };
      const iTime = find([/\bt_?yr\b/, /\byr\b|\byears?\b/, /\bmonths?\b|\bmo\b/, /\bdays?\b|\bt_?d(ays?)?\b/, /\bdate\b/, /\btime\b/]);
      const oilPats = [/\boil\b/, /\bqo\b/, /\bbopd\b/, /\bstb/];
      const gasPats = [/\bgas\b/, /\bqg\b/, /\bmscf/, /\bmmscf/];
      const genPats = [/\brate\b/, /^q$/i, /\bprod/];
      let iRate = fluid === 'gas' ? find(gasPats) : find(oilPats);
      if (iRate < 0) iRate = find(genPats);
      if (iRate < 0) iRate = fluid === 'gas' ? find(oilPats) : find(gasPats);
      return { iTime, iRate };
    };

    let headerRowIdx = -1;
    let cols = { iTime: -1, iRate: -1 };
    for (let r = 0; r < Math.min(15, rawRows.length); r++) {
      const hdrs = (rawRows[r] || []).map((c) => cleanCell(c).toLowerCase());
      const c = matchCols(hdrs);
      if (c.iTime >= 0 && c.iRate >= 0 && c.iTime !== c.iRate) {
        headerRowIdx = r;
        cols = c;
        break;
      }
    }
    if (headerRowIdx < 0) {
      throw new Error('Could not find Time/Date and Oil/Gas Rate columns in header row.');
    }

    const tHdr = cleanCell(rawRows[headerRowIdx][cols.iTime]).toLowerCase();
    const rHdr = cleanCell(rawRows[headerRowIdx][cols.iRate]).toLowerCase();
    const tSub = rawRows[headerRowIdx + 1] ? cleanCell(rawRows[headerRowIdx + 1][cols.iTime]).toLowerCase() : '';

    const parseDateMs = (v) => {
      if (v instanceof Date && Number.isFinite(v.getTime())) return v.getTime();
      if (typeof v === 'number' && v > 20000 && v < 80000) {
        // Excel serial date (days since 1899-12-30)
        return Date.UTC(1899, 11, 30) + v * 86400000;
      }
      const s = cleanCell(v);
      if (!s || /^\d+(\.\d+)?$/.test(s)) return NaN;
      const ms = Date.parse(s);
      return Number.isFinite(ms) ? ms : NaN;
    };

    let timeMode = 'yr';
    if (/\bdate\b/.test(tHdr)) timeMode = 'date';
    else if (/\b(day|days)\b|[([_]d(ays?)?[\])]?$/.test(tHdr) || /^[([]?\s*days?\s*[)\]]?$/.test(tSub)) timeMode = 'day';
    else if (/\b(month|months|mo)\b|[([_]mo(nths?)?[\])]?$/.test(tHdr) || /^[([]?\s*mo(nths?)?\s*[)\]]?$/.test(tSub)) timeMode = 'mo';
    else if (/\b(yr|year|years)\b/.test(tHdr)) timeMode = 'yr';

    let rateUnitMode = 'ui';
    if (/(stb|bopd|mscf|mcfd)/.test(rHdr)) rateUnitMode = 'field';
    else if (/(m3|m³|10e3|km3)/.test(rHdr)) rateUnitMode = 'si';

    const rawPts = [];
    let skippedZero = 0;
    for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
      const row = rawRows[r];
      if (!row || !row.length) continue;
      const rRaw = numVal(row[cols.iRate]);
      if (!Number.isFinite(rRaw)) continue;

      let tVal = NaN;
      if (timeMode === 'date') {
        tVal = parseDateMs(row[cols.iTime]);
        if (!Number.isFinite(tVal)) tVal = numVal(row[cols.iTime]);
      } else {
        tVal = numVal(row[cols.iTime]);
        if (!Number.isFinite(tVal)) {
          const dMs = parseDateMs(row[cols.iTime]);
          if (Number.isFinite(dMs)) { timeMode = 'date'; tVal = dMs; }
        }
      }
      if (!Number.isFinite(tVal)) continue;
      if (rRaw <= 0) { skippedZero++; continue; }

      let rateField = rRaw;
      if (rateUnitMode === 'ui') rateField = rateInvFn(rRaw);
      else if (rateUnitMode === 'si') rateField = fluid === 'gas' ? (rRaw / 0.028316846592) : (rRaw / 0.158987294928);
      rawPts.push({ tRaw: tVal, rate: rateField });
    }
    if (rawPts.length < 4) {
      throw new Error('Need at least 4 positive-rate history points after the header row.');
    }

    rawPts.sort((a, b) => a.tRaw - b.tRaw);
    const t0 = rawPts[0].tRaw;
    const history = rawPts.map((p) => {
      let tYr;
      if (timeMode === 'date') tYr = (p.tRaw - t0) / (86400000 * 365.0);
      else if (timeMode === 'day') tYr = (p.tRaw - rawPts[0].tRaw) / 365.0;
      else if (timeMode === 'mo') tYr = (p.tRaw - rawPts[0].tRaw) / 12.0;
      else tYr = Math.max(0, p.tRaw);
      return { tYr, rate: p.rate };
    });

    return { history, timeMode, skippedZero };
  }

  function applyDcaCandidate(d, cand) {
    if (!cand) return;
    d.activeFitKey = cand.key;
    if (cand.key === 'arps_exp') {
      d.model = 'arps_exp';
      d.qi = cand.params.qi;
      d.diPct = Number((cand.params.diAnnual * 100).toFixed(2));
      d.b = 0;
    } else if (cand.key === 'arps_harm') {
      d.model = 'arps_harm';
      d.qi = cand.params.qi;
      d.diPct = Number((cand.params.diAnnual * 100).toFixed(2));
      d.b = 1.0;
    } else if (cand.model === 'arps' || cand.key === 'arps_hyp') {
      d.model = 'arps_hyp';
      d.qi = cand.params.qi;
      d.diPct = Number((cand.params.diAnnual * 100).toFixed(2));
      d.b = Number(cand.params.b.toFixed(3));
      if (cand.params.dMinAnnual > 0) d.dMinPct = Number((cand.params.dMinAnnual * 100).toFixed(2));
    } else if (cand.model === 'ple') {
      d.model = 'ple';
      d.qi = cand.params.qi;
      d.d1Day = Number(cand.params.d1Day.toFixed(5));
      d.pleN = Number(cand.params.n.toFixed(3));
      d.dInfDay = Number(cand.params.dInfDay.toFixed(6));
    } else if (cand.model === 'duong') {
      d.model = 'duong';
      d.qi = cand.params.q1;
      d.duongA = Number(cand.params.aDay.toFixed(4));
      d.duongM = Number(cand.params.m.toFixed(4));
    }
  }

  function evalManualDcaFit(history, tStartYr, model, d) {
    if (!Array.isArray(history) || history.length < 4) return null;
    const fitPts = history.filter((pt) => pt.tYr + 1e-9 >= tStartYr && pt.rate > 0);
    if (fitPts.length < 2) return null;

    const qi = Number(d.qi);
    if (!Number.isFinite(qi) || qi <= 0) return null;
    const di = Math.max(1e-6, (Number(d.diPct) || 0) / 100);
    const b = model === 'arps_exp' ? 0 : model === 'arps_harm' ? 1.0 : Math.max(0, Number(d.b) || 0);
    const dMin = Math.max(0, (Number(d.dMinPct) || 0) / 100);
    const d1Day = Math.max(1e-6, Number(d.d1Day ?? 0.035));
    const pleN = Math.max(0.01, Number(d.pleN ?? 0.35));
    const dInfDay = Math.max(0, Number(d.dInfDay ?? 0.00015));
    const duongA = Math.max(1e-6, Number(d.duongA ?? 1.10));
    const duongM = Math.max(1.001, Number(d.duongM ?? 1.14));

    const isArpsHyp = model === 'arps_hyp' || model === 'arps';
    const useMod = isArpsHyp && b > 0 && dMin > 0 && dMin < di;
    const tSwitch = useMod ? (di / dMin - 1.0) / (b * di) : null;
    const qSwitch = useMod ? qi * ((1.0 + b * di * tSwitch) ** (-1.0 / b)) : null;

    const qVals = fitPts.map((pt) => pt.rate);
    const meanQ = qVals.reduce((s, v) => s + v, 0) / qVals.length;
    let ssTot = 0, ssRes = 0, mapeSum = 0;

    for (let i = 0; i < fitPts.length; i++) {
      const t = Math.max(0, fitPts[i].tYr - tStartYr);
      const qObs = fitPts[i].rate;
      let qPred;
      if (model === 'ple') {
        const tau = 1.0 + t * 365.0;
        const exponent = dInfDay * tau + (d1Day / pleN) * (tau ** pleN);
        qPred = qi * Math.exp(-Math.min(exponent, 700));
      } else if (model === 'duong') {
        const tau = 1.0 + t * 365.0;
        const expArg = (duongA / (1.0 - duongM)) * ((tau ** (1.0 - duongM)) - 1.0);
        qPred = qi * (tau ** (-duongM)) * Math.exp(Math.min(expArg, 700));
      } else if (useMod && t >= tSwitch) {
        qPred = qSwitch * Math.exp(-dMin * (t - tSwitch));
      } else if (b <= 1e-9) {
        qPred = qi * Math.exp(-di * t);
      } else {
        qPred = qi * ((1.0 + b * di * t) ** (-1.0 / b));
      }
      if (!Number.isFinite(qPred)) return null;
      const err = qObs - qPred;
      ssRes += err * err;
      ssTot += (qObs - meanQ) * (qObs - meanQ);
      mapeSum += Math.abs(err) / qObs;
    }

    const n = fitPts.length;
    return {
      n,
      r2: ssTot > 0 ? 1.0 - ssRes / ssTot : 1.0,
      rmse: Math.sqrt(ssRes / n),
      mapePct: (mapeSum / n) * 100.0,
    };
  }

  function renderDca(ws) {
    const d = state.dca, isOil = d.fluid === 'oil';
    const rawModel = d.model || 'arps_hyp';
    const model = rawModel === 'arps'
      ? (d.b === 0 ? 'arps_exp' : (Math.abs((d.b || 0) - 1) < 1e-6 && !(d.dMinPct > 0)) ? 'arps_harm' : 'arps_hyp')
      : rawModel;
    const d1Day = d.d1Day ?? 0.035;
    const pleN = d.pleN ?? 0.35;
    const dInfDay = d.dInfDay ?? 0.00015;
    const duongA = d.duongA ?? 1.10;
    const duongM = d.duongM ?? 1.14;
    const fitFromPeak = d.fitFromPeak !== false;
    const overlayFits = d.overlayFits !== false;
    const showCum = d.showCum !== false;
    const visibleFits = d.visibleFits || (d.visibleFits = { arps_exp: true, arps_hyp: true, arps_harm: true, ple: true, duong: true });
    const hasHistory = Array.isArray(d.history) && d.history.length >= 4;

    const rateFn = isOil ? toDisp.oilRate : toDisp.gasRate;
    const rateInvFn = isOil ? fromDisp.oilRate : fromDisp.gasRate;
    const rUnit = isOil ? unitLabel.oilRate() : unitLabel.gasRate();
    const cumFn = isOil ? (v) => toDisp.oilVolMM(v / 1e6) : (v) => toDisp.gasVolBcf(v / 1e6);
    const cUnit = isOil ? unitLabel.oilVolMM() : unitLabel.gasVolBcf();

    const MODEL_STYLE = {
      arps_exp:  { shortLabel: 'Exp',   color: '#64748b', dash: '3 3' },
      arps_hyp:  { shortLabel: 'Hyp',   color: '#c2410c', dash: '8 3' },
      arps_harm: { shortLabel: 'Harm',  color: '#0f766e', dash: '5 2 1.5 2' },
      ple:       { shortLabel: 'PLE',   color: '#0284c7', dash: '6 4' },
      duong:     { shortLabel: 'Duong', color: '#15803d', dash: '10 3 2 3' },
    };
    const activeKey = MODEL_STYLE[model] ? model : 'arps_hyp';
    const activeStyle = MODEL_STYLE[activeKey];

    let resultsHtml = '';
    let tStartForEval = 0;
    let liveFit = null;

    try {
      let fitRes = null;
      if (hasHistory) {
        fitRes = C.fitAndCompareDca({
          timesYr: d.history.map((p) => p.tYr),
          rates: d.history.map((p) => p.rate),
          qEcon: d.qEcon,
          tMaxYr: d.tMaxYr,
          dMinAnnual: Math.max(0, (d.dMinPct || 0) / 100),
          fitFromPeak,
        });
      }

      const tStartYr = fitRes ? fitRes.tStartYr : 0;
      tStartForEval = tStartYr;
      const prePeakCum = fitRes ? fitRes.prePeakCum : 0;
      const horizonRel = fitRes ? Math.max(d.tMaxYr - tStartYr, fitRes.tEndYr - tStartYr + 1, 1) : d.tMaxYr;

      if (hasHistory) {
        liveFit = evalManualDcaFit(d.history, tStartYr, model, d);
      }

      let r;
      if (model === 'ple') {
        r = C.pleDeclineAnalysis({ qi: d.qi, d1Day, n: pleN, dInfDay, qEcon: d.qEcon, tMaxYr: horizonRel, steps: 96 });
      } else if (model === 'duong') {
        r = C.duongDeclineAnalysis({ q1: d.qi, aDay: duongA, m: duongM, qEcon: d.qEcon, tMaxYr: horizonRel, steps: 96 });
      } else if (model === 'arps_exp') {
        r = C.arpsDeclineAnalysis({ qi: d.qi, diAnnual: d.diPct / 100, b: 0, qEcon: d.qEcon, tMaxYr: horizonRel, dMinAnnual: 0, steps: 96 });
      } else if (model === 'arps_harm') {
        r = C.arpsDeclineAnalysis({ qi: d.qi, diAnnual: d.diPct / 100, b: 1.0, qEcon: d.qEcon, tMaxYr: horizonRel, dMinAnnual: 0, steps: 96 });
      } else {
        r = C.arpsDeclineAnalysis({ qi: d.qi, diAnnual: d.diPct / 100, b: d.b, qEcon: d.qEcon, tMaxYr: horizonRel, dMinAnnual: d.dMinPct / 100, steps: 96 });
      }

      const activePtsAbs = r.points.map((p) => ({
        x: tStartYr + p.tYr,
        y: rateFn(p.rate),
        cum: prePeakCum + p.cumulative,
      }));
      const totalEur = r.eur !== null ? prePeakCum + r.eur : null;
      const remainingRes = (fitRes && totalEur !== null) ? Math.max(0, totalEur - fitRes.histCumTotal) : null;
      const absTEl = r.timeToEconLimitYr !== null ? tStartYr + r.timeToEconLimitYr : null;
      const endCum = activePtsAbs[activePtsAbs.length - 1].cum;

      const series = [];
      const toggleChips = [];

      if (fitRes && overlayFits) {
        for (const cand of fitRes.models) {
          if (cand.key === activeKey || !cand.pointsRel || !cand.pointsRel.length) continue;
          const st = MODEL_STYLE[cand.key] || { shortLabel: cand.label, color: '#6b7280', dash: '5 3' };
          const isShown = visibleFits[cand.key] !== false;
          toggleChips.push({ key: cand.key, label: cand.label, color: st.color, dash: st.dash, isShown, r2: cand.metrics.r2Rate });
          if (isShown) {
            series.push({
              name: cand.label,
              points: cand.pointsRel.map((p) => ({ x: tStartYr + p.tYr, y: rateFn(p.rate) })),
              color: st.color,
              width: 1.65,
              dash: st.dash,
              opacity: 0.78,
              endLabel: st.shortLabel,
            });
          }
        }
      }

      // Draw Active model last (solid, bold, on top)
      series.push({
        name: `${r.regime} (Active)`,
        points: activePtsAbs.map((p) => ({ x: p.x, y: p.y })),
        color: activeStyle.color,
        width: 2.8,
        opacity: 1.0,
        endLabel: `${activeStyle.shortLabel}*`,
      });

      const pal = svgPalette();
      const scatterPts = fitRes
        ? d.history.map((pt) => {
            const isFitPt = pt.tYr + 1e-9 >= fitRes.tStartYr;
            return isFitPt
              ? { x: pt.tYr, y: rateFn(pt.rate), r: 2.6, fill: 'none', stroke: pal.ink, strokeWidth: 1.5, opacity: 0.85 }
              : { x: pt.tYr, y: rateFn(pt.rate), r: 2.0, fill: '#94a3b8', stroke: 'none', opacity: 0.45 };
          })
        : [];

      const maxHistRate = fitRes ? Math.max(...d.history.map((p) => rateFn(p.rate))) : 0;
      const maxSeriesRate = Math.max(...series.flatMap((s) => s.points.map((p) => p.y)));
      const maxPlotRate = Math.max(rateFn(d.qi), maxHistRate, maxSeriesRate);
      const maxX = Math.max(d.tMaxYr, fitRes ? fitRes.tEndYr : d.tMaxYr);

      const chart = renderLineChart({
        series,
        scatter: scatterPts,
        scatterBehind: true,
        hLines: [{ y: rateFn(d.qEcon), color: '#b42318', align: 'left', label: `Econ. Limit ${fmt(rateFn(d.qEcon), 0)}` }],
        vBand: fitRes ? { x1: 0, x2: fitRes.tEndYr, color: '#64748b', opacity: 0.06, textColor: '#475569', label: 'HISTORY' } : null,
        vLine: fitRes ? { x: fitRes.tEndYr, color: '#475569', label: 'Forecast →' } : null,
        secondary: showCum ? {
          points: activePtsAbs.map((p) => ({ x: p.x, y: cumFn(p.cum) })),
          yMin: 0,
          yMax: Math.max(cumFn(endCum) * 1.1, 0.01),
          color: '#7c3aed',
          width: 1.6,
          dash: '2 3',
          opacity: 0.82,
          label: `Cumulative (${cUnit})`,
          format: (v) => fmt(v, v < 10 ? 2 : 1),
        } : null,
        xLabel: 'Time (years)',
        yLabel: `Rate (${rUnit})`,
        xMin: 0,
        xMax: maxX,
        yMin: d.logScale ? Math.max(rateFn(d.qEcon) * 0.4, maxPlotRate * 0.002) : 0,
        yMax: maxPlotRate * 1.06,
        logY: d.logScale,
        yFormat: (v) => fmt(v, 0),
        xFormat: (v) => fmt(v, 0),
      });

      const subNote = model === 'arps_hyp' && r.switchTimeYr
        ? ` · switch @ ${fmt(tStartYr + r.switchTimeYr, 1)} yr`
        : model === 'arps_exp'
          ? ' · b = 0 (Exponential)'
          : model === 'arps_harm'
            ? ' · b = 1 (Harmonic)'
            : model === 'ple'
              ? ` · D∞ ≈ ${fmt(dInfDay * 365 * 100, 1)}%/yr`
              : model === 'duong' && r.switchTimeYr
                ? ` · peak @ ${fmt(r.switchTimeYr * 365, 1)} d`
                : '';

      const formulaEq = model === 'ple'
        ? 'q(τ) = qi · exp(−D∞·τ − (D1 / n)·τ^n)   |   D(τ) = D∞ + D1·τ^(n − 1)   (τ in days)'
        : model === 'duong'
          ? 'q(τ) = q1 · τ^(−m) · exp[(a / (1 − m)) · (τ^(1 − m) − 1)]   |   Np(τ) = (q1 / a) · [exp(…) − 1]'
          : model === 'arps_exp'
            ? 'q(t) = qi · exp(−Di · t)   [b = 0, Exponential]   |   Np(t) = (qi − q) / Di'
            : model === 'arps_harm'
              ? 'q(t) = qi / (1 + Di · t)   [b = 1, Harmonic]   |   Np(t) = (qi / Di) · ln(1 + Di · t)'
              : 'q(t) = qi / (1 + b·Di·t)^(1/b)   [0 < b < 1, Hyperbolic]   |   Switches to exp tail at Dmin if > 0';

      const kpi2 = fitRes
        ? `<div class="kpi-card"><div class="kpi-label">Remaining Reserves</div><div class="kpi-value">${remainingRes !== null ? fmt(cumFn(remainingRes), 2) : '—'}</div><div class="kpi-unit">${cUnit} · Hist Cum: ${fmt(cumFn(fitRes.histCumTotal), 2)}</div></div>`
        : `<div class="kpi-card"><div class="kpi-label">Time to Econ. Limit</div><div class="kpi-value">${absTEl !== null ? fmt(absTEl, 1) : '—'}</div><div class="kpi-unit">years</div></div>`;

      const legendBarHtml = fitRes ? `
        <div class="chart-legend">
          <span class="legend-toggle is-active" title="Currently active tuned forecast"><span class="legend-swatch" style="background:${activeStyle.color};"></span><b>${escapeHtml(r.regime)}</b> (Active)</span>
          ${toggleChips.map((c) => `
            <button class="legend-toggle ${c.isShown ? 'is-active' : 'is-hidden'}" data-dca-vis="${c.key}" type="button" title="Toggle ${escapeHtml(c.label)} overlay">
              <span class="legend-swatch" style="background:transparent;border-top:2px dashed ${c.color};height:0;"></span>
              ${escapeHtml(c.label)} <span style="opacity:0.75;">(${c.r2.toFixed(3)})</span>
            </button>
          `).join('')}
          <span class="legend-item"><span class="legend-swatch" style="width:9px;height:9px;border-radius:50%;background:transparent;border:1.8px solid ${pal.ink};"></span>History</span>
          ${showCum ? `<span class="legend-item"><span class="legend-swatch" style="background:transparent;border-top:2px dotted #7c3aed;height:0;"></span>Cumulative</span>` : ''}
        </div>
      ` : `
        <div class="chart-legend">
          <span class="legend-toggle is-active"><span class="legend-swatch" style="background:${activeStyle.color};"></span>${escapeHtml(r.regime)}</span>
          ${showCum ? `<span class="legend-item"><span class="legend-swatch" style="background:transparent;border-top:2px dotted #7c3aed;height:0;"></span>Cumulative (${cUnit})</span>` : ''}
        </div>
      `;

      const fitTableHtml = fitRes ? `
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">History Match &amp; Model Ranking (n = ${fitRes.nFit}${fitRes.nFit < fitRes.nTotal ? ` of ${fitRes.nTotal} pts from peak` : ' pts'})</h2>
            <span style="font-size:11.5px;color:var(--text-muted);">Ranked by AICc (lowest wins)</span>
          </div>
          <div class="panel-body">
            <div class="data-table-wrap"><table class="data-table">
              <thead><tr><th>Model</th><th>R²</th><th>RMSE (${rUnit})</th><th>MAPE</th><th>AICc</th><th>EUR (${cUnit})</th><th>Rem (${cUnit})</th><th></th></tr></thead>
              <tbody>
                ${fitRes.models.map((m) => {
                  const st = MODEL_STYLE[m.key] || { color: '#6b7280' };
                  const isApplied = d.activeFitKey === m.key;
                  return `<tr style="${isApplied ? 'font-weight:600;background:rgba(29,90,109,0.06);' : ''}">
                    <td>
                      <span class="legend-swatch" style="display:inline-block;vertical-align:middle;margin-right:6px;background:${st.color};"></span>
                      ${escapeHtml(m.label)}
                      ${m.recommended ? '<span class="inline-badge gas" style="margin-left:6px;font-size:10px;padding:1px 5px;">Best Fit</span>' : ''}
                    </td>
                    <td>${m.metrics.r2Rate.toFixed(4)}</td>
                    <td>${fmt(rateFn(m.metrics.rmseRate), 1)}</td>
                    <td>${m.metrics.mapePct.toFixed(1)}%</td>
                    <td>${m.metrics.aicc.toFixed(1)}</td>
                    <td>${m.eur !== null ? fmt(cumFn(m.eur), 2) : '—'}</td>
                    <td>${m.remaining !== null ? fmt(cumFn(m.remaining), 2) : '—'}</td>
                    <td><button class="btn btn-sm ${isApplied ? 'btn-primary' : ''}" data-dca-apply="${m.key}" type="button">${isApplied ? 'Active' : 'Apply'}</button></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table></div>
          </div>
        </div>
      ` : '';

      resultsHtml = `
        ${r.warning ? `<div class="notice warn">${escapeHtml(r.warning)}</div>` : ''}
        <div class="kpi-grid">
          <div class="kpi-card primary"><div class="kpi-label">EUR (at Econ. Limit)</div><div class="kpi-value">${totalEur !== null ? fmt(cumFn(totalEur), 2) : '—'}</div><div class="kpi-unit">${cUnit}${absTEl !== null ? ` · t_el ${fmt(absTEl, 1)} yr` : ''}</div></div>
          ${kpi2}
          <div class="kpi-card"><div class="kpi-label">Yr-1 Effective Decline</div><div class="kpi-value">${fmt(r.effectiveAnnualDecline * 100, 1)}%</div><div class="kpi-unit">${escapeHtml(r.regime)}</div></div>
          <div class="kpi-card"><div class="kpi-label">${fmt(maxX, 0)}-Yr Cumulative</div><div class="kpi-value">${fmt(cumFn(endCum), 2)}</div><div class="kpi-unit">${cUnit}${subNote}</div></div>
        </div>
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">History Match &amp; Production Forecast (${escapeHtml(r.regime)})</h2>
            <div class="btn-row">
              <button class="btn btn-sm ${showCum ? 'active' : ''}" id="btn-dca-cum" type="button">${showCum ? 'Hide Cumulative' : 'Show Cumulative'}</button>
              <button class="btn btn-sm" id="btn-dca-log" type="button">${d.logScale ? 'Linear Rate' : 'Log Rate'}</button>
              <button class="btn btn-sm" id="btn-dca-csv" type="button">Export CSV</button>
            </div>
          </div>
          <div class="panel-body">
            <div class="chart-wrap">${chart}</div>
            ${legendBarHtml}
          </div>
        </div>
        ${fitTableHtml}
        <div class="formula-strip"><div class="formula-eq" style="font-family:var(--font-math);font-size:13px;">${formulaEq}</div><div class="formula-ref">Mirrored by petrocalc/reservoir/decline_curve.py</div></div>
      `;
      ws._dcaResult = { r, absPts: activePtsAbs, fitRes };
    } catch (err) {
      resultsHtml = `<div class="notice error">${escapeHtml(err.message)}</div>`;
      ws._dcaResult = null;
    }

    const step2Fields = model === 'ple' ? `
      ${fieldHtml('d-qi', 'Initial Rate (qi)', fmtInput(rateFn(d.qi)), rUnit)}
      <div class="field full">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;"><label for="d-d1">Day-1 Decline (D1)</label><span class="field-unit" style="font-size:11px;color:var(--text-muted);">1/day</span></div>
        <div class="input-wrap"><input id="d-d1" type="number" step="any" value="${escapeHtml(d1Day)}" /></div>
        <input id="d-d1-range" class="tune-slider" type="range" min="0.001" max="0.25" step="0.001" value="${Math.min(0.25, Math.max(0.001, d1Day))}" />
      </div>
      <div class="field full">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;"><label for="d-plen">Time Exponent (n)</label><span class="field-unit" style="font-size:11px;color:var(--text-muted);">0.05 – 1.0</span></div>
        <div class="input-wrap"><input id="d-plen" type="number" step="any" value="${escapeHtml(pleN)}" /></div>
        <input id="d-plen-range" class="tune-slider" type="range" min="0.05" max="1.0" step="0.01" value="${Math.min(1.0, Math.max(0.05, pleN))}" />
      </div>
      ${fieldHtml('d-dinf', 'Terminal Decline (D∞)', dInfDay, '1/day')}
    ` : model === 'duong' ? `
      ${fieldHtml('d-qi', 'Day-1 Rate (q1)', fmtInput(rateFn(d.qi)), rUnit)}
      <div class="field full">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;"><label for="d-da">Intercept (a)</label><span class="field-unit" style="font-size:11px;color:var(--text-muted);">1/day</span></div>
        <div class="input-wrap"><input id="d-da" type="number" step="any" value="${escapeHtml(duongA)}" /></div>
        <input id="d-da-range" class="tune-slider" type="range" min="0.05" max="2.5" step="0.01" value="${Math.min(2.5, Math.max(0.05, duongA))}" />
      </div>
      <div class="field full">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;"><label for="d-dm">Slope Exponent (m)</label><span class="field-unit" style="font-size:11px;color:var(--text-muted);">&gt; 1.0</span></div>
        <div class="input-wrap"><input id="d-dm" type="number" step="any" value="${escapeHtml(duongM)}" /></div>
        <input id="d-dm-range" class="tune-slider" type="range" min="1.01" max="2.2" step="0.01" value="${Math.min(2.2, Math.max(1.01, duongM))}" />
      </div>
    ` : (model === 'arps_exp' || model === 'arps_harm') ? `
      ${fieldHtml('d-qi', 'Initial Rate (qi)', fmtInput(rateFn(d.qi)), rUnit)}
      <div class="field full">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;"><label for="d-di">Initial Decline (Di)</label><span class="field-unit" style="font-size:11px;color:var(--text-muted);">%/yr nom.</span></div>
        <div class="input-wrap"><input id="d-di" type="number" step="any" value="${escapeHtml(d.diPct)}" /></div>
        <input id="d-di-range" class="tune-slider" type="range" min="1" max="200" step="0.5" value="${Math.min(200, Math.max(1, d.diPct))}" />
      </div>
      <div class="field full">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;"><label>Arps Exponent (b)</label><span class="field-unit" style="font-size:11px;color:var(--text-muted);">${model === 'arps_exp' ? 'Fixed: Exponential' : 'Fixed: Harmonic'}</span></div>
        <div class="input-wrap"><input type="text" readonly value="${model === 'arps_exp' ? 'b = 0  (Constant % decline)' : 'b = 1  (Harmonic decline)'}" style="background:var(--surface-alt);color:var(--text-muted);cursor:default;" /></div>
      </div>
    ` : `
      ${fieldHtml('d-qi', 'Initial Rate (qi)', fmtInput(rateFn(d.qi)), rUnit)}
      <div class="field full">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;"><label for="d-di">Initial Decline (Di)</label><span class="field-unit" style="font-size:11px;color:var(--text-muted);">%/yr nom.</span></div>
        <div class="input-wrap"><input id="d-di" type="number" step="any" value="${escapeHtml(d.diPct)}" /></div>
        <input id="d-di-range" class="tune-slider" type="range" min="1" max="200" step="0.5" value="${Math.min(200, Math.max(1, d.diPct))}" />
      </div>
      <div class="field full">
        <div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;"><label for="d-b">Hyperbolic Exp. (b)</label><span class="field-unit" style="font-size:11px;color:var(--text-muted);">0 &lt; b &lt; 1 (or &gt;1 w/ Dmin)</span></div>
        <div class="input-wrap"><input id="d-b" type="number" step="any" value="${escapeHtml(d.b)}" /></div>
        <input id="d-b-range" class="tune-slider" type="range" min="0.01" max="0.99" step="0.01" value="${Math.min(0.99, Math.max(0.01, d.b))}" />
      </div>
    `;

    const liveFitPillHtml = liveFit ? `
      <div id="dca-fit-pill" class="fit-pill">
        <span>Current Fit (n=${liveFit.n})</span>
        <span><b>R²</b> ${liveFit.r2.toFixed(4)} &middot; <b>RMSE</b> ${fmt(rateFn(liveFit.rmse), 1)} ${escapeHtml(rUnit)} &middot; <b>MAPE</b> ${liveFit.mapePct.toFixed(1)}%</span>
      </div>
    ` : '';

    const sheetOptionsHtml = (d.sheetNames && d.sheetNames.length > 1)
      ? `<div class="field full"><label for="dca-sheet">Worksheet Tab</label><select id="dca-sheet">${d.sheetNames.map((nm, idx) => `<option value="${idx}" ${idx === (d.sheetIndex || 0) ? 'selected' : ''}>${escapeHtml(nm)}</option>`).join('')}</select></div>`
      : '';

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Decline Workflow</h2>${presetSelectHtml('dca')}</div>
          <div class="panel-body">
            <div class="seg-control">
              <button class="seg-btn ${isOil ? 'active' : ''}" data-dca-fluid="oil" type="button">Oil Well</button>
              <button class="seg-btn ${!isOil ? 'active' : ''}" data-dca-fluid="gas" type="button">Gas Well</button>
            </div>
            <div class="form-grid">
              <div class="workflow-step"><span class="workflow-num">1</span><span>Upload Production History</span></div>
              <div class="field full">
                <div id="dca-drop" class="dropzone" tabindex="0">
                  <div class="dropzone-title">Drop Excel (.xlsx / .xls) or CSV history</div>
                  <div class="dropzone-sub">Columns: Time (Days/Mo/Yr/Date) &amp; Rate (${rUnit})</div>
                  <input id="dca-file" type="file" accept=".xlsx,.xlsm,.xls,.csv,.txt" style="display:none;" />
                </div>
              </div>
              ${sheetOptionsHtml}
              <div class="field full" style="display:flex;flex-direction:row;gap:6px;flex-wrap:wrap;">
                <button class="btn btn-sm" id="btn-dca-demo" type="button">Load Demo History</button>
                <button class="btn btn-sm" id="btn-dca-tpl-xlsx" type="button">Template (.xlsx)</button>
                ${hasHistory ? '<button class="btn btn-sm" id="btn-dca-clear" type="button">Clear</button>' : ''}
              </div>
              ${d.uploadStatus ? `<div class="field full"><div class="notice ${d.uploadStatus.startsWith('Error') ? 'error' : 'info'}" style="margin:0;font-size:11.5px;">${escapeHtml(d.uploadStatus)}</div></div>` : ''}
              ${hasHistory ? `
                <div class="field full"><label style="display:flex;align-items:center;justify-content:flex-start;gap:8px;cursor:pointer;text-transform:none;letter-spacing:0;font-size:12.5px;"><input type="checkbox" id="dca-from-peak" ${fitFromPeak ? 'checked' : ''} style="width:auto;flex:0 0 auto;margin:0;" /> Start decline fit at peak rate</label></div>
              ` : ''}

              <div class="workflow-step"><span class="workflow-num">2</span><span>Match Model &amp; Tune Parameters</span></div>
              <div class="field full">
                <label for="d-model">Decline Model</label>
                <select id="d-model">
                  <optgroup label="Arps Family (b = 0, 0–1, 1)">
                    <option value="arps_exp" ${model === 'arps_exp' ? 'selected' : ''}>Arps Exponential (b = 0)</option>
                    <option value="arps_hyp" ${model === 'arps_hyp' ? 'selected' : ''}>Arps Hyperbolic (0 &lt; b &lt; 1 / Mod Hyp)</option>
                    <option value="arps_harm" ${model === 'arps_harm' ? 'selected' : ''}>Arps Harmonic (b = 1)</option>
                  </optgroup>
                  <optgroup label="Unconventional Flow Models">
                    <option value="ple" ${model === 'ple' ? 'selected' : ''}>Power Law Exponential — PLE (Ilk et al.)</option>
                    <option value="duong" ${model === 'duong' ? 'selected' : ''}>Duong (2011 Fracture Flow)</option>
                  </optgroup>
                </select>
              </div>
              ${hasHistory ? `
                <div class="field full" style="display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <button class="btn btn-sm btn-primary" id="btn-dca-autofit" type="button">Auto-Fit Best Model</button>
                  <label style="display:flex;align-items:center;gap:6px;cursor:pointer;text-transform:none;letter-spacing:0;font-size:12px;"><input type="checkbox" id="dca-overlay-fits" ${overlayFits ? 'checked' : ''} style="width:auto;flex:0 0 auto;margin:0;" /> Compare models</label>
                </div>
              ` : ''}
              ${liveFitPillHtml}
              ${step2Fields}

              <div class="workflow-step"><span class="workflow-num">3</span><span>Predict Future Performance</span></div>
              ${fieldHtml('d-qel', 'Economic Limit', fmtInput(rateFn(d.qEcon)), rUnit)}
              ${fieldHtml('d-tmax', 'Forecast Horizon', d.tMaxYr, 'years')}
              ${model === 'arps_hyp' ? fieldHtml('d-dmin', 'Terminal Decline', d.dMinPct, '%/yr') : ''}
            </div>
          </div>
        </div>
        <div class="results-stack">${resultsHtml}</div>
      </div>
    `;

    function runFitAndSelectBest(labelStr) {
      const fit = C.fitAndCompareDca({
        timesYr: d.history.map((p) => p.tYr),
        rates: d.history.map((p) => p.rate),
        qEcon: d.qEcon,
        tMaxYr: d.tMaxYr,
        dMinAnnual: Math.max(0, (d.dMinPct || 0) / 100),
        fitFromPeak: d.fitFromPeak !== false,
      });
      const best = fit.models[0];
      applyDcaCandidate(d, best);
      d.uploadStatus = `${labelStr} · Best fit: ${best.label} (R²=${best.metrics.r2Rate.toFixed(3)})`;
      showToast(`Best fit: ${best.label}`);
      render();
    }

    async function loadDcaBuffer(buf, filename, sheetIdx = 0) {
      const EX = window.PetroExport;
      if (!EX || !EX.readSpreadsheetBuffer) throw new Error('Spreadsheet reader unavailable.');
      const res = await EX.readSpreadsheetBuffer(buf, filename, sheetIdx);
      const parsed = parseDcaHistoryRows(res.rows, d.fluid, rateInvFn);
      d.history = parsed.history;
      d.sheetNames = res.sheetNames || [];
      d.sheetIndex = res.sheetIndex || 0;
      const skipTxt = parsed.skippedZero ? `, ${parsed.skippedZero} shut-in skipped` : '';
      const tabTxt = d.sheetNames.length > 1 ? ` · ${res.sheetName}` : '';
      runFitAndSelectBest(`Loaded ${parsed.history.length} pts from ${filename} (${parsed.timeMode}${tabTxt}${skipTxt})`);
    }

    async function handleDcaFile(file) {
      try {
        const buf = await file.arrayBuffer();
        dcaImportCache = { buf, filename: file.name };
        await loadDcaBuffer(buf, file.name, 0);
      } catch (err) {
        d.uploadStatus = `Error: ${err.message}`;
        showToast(err.message);
        render();
      }
    }

    const drop = document.getElementById('dca-drop');
    const fileInp = document.getElementById('dca-file');
    drop?.addEventListener('click', () => fileInp?.click());
    drop?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileInp?.click(); } });
    drop?.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('dragover'); });
    drop?.addEventListener('dragleave', () => drop.classList.remove('dragover'));
    drop?.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('dragover'); if (e.dataTransfer.files[0]) handleDcaFile(e.dataTransfer.files[0]); });
    fileInp?.addEventListener('change', () => { if (fileInp.files[0]) handleDcaFile(fileInp.files[0]); });

    document.getElementById('dca-sheet')?.addEventListener('change', async (e) => {
      if (!dcaImportCache) return;
      try {
        await loadDcaBuffer(dcaImportCache.buf, dcaImportCache.filename, Number(e.target.value) || 0);
      } catch (err) {
        d.uploadStatus = `Error: ${err.message}`;
        showToast(err.message);
        render();
      }
    });

    document.getElementById('btn-dca-demo')?.addEventListener('click', () => {
      const mult = isOil ? 1.0 : 4.2;
      const demoRates = [620, 940, 1210, 1085, 975, 882, 804, 738, 681, 632, 589, 551, 518, 488, 461, 437, 415, 395, 377, 361, 346, 332, 319, 307, 296];
      d.history = demoRates.map((q, idx) => ({ tYr: idx / 12.0, rate: q * mult }));
      d.sheetNames = [];
      d.sheetIndex = 0;
      dcaImportCache = null;
      runFitAndSelectBest(`Loaded ${d.history.length} demo monthly pts (0–2.0 yr)`);
    });

    document.getElementById('btn-dca-tpl-xlsx')?.addEventListener('click', () => {
      const EX = window.PetroExport;
      if (!EX || !EX.exportSheetsToXlsx) return;
      const demoRates = [620, 940, 1210, 1085, 975, 882, 804, 738, 681, 632, 589, 551, 518, 488, 461, 437, 415, 395, 377, 361, 346, 332, 319, 307, 296];
      const rows = [
        ['Month', `Oil_Rate (${unitLabel.oilRate()})`, `Gas_Rate (${unitLabel.gasRate()})`],
        ...demoRates.map((q, m) => [m, Number(toDisp.oilRate(q).toFixed(1)), Number(toDisp.gasRate(q * 4.2).toFixed(1))]),
      ];
      EX.exportSheetsToXlsx('dca_production_history_template.xlsx', [{ name: 'Production History', rows }]);
      showToast('Downloaded dca_production_history_template.xlsx');
    });

    document.getElementById('btn-dca-clear')?.addEventListener('click', () => {
      d.history = null;
      d.uploadStatus = '';
      d.activeFitKey = null;
      d.sheetNames = [];
      d.sheetIndex = 0;
      dcaImportCache = null;
      render();
    });

    document.getElementById('dca-from-peak')?.addEventListener('change', (e) => {
      d.fitFromPeak = e.target.checked;
      if (hasHistory) runFitAndSelectBest(`Refit (${d.fitFromPeak ? 'from peak' : 'all points'})`);
      else render();
    });

    document.getElementById('btn-dca-autofit')?.addEventListener('click', () => {
      if (hasHistory) runFitAndSelectBest('Auto-fit best model');
    });

    document.getElementById('dca-overlay-fits')?.addEventListener('change', (e) => {
      d.overlayFits = e.target.checked;
      render();
    });

    ws.querySelectorAll('[data-dca-vis]').forEach((btn) => btn.addEventListener('click', () => {
      const k = btn.dataset.dcaVis;
      visibleFits[k] = visibleFits[k] === false;
      render();
    }));

    ws.querySelectorAll('[data-dca-apply]').forEach((btn) => btn.addEventListener('click', () => {
      const cand = ws._dcaResult?.fitRes?.models?.find((m) => m.key === btn.dataset.dcaApply);
      if (cand) { applyDcaCandidate(d, cand); showToast(`Applied ${cand.label}`); render(); }
    }));

    bindPreset();
    document.getElementById('d-model')?.addEventListener('change', (e) => {
      const next = e.target.value;
      d.model = next;
      if (next === 'arps_exp') d.b = 0;
      else if (next === 'arps_harm') d.b = 1.0;
      else if (next === 'arps_hyp' && (d.b <= 0 || d.b >= 1)) d.b = 0.65;
      d.activeFitKey = null;
      render();
    });
    ws.querySelectorAll('[data-dca-fluid]').forEach((b) => b.onclick = () => {
      if (b.dataset.dcaFluid !== d.fluid) {
        d.fluid = b.dataset.dcaFluid;
        d.qi = d.fluid === 'gas' ? 4500 : 1000;
        d.qEcon = d.fluid === 'gas' ? 150 : 25;
        d.activeFitKey = null;
        render();
      }
    });
    const clearFitKey = () => { d.activeFitKey = null; };
    bindNum('d-qi', (x) => { d.qi = rateInvFn(x); clearFitKey(); });
    bindNum('d-di', (x) => { d.diPct = x; clearFitKey(); });
    bindNum('d-b', (x) => { d.b = x; clearFitKey(); });
    bindNum('d-dmin', (x) => { d.dMinPct = x; });
    bindNum('d-d1', (x) => { d.d1Day = x; clearFitKey(); });
    bindNum('d-plen', (x) => { d.pleN = x; clearFitKey(); });
    bindNum('d-dinf', (x) => { d.dInfDay = x; clearFitKey(); });
    bindNum('d-da', (x) => { d.duongA = x; clearFitKey(); });
    bindNum('d-dm', (x) => { d.duongM = x; clearFitKey(); });
    bindNum('d-qel', (x) => { d.qEcon = rateInvFn(x); });
    bindNum('d-tmax', (x) => { d.tMaxYr = x; });

    const bindSlider = (rangeId, numId, setter) => {
      const rEl = document.getElementById(rangeId);
      const nEl = document.getElementById(numId);
      if (!rEl || !nEl) return;
      rEl.addEventListener('input', () => {
        const v = Number(rEl.value);
        nEl.value = rEl.value;
        setter(v);
        clearFitKey();
        const pill = document.getElementById('dca-fit-pill');
        if (pill && hasHistory) {
          const lm = evalManualDcaFit(d.history, tStartForEval, model, d);
          if (lm) {
            pill.innerHTML = `<span>Current Fit (n=${lm.n})</span><span><b>R²</b> ${lm.r2.toFixed(4)} &middot; <b>RMSE</b> ${fmt(rateFn(lm.rmse), 1)} ${escapeHtml(rUnit)} &middot; <b>MAPE</b> ${lm.mapePct.toFixed(1)}%</span>`;
          }
        }
      });
      rEl.addEventListener('change', () => { render(); });
    };
    bindSlider('d-di-range', 'd-di', (v) => { d.diPct = v; });
    bindSlider('d-b-range', 'd-b', (v) => { d.b = v; });
    bindSlider('d-d1-range', 'd-d1', (v) => { d.d1Day = v; });
    bindSlider('d-plen-range', 'd-plen', (v) => { d.pleN = v; });
    bindSlider('d-da-range', 'd-da', (v) => { d.duongA = v; });
    bindSlider('d-dm-range', 'd-dm', (v) => { d.duongM = v; });

    document.getElementById('btn-dca-cum')?.addEventListener('click', () => { d.showCum = !(d.showCum !== false); render(); });
    document.getElementById('btn-dca-log')?.addEventListener('click', () => { d.logScale = !d.logScale; render(); });
    document.getElementById('btn-dca-csv')?.addEventListener('click', () => {
      if (!ws._dcaResult) return;
      downloadCsv(`${model}_decline_forecast.csv`, [
        ['Model', ws._dcaResult.r.regime],
        ['Time_yr', `Rate_${rUnit}`, `Cumulative_${cUnit}`],
        ...ws._dcaResult.absPts.map((p) => [p.x.toFixed(3), p.y.toFixed(2), cumFn(p.cum).toFixed(4)]),
      ]);
    });
  }

  /* ── Tool 4: Near-Wellbore Flow Model + Hawkins Skin ───────────── */
  function renderWellbore(ws) {
    const f = state.wb, isOil = f.fluid === 'oil';
    let resultsHtml = '';
    try {
      const common = {
        kMd: f.kMd, hFt: f.hFt, pResPsia: f.pResPsia, pwfPsia: f.pwfPsia,
        reFt: f.reFt, rwFt: f.rwFt, regime: f.regime,
        skin: f.skinMode === 'direct' ? f.skin : null,
        kSkinMd: f.skinMode === 'hawkins' ? f.kSkinMd : null,
        rSkinFt: f.skinMode === 'hawkins' ? f.rSkinFt : null,
        timeHr: f.timeHr, porosity: f.porosityPct / 100, ct1Psi: f.ct1Psi,
      };
      const r = isOil
        ? C.nearWellboreOilFlow({ ...common, muCp: f.muCp, boRbStb: f.bo })
        : C.nearWellboreGasFlow({ ...common, muGCp: f.muGCp, zAvg: f.zAvg, temperatureF: f.temperatureF });

      const profPts = r.profile.map((p) => ({ x: toDisp.len(p.radiusFt), y: toDisp.press(p.pressurePsia) }));
      const vBand = f.skinMode === 'hawkins' && f.rSkinFt > f.rwFt
        ? { x1: toDisp.len(f.rwFt), x2: toDisp.len(Math.min(f.rSkinFt, f.reFt)), color: r.skin >= 0 ? '#b42318' : '#1b7a54', label: r.skin >= 0 ? 'Damaged Zone (rs)' : 'Stimulated Zone (rs)' }
        : null;
      const vLine = r.rInvFt !== null && r.rInvFt < f.reFt
        ? { x: toDisp.len(r.rInvFt), color: '#0b5d6b', label: `rinv ${fmt(toDisp.len(r.rInvFt), 0)} ${unitLabel.len()}` }
        : null;

      const chart = renderLineChart({
        series: [{ points: profPts, color: isOil ? '#b2630e' : '#1b7a54' }],
        vBand, vLine,
        xLabel: `Radius from Wellbore Center (${unitLabel.len()}, log scale)`,
        yLabel: `Pressure (${unitLabel.press()})`,
        xMin: toDisp.len(f.rwFt), xMax: toDisp.len(f.reFt),
        yMin: Math.max(0, Math.floor(Math.min(...profPts.map((p) => p.y)) * 0.92)),
        yMax: Math.ceil(toDisp.press(f.pResPsia) * 1.03),
        logX: true, xFormat: (v) => (v < 1 ? v.toFixed(1) : fmt(v, 0)), yFormat: (v) => fmt(v, 0),
      });

      const regimeLabel = f.regime === 'transient' ? 'Transient (Ei)' : f.regime === 'pseudo_steady_state' ? 'Pseudo-Steady-State' : 'Steady-State';

      resultsHtml = `
        <div class="kpi-grid">
          <div class="kpi-card ${isOil ? 'oil' : 'gas'}">
            <div class="kpi-label">${isOil ? 'Oil Rate (qo)' : 'Gas Rate (qg)'}</div>
            <div class="kpi-value">${fmt(isOil ? toDisp.oilRate(r.rateStbD) : toDisp.gasRate(r.rateMscfD), 1)}</div>
            <div class="kpi-unit">${isOil ? unitLabel.oilRate() : unitLabel.gasRate()} (ideal: ${fmt(isOil ? toDisp.oilRate(r.idealRateStbD) : toDisp.gasRate(r.idealRateMscfD), 1)})</div>
          </div>
          <div class="kpi-card primary">
            <div class="kpi-label">Hawkins Skin Factor (s)</div>
            <div class="kpi-value">${r.skin >= 0 ? '+' : ''}${r.skin.toFixed(2)}</div>
            <div class="kpi-unit">${r.skin > 0 ? 'Damaged' : r.skin < 0 ? 'Stimulated' : 'Ideal'} · rwa = ${fmt(toDisp.len(r.effectiveRwFt), 3)} ${unitLabel.len()}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Flow Efficiency</div>
            <div class="kpi-value">${fmt(r.flowEfficiency * 100, 1)}%</div>
            <div class="kpi-unit">${isOil ? `ΔPs = ${fmt(toDisp.press(r.skinDpPsi), 1)} ${unitLabel.dp()}` : `ΔP = ${fmt(toDisp.press(r.drawdownPsi), 1)} ${unitLabel.dp()}`}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${r.rInvFt !== null ? 'Radius of Investigation' : 'Productivity Index'}</div>
            <div class="kpi-value">${r.rInvFt !== null ? fmt(toDisp.len(r.rInvFt), 0) : (isOil ? fmt(toDisp.pi(r.productivityIndex), 3) : '—')}</div>
            <div class="kpi-unit">${r.rInvFt !== null ? `${unitLabel.len()} @ ${fmt(f.timeHr, 0)} hr` : unitLabel.pi()}</div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Composite Near-Wellbore Pressure Profile — ${regimeLabel}</h2><button class="btn btn-sm" id="btn-copy-wb" type="button">Copy summary</button></div>
          <div class="panel-body">
            <div class="chart-wrap">${chart}</div>
            <div class="specs-grid" style="margin-top:12px;">
              <div class="spec-row"><span class="spec-key">Flow Regime</span><span class="spec-val">${regimeLabel}</span></div>
              <div class="spec-row"><span class="spec-key">Drawdown (P − Pwf)</span><span class="spec-val">${fmt(toDisp.press(r.drawdownPsi), 1)} ${unitLabel.dp()}</span></div>
              ${f.skinMode === 'hawkins' ? `<div class="spec-row"><span class="spec-key">Permeability Ratio (k/ks)</span><span class="spec-val">${(f.kMd / f.kSkinMd).toFixed(2)}</span></div>` : ''}
              <div class="spec-row"><span class="spec-key">Effective Wellbore (rwa)</span><span class="spec-val">${fmt(toDisp.len(r.effectiveRwFt), 3)} ${unitLabel.len()}</span></div>
            </div>
          </div>
        </div>
        <div class="formula-strip">
          <div class="formula-eq">Hawkins (1956): s = (k / ks − 1) · ln(rs / rw) &nbsp;·&nbsp; Transient: pD(r,t) = ½[−Ei(−948·φ·μ·ct·r² / k·t)]</div>
          <div class="formula-ref">Composite pressure profile uses ks inside [rw, rs] and k outside · Mirrored by petrocalc/reservoir/near_wellbore.py</div>
        </div>
      `;
    } catch (err) {
      resultsHtml = `<div class="notice error">${escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header"><h2 class="panel-title">Model &amp; Hawkins Skin</h2>${presetSelectHtml('wellbore')}</div>
          <div class="panel-body">
            <div class="seg-control">
              <button class="seg-btn ${isOil ? 'active' : ''}" data-wb-fluid="oil" type="button">Oil</button>
              <button class="seg-btn ${!isOil ? 'active' : ''}" data-wb-fluid="gas" type="button">Dry Gas</button>
            </div>
            <div class="seg-control">
              <button class="seg-btn ${f.regime === 'transient' ? 'active' : ''}" data-wb-reg="transient" type="button">Transient</button>
              <button class="seg-btn ${f.regime === 'pseudo_steady_state' ? 'active' : ''}" data-wb-reg="pseudo_steady_state" type="button">PSS</button>
              <button class="seg-btn ${f.regime === 'steady_state' ? 'active' : ''}" data-wb-reg="steady_state" type="button">Steady</button>
            </div>
            <div class="form-grid">
              ${fieldHtml('wb-k', 'Matrix Perm (k)', f.kMd, 'mD')}
              ${fieldHtml('wb-h', 'Net Pay (h)', fmtInput(toDisp.len(f.hFt)), unitLabel.len())}
              ${fieldHtml('wb-p', f.regime === 'steady_state' ? 'Boundary Pe' : f.regime === 'transient' ? 'Initial Pi' : 'Avg Pressure P̄', fmtInput(toDisp.press(f.pResPsia)), unitLabel.press())}
              ${fieldHtml('wb-pwf', 'Flowing Pwf', fmtInput(toDisp.press(f.pwfPsia)), unitLabel.press())}
              ${isOil ? `${fieldHtml('wb-mu', 'Oil Viscosity (μ)', f.muCp, unitLabel.mu())}${fieldHtml('wb-bo', 'Oil FVF (Bo)', f.bo, unitLabel.bo())}` : `${fieldHtml('wb-mug', 'Gas Viscosity (μg)', f.muGCp, unitLabel.mu())}${fieldHtml('wb-z', 'Avg Z-Factor', f.zAvg, 'dimless')}${fieldHtml('wb-t', 'Reservoir Temp', fmtInput(toDisp.temp(f.temperatureF)), unitLabel.temp())}`}
              ${f.regime === 'transient' ? `
                <div class="divider-label">Transient Parameters</div>
                ${fieldHtml('wb-time', 'Flow Time (t)', f.timeHr, 'hours')}
                ${fieldHtml('wb-phi', 'Porosity (φ)', f.porosityPct, '%')}
                <div class="field full"><label for="wb-ct">Total Compressibility (ct) <span class="field-unit">${unitLabel.comp()}</span></label><input id="wb-ct" type="number" step="any" value="${toDisp.comp(f.ct1Psi).toExponential(2)}" /></div>
              ` : ''}
              <div class="divider-label">Geometry &amp; Skin Input</div>
              ${fieldHtml('wb-re', 'Drainage Radius (re)', fmtInput(toDisp.len(f.reFt)), unitLabel.len())}
              ${fieldHtml('wb-rw', 'Wellbore Radius (rw)', fmtInput(toDisp.len(f.rwFt)), unitLabel.len())}
              <div class="field full"><div class="seg-control" style="margin:2px 0;">
                <button class="seg-btn ${f.skinMode === 'hawkins' ? 'active' : ''}" data-wb-smode="hawkins" type="button">Hawkins Formula (ks, rs)</button>
                <button class="seg-btn ${f.skinMode === 'direct' ? 'active' : ''}" data-wb-smode="direct" type="button">Direct Skin (s)</button>
              </div></div>
              ${f.skinMode === 'hawkins' ? `
                ${fieldHtml('wb-ks', 'Altered Perm (ks)', f.kSkinMd, 'mD')}
                ${fieldHtml('wb-rs', 'Altered Radius (rs)', fmtInput(toDisp.len(f.rSkinFt)), unitLabel.len())}
              ` : `<div class="field full">${fieldHtml('wb-s', 'Skin Factor (s)', f.skin, 'dimless')}</div>`}
            </div>
          </div>
        </div>
        <div class="results-stack">${resultsHtml}</div>
      </div>
    `;

    bindPreset();
    ws.querySelectorAll('[data-wb-fluid]').forEach((b) => b.onclick = () => { f.fluid = b.dataset.wbFluid; render(); });
    ws.querySelectorAll('[data-wb-reg]').forEach((b) => b.onclick = () => { f.regime = b.dataset.wbReg; render(); });
    ws.querySelectorAll('[data-wb-smode]').forEach((b) => b.onclick = () => { f.skinMode = b.dataset.wbSmode; render(); });
    bindNum('wb-k', (x) => { f.kMd = x; });
    bindNum('wb-h', (x) => { f.hFt = fromDisp.len(x); });
    bindNum('wb-p', (x) => { f.pResPsia = fromDisp.press(x); });
    bindNum('wb-pwf', (x) => { f.pwfPsia = fromDisp.press(x); });
    bindNum('wb-mu', (x) => { f.muCp = x; });
    bindNum('wb-bo', (x) => { f.bo = x; });
    bindNum('wb-mug', (x) => { f.muGCp = x; });
    bindNum('wb-z', (x) => { f.zAvg = x; });
    bindNum('wb-t', (x) => { f.temperatureF = fromDisp.temp(x); });
    bindNum('wb-time', (x) => { f.timeHr = x; });
    bindNum('wb-phi', (x) => { f.porosityPct = x; });
    bindNum('wb-ct', (x) => { f.ct1Psi = fromDisp.comp(x); });
    bindNum('wb-re', (x) => { f.reFt = fromDisp.len(x); });
    bindNum('wb-rw', (x) => { f.rwFt = fromDisp.len(x); });
    bindNum('wb-ks', (x) => { f.kSkinMd = x; });
    bindNum('wb-rs', (x) => { f.rSkinFt = fromDisp.len(x); });
    bindNum('wb-s', (x) => { f.skin = x; });
    document.getElementById('btn-copy-wb')?.addEventListener('click', () => copySummary([`Oil & Gas Calculators — Near-Wellbore Flow (${f.regime})`]));
  }

  /* ── Tool 5: MDT Analysis (Excel/CSV) & General PVT Utilities ──── */
  function parseMdtRows(rawRows) {
    if (!rawRows || rawRows.length < 2) throw new Error('File needs a header row plus at least 2 data rows.');
    const headers = rawRows[0].map((h) => String(h || '').toLowerCase().trim());
    const findCol = (pats) => headers.findIndex((h) => pats.some((p) => h.includes(p)));
    const iTvd = findCol(['tvd', 'depth', 'tvdss']);
    const iP = findCol(['pressure', 'press', 'form_p', 'psia', 'bar', 'p']);
    const iZone = findCol(['zone', 'fluid', 'sand', 'layer', 'group']);
    const iMob = findCol(['mob', 'perm']);

    if (iTvd < 0 || iP < 0) throw new Error('Could not find TVD/Depth and Pressure columns in header row.');

    const pts = [];
    for (let i = 1; i < rawRows.length; i++) {
      const r = rawRows[i];
      if (!r || !r.length) continue;
      const tvdRaw = Number(r[iTvd]);
      const pRaw = Number(r[iP]);
      if (!Number.isFinite(tvdRaw) || !Number.isFinite(pRaw) || tvdRaw <= 0 || pRaw <= 0) continue;
      pts.push({
        zone: iZone >= 0 && r[iZone] ? String(r[iZone]).trim() : 'Zone 1',
        tvdFt: fromDisp.len(tvdRaw),
        pressurePsia: fromDisp.press(pRaw),
        mobility: iMob >= 0 && Number.isFinite(Number(r[iMob])) ? Number(r[iMob]) : null,
      });
    }
    if (pts.length < 2) throw new Error('No valid numeric TVD/Pressure rows found.');
    return pts;
  }

  function handleMdtFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        let rows;
        if (ext === 'csv' || ext === 'txt') {
          const text = String(e.target.result || '');
          rows = text.split(/\r?\n/).filter((l) => l.trim()).map((line) => line.split(/[,\t;]+/).map((c) => c.trim().replace(/^"|"$/g, '')));
        } else {
          if (!window.XLSX) throw new Error('Excel parser (SheetJS) unavailable offline — upload a .csv file instead.');
          const wb = window.XLSX.read(e.target.result, { type: 'array' });
          const sheet = wb.Sheets[wb.SheetNames[0]];
          rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
        }
        state.gen.mdtPoints = parseMdtRows(rows);
        state.gen.uploadStatus = `Loaded ${state.gen.mdtPoints.length} stations from ${file.name}`;
        showToast(state.gen.uploadStatus);
        render();
      } catch (err) {
        state.gen.uploadStatus = `Error: ${err.message}`;
        showToast(err.message);
        render();
      }
    };
    if (ext === 'csv' || ext === 'txt') reader.readAsText(file);
    else reader.readAsArrayBuffer(file);
  }

  function renderGeneral(ws) {
    const gn = state.gen;
    const isMdt = gn.mode === 'mdt';

    if (isMdt) {
      let resultsHtml = '';
      try {
        const res = C.analyzeMdt(gn.mdtPoints);
        const fluidColor = { Gas: '#1b7a54', Oil: '#b2630e', Water: '#2563a6' };
        const tvds = gn.mdtPoints.map((p) => toDisp.len(p.tvdFt));
        const ps = gn.mdtPoints.map((p) => toDisp.press(p.pressurePsia));
        const minTvd = Math.min(...tvds), maxTvd = Math.max(...tvds);
        const minP = Math.min(...ps), maxP = Math.max(...ps);
        const padT = Math.max(10, (maxTvd - minTvd) * 0.08);
        const padP = Math.max(10, (maxP - minP) * 0.08);

        const zoneByName = new Map(res.zones.map((z) => [z.zone, z]));
        const scatter = gn.mdtPoints.map((p) => {
          const z = zoneByName.get(p.zone);
          return {
            x: toDisp.press(p.pressurePsia), y: toDisp.len(p.tvdFt),
            color: z ? fluidColor[z.inferredFluid] : '#4a5a66',
            title: `${p.zone}: ${fmt(toDisp.press(p.pressurePsia), 1)} ${unitLabel.press()} @ ${fmt(toDisp.len(p.tvdFt), 0)} ${unitLabel.len()}`,
          };
        });

        const series = res.zones.map((z) => {
          const t1 = z.minTvdFt - 40, t2 = z.maxTvdFt + 40;
          return {
            name: `${z.zone} (${z.inferredFluid})`,
            color: fluidColor[z.inferredFluid], dash: '5 3', width: 2,
            points: [
              { x: toDisp.press(z.interceptPsia + z.gradientPsiFt * t1), y: toDisp.len(t1) },
              { x: toDisp.press(z.interceptPsia + z.gradientPsiFt * t2), y: toDisp.len(t2) },
            ],
          };
        });

        const hLines = res.contacts.map((c) => ({
          y: toDisp.len(c.contactTvdFt),
          color: c.contactType === 'GOC' ? '#b2630e' : '#2563a6',
          label: `${c.contactType} ${fmt(toDisp.len(c.contactTvdFt), 0)} ${unitLabel.len()}`,
        }));

        const chart = renderLineChart({
          series, scatter, hLines, invertY: true,
          xLabel: `Formation Pressure (${unitLabel.press()})`,
          yLabel: `TVD (${unitLabel.len()})`,
          xMin: minP - padP, xMax: maxP + padP,
          yMin: minTvd - padT, yMax: maxTvd + padT,
          xFormat: (v) => fmt(v, 0), yFormat: (v) => fmt(v, 0),
        });

        resultsHtml = `
          <div class="kpi-grid">
            <div class="kpi-card primary"><div class="kpi-label">Zones Analyzed</div><div class="kpi-value">${res.zones.length}</div><div class="kpi-unit">${gn.mdtPoints.length} total stations</div></div>
            ${res.contacts.slice(0, 3).map((c) => `
              <div class="kpi-card ${c.contactType === 'GOC' ? 'oil' : ''}">
                <div class="kpi-label">Detected ${c.contactType}</div>
                <div class="kpi-value">${fmt(toDisp.len(c.contactTvdFt), 0)}</div>
                <div class="kpi-unit">${unitLabel.len()} @ ${fmt(toDisp.press(c.contactPressurePsia), 0)} ${unitLabel.press()}</div>
              </div>
            `).join('')}
          </div>
          <div class="panel">
            <div class="panel-header">
              <h2 class="panel-title">MDT Pressure vs. TVD (Gradient &amp; Contacts)</h2>
              <button class="btn btn-sm" id="btn-mdt-export" type="button">Export Results</button>
            </div>
            <div class="panel-body">
              <div class="chart-wrap">${chart}</div>
              <div class="data-table-wrap" style="margin-top:14px;">
                <table class="data-table">
                  <thead><tr><th>Zone</th><th>Pts</th><th>Gradient (${unitLabel.grad()})</th><th>Density (g/cc)</th><th>R²</th><th>Fluid</th></tr></thead>
                  <tbody>
                    ${res.zones.map((z) => `
                      <tr>
                        <td>${escapeHtml(z.zone)}</td>
                        <td>${z.count}</td>
                        <td>${toDisp.grad(z.gradientPsiFt).toFixed(4)}</td>
                        <td>${z.densityGCc.toFixed(3)}</td>
                        <td>${z.rSquared.toFixed(4)}</td>
                        <td><span class="inline-badge ${z.inferredFluid.toLowerCase()}">${z.inferredFluid}</span></td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <div class="formula-strip"><div class="formula-eq">ρ [g/cc] = (dP/dTVD [psi/ft]) / 0.4335 &nbsp;·&nbsp; Contact TVD = (a₂ − a₁) / (g₁ − g₂)</div><div class="formula-ref">Fluid cutoff: &lt;0.20 Gas · 0.20–0.41 Oil · &gt;0.41 psi/ft Water · Mirrored by petrocalc/reservoir/mdt_analysis.py</div></div>
        `;
        ws._mdtResult = res;
      } catch (err) {
        resultsHtml = `<div class="notice error">${escapeHtml(err.message)}</div>`;
      }

      ws.innerHTML = `
        <div style="margin-bottom:14px;max-width:420px;">
          <div class="seg-control">
            <button class="seg-btn active" data-gen-mode="mdt" type="button">MDT Analysis (Excel / CSV)</button>
            <button class="seg-btn" data-gen-mode="pvt_utils" type="button">General PVT &amp; Field Tools</button>
          </div>
        </div>
        <div class="workbench">
          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">MDT Station Data</h2><button class="btn btn-sm" id="btn-mdt-tpl" type="button">Sample CSV</button></div>
            <div class="panel-body">
              <div id="mdt-drop" class="dropzone" tabindex="0">
                <div class="dropzone-title">Drop Excel (.xlsx / .xls) or CSV file</div>
                <div class="dropzone-sub">Columns: Zone, TVD (${unitLabel.len()}), Pressure (${unitLabel.press()}), Mobility</div>
                <input id="mdt-file" type="file" accept=".xlsx,.xls,.csv,.txt" style="display:none;" />
              </div>
              ${gn.uploadStatus ? `<div class="notice ${gn.uploadStatus.startsWith('Error') ? 'error' : 'info'}" style="margin-bottom:10px;font-size:11.5px;">${escapeHtml(gn.uploadStatus)}</div>` : ''}
              <div class="btn-row" style="justify-content:space-between;margin-bottom:8px;">
                <span style="font-size:12px;color:var(--text-secondary);">Editable stations</span>
                <button class="btn btn-sm btn-primary" id="btn-mdt-add" type="button">+ Station</button>
              </div>
              <div class="data-table-wrap" style="max-height:330px;overflow-y:auto;">
                <table class="data-table">
                  <thead><tr><th>Zone</th><th>TVD (${unitLabel.len()})</th><th>P (${unitLabel.press()})</th><th></th></tr></thead>
                  <tbody>
                    ${gn.mdtPoints.map((pt, i) => `
                      <tr>
                        <td><input type="text" data-mdt="${i}" data-col="zone" value="${escapeHtml(pt.zone)}" style="min-width:74px;" /></td>
                        <td><input type="number" step="any" data-mdt="${i}" data-col="tvd" value="${fmtInput(toDisp.len(pt.tvdFt))}" /></td>
                        <td><input type="number" step="any" data-mdt="${i}" data-col="p" value="${fmtInput(toDisp.press(pt.pressurePsia))}" /></td>
                        <td><button class="row-del" data-mdt-del="${i}" type="button">×</button></td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
          <div class="results-stack">${resultsHtml}</div>
        </div>
      `;

      ws.querySelectorAll('[data-gen-mode]').forEach((b) => b.onclick = () => { gn.mode = b.dataset.genMode; render(); });
      const drop = document.getElementById('mdt-drop');
      const fileInp = document.getElementById('mdt-file');
      drop?.addEventListener('click', () => fileInp.click());
      drop?.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('dragover'); });
      drop?.addEventListener('dragleave', () => drop.classList.remove('dragover'));
      drop?.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('dragover'); if (e.dataTransfer.files[0]) handleMdtFile(e.dataTransfer.files[0]); });
      fileInp?.addEventListener('change', () => { if (fileInp.files[0]) handleMdtFile(fileInp.files[0]); });
      ws.querySelectorAll('[data-mdt]').forEach((inp) => inp.addEventListener('change', () => {
        const i = Number(inp.dataset.mdt), col = inp.dataset.col;
        if (col === 'zone') gn.mdtPoints[i].zone = inp.value;
        else if (col === 'tvd') gn.mdtPoints[i].tvdFt = fromDisp.len(Number(inp.value));
        else if (col === 'p') gn.mdtPoints[i].pressurePsia = fromDisp.press(Number(inp.value));
        render();
      }));
      ws.querySelectorAll('[data-mdt-del]').forEach((b) => b.onclick = () => { gn.mdtPoints.splice(Number(b.dataset.mdtDel), 1); render(); });
      document.getElementById('btn-mdt-add')?.addEventListener('click', () => {
        const last = gn.mdtPoints[gn.mdtPoints.length - 1] || { zone: 'Zone 1', tvdFt: 8000, pressurePsia: 3600 };
        gn.mdtPoints.push({ zone: last.zone, tvdFt: last.tvdFt + 60, pressurePsia: last.pressurePsia + 20, mobility: null });
        render();
      });
      document.getElementById('btn-mdt-tpl')?.addEventListener('click', () => {
        downloadCsv('mdt_template.csv', [
          ['Zone', `TVD_${unitLabel.len()}`, `Pressure_${unitLabel.press()}`, 'Mobility'],
          ...gn.mdtPoints.map((p) => [p.zone, fmtInput(toDisp.len(p.tvdFt)), fmtInput(toDisp.press(p.pressurePsia)), p.mobility ?? '']),
        ]);
      });
      document.getElementById('btn-mdt-export')?.addEventListener('click', () => {
        if (!ws._mdtResult) return;
        downloadCsv('mdt_gradient_summary.csv', [
          ['Zone', 'Count', `Gradient_${unitLabel.grad()}`, 'Density_g_cc', 'R2', 'Inferred_Fluid'],
          ...ws._mdtResult.zones.map((z) => [z.zone, z.count, toDisp.grad(z.gradientPsiFt).toFixed(5), z.densityGCc.toFixed(4), z.rSquared.toFixed(4), z.inferredFluid]),
        ]);
      });
    } else {
      const u = gn.utils;
      const oil = C.oilGravityProperties({ api: u.api });
      const gas = C.gasGravityProperties(u.gasGravity);
      const hyd = C.hydrostaticGradient(u.mwPpg, u.hydTvdFt);
      const geo = C.geothermalTemperature(u.tSurfF, u.bhtF, u.totalTvdFt, u.targetTvdFt);
      const screened = C.classifyReservoirFluid(u.screenGor, u.screenApi, u.screenBo);

      ws.innerHTML = `
        <div style="margin-bottom:14px;max-width:420px;">
          <div class="seg-control">
            <button class="seg-btn" data-gen-mode="mdt" type="button">MDT Analysis (Excel / CSV)</button>
            <button class="seg-btn active" data-gen-mode="pvt_utils" type="button">General PVT &amp; Field Tools</button>
          </div>
        </div>
        <div class="util-grid">
          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">Oil API ↔ Specific Gravity</h2><span class="inline-badge oil">${oil.classification}</span></div>
            <div class="panel-body">
              <div class="form-grid">
                ${fieldHtml('u-api', 'API Gravity', Number(u.api.toFixed(2)), '°API')}
                ${fieldHtml('u-sg', 'Specific Gravity (γo)', Number(u.sg.toFixed(4)), 'g/cc')}
              </div>
              <div class="specs-grid" style="margin-top:12px;">
                <div class="spec-row"><span class="spec-key">Density (lb/ft³)</span><span class="spec-val">${oil.densityLbFt3.toFixed(2)}</span></div>
                <div class="spec-row"><span class="spec-key">Density (kg/m³)</span><span class="spec-val">${oil.densityKgM3.toFixed(1)}</span></div>
                <div class="spec-row"><span class="spec-key">Equivalent (ppg)</span><span class="spec-val">${oil.densityPpg.toFixed(2)} ppg</span></div>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">Gas Gravity &amp; Standard Properties</h2><span class="inline-badge gas">MW ${gas.apparentMw.toFixed(2)}</span></div>
            <div class="panel-body">
              <div class="form-grid">
                <div class="field full">${fieldHtml('u-gg', 'Gas Specific Gravity (γg)', u.gasGravity, 'air = 1.0')}</div>
              </div>
              <div class="specs-grid" style="margin-top:12px;">
                <div class="spec-row"><span class="spec-key">Apparent MW</span><span class="spec-val">${gas.apparentMw.toFixed(2)} lb/lbmol</span></div>
                <div class="spec-row"><span class="spec-key">Std. Density</span><span class="spec-val">${fmt(toDisp.density(gas.stdDensityLbFt3), 4)} ${unitLabel.density()}</span></div>
                <div class="spec-row"><span class="spec-key">Specific Volume</span><span class="spec-val">${gas.specificVolumeFt3Lb.toFixed(2)} ft³/lb</span></div>
                <div class="spec-row"><span class="spec-key">Molar Volume</span><span class="spec-val">${gas.scfPerLbmol.toFixed(2)} scf/lbmol</span></div>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">Hydrostatic Pressure &amp; Gradient</h2><span class="inline-badge water">SG ${hyd.sg.toFixed(2)}</span></div>
            <div class="panel-body">
              <div class="form-grid">
                ${fieldHtml('u-mw', 'Fluid Weight', u.mwPpg, 'ppg')}
                ${fieldHtml('u-htvd', 'TVD', fmtInput(toDisp.len(u.hydTvdFt)), unitLabel.len())}
              </div>
              <div class="specs-grid" style="margin-top:12px;">
                <div class="spec-row"><span class="spec-key">Hydrostatic P</span><span class="spec-val">${fmt(toDisp.press(hyd.pressurePsi), 1)} ${unitLabel.press()}</span></div>
                <div class="spec-row"><span class="spec-key">Gradient (psi/ft)</span><span class="spec-val">${hyd.gradientPsiFt.toFixed(4)} psi/ft</span></div>
                <div class="spec-row"><span class="spec-key">Gradient (bar/m)</span><span class="spec-val">${hyd.gradientBarM.toFixed(4)} bar/m</span></div>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">Geothermal Gradient</h2></div>
            <div class="panel-body">
              <div class="form-grid">
                ${fieldHtml('u-ts', 'Surface Temp', fmtInput(toDisp.temp(u.tSurfF)), unitLabel.temp())}
                ${fieldHtml('u-bht', 'BHT', fmtInput(toDisp.temp(u.bhtF)), unitLabel.temp())}
                ${fieldHtml('u-ttvd', 'Total TVD', fmtInput(toDisp.len(u.totalTvdFt)), unitLabel.len())}
                ${fieldHtml('u-gtvd', 'Target TVD', fmtInput(toDisp.len(u.targetTvdFt)), unitLabel.len())}
              </div>
              <div class="specs-grid" style="margin-top:12px;">
                <div class="spec-row"><span class="spec-key">Target Temp</span><span class="spec-val">${fmt(toDisp.temp(geo.targetTempF), 1)} ${unitLabel.temp()}</span></div>
                <div class="spec-row"><span class="spec-key">Gradient</span><span class="spec-val">${isSI() ? `${geo.gradientCPer100m.toFixed(2)} °C/100m` : `${geo.gradientFPer100ft.toFixed(2)} °F/100ft`}</span></div>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">McCain Fluid Type Screening</h2><span class="inline-badge">${screened}</span></div>
            <div class="panel-body">
              <div class="form-grid">
                ${fieldHtml('u-sgor', 'Producing GOR', fmtInput(toDisp.gor(u.screenGor)), unitLabel.gor())}
                ${fieldHtml('u-sapi', 'API Gravity', u.screenApi, '°API')}
                <div class="field full">${fieldHtml('u-sbo', 'Formation Vol. Factor (Bo)', u.screenBo, unitLabel.bo())}</div>
              </div>
              <p style="font-size:12px;color:var(--text-secondary);margin:10px 0 0;">Quick screening across Dry Gas, Wet Gas, Retrograde Gas Condensate, Near-Critical Oil, Volatile Oil, and Black Oil.</p>
            </div>
          </div>
        </div>
      `;

      ws.querySelectorAll('[data-gen-mode]').forEach((b) => b.onclick = () => { gn.mode = b.dataset.genMode; render(); });
      bindNum('u-api', (x) => { u.api = x; u.sg = C.apiToSg(x); });
      bindNum('u-sg', (x) => { u.sg = x; u.api = C.sgToApi(x); });
      bindNum('u-gg', (x) => { u.gasGravity = x; });
      bindNum('u-mw', (x) => { u.mwPpg = x; });
      bindNum('u-htvd', (x) => { u.hydTvdFt = fromDisp.len(x); });
      bindNum('u-ts', (x) => { u.tSurfF = fromDisp.temp(x); });
      bindNum('u-bht', (x) => { u.bhtF = fromDisp.temp(x); });
      bindNum('u-ttvd', (x) => { u.totalTvdFt = fromDisp.len(x); });
      bindNum('u-gtvd', (x) => { u.targetTvdFt = fromDisp.len(x); });
      bindNum('u-sgor', (x) => { u.screenGor = fromDisp.gor(x); });
      bindNum('u-sapi', (x) => { u.screenApi = x; });
      bindNum('u-sbo', (x) => { u.screenBo = x; });
    }
  }

  /* ── Shared Bindings ───────────────────────────────────────────── */
  function bindNum(id, setter) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', () => {
      const val = Number(el.value);
      if (Number.isFinite(val)) { setter(val); render(); }
    });
  }

  function bindPreset() {
    const sel = document.getElementById('preset-select');
    if (!sel) return;
    sel.addEventListener('change', () => {
      if (sel.value === '') return;
      const preset = (PRESETS[state.tool] || [])[Number(sel.value)];
      if (preset) { preset.apply(); showToast(`Loaded: ${preset.label}`); render(); }
    });
  }

  const DISCIPLINES = {
    reservoir: {
      title: 'Reservoir Engineering Calculators',
      desc: 'Verified against standard SPE correlations and mirrored by unit-tested Python modules in <code>petrocalc/reservoir</code>.',
      tabs: [
        { id: 'volumetrics', label: 'Volumetrics (OOIP / OGIP)' },
        { id: 'pvt', label: 'PVT Analysis' },
        { id: 'dca', label: 'Decline Curve (DCA)' },
        { id: 'wellbore', label: 'Near-Wellbore Flow Model' },
        { id: 'general', label: 'MDT & General Calculations' },
      ],
    },
    drilling: {
      title: 'Drilling Engineering Calculators',
      desc: 'Hydraulics/ECD, Well Control Kill Sheet, Multi-Additive Mud Mixing, Primary Cementing, and Directional Survey mirrored in <code>petrocalc/drilling</code>.',
      tabs: [
        { id: 'hydraulics', label: 'Hydraulics & ECD' },
        { id: 'well-control', label: 'Well Control / Kill Sheet' },
        { id: 'mud-mixing', label: 'Mud Weight & Additives' },
        { id: 'cementing', label: 'Cementing' },
        { id: 'directional', label: 'Directional Survey' },
      ],
    },
    production: {
      title: 'Production Engineering Calculators',
      desc: 'Vogel/Composite/Fetkovich IPR & Nodal Analysis, Choke Flow, Tubing Gradient, and API 12J Separator Sizing mirrored in <code>petrocalc/production</code>.',
      tabs: [
        { id: 'ipr', label: 'IPR & Nodal Analysis' },
        { id: 'choke', label: 'Choke Flow' },
        { id: 'tubing', label: 'Production & Tubing Gradient' },
        { id: 'separator', label: 'Two-Phase Separator Sizing' },
      ],
    },
  };

  state.disc = 'reservoir';

  let lastDisc = '';
  let lastRoute = '';
  let wsAnimTimer = null;
  let homeDraft = {
    initialized: false,
    engineer: '',
    email: '',
    company: '',
    field: '',
    well: '',
    password: '',
    authError: '',
    authStatus: '',
    isSending: false,
    isVerifying: false,
    invalidFields: [],
    pendingTarget: null,
  };

  function syncHomeDraftFromWorkspace(force = false) {
    if (homeDraft.initialized && !force) return;
    const PA = window.PetroAccess;
    const PW = window.PetroWorkspace;
    const grant = PA?.getGrant?.();
    if (grant && PA.hasValidDetails(grant)) {
      homeDraft.engineer = grant.engineer || '';
      homeDraft.email = grant.email || '';
      homeDraft.company = grant.company || '';
      homeDraft.field = grant.field || '';
      homeDraft.well = grant.well || '';
    } else if (PW && PW.hasCustomMeta && PW.hasCustomMeta()) {
      const m = PW.getMeta();
      homeDraft.engineer = m.engineer || '';
      homeDraft.email = m.email || '';
      homeDraft.company = m.company || '';
      homeDraft.field = m.field || '';
      homeDraft.well = m.well || '';
    }
    homeDraft.initialized = true;
  }

  function readHomeDomInputs() {
    const form = document.getElementById('home-form');
    if (!form) return;
    homeDraft.engineer = document.getElementById('home-engineer')?.value ?? homeDraft.engineer;
    homeDraft.email = document.getElementById('home-email')?.value ?? homeDraft.email;
    homeDraft.company = document.getElementById('home-company')?.value ?? homeDraft.company;
    homeDraft.field = document.getElementById('home-field')?.value ?? homeDraft.field;
    homeDraft.well = document.getElementById('home-well')?.value ?? homeDraft.well;
    const pwdEl = document.getElementById('home-password');
    if (pwdEl) homeDraft.password = pwdEl.value;
  }

  function computeInvalidFields(meta, checkPassword = false) {
    const PA = window.PetroAccess;
    const inv = [];
    if (!String(meta.engineer || '').trim()) inv.push('engineer');
    if (!String(meta.email || '').trim() || !(PA && PA.isValidEmail(meta.email))) inv.push('email');
    if (!String(meta.company || '').trim()) inv.push('company');
    if (!String(meta.field || '').trim()) inv.push('field');
    if (!String(meta.well || '').trim()) inv.push('well');
    if (checkPassword && !String(meta.password || '').trim()) inv.push('password');
    return inv;
  }

  async function enterSection(disc = state.homeStartDisc || 'reservoir', tool = null) {
    readHomeDomInputs();
    const PA = window.PetroAccess;
    const unlocked = PA && PA.isUnlocked(homeDraft);

    const inv = computeInvalidFields(homeDraft, !unlocked);
    if (inv.length > 0) {
      homeDraft.invalidFields = inv;
      const missingText = PA ? PA.missingDetailFields(homeDraft) : [];
      if (missingText.length > 0) {
        homeDraft.authError = `All details are mandatory to enter the suite: ${missingText.join(', ')}.`;
      } else {
        homeDraft.authError = `Access password is required. Click "Generate Password" to receive it at ${homeDraft.email} (CC: ${PA?.OWNER_CC_EMAIL || 'ramana.vinod567@gmail.com'}).`;
      }
      homeDraft.pendingTarget = { disc, tool };
      state.view = 'home';
      render();
      const firstId = `home-${inv[0]}`;
      document.getElementById(firstId)?.focus();
      return false;
    }

    if (!unlocked) {
      homeDraft.isVerifying = true;
      homeDraft.authError = '';
      render();
      try {
        await PA.verifyAndUnlock(homeDraft, homeDraft.password);
        homeDraft.password = '';
        homeDraft.invalidFields = [];
        homeDraft.authStatus = '';
        showToast('Suite unlocked — welcome!');
      } catch (err) {
        homeDraft.invalidFields = ['password'];
        homeDraft.authError = err.message;
        homeDraft.isVerifying = false;
        homeDraft.pendingTarget = { disc, tool };
        render();
        document.getElementById('home-password')?.focus();
        return false;
      }
      homeDraft.isVerifying = false;
    }

    if (window.PetroWorkspace && window.PetroWorkspace.setMeta) {
      window.PetroWorkspace.setMeta({
        engineer: homeDraft.engineer,
        email: homeDraft.email,
        company: homeDraft.company,
        field: homeDraft.field,
        well: homeDraft.well,
      });
    }

    const chosen = homeDraft.pendingTarget || { disc, tool };
    homeDraft.pendingTarget = null;
    const targetDisc = DISCIPLINES[chosen.disc] ? chosen.disc : 'reservoir';
    const validTool = chosen.tool && DISCIPLINES[targetDisc].tabs.some((x) => x.id === chosen.tool);
    const targetTool = validTool
      ? chosen.tool
      : (state.disc === targetDisc && DISCIPLINES[targetDisc].tabs.some((x) => x.id === state.tool)
          ? state.tool
          : DISCIPLINES[targetDisc].tabs[0].id);
    state.view = 'app';
    state.disc = targetDisc;
    state.tool = targetTool;
    history.replaceState(null, '', `#${state.disc}/${state.tool}`);
    render();
    return true;
  }

  function lockSuite() {
    window.PetroAccess?.clearGrant?.();
    homeDraft.password = '';
    homeDraft.authError = '';
    homeDraft.authStatus = 'Suite locked. Enter your details and verify password to unlock access.';
    homeDraft.pendingTarget = null;
    state.view = 'home';
    history.replaceState(null, '', '#home');
    render();
    showToast('Suite locked');
  }

  function renderHomeScreen(el) {
    if (!el) return;
    syncHomeDraftFromWorkspace();
    const PA = window.PetroAccess;
    const unlocked = PA && PA.isUnlocked(homeDraft);
    const endpointReady = PA && PA.isEndpointConfigured();
    const inv = new Set(homeDraft.invalidFields || []);
    const startDisc = DISCIPLINES[state.homeStartDisc] ? state.homeStartDisc : 'reservoir';
    const discMeta = [
      { id: 'reservoir', accent: '', title: 'Reservoir Engineering', sub: '5 tools · Volumetrics & Monte Carlo, 6-Fluid PVT, DCA (Arps Exp/Hyp/Harm, PLE, Duong), Near-Wellbore Flow, MDT' },
      { id: 'drilling', accent: 'oil', title: 'Drilling Engineering', sub: '5 tools · Hydraulics & ECD, Kill Sheet, Mud Weight & Additives, Primary Cementing, Directional Survey (+ Excel)' },
      { id: 'production', accent: 'gas', title: 'Production Engineering', sub: '4 tools · IPR & Nodal Analysis (4 VLP correlations), Multiphase Choke Flow, Tubing Gradient, API 12J Separator' },
    ];

    const accessSectionHtml = unlocked
      ? `
        <div class="field full">
          <div class="home-auth-pill">
            <span>Access unlocked for ${escapeHtml(homeDraft.email)}</span>
            <button id="btn-home-lock" class="btn btn-sm" type="button">Lock / Sign Out</button>
          </div>
        </div>
      `
      : `
        <div class="field full ${inv.has('password') ? 'is-invalid' : ''}">
          <label for="home-password"><span>Access Password<span class="req-star">*</span></span> <span class="field-unit">Sent via email (CC: ramana.vinod567@gmail.com)</span></label>
          <div class="home-pwd-row">
            <input id="home-password" type="text" required autocomplete="one-time-code" placeholder="Enter emailed password" value="${escapeHtml(homeDraft.password)}" />
            <button id="btn-gen-password" class="btn" type="button" ${homeDraft.isSending ? 'disabled' : ''}>${homeDraft.isSending ? 'Sending...' : 'Generate Password'}</button>
          </div>
        </div>
      `;

    const noticeHtml = homeDraft.authError
      ? `<div class="field full"><div class="notice error" style="margin:0;font-size:12px;">${escapeHtml(homeDraft.authError)}</div></div>`
      : homeDraft.authStatus
        ? `<div class="field full"><div class="notice info" style="margin:0;font-size:12px;">${escapeHtml(homeDraft.authStatus)}</div></div>`
        : (!endpointReady && !unlocked)
          ? `<div class="field full"><div class="notice warn" style="margin:0;font-size:11.5px;">Email trigger setup pending: deploy <code>docs/apps_script/Code.gs</code> and set <code>APPS_SCRIPT_URL</code> in <code>docs/access.js</code> so <strong>Generate Password</strong> emails users automatically.</div></div>`
          : '';

    el.innerHTML = `
      <div class="home-grid">
        <div class="panel home-setup-card">
          <div class="panel-header">
            <h2 class="panel-title">Project &amp; Engineer Details</h2>
            <span class="inline-badge">Required Access</span>
          </div>
          <div class="panel-body">
            <form id="home-form" class="home-form" novalidate autocomplete="on">
              <div class="field full ${inv.has('engineer') ? 'is-invalid' : ''}">
                <label for="home-engineer"><span>Engineer Name<span class="req-star">*</span></span> <span class="field-unit">Reports &amp; PDF</span></label>
                <input id="home-engineer" type="text" required placeholder="e.g. Vinod Kumar Madem" value="${escapeHtml(homeDraft.engineer)}" />
              </div>
              <div class="field full ${inv.has('email') ? 'is-invalid' : ''}">
                <label for="home-email"><span>Email ID<span class="req-star">*</span></span> <span class="field-unit">Receives access password</span></label>
                <input id="home-email" type="email" required placeholder="e.g. engineer@company.com" value="${escapeHtml(homeDraft.email)}" />
              </div>
              <div class="field full ${inv.has('company') ? 'is-invalid' : ''}">
                <label for="home-company"><span>Company / Asset Team<span class="req-star">*</span></span></label>
                <input id="home-company" type="text" required placeholder="e.g. Offshore Exploration &amp; Production" value="${escapeHtml(homeDraft.company)}" />
              </div>
              <div class="field ${inv.has('field') ? 'is-invalid' : ''}">
                <label for="home-field"><span>Field / Basin<span class="req-star">*</span></span></label>
                <input id="home-field" type="text" required placeholder="e.g. Offshore Block A-4" value="${escapeHtml(homeDraft.field)}" />
              </div>
              <div class="field ${inv.has('well') ? 'is-invalid' : ''}">
                <label for="home-well"><span>Well Name / ID<span class="req-star">*</span></span></label>
                <input id="home-well" type="text" required placeholder="e.g. DEV-07" value="${escapeHtml(homeDraft.well)}" />
              </div>

              ${accessSectionHtml}
              ${noticeHtml}

              <div class="field full" style="margin-top:2px;">
                <label>Preferred Unit System</label>
                <div class="seg-control" style="margin-bottom:0;">
                  <button class="seg-btn ${state.unit === 'field' ? 'active' : ''}" type="button" data-home-unit="field">Oilfield (STB, ft, psi)</button>
                  <button class="seg-btn ${state.unit === 'si' ? 'active' : ''}" type="button" data-home-unit="si">SI / Metric (m³, m, bar)</button>
                </div>
              </div>

              <div class="field full">
                <label>Enter Into Section</label>
                <div class="seg-control" style="margin-bottom:0;">
                  <button class="seg-btn ${startDisc === 'reservoir' ? 'active' : ''}" type="button" data-home-disc="reservoir">Reservoir</button>
                  <button class="seg-btn ${startDisc === 'drilling' ? 'active' : ''}" type="button" data-home-disc="drilling">Drilling</button>
                  <button class="seg-btn ${startDisc === 'production' ? 'active' : ''}" type="button" data-home-disc="production">Production</button>
                </div>
              </div>

              <div class="field full" style="margin-top:4px;">
                <button id="btn-home-enter" class="btn btn-primary home-enter-btn" type="submit" ${homeDraft.isVerifying ? 'disabled' : ''}>${homeDraft.isVerifying ? 'Verifying Password...' : 'Enter Engineering Suite →'}</button>
              </div>
            </form>
            <p class="field-hint" style="margin:10px 0 0;line-height:1.45;">
              All fields (<span class="req-star">*</span>) and password verification are compulsory. Clicking <strong>Generate Password</strong> automatically emails your password with <code>ramana.vinod567@gmail.com</code> in copy.
            </p>
          </div>
        </div>

        <div class="home-overview">
          <div class="home-hero">
            <div class="home-eyebrow">Petroleum Engineering Suite</div>
            <h1 class="home-title">Oil &amp; Gas Calculators</h1>
            <p class="home-desc">
              Verified Reservoir, Drilling, and Production workflows with live Oilfield ↔ SI unit conversion, interactive diagnostics, Excel history &amp; survey import, and PNG / JPG / XLSX export.
            </p>
          </div>

          <div class="home-disc-cards">
            ${discMeta.map((dm) => `
              <div class="home-disc-card ${dm.accent}">
                <div class="home-disc-head">
                  <h3 class="home-disc-title">${escapeHtml(dm.title)}</h3>
                  <button class="btn btn-sm" type="button" data-home-go="${dm.id}">Open Section →</button>
                </div>
                <p class="home-disc-sub">${escapeHtml(dm.sub)}</p>
                <div class="home-chips">
                  ${DISCIPLINES[dm.id].tabs.map((tb) => `
                    <button class="home-chip" type="button" data-home-jump="${dm.id}/${tb.id}">${escapeHtml(tb.label)}</button>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    ['home-engineer', 'home-email', 'home-company', 'home-field', 'home-well', 'home-password'].forEach((id) => {
      document.getElementById(id)?.addEventListener('input', (e) => {
        const key = id.replace('home-', '');
        homeDraft[key] = e.target.value;
        homeDraft.invalidFields = (homeDraft.invalidFields || []).filter((f) => f !== key);
        e.target.closest('.field')?.classList.remove('is-invalid');
      });
    });

    document.getElementById('home-email')?.addEventListener('change', () => {
      // Only re-render if an already-unlocked session needs to lock for a different email
      if (document.getElementById('btn-home-lock')) render();
    });

    document.getElementById('btn-home-lock')?.addEventListener('click', lockSuite);

    document.getElementById('btn-gen-password')?.addEventListener('click', async () => {
      readHomeDomInputs();
      const invReq = computeInvalidFields(homeDraft, false);
      if (invReq.length > 0) {
        homeDraft.invalidFields = invReq;
        const missingText = PA ? PA.missingDetailFields(homeDraft) : [];
        homeDraft.authStatus = '';
        homeDraft.authError = `Please complete all required details before generating a password: ${missingText.join(', ')}.`;
        render();
        document.getElementById(`home-${invReq[0]}`)?.focus();
        return;
      }
      homeDraft.isSending = true;
      homeDraft.authError = '';
      homeDraft.authStatus = '';
      render();
      try {
        const res = await PA.requestPassword(homeDraft);
        homeDraft.isSending = false;
        homeDraft.authStatus = res.message || `Access password sent to ${homeDraft.email} (CC: ${PA.OWNER_CC_EMAIL}). Enter it above to enter the suite.`;
        showToast('Password emailed');
        render();
        document.getElementById('home-password')?.focus();
      } catch (err) {
        homeDraft.isSending = false;
        homeDraft.authError = err.message;
        render();
      }
    });

    el.querySelectorAll('[data-home-unit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const u = btn.dataset.homeUnit;
        if (u && u !== state.unit) {
          state.unit = u;
          render();
          showToast(`Preferred units set to ${u === 'si' ? 'SI / Metric' : 'Oilfield'}`);
        }
      });
    });

    el.querySelectorAll('[data-home-disc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.homeStartDisc = btn.dataset.homeDisc;
        el.querySelectorAll('[data-home-disc]').forEach((b) => {
          b.classList.toggle('active', b.dataset.homeDisc === state.homeStartDisc);
        });
      });
    });

    document.getElementById('home-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      enterSection(state.homeStartDisc);
    });
    document.getElementById('btn-home-enter')?.addEventListener('click', (e) => {
      e.preventDefault();
      enterSection(state.homeStartDisc);
    });

    el.querySelectorAll('[data-home-go]').forEach((btn) => {
      btn.addEventListener('click', () => enterSection(btn.dataset.homeGo));
    });

    el.querySelectorAll('[data-home-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [d, t] = btn.dataset.homeJump.split('/');
        enterSection(d, t);
      });
    });
  }

  function renderTabs(discChanged = false) {
    const meta = DISCIPLINES[state.disc];
    const titleEl = document.getElementById('page-title');
    const descEl = document.getElementById('page-desc');
    if (titleEl) {
      titleEl.textContent = meta.title;
      if (discChanged) {
        titleEl.classList.remove('intro-enter');
        void titleEl.offsetWidth;
        titleEl.classList.add('intro-enter');
      }
    }
    if (descEl) {
      descEl.innerHTML = meta.desc;
      if (discChanged) {
        descEl.classList.remove('intro-enter');
        void descEl.offsetWidth;
        descEl.classList.add('intro-enter');
      }
    }

    const nav = document.getElementById('tool-tabs');
    if (!nav) return;
    nav.innerHTML = meta.tabs.map((t) => {
      const active = t.id === state.tool;
      return `<button id="tab-${t.id}" class="tool-tab ${active ? 'active' : ''}" role="tab" aria-selected="${active}" data-tool="${t.id}">${escapeHtml(t.label)}</button>`;
    }).join('');
    nav.querySelectorAll('.tool-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.tool = tab.dataset.tool;
        history.replaceState(null, '', `#${state.disc}/${state.tool}`);
        render();
      });
    });
  }

  function render() {
    chartSeq = 0;
    chartRegistry.clear();
    chartExportSeq = 0;
    chartDataRegistry.clear();
    hideChartTooltip();

    const PA = window.PetroAccess;
    const isUnlocked = Boolean(PA && PA.isUnlocked());
    if (state.view !== 'home' && !isUnlocked) {
      state.view = 'home';
    }

    const isHome = state.view === 'home';
    const homeEl = document.getElementById('home-screen');
    const introEl = document.querySelector('.page-intro');
    const tabsEl = document.getElementById('tool-tabs');
    const ws = document.getElementById('workspace');

    document.querySelectorAll('.discipline-btn').forEach((btn) => {
      const isBtnHome = btn.dataset.disc === 'home';
      btn.classList.toggle('active', isHome ? isBtnHome : btn.dataset.disc === state.disc);
    });
    document.querySelectorAll('.unit-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.unit === state.unit);
    });

    if (homeEl) homeEl.hidden = !isHome;
    if (introEl) introEl.hidden = isHome;
    if (tabsEl) tabsEl.hidden = isHome;
    if (ws) ws.hidden = isHome;

    if (isHome) {
      const enteredHome = lastRoute !== 'home';
      lastRoute = 'home';
      lastDisc = '';
      renderHomeScreen(homeEl);
      if (homeEl && enteredHome) {
        homeEl.classList.remove('home-enter');
        void homeEl.offsetWidth;
        homeEl.classList.add('home-enter');
      }
      return;
    }

    const curRoute = `${state.disc}/${state.tool}`;
    const discChanged = lastDisc !== '' && state.disc !== lastDisc;
    const routeChanged = curRoute !== lastRoute;
    lastDisc = state.disc;
    lastRoute = curRoute;

    renderTabs(discChanged);

    if (state.disc === 'reservoir') {
      if (state.tool === 'volumetrics') renderVolumetrics(ws);
      else if (state.tool === 'pvt') renderPvt(ws);
      else if (state.tool === 'dca') renderDca(ws);
      else if (state.tool === 'wellbore') renderWellbore(ws);
      else if (state.tool === 'general') renderGeneral(ws);
    } else if (window.PetroDP) {
      window.PetroDP.render(state.disc, state.tool, ws);
    }
    if (window.PetroWorkspace && window.PetroWorkspace.onRender) {
      window.PetroWorkspace.onRender();
    }
    injectChartExportBars(ws);
    if (ws && routeChanged) {
      clearTimeout(wsAnimTimer);
      ws.classList.remove('ws-enter');
      void ws.offsetWidth;
      ws.classList.add('ws-enter');
      wsAnimTimer = setTimeout(() => { ws.classList.remove('ws-enter'); }, 360);
    }
  }

  document.querySelectorAll('.discipline-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.disc;
      if (!next) return;
      if (next === 'home') {
        if (state.view !== 'home') {
          state.view = 'home';
          history.replaceState(null, '', '#home');
          render();
        }
        return;
      }
      if (!DISCIPLINES[next]) return;
      if (state.view === 'home' || !(window.PetroAccess && window.PetroAccess.isUnlocked())) {
        enterSection(next);
        return;
      }
      if (next === state.disc) return;
      state.disc = next;
      state.tool = DISCIPLINES[next].tabs[0].id;
      history.replaceState(null, '', `#${state.disc}/${state.tool}`);
      render();
    });
  });

  document.querySelectorAll('.brand-home, .brand-name').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      if (state.view !== 'home') {
        state.view = 'home';
        history.replaceState(null, '', '#home');
        render();
      }
    });
  });

  document.querySelectorAll('.unit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.unit !== btn.dataset.unit) {
        state.unit = btn.dataset.unit;
        render();
        showToast(`Switched to ${state.unit === 'si' ? 'SI / Metric' : 'Oilfield'} units`);
      }
    });
  });

  function getToolSnapshot(disc = state.disc, tool = state.tool) {
    if (disc === 'reservoir') {
      const k = RES_TOOL_KEY[tool];
      return k ? cloneData(state[k]) : null;
    }
    return window.PetroDP ? window.PetroDP.getToolState(tool) : null;
  }

  function applyToolSnapshot(disc, tool, data) {
    if (!data) return false;
    if (disc === 'reservoir') {
      const k = RES_TOOL_KEY[tool];
      if (!k) return false;
      state[k] = cloneData(data);
      return true;
    }
    return window.PetroDP ? window.PetroDP.setToolState(tool, data) : false;
  }

  function resetCurrentTool(disc = state.disc, tool = state.tool) {
    if (disc === 'reservoir') {
      const k = RES_TOOL_KEY[tool];
      if (k && DEFAULT_RES_SNAPSHOT[k]) {
        state[k] = cloneData(DEFAULT_RES_SNAPSHOT[k]);
        if (tool === 'dca') dcaImportCache = null;
        render();
        return true;
      }
      return false;
    }
    if (window.PetroDP && window.PetroDP.resetTool(tool)) {
      render();
      return true;
    }
    return false;
  }

  function getAllSnapshot() {
    return {
      unit: state.unit,
      disc: state.disc,
      tool: state.tool,
      reservoir: cloneData({ vol: state.vol, pvt: state.pvt, dca: state.dca, wb: state.wb, gen: state.gen }),
      dp: window.PetroDP ? window.PetroDP.getAllState() : null,
    };
  }

  function applyAllSnapshot(snap) {
    if (!snap) return;
    if (snap.unit === 'field' || snap.unit === 'si') state.unit = snap.unit;
    if (snap.reservoir) {
      ['vol', 'pvt', 'dca', 'wb', 'gen'].forEach((k) => {
        if (snap.reservoir[k]) state[k] = cloneData(snap.reservoir[k]);
      });
    }
    if (snap.dp && window.PetroDP) window.PetroDP.setAllState(snap.dp);
    if (snap.disc && DISCIPLINES[snap.disc]) {
      const unlocked = Boolean(window.PetroAccess && window.PetroAccess.isUnlocked());
      state.view = unlocked ? 'app' : 'home';
      state.disc = snap.disc;
      if (snap.tool && DISCIPLINES[snap.disc].tabs.some((x) => x.id === snap.tool)) {
        state.tool = snap.tool;
      } else {
        state.tool = DISCIPLINES[snap.disc].tabs[0].id;
      }
      if (unlocked) history.replaceState(null, '', `#${state.disc}/${state.tool}`);
    }
    render();
  }

  window.PetroApp = {
    state, DISCIPLINES, U, isSI, unitLabel, toDisp, fromDisp,
    fmt, fmtInput, escapeHtml, showToast, downloadCsv, copySummary,
    svgPalette, renderLineChart, fieldHtml, bindNum, render, enterSection, lockSuite,
    getToolSnapshot, applyToolSnapshot, resetCurrentTool, getAllSnapshot, applyAllSnapshot,
  };

  function applyHashRoute(raw) {
    const h = String(raw || '').replace('#', '');
    const unlocked = Boolean(window.PetroAccess && window.PetroAccess.isUnlocked());
    if (!h || h === 'home') {
      state.view = 'home';
      return;
    }
    if (h.includes('/')) {
      const [d, t] = h.split('/');
      if (DISCIPLINES[d] && DISCIPLINES[d].tabs.some((x) => x.id === t)) {
        if (!unlocked) {
          homeDraft.pendingTarget = { disc: d, tool: t };
          homeDraft.authStatus = `Complete all required details and verify your access password to open ${DISCIPLINES[d].title}.`;
          state.homeStartDisc = d;
          state.view = 'home';
          return;
        }
        state.view = 'app';
        state.disc = d;
        state.tool = t;
        return;
      }
    } else if (DISCIPLINES.reservoir.tabs.some((x) => x.id === h)) {
      if (!unlocked) {
        homeDraft.pendingTarget = { disc: 'reservoir', tool: h };
        homeDraft.authStatus = 'Complete all required details and verify your access password to enter the suite.';
        state.homeStartDisc = 'reservoir';
        state.view = 'home';
        return;
      }
      state.view = 'app';
      state.disc = 'reservoir';
      state.tool = h;
      return;
    }
    state.view = 'home';
  }

  function boot() {
    if (window.PetroWorkspace && window.PetroWorkspace.init) {
      window.PetroWorkspace.init();
    }
    applyHashRoute(location.hash);
    window.addEventListener('hashchange', () => {
      applyHashRoute(location.hash);
      render();
    });
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else setTimeout(boot, 0);
})();
