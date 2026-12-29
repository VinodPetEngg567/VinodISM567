/* PetroCalc Interactive Reservoir Engineering Workbench */
(function () {
  'use strict';

  const U = window.PetroUnits;
  const C = window.PetroCalc;

  const state = {
    unit: 'field', // 'field' | 'si'
    tool: 'volumetrics',

    vol: {
      fluid: 'oil', // 'oil' | 'gas'
      areaAcres: 640,
      netPayFt: 35,
      porosityPct: 21,
      swPct: 24,
      bo: 1.28,
      rfPct: 35,
      gasBgMode: 'ptz', // 'ptz' | 'bg'
      pressurePsia: 3500,
      temperatureF: 185,
      zFactor: 0.89,
      bgRcfScf: 0.0048,
      gasRfPct: 78,
      sensitivityPct: 15,
    },

    pvt: {
      pressurePsia: 3200,
      temperatureF: 190,
      gasGravity: 0.72,
      yCo2Pct: 3.0,
      yH2sPct: 0.5,
      pMaxPsia: 6500,
    },

    dca: {
      fluid: 'oil', // 'oil' | 'gas'
      qi: 1000, // STB/d or Mscf/d
      diPct: 38, // nominal annual %
      b: 0.65,
      dMinPct: 7,
      qEcon: 25,
      tMaxYr: 20,
      logScale: false,
    },

    darcy: {
      fluid: 'oil',
      regime: 'pseudo_steady_state',
      kMd: 45,
      hFt: 32,
      pePsia: 3200,
      pwfPsia: 2100,
      muCp: 1.4,
      bo: 1.25,
      muGCp: 0.019,
      zAvg: 0.88,
      temperatureF: 180,
      reFt: 1050,
      rwFt: 0.354,
      skin: 2.0,
    },

    mbe: {
      mode: 'gas', // 'gas' | 'oil'
      autoZGravity: 0.70,
      autoZTempF: 180,
      pAbPsia: 500,
      zAb: 0.95,
      history: [
        { gpBcf: 0, pressurePsia: 3800, zFactor: 0.892 },
        { gpBcf: 42, pressurePsia: 3320, zFactor: 0.878 },
        { gpBcf: 88, pressurePsia: 2810, zFactor: 0.871 },
        { gpBcf: 141, pressurePsia: 2240, zFactor: 0.876 },
        { gpBcf: 198, pressurePsia: 1690, zFactor: 0.894 },
      ],
      oil: {
        piPsia: 3500,
        pPsia: 2800,
        npMmstb: 4.2,
        rpScfStb: 950,
        wpMmstb: 0.35,
        boi: 1.35,
        bo: 1.31,
        rsi: 650,
        rs: 520,
        bgi: 0.0046,
        bg: 0.0058,
        bw: 1.02,
        mGasCap: 0.25,
        swiPct: 25,
        cw1Psi: 3.0e-6,
        cf1Psi: 4.0e-6,
        weMmrb: 1.2,
        knownOoip: 0,
      },
    },
  };

  /* ── Presets ───────────────────────────────────────────────────── */
  const PRESETS = {
    volumetrics: [
      {
        label: 'Onshore Sandstone Oil',
        apply: () => Object.assign(state.vol, { fluid: 'oil', areaAcres: 640, netPayFt: 35, porosityPct: 21, swPct: 24, bo: 1.28, rfPct: 35 }),
      },
      {
        label: 'Carbonate Fractured Oil',
        apply: () => Object.assign(state.vol, { fluid: 'oil', areaAcres: 1200, netPayFt: 65, porosityPct: 12, swPct: 20, bo: 1.38, rfPct: 28 }),
      },
      {
        label: 'Offshore Dry Gas',
        apply: () => Object.assign(state.vol, { fluid: 'gas', gasBgMode: 'ptz', areaAcres: 1600, netPayFt: 52, porosityPct: 18, swPct: 22, pressurePsia: 4100, temperatureF: 205, zFactor: 0.92, gasRfPct: 80 }),
      },
    ],
    pvt: [
      { label: 'Sweet Natural Gas', apply: () => Object.assign(state.pvt, { pressurePsia: 3000, temperatureF: 180, gasGravity: 0.65, yCo2Pct: 0, yH2sPct: 0, pMaxPsia: 6000 }) },
      { label: 'Sour Gas Condensate', apply: () => Object.assign(state.pvt, { pressurePsia: 4200, temperatureF: 225, gasGravity: 0.78, yCo2Pct: 6.5, yH2sPct: 2.0, pMaxPsia: 7500 }) },
      { label: 'Shallow Dry Gas', apply: () => Object.assign(state.pvt, { pressurePsia: 1450, temperatureF: 135, gasGravity: 0.60, yCo2Pct: 1.2, yH2sPct: 0, pMaxPsia: 4000 }) },
    ],
    dca: [
      { label: 'Conventional Oil (Exp)', apply: () => Object.assign(state.dca, { fluid: 'oil', qi: 650, diPct: 22, b: 0.0, dMinPct: 0, qEcon: 20, tMaxYr: 20 }) },
      { label: 'Tight Oil (Mod Hyp)', apply: () => Object.assign(state.dca, { fluid: 'oil', qi: 1200, diPct: 62, b: 1.0, dMinPct: 8, qEcon: 25, tMaxYr: 25 }) },
      { label: 'Gas Well (Hyperbolic)', apply: () => Object.assign(state.dca, { fluid: 'gas', qi: 4500, diPct: 40, b: 0.65, dMinPct: 6, qEcon: 150, tMaxYr: 20 }) },
    ],
    darcy: [
      { label: 'Damaged Oil Well (s=+2)', apply: () => Object.assign(state.darcy, { fluid: 'oil', regime: 'pseudo_steady_state', kMd: 45, hFt: 32, pePsia: 3200, pwfPsia: 2100, muCp: 1.4, bo: 1.25, reFt: 1050, rwFt: 0.354, skin: 2.0 }) },
      { label: 'Acidized Oil Well (s=-2)', apply: () => Object.assign(state.darcy, { fluid: 'oil', regime: 'pseudo_steady_state', kMd: 18, hFt: 40, pePsia: 3000, pwfPsia: 1900, muCp: 1.8, bo: 1.22, reFt: 1000, rwFt: 0.354, skin: -2.0 }) },
      { label: 'Stimulated Gas Well', apply: () => Object.assign(state.darcy, { fluid: 'gas', regime: 'pseudo_steady_state', kMd: 8, hFt: 48, pePsia: 3600, pwfPsia: 1850, muGCp: 0.019, zAvg: 0.89, temperatureF: 195, reFt: 1500, rwFt: 0.354, skin: -2.5 }) },
    ],
    mbe: [
      {
        label: 'Volumetric Gas Field',
        apply: () => {
          state.mbe.mode = 'gas';
          state.mbe.pAbPsia = 500;
          state.mbe.zAb = 0.95;
          state.mbe.history = [
            { gpBcf: 0, pressurePsia: 3800, zFactor: 0.892 },
            { gpBcf: 42, pressurePsia: 3320, zFactor: 0.878 },
            { gpBcf: 88, pressurePsia: 2810, zFactor: 0.871 },
            { gpBcf: 141, pressurePsia: 2240, zFactor: 0.876 },
            { gpBcf: 198, pressurePsia: 1690, zFactor: 0.894 },
          ];
        },
      },
      {
        label: 'Gas Field w/ Weak Water Drive',
        apply: () => {
          state.mbe.mode = 'gas';
          state.mbe.pAbPsia = 650;
          state.mbe.zAb = 0.94;
          state.mbe.history = [
            { gpBcf: 0, pressurePsia: 4100, zFactor: 0.910 },
            { gpBcf: 30, pressurePsia: 3580, zFactor: 0.892 },
            { gpBcf: 65, pressurePsia: 3120, zFactor: 0.880 },
            { gpBcf: 110, pressurePsia: 2790, zFactor: 0.875 },
            { gpBcf: 165, pressurePsia: 2560, zFactor: 0.876 },
          ];
        },
      },
      {
        label: 'Combined Drive Oil Reservoir',
        apply: () => {
          state.mbe.mode = 'oil';
          Object.assign(state.mbe.oil, { piPsia: 3500, pPsia: 2800, npMmstb: 4.2, rpScfStb: 950, wpMmstb: 0.35, boi: 1.35, bo: 1.31, rsi: 650, rs: 520, bgi: 0.0046, bg: 0.0058, bw: 1.02, mGasCap: 0.25, swiPct: 25, cw1Psi: 3.0e-6, cf1Psi: 4.0e-6, weMmrb: 1.2 });
        },
      },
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
    gasVolMscf: () => (isSI() ? '10³ sm³' : 'Mscf'),
    oilVol: () => (isSI() ? 'sm³' : 'STB'),
    density: () => (isSI() ? 'kg/m³' : 'lb/ft³'),
    comp: () => (isSI() ? '1/bar' : '1/psi'),
    pi: () => (isSI() ? 'sm³/(d·bar)' : 'STB/(d·psi)'),
    gor: () => (isSI() ? 'sm³/sm³' : 'scf/STB'),
    rb: () => (isSI() ? 'rm³' : 'rb'),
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
    gasVolMscf: (v) => (isSI() ? U.mscfToE3Sm3(v) : v),
    density: (v) => (isSI() ? U.lbft3ToKgm3(v) : v),
    comp: (v) => (isSI() ? U.invPsiToInvBar(v) : v),
    pi: (v) => (isSI() ? U.piFieldToSi(v) : v),
    gor: (v) => (isSI() ? U.gorFieldToSi(v) : v),
    rb: (v) => (isSI() ? U.stbToSm3(v) : v),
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
    rb: (v) => (isSI() ? U.sm3ToStb(v) : v),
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
    const text = lines.join('\n');
    navigator.clipboard?.writeText(text).then(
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
    for (let v = start; v <= end + step * 0.001; v += step) {
      ticks.push(Math.abs(v) < 1e-12 ? 0 : v);
    }
    return ticks;
  }

  function renderTornadoChart(items, unitStr, baseVal) {
    const W = 620, H = 250;
    const padL = 128, padR = 26, padT = 26, padB = 38;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const allMin = Math.min(...items.map((d) => d.low));
    const allMax = Math.max(...items.map((d) => d.high));
    const span = Math.max(1e-6, allMax - allMin);
    const xMin = Math.max(0, allMin - span * 0.1);
    const xMax = allMax + span * 0.1;
    const sx = (v) => padL + ((v - xMin) / (xMax - xMin)) * plotW;
    const ticks = svgTicks(xMin, xMax, 5).filter((t) => t >= xMin && t <= xMax);

    const rowH = plotH / items.length;
    const barH = Math.min(22, rowH * 0.62);

    const gridLines = ticks.map((t) => `
      <line x1="${sx(t).toFixed(1)}" y1="${padT}" x2="${sx(t).toFixed(1)}" y2="${H - padB}" stroke="#e6e2d8" stroke-width="1"/>
      <text x="${sx(t).toFixed(1)}" y="${H - padB + 16}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#6f7e89">${fmt(t, t < 10 ? 2 : 1)}</text>
    `).join('');

    const bars = items.map((d, i) => {
      const cy = padT + i * rowH + rowH / 2;
      const y = cy - barH / 2;
      const bx = sx(baseVal);
      const lx = sx(d.low);
      const hx = sx(d.high);
      return `
        <text x="${padL - 10}" y="${cy + 4}" text-anchor="end" font-family="IBM Plex Sans, sans-serif" font-size="12" fill="#4a5a66">${escapeHtml(d.parameter)}</text>
        <rect x="${Math.min(lx, bx).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.abs(bx - lx).toFixed(1)}" height="${barH.toFixed(1)}" rx="2" fill="#c97d2f" opacity="0.88"/>
        <rect x="${Math.min(bx, hx).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.abs(hx - bx).toFixed(1)}" height="${barH.toFixed(1)}" rx="2" fill="#0b5d6b" opacity="0.92"/>
        <text x="${(lx - 4).toFixed(1)}" y="${cy + 3.5}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#7c4a12">${fmt(d.low, 2)}</text>
        <text x="${(hx + 4).toFixed(1)}" y="${cy + 3.5}" text-anchor="start" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="#0b5d6b">${fmt(d.high, 2)}</text>
      `;
    }).join('');

    return `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tornado sensitivity chart for recoverable oil">
        ${gridLines}
        <line x1="${sx(baseVal).toFixed(1)}" y1="${padT - 4}" x2="${sx(baseVal).toFixed(1)}" y2="${H - padB}" stroke="#13202a" stroke-width="1.5" stroke-dasharray="3 3"/>
        <text x="${sx(baseVal).toFixed(1)}" y="${padT - 9}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" font-weight="600" fill="#13202a">Base ${fmt(baseVal, 2)}</text>
        ${bars}
        <text x="${padL + plotW / 2}" y="${H - 6}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#6f7e89">Recoverable Oil (${unitStr})</text>
      </svg>
    `;
  }

  function renderLineChart({ width = 620, height = 250, series, xLabel, yLabel, xMin, xMax, yMin, yMax, scatter = [], marker = null, yFormat = (v) => fmt(v, 2), xFormat = (v) => fmt(v, 0), secondary = null, logX = false, logY = false }) {
    const padL = 62, padR = secondary ? 62 : 24, padT = 20, padB = 42;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const mapX = (v) => {
      if (logX) {
        const a = Math.log10(Math.max(xMin, 1e-6));
        const b = Math.log10(Math.max(xMax, 1e-5));
        return padL + ((Math.log10(Math.max(v, 1e-6)) - a) / (b - a)) * plotW;
      }
      return padL + ((v - xMin) / Math.max(1e-9, xMax - xMin)) * plotW;
    };
    const mapY = (v) => {
      if (logY) {
        const a = Math.log10(Math.max(yMin, 1e-3));
        const b = Math.log10(Math.max(yMax, 1e-2));
        return padT + plotH - ((Math.log10(Math.max(v, 1e-3)) - a) / (b - a)) * plotH;
      }
      return padT + plotH - ((v - yMin) / Math.max(1e-9, yMax - yMin)) * plotH;
    };

    const yTicks = logY
      ? [0.1, 1, 10, 100, 1000, 10000, 100000].filter((t) => t >= yMin * 0.9 && t <= yMax * 1.1)
      : svgTicks(yMin, yMax, 5).filter((t) => t >= yMin - 1e-9 && t <= yMax + 1e-9);
    const xTicks = logX
      ? [0.1, 0.3, 1, 3, 10, 30, 100, 300, 1000, 3000, 10000].filter((t) => t >= xMin * 0.95 && t <= xMax * 1.05)
      : svgTicks(xMin, xMax, 6).filter((t) => t >= xMin - 1e-9 && t <= xMax + 1e-9);

    const grid = [
      ...yTicks.map((t) => `
        <line x1="${padL}" y1="${mapY(t).toFixed(1)}" x2="${width - padR}" y2="${mapY(t).toFixed(1)}" stroke="#e9e6de" stroke-width="1"/>
        <text x="${padL - 8}" y="${(mapY(t) + 3.5).toFixed(1)}" text-anchor="end" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#6f7e89">${yFormat(t)}</text>
      `),
      ...xTicks.map((t) => `
        <line x1="${mapX(t).toFixed(1)}" y1="${padT}" x2="${mapX(t).toFixed(1)}" y2="${height - padB}" stroke="#f0ede6" stroke-width="1"/>
        <text x="${mapX(t).toFixed(1)}" y="${height - padB + 16}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#6f7e89">${xFormat(t)}</text>
      `),
    ].join('');

    let secondaryAxis = '';
    if (secondary) {
      const mapY2 = (v) => padT + plotH - ((v - secondary.yMin) / Math.max(1e-9, secondary.yMax - secondary.yMin)) * plotH;
      const y2Ticks = svgTicks(secondary.yMin, secondary.yMax, 5).filter((t) => t >= secondary.yMin && t <= secondary.yMax);
      secondaryAxis = y2Ticks.map((t) => `
        <text x="${width - padR + 8}" y="${(mapY2(t) + 3.5).toFixed(1)}" text-anchor="start" font-family="IBM Plex Mono, monospace" font-size="10" fill="${secondary.color}">${secondary.format(t)}</text>
      `).join('');
      const path2 = secondary.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${mapX(p.x).toFixed(1)},${mapY2(p.y).toFixed(1)}`).join(' ');
      secondaryAxis += `<path d="${path2}" fill="none" stroke="${secondary.color}" stroke-width="2" stroke-dasharray="5 3"/>`;
      secondaryAxis += `<text transform="translate(${width - 12},${padT + plotH / 2}) rotate(90)" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="${secondary.color}">${escapeHtml(secondary.label)}</text>`;
    }

    const paths = series.map((s) => {
      const d = s.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)}`).join(' ');
      const dash = s.dash ? `stroke-dasharray="${s.dash}"` : '';
      return `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="${s.width || 2.2}" ${dash} stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join('');

    const dots = scatter.map((p) => `<circle cx="${mapX(p.x).toFixed(1)}" cy="${mapY(p.y).toFixed(1)}" r="4.5" fill="${p.color || '#1b7a54'}" stroke="#fff" stroke-width="1.5"/>`).join('');

    let markSvg = '';
    if (marker) {
      const mx = mapX(marker.x);
      const my = mapY(marker.y);
      markSvg = `
        <line x1="${mx.toFixed(1)}" y1="${padT}" x2="${mx.toFixed(1)}" y2="${height - padB}" stroke="${marker.color}" stroke-width="1" stroke-dasharray="3 3" opacity="0.55"/>
        <circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="5" fill="${marker.color}" stroke="#ffffff" stroke-width="2"/>
        <rect x="${Math.min(width - padR - 118, mx + 8).toFixed(1)}" y="${Math.max(padT + 2, my - 22).toFixed(1)}" width="114" height="20" rx="4" fill="#13202a" opacity="0.9"/>
        <text x="${(Math.min(width - padR - 118, mx + 8) + 57).toFixed(1)}" y="${(Math.max(padT + 2, my - 22) + 13.5).toFixed(1)}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10" fill="#ffffff">${escapeHtml(marker.label)}</text>
      `;
    }

    return `
      <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(yLabel)} vs ${escapeHtml(xLabel)}">
        <rect x="${padL}" y="${padT}" width="${plotW}" height="${plotH}" fill="#fcfbf8" stroke="#ddd9cf" stroke-width="1"/>
        ${grid}
        ${paths}
        ${secondaryAxis}
        ${dots}
        ${markSvg}
        <text x="${padL + plotW / 2}" y="${height - 8}" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#4a5a66">${escapeHtml(xLabel)}</text>
        <text transform="translate(15,${padT + plotH / 2}) rotate(-90)" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="10.5" fill="#4a5a66">${escapeHtml(yLabel)}</text>
      </svg>
    `;
  }

  /* ── Shared Form Field Builder ─────────────────────────────────── */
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
    return `
      <select id="preset-select" class="preset-select" aria-label="Load engineering preset">
        <option value="">Load preset…</option>
        ${list.map((p, i) => `<option value="${i}">${escapeHtml(p.label)}</option>`).join('')}
      </select>
    `;
  }

  /* ── Tool 1: Volumetrics ───────────────────────────────────────── */
  function renderVolumetrics(ws) {
    const v = state.vol;
    const isOil = v.fluid === 'oil';
    let resultsHtml = '';

    try {
      if (isOil) {
        const params = {
          areaAcres: v.areaAcres,
          netPayFt: v.netPayFt,
          porosity: v.porosityPct / 100,
          sw: v.swPct / 100,
          boRbStb: v.bo,
          recoveryFactor: v.rfPct / 100,
        };
        const r = C.calculateOOIP(params);
        const sens = C.ooipSensitivity(params, v.sensitivityPct / 100).map((s) => ({
          parameter: s.parameter,
          low: toDisp.oilVolMM(s.lowCaseMmstb),
          high: toDisp.oilVolMM(s.highCaseMmstb),
        }));
        const ooipDisp = toDisp.oilVolMM(r.ooipMmstb);
        const recDisp = toDisp.oilVolMM(r.recoverableMmstb);
        const hcpvDisp = isSI() ? U.acreFtToM3(r.hydrocarbonPoreVolumeAcft) / 1e6 : r.hydrocarbonPoreVolumeRb / 1e6;
        const brvDisp = isSI() ? U.acreFtToM3(r.bulkRockVolumeAcft) / 1e6 : r.bulkRockVolumeAcft;
        const brvUnit = isSI() ? '10⁶ m³' : 'acre-ft';
        const hcpvUnit = isSI() ? '10⁶ rm³' : 'MMrb';

        resultsHtml = `
          <div class="kpi-grid">
            <div class="kpi-card oil">
              <div class="kpi-label">OOIP / STOIIP</div>
              <div class="kpi-value">${fmt(ooipDisp, 2)}</div>
              <div class="kpi-unit">${unitLabel.oilVolMM()}</div>
            </div>
            <div class="kpi-card primary">
              <div class="kpi-label">Recoverable Reserves (EUR)</div>
              <div class="kpi-value">${fmt(recDisp, 2)}</div>
              <div class="kpi-unit">${unitLabel.oilVolMM()} (${fmt(v.rfPct, 1)}% RF)</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Hydrocarbon Pore Volume</div>
              <div class="kpi-value">${fmt(hcpvDisp, 2)}</div>
              <div class="kpi-unit">${hcpvUnit}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Oil Saturation (So)</div>
              <div class="kpi-value">${fmt(r.hydrocarbonSaturation * 100, 1)}%</div>
              <div class="kpi-unit">${isSI() ? `${fmt(r.stbPerAcft * (U.BBL_TO_M3 / U.ACRE_FT_TO_M3) * 1000, 1)} sm³/10³ m³` : `${fmt(r.stbPerAcft, 0)} STB/ac-ft`}</div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-header">
              <h2 class="panel-title">Sensitivity Tornado (±${fmt(v.sensitivityPct, 0)}% on Recoverable Oil)</h2>
              <button class="btn btn-sm" id="btn-copy-vol" type="button">Copy summary</button>
            </div>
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

          <div class="formula-strip">
            <div class="formula-eq">STOIIP [STB] = 7758 × A [ac] × h [ft] × φ × (1 − Sw) / Bo [rb/STB] &nbsp;·&nbsp; EUR = STOIIP × RF</div>
            <div class="formula-ref">Ref: Craft, Hawkins &amp; Terry, Applied Petroleum Reservoir Engineering · Dual-unit conversion applied identically in petrocalc/reservoir/volumetrics.py</div>
          </div>
        `;
      } else {
        const res = C.calculateOGIP({
          areaAcres: v.areaAcres,
          netPayFt: v.netPayFt,
          porosity: v.porosityPct / 100,
          sw: v.swPct / 100,
          bgRcfScf: v.gasBgMode === 'bg' ? v.bgRcfScf : null,
          pressurePsia: v.gasBgMode === 'ptz' ? v.pressurePsia : null,
          temperatureF: v.gasBgMode === 'ptz' ? v.temperatureF : null,
          zFactor: v.gasBgMode === 'ptz' ? v.zFactor : null,
          recoveryFactor: v.gasRfPct / 100,
        });
        const ogipDisp = toDisp.gasVolBcf(res.ogipBcf);
        const recDisp = toDisp.gasVolBcf(res.recoverableBcf);
        resultsHtml = `
          <div class="kpi-grid">
            <div class="kpi-card gas">
              <div class="kpi-label">OGIP / GIIP</div>
              <div class="kpi-value">${fmt(ogipDisp, 2)}</div>
              <div class="kpi-unit">${unitLabel.gasVolBcf()}</div>
            </div>
            <div class="kpi-card primary">
              <div class="kpi-label">Recoverable Gas (EUR)</div>
              <div class="kpi-value">${fmt(recDisp, 2)}</div>
              <div class="kpi-unit">${unitLabel.gasVolBcf()} (${fmt(v.gasRfPct, 1)}% RF)</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Gas FVF (Bg)</div>
              <div class="kpi-value">${res.bgRcfScf.toFixed(5)}</div>
              <div class="kpi-unit">${unitLabel.bg()} (${fmt(res.bgRbMscf, 3)} rb/Mscf)</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Expansion Factor (Eg)</div>
              <div class="kpi-value">${fmt(res.expansionFactorScfRcf, 1)}</div>
              <div class="kpi-unit">scf/rcf (sm³/rm³)</div>
            </div>
          </div>
          <div class="panel">
            <div class="panel-header">
              <h2 class="panel-title">Reservoir Volume Summary</h2>
              <button class="btn btn-sm" id="btn-copy-vol" type="button">Copy summary</button>
            </div>
            <div class="panel-body">
              <div class="specs-grid">
                <div class="spec-row"><span class="spec-key">Bulk Rock Volume</span><span class="spec-val">${fmt(isSI() ? U.acreFtToM3(res.bulkRockVolumeAcft) / 1e6 : res.bulkRockVolumeAcft, isSI() ? 2 : 0)} ${isSI() ? '10⁶ m³' : 'acre-ft'}</span></div>
                <div class="spec-row"><span class="spec-key">Hydrocarbon Pore Volume</span><span class="spec-val">${fmt(isSI() ? U.acreFtToM3(res.hydrocarbonPoreVolumeAcft) / 1e6 : res.hydrocarbonPoreVolumeAcft, isSI() ? 2 : 0)} ${isSI() ? '10⁶ m³' : 'acre-ft'}</span></div>
                <div class="spec-row"><span class="spec-key">Gas Saturation (Sg)</span><span class="spec-val">${fmt(res.hydrocarbonSaturation * 100, 1)}%</span></div>
                <div class="spec-row"><span class="spec-key">Unit Recovery Density</span><span class="spec-val">${isSI() ? `${fmt(res.mscfPerAcft * 1000 * (U.SCF_TO_SM3 / U.ACRE_FT_TO_M3), 1)} sm³/m³` : `${fmt(res.mscfPerAcft, 1)} Mscf/ac-ft`}</span></div>
              </div>
              <div style="margin-top:16px;">
                <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-secondary);margin-bottom:5px;">
                  <span>Recoverable Gas vs. Unrecovered Cushion</span>
                  <span class="tabular" style="font-family:var(--font-mono);">${fmt(v.gasRfPct, 1)}% / ${fmt(100 - v.gasRfPct, 1)}%</span>
                </div>
                <div class="drive-bar">
                  <div class="drive-seg" style="width:${Math.min(100, Math.max(0, v.gasRfPct))}%;background:#1b7a54;">${v.gasRfPct >= 14 ? `EUR ${fmt(recDisp, 1)}` : ''}</div>
                  <div class="drive-seg" style="width:${Math.max(0, 100 - v.gasRfPct)}%;background:#b8c4cc;color:#13202a;">${(100 - v.gasRfPct) >= 14 ? `Residual ${fmt(ogipDisp - recDisp, 1)}` : ''}</div>
                </div>
              </div>
            </div>
          </div>
          <div class="formula-strip">
            <div class="formula-eq">OGIP [scf] = 43560 × A [ac] × h [ft] × φ × (1 − Sw) / Bg [rcf/scf] &nbsp;·&nbsp; Bg = (Psc/Tsc) × (Z·T/P)</div>
            <div class="formula-ref">Standard conditions: Psc = 14.696 psia, Tsc = 60 °F (519.67 °R) · Matches petrocalc/reservoir/volumetrics.py</div>
          </div>
        `;
      }
    } catch (err) {
      resultsHtml = `<div class="notice error">${escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Inputs</h2>
            ${presetSelectHtml('volumetrics')}
          </div>
          <div class="panel-body">
            <div class="seg-control">
              <button class="seg-btn ${isOil ? 'active' : ''}" data-vol-fluid="oil" type="button">Oil (STOIIP)</button>
              <button class="seg-btn ${!isOil ? 'active' : ''}" data-vol-fluid="gas" type="button">Gas (OGIP)</button>
            </div>
            <div class="form-grid">
              ${fieldHtml('v-area', 'Productive Area', fmtInput(toDisp.area(v.areaAcres)), unitLabel.area())}
              ${fieldHtml('v-pay', 'Net Pay Thickness', fmtInput(toDisp.len(v.netPayFt)), unitLabel.len())}
              ${fieldHtml('v-phi', 'Porosity (φ)', v.porosityPct, '%')}
              ${fieldHtml('v-sw', 'Water Saturation (Sw)', v.swPct, '%')}
              ${isOil ? `
                ${fieldHtml('v-bo', 'Oil FVF (Bo)', v.bo, unitLabel.bo())}
                ${fieldHtml('v-rf', 'Recovery Factor', v.rfPct, '%')}
                <div class="divider-label">Sensitivity</div>
                <div class="field full">
                  <label for="v-sens">Parameter Swing (±%) <span class="field-unit">${v.sensitivityPct}%</span></label>
                  <input id="v-sens" type="range" min="5" max="35" step="5" value="${v.sensitivityPct}" />
                </div>
              ` : `
                <div class="field full">
                  <div class="seg-control" style="margin:4px 0 0;">
                    <button class="seg-btn ${v.gasBgMode === 'ptz' ? 'active' : ''}" data-bg-mode="ptz" type="button">From P, T, Z</button>
                    <button class="seg-btn ${v.gasBgMode === 'bg' ? 'active' : ''}" data-bg-mode="bg" type="button">Direct Bg</button>
                  </div>
                </div>
                ${v.gasBgMode === 'ptz' ? `
                  ${fieldHtml('v-p', 'Reservoir Pressure', fmtInput(toDisp.press(v.pressurePsia)), unitLabel.press())}
                  ${fieldHtml('v-t', 'Reservoir Temp', fmtInput(toDisp.temp(v.temperatureF)), unitLabel.temp())}
                  ${fieldHtml('v-z', 'Z-Factor', v.zFactor, 'dimless')}
                ` : `
                  ${fieldHtml('v-bg', 'Gas FVF (Bg)', v.bgRcfScf, unitLabel.bg())}
                `}
                ${fieldHtml('v-grf', 'Recovery Factor', v.gasRfPct, '%')}
              `}
            </div>
          </div>
        </div>
        <div class="results-stack">${resultsHtml}</div>
      </div>
    `;

    bindPreset();
    ws.querySelectorAll('[data-vol-fluid]').forEach((b) => b.onclick = () => { v.fluid = b.dataset.volFluid; render(); });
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

    const copyBtn = document.getElementById('btn-copy-vol');
    if (copyBtn) copyBtn.onclick = () => {
      if (isOil) {
        const r = C.calculateOOIP({ areaAcres: v.areaAcres, netPayFt: v.netPayFt, porosity: v.porosityPct / 100, sw: v.swPct / 100, boRbStb: v.bo, recoveryFactor: v.rfPct / 100 });
        copySummary([
          `PetroCalc Volumetric Oil Summary (${isSI() ? 'SI' : 'Oilfield'})`,
          `OOIP / STOIIP: ${fmt(toDisp.oilVolMM(r.ooipMmstb), 3)} ${unitLabel.oilVolMM()}`,
          `Recoverable (RF ${v.rfPct}%): ${fmt(toDisp.oilVolMM(r.recoverableMmstb), 3)} ${unitLabel.oilVolMM()}`,
        ]);
      } else {
        const r = C.calculateOGIP({ areaAcres: v.areaAcres, netPayFt: v.netPayFt, porosity: v.porosityPct / 100, sw: v.swPct / 100, bgRcfScf: v.gasBgMode === 'bg' ? v.bgRcfScf : null, pressurePsia: v.pressurePsia, temperatureF: v.temperatureF, zFactor: v.zFactor, recoveryFactor: v.gasRfPct / 100 });
        copySummary([
          `PetroCalc Volumetric Gas Summary (${isSI() ? 'SI' : 'Oilfield'})`,
          `OGIP: ${fmt(toDisp.gasVolBcf(r.ogipBcf), 3)} ${unitLabel.gasVolBcf()}`,
          `Recoverable (RF ${v.gasRfPct}%): ${fmt(toDisp.gasVolBcf(r.recoverableBcf), 3)} ${unitLabel.gasVolBcf()}`,
          `Bg: ${r.bgRcfScf.toFixed(5)} ${unitLabel.bg()}`,
        ]);
      }
    };
  }

  /* ── Tool 2: Gas Z-Factor & PVT ────────────────────────────────── */
  function renderGasPvt(ws) {
    const g = state.pvt;
    let resultsHtml = '';
    try {
      const r = C.calculateGasProperties({
        pressurePsia: g.pressurePsia,
        temperatureF: g.temperatureF,
        gasGravity: g.gasGravity,
        yCo2: g.yCo2Pct / 100,
        yH2s: g.yH2sPct / 100,
      });
      const sweepMax = Math.max(g.pMaxPsia, g.pressurePsia * 1.15);
      const curve = C.zFactorIsotherm({
        temperatureF: g.temperatureF,
        gasGravity: g.gasGravity,
        yCo2: g.yCo2Pct / 100,
        yH2s: g.yH2sPct / 100,
        pMaxPsia: sweepMax,
        points: 38,
      });
      const pts = curve.map((c) => ({ x: toDisp.press(c.pressurePsia), y: c.zFactor }));
      const zVals = pts.map((p) => p.y);
      const yMin = Math.max(0.2, Math.floor((Math.min(...zVals) - 0.05) * 10) / 10);
      const yMax = Math.ceil((Math.max(...zVals, 1.0) + 0.05) * 10) / 10;

      const chart = renderLineChart({
        series: [{ points: pts, color: '#0b5d6b' }],
        xLabel: `Pressure (${unitLabel.press()})`,
        yLabel: 'Compressibility Factor Z',
        xMin: 0,
        xMax: toDisp.press(sweepMax),
        yMin,
        yMax,
        yFormat: (v) => v.toFixed(2),
        xFormat: (v) => fmt(v, 0),
        marker: { x: toDisp.press(g.pressurePsia), y: r.zFactor, color: '#b2630e', label: `Z = ${r.zFactor.toFixed(4)}` },
      });

      resultsHtml = `
        ${r.warning ? `<div class="notice warn">${escapeHtml(r.warning)}</div>` : ''}
        <div class="kpi-grid">
          <div class="kpi-card primary">
            <div class="kpi-label">DAK Z-Factor</div>
            <div class="kpi-value">${r.zFactor.toFixed(4)}</div>
            <div class="kpi-unit">Papay check: ${r.zPapay.toFixed(4)}</div>
          </div>
          <div class="kpi-card gas">
            <div class="kpi-label">Gas FVF (Bg)</div>
            <div class="kpi-value">${r.bgRcfScf.toFixed(5)}</div>
            <div class="kpi-unit">${unitLabel.bg()}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Gas Density (ρg)</div>
            <div class="kpi-value">${fmt(toDisp.density(r.gasDensityLbFt3), 2)}</div>
            <div class="kpi-unit">${unitLabel.density()}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Compressibility (cg)</div>
            <div class="kpi-value">${toDisp.comp(r.cg1Psi).toExponential(2)}</div>
            <div class="kpi-unit">${unitLabel.comp()}</div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Z-Factor Isotherm at ${fmt(toDisp.temp(g.temperatureF), 1)} ${unitLabel.temp()}</h2>
            <button class="btn btn-sm" id="btn-copy-pvt" type="button">Copy summary</button>
          </div>
          <div class="panel-body">
            <div class="chart-wrap">${chart}</div>
            <div class="specs-grid" style="margin-top:12px;">
              <div class="spec-row"><span class="spec-key">Pseudocritical Ppc'</span><span class="spec-val">${fmt(toDisp.press(r.pPcPsia), 1)} ${unitLabel.press()}</span></div>
              <div class="spec-row"><span class="spec-key">Pseudocritical Tpc'</span><span class="spec-val">${fmt(isSI() ? U.rToK(r.tPcR) : r.tPcR, 1)} ${isSI() ? 'K' : '°R'}</span></div>
              <div class="spec-row"><span class="spec-key">Pseudoreduced Ppr / Tpr</span><span class="spec-val">${r.pPr.toFixed(3)} / ${r.tPr.toFixed(3)}</span></div>
              <div class="spec-row"><span class="spec-key">Expansion Factor (Eg)</span><span class="spec-val">${fmt(r.expansionFactorScfRcf, 1)} scf/rcf</span></div>
            </div>
          </div>
        </div>
        <div class="formula-strip">
          <div class="formula-eq">Sutton (1985) Ppc, Tpc → Wichert-Aziz (1972) sour correction → Dranchuk-Abou-Kassem (1975) EOS (Newton-Raphson)</div>
          <div class="formula-ref">cg = (1/P) − (1/Z)(∂Z/∂P)T computed via central finite difference · Matches petrocalc/reservoir/gas_properties.py</div>
        </div>
      `;
    } catch (err) {
      resultsHtml = `<div class="notice error">${escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Gas Conditions</h2>
            ${presetSelectHtml('pvt')}
          </div>
          <div class="panel-body">
            <div class="form-grid">
              ${fieldHtml('g-p', 'Pressure', fmtInput(toDisp.press(g.pressurePsia)), unitLabel.press())}
              ${fieldHtml('g-t', 'Temperature', fmtInput(toDisp.temp(g.temperatureF)), unitLabel.temp())}
              ${fieldHtml('g-sg', 'Gas Gravity (γg)', g.gasGravity, 'air = 1.0')}
              ${fieldHtml('g-pmax', 'Chart Max P', fmtInput(toDisp.press(g.pMaxPsia)), unitLabel.press())}
              <div class="divider-label">Sour Gas Impurities (Wichert-Aziz)</div>
              ${fieldHtml('g-co2', 'CO₂ Mole Fraction', g.yCo2Pct, '%')}
              ${fieldHtml('g-h2s', 'H₂S Mole Fraction', g.yH2sPct, '%')}
            </div>
          </div>
        </div>
        <div class="results-stack">${resultsHtml}</div>
      </div>
    `;

    bindPreset();
    bindNum('g-p', (x) => { g.pressurePsia = fromDisp.press(x); });
    bindNum('g-t', (x) => { g.temperatureF = fromDisp.temp(x); });
    bindNum('g-sg', (x) => { g.gasGravity = x; });
    bindNum('g-pmax', (x) => { g.pMaxPsia = fromDisp.press(x); });
    bindNum('g-co2', (x) => { g.yCo2Pct = x; });
    bindNum('g-h2s', (x) => { g.yH2sPct = x; });

    const copyBtn = document.getElementById('btn-copy-pvt');
    if (copyBtn) copyBtn.onclick = () => {
      const r = C.calculateGasProperties({ pressurePsia: g.pressurePsia, temperatureF: g.temperatureF, gasGravity: g.gasGravity, yCo2: g.yCo2Pct / 100, yH2s: g.yH2sPct / 100 });
      copySummary([
        `PetroCalc Gas PVT Summary (${fmt(toDisp.press(g.pressurePsia), 1)} ${unitLabel.press()}, ${fmt(toDisp.temp(g.temperatureF), 1)} ${unitLabel.temp()})`,
        `Z (DAK): ${r.zFactor.toFixed(4)} | Z (Papay): ${r.zPapay.toFixed(4)}`,
        `Bg: ${r.bgRcfScf.toFixed(5)} ${unitLabel.bg()} | cg: ${toDisp.comp(r.cg1Psi).toExponential(3)} ${unitLabel.comp()}`,
      ]);
    };
  }

  /* ── Tool 3: Arps Decline Curve ────────────────────────────────── */
  function renderDca(ws) {
    const d = state.dca;
    const isOil = d.fluid === 'oil';
    const rateFn = isOil ? toDisp.oilRate : toDisp.gasRate;
    const rateInvFn = isOil ? fromDisp.oilRate : fromDisp.gasRate;
    const rUnit = isOil ? unitLabel.oilRate() : unitLabel.gasRate();
    const cumDiv = isOil ? 1e6 : 1e6; // MMSTB or Bcf (from STB or Mscf)
    const cumFn = isOil ? (v) => toDisp.oilVolMM(v / 1e6) : (v) => toDisp.gasVolBcf(v / 1e6);
    const cUnit = isOil ? unitLabel.oilVolMM() : unitLabel.gasVolBcf();

    let resultsHtml = '';
    try {
      const r = C.arpsDeclineAnalysis({
        qi: d.qi,
        diAnnual: d.diPct / 100,
        b: d.b,
        qEcon: d.qEcon,
        tMaxYr: d.tMaxYr,
        dMinAnnual: d.dMinPct / 100,
        steps: 48,
      });

      const ratePts = r.points.map((p) => ({ x: p.tYr, y: rateFn(p.rate) }));
      const cumPts = r.points.map((p) => ({ x: p.tYr, y: cumFn(p.cumulative) }));
      const yMaxRate = rateFn(d.qi) * 1.05;
      const yMinRate = d.logScale ? Math.max(rateFn(d.qEcon) * 0.5, yMaxRate * 0.005) : 0;
      const yMaxCum = Math.max(cumFn(r.forecastCumulative) * 1.1, 0.01);

      const chart = renderLineChart({
        series: [
          { points: ratePts, color: isOil ? '#b2630e' : '#1b7a54' },
          { points: [{ x: 0, y: rateFn(d.qEcon) }, { x: d.tMaxYr, y: rateFn(d.qEcon) }], color: '#b42318', width: 1.2, dash: '4 4' },
        ],
        secondary: {
          points: cumPts,
          yMin: 0,
          yMax: yMaxCum,
          color: '#0b5d6b',
          label: `Cumulative (${cUnit})`,
          format: (v) => fmt(v, v < 10 ? 2 : 1),
        },
        xLabel: 'Time (years)',
        yLabel: `Rate (${rUnit})`,
        xMin: 0,
        xMax: d.tMaxYr,
        yMin: yMinRate,
        yMax: yMaxRate,
        logY: d.logScale,
        yFormat: (v) => fmt(v, 0),
        xFormat: (v) => fmt(v, 0),
      });

      resultsHtml = `
        ${r.warning ? `<div class="notice warn">${escapeHtml(r.warning)}</div>` : ''}
        <div class="kpi-grid">
          <div class="kpi-card primary">
            <div class="kpi-label">EUR (at Econ. Limit)</div>
            <div class="kpi-value">${fmt(cumFn(r.eur), 2)}</div>
            <div class="kpi-unit">${cUnit}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Time to Econ. Limit</div>
            <div class="kpi-value">${fmt(r.timeToEconLimitYr, 1)}</div>
            <div class="kpi-unit">years</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Effective Annual Decline</div>
            <div class="kpi-value">${fmt(r.effectiveAnnualDecline * 100, 1)}%</div>
            <div class="kpi-unit">${r.regime}</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">${d.tMaxYr}-Yr Cumulative</div>
            <div class="kpi-value">${fmt(cumFn(r.forecastCumulative), 2)}</div>
            <div class="kpi-unit">${cUnit}${r.switchTimeYr ? ` · switch @ ${fmt(r.switchTimeYr, 1)} yr` : ''}</div>
          </div>
        </div>
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Rate &amp; Cumulative Forecast</h2>
            <div class="btn-row">
              <button class="btn btn-sm" id="btn-dca-log" type="button">${d.logScale ? 'Linear Rate' : 'Log Rate'}</button>
              <button class="btn btn-sm" id="btn-dca-csv" type="button">Export CSV</button>
            </div>
          </div>
          <div class="panel-body">
            <div class="chart-wrap">${chart}</div>
            <div class="chart-legend">
              <span class="legend-item"><span class="legend-swatch" style="background:${isOil ? '#b2630e' : '#1b7a54'};"></span>Production Rate (${rUnit})</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#0b5d6b;border-top:2px dashed #0b5d6b;height:0;"></span>Cumulative (${cUnit})</span>
              <span class="legend-item"><span class="legend-swatch" style="background:#b42318;"></span>Econ. Limit (${fmt(rateFn(d.qEcon), 1)})</span>
            </div>
          </div>
        </div>
        <div class="formula-strip">
          <div class="formula-eq">q(t) = qi / (1 + b·Di·t)^(1/b) &nbsp;·&nbsp; b=0: Exponential &nbsp;·&nbsp; b=1: Harmonic &nbsp;·&nbsp; D(t) ≤ Dmin → Exponential tail</div>
          <div class="formula-ref">365.0 days/year conversion · Matches petrocalc/reservoir/decline_curve.py</div>
        </div>
      `;

      ws._dcaResult = r;
    } catch (err) {
      resultsHtml = `<div class="notice error">${escapeHtml(err.message)}</div>`;
      ws._dcaResult = null;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Decline Parameters</h2>
            ${presetSelectHtml('dca')}
          </div>
          <div class="panel-body">
            <div class="seg-control">
              <button class="seg-btn ${isOil ? 'active' : ''}" data-dca-fluid="oil" type="button">Oil Well</button>
              <button class="seg-btn ${!isOil ? 'active' : ''}" data-dca-fluid="gas" type="button">Gas Well</button>
            </div>
            <div class="form-grid">
              ${fieldHtml('d-qi', 'Initial Rate (qi)', fmtInput(rateFn(d.qi)), rUnit)}
              ${fieldHtml('d-di', 'Initial Decline (Di)', d.diPct, '%/yr nom.')}
              ${fieldHtml('d-b', 'Hyperbolic Exp. (b)', d.b, '0 – 2')}
              ${fieldHtml('d-dmin', 'Terminal Decline (Dmin)', d.dMinPct, '%/yr (0=off)')}
              ${fieldHtml('d-qel', 'Economic Limit (qel)', fmtInput(rateFn(d.qEcon)), rUnit)}
              ${fieldHtml('d-tmax', 'Forecast Horizon', d.tMaxYr, 'years')}
            </div>
          </div>
        </div>
        <div class="results-stack">${resultsHtml}</div>
      </div>
    `;

    bindPreset();
    ws.querySelectorAll('[data-dca-fluid]').forEach((b) => b.onclick = () => {
      const next = b.dataset.dcaFluid;
      if (next !== d.fluid) {
        d.fluid = next;
        if (next === 'gas') { d.qi = 4500; d.qEcon = 150; }
        else { d.qi = 1000; d.qEcon = 25; }
        render();
      }
    });
    bindNum('d-qi', (x) => { d.qi = rateInvFn(x); });
    bindNum('d-di', (x) => { d.diPct = x; });
    bindNum('d-b', (x) => { d.b = x; });
    bindNum('d-dmin', (x) => { d.dMinPct = x; });
    bindNum('d-qel', (x) => { d.qEcon = rateInvFn(x); });
    bindNum('d-tmax', (x) => { d.tMaxYr = x; });

    const logBtn = document.getElementById('btn-dca-log');
    if (logBtn) logBtn.onclick = () => { d.logScale = !d.logScale; render(); };
    const csvBtn = document.getElementById('btn-dca-csv');
    if (csvBtn) csvBtn.onclick = () => {
      if (!ws._dcaResult) return;
      const rows = [
        ['Time_yr', `Rate_${rUnit.replace(/\s+/g, '_')}`, `Cumulative_${cUnit.replace(/\s+/g, '_')}`, 'Nominal_Decline_pct_yr'],
        ...ws._dcaResult.points.map((p) => [p.tYr.toFixed(3), rateFn(p.rate).toFixed(2), cumFn(p.cumulative).toFixed(4), (p.nominalDeclineAnnual * 100).toFixed(2)]),
      ];
      downloadCsv('arps_decline_forecast.csv', rows);
    };
  }

  /* ── Tool 4: Darcy Radial Flow ─────────────────────────────────── */
  function renderDarcy(ws) {
    const f = state.darcy;
    const isOil = f.fluid === 'oil';
    let resultsHtml = '';

    try {
      if (isOil) {
        const r = C.radialOilFlow({
          kMd: f.kMd, hFt: f.hFt, peOrPavgPsia: f.pePsia, pwfPsia: f.pwfPsia,
          muCp: f.muCp, boRbStb: f.bo, reFt: f.reFt, rwFt: f.rwFt, skin: f.skin, regime: f.regime,
        });
        const profPts = r.profile.map((p) => ({ x: toDisp.len(p.radiusFt), y: toDisp.press(p.pressurePsia) }));
        const chart = renderLineChart({
          series: [{ points: profPts, color: '#b2630e' }],
          xLabel: `Radius from Wellbore Center (${unitLabel.len()}, log scale)`,
          yLabel: `Pressure (${unitLabel.press()})`,
          xMin: toDisp.len(f.rwFt),
          xMax: toDisp.len(f.reFt),
          yMin: Math.max(0, Math.floor(toDisp.press(f.pwfPsia) * 0.9)),
          yMax: Math.ceil(toDisp.press(f.pePsia) * 1.03),
          logX: true,
          xFormat: (v) => (v < 1 ? v.toFixed(1) : fmt(v, 0)),
          yFormat: (v) => fmt(v, 0),
        });

        resultsHtml = `
          <div class="kpi-grid">
            <div class="kpi-card oil">
              <div class="kpi-label">Oil Flow Rate (qo)</div>
              <div class="kpi-value">${fmt(toDisp.oilRate(r.rateStbD), 1)}</div>
              <div class="kpi-unit">${unitLabel.oilRate()} (ideal: ${fmt(toDisp.oilRate(r.idealRateStbD), 1)})</div>
            </div>
            <div class="kpi-card primary">
              <div class="kpi-label">Productivity Index (J)</div>
              <div class="kpi-value">${fmt(toDisp.pi(r.productivityIndex), 3)}</div>
              <div class="kpi-unit">${unitLabel.pi()}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Flow Efficiency</div>
              <div class="kpi-value">${fmt(r.flowEfficiency * 100, 1)}%</div>
              <div class="kpi-unit">ΔPs = ${fmt(toDisp.press(r.skinDpPsi), 1)} ${unitLabel.dp()}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Effective Wellbore (rwa)</div>
              <div class="kpi-value">${fmt(toDisp.len(r.effectiveRwFt), 3)}</div>
              <div class="kpi-unit">${unitLabel.len()} (s = ${fmt(f.skin, 1)})</div>
            </div>
          </div>
          <div class="panel">
            <div class="panel-header">
              <h2 class="panel-title">Radial Pressure Drawdown Profile</h2>
              <button class="btn btn-sm" id="btn-copy-darcy" type="button">Copy summary</button>
            </div>
            <div class="panel-body">
              <div class="chart-wrap">${chart}</div>
              <div class="specs-grid" style="margin-top:12px;">
                <div class="spec-row"><span class="spec-key">Total Drawdown (ΔP)</span><span class="spec-val">${fmt(toDisp.press(r.drawdownPsi), 1)} ${unitLabel.dp()}</span></div>
                <div class="spec-row"><span class="spec-key">Skin Pressure Drop (ΔPs)</span><span class="spec-val">${fmt(toDisp.press(r.skinDpPsi), 1)} ${unitLabel.dp()}</span></div>
                <div class="spec-row"><span class="spec-key">Flow Regime</span><span class="spec-val">${f.regime === 'steady_state' ? 'Steady-State' : 'Pseudo-Steady-State'}</span></div>
                <div class="spec-row"><span class="spec-key">Wellbore Status</span><span class="spec-val">${f.skin > 0 ? 'Damaged (+s)' : f.skin < 0 ? 'Stimulated (−s)' : 'Ideal (s=0)'}</span></div>
              </div>
            </div>
          </div>
          <div class="formula-strip">
            <div class="formula-eq">q = 0.00708 · k · h · ΔP / [μ · Bo · (ln(re/rw) ${f.regime === 'pseudo_steady_state' ? '− 0.75 ' : ''}+ s)] &nbsp;·&nbsp; rwa = rw · e^(−s)</div>
            <div class="formula-ref">Matches petrocalc/reservoir/darcy_flow.py</div>
          </div>
        `;
      } else {
        const r = C.radialGasFlow({
          kMd: f.kMd, hFt: f.hFt, peOrPavgPsia: f.pePsia, pwfPsia: f.pwfPsia,
          muGCp: f.muGCp, zAvg: f.zAvg, temperatureF: f.temperatureF, reFt: f.reFt, rwFt: f.rwFt, skin: f.skin, regime: f.regime,
        });
        const profPts = r.profile.map((p) => ({ x: toDisp.len(p.radiusFt), y: toDisp.press(p.pressurePsia) }));
        const chart = renderLineChart({
          series: [{ points: profPts, color: '#1b7a54' }],
          xLabel: `Radius from Wellbore Center (${unitLabel.len()}, log scale)`,
          yLabel: `Pressure (${unitLabel.press()})`,
          xMin: toDisp.len(f.rwFt),
          xMax: toDisp.len(f.reFt),
          yMin: Math.max(0, Math.floor(toDisp.press(f.pwfPsia) * 0.9)),
          yMax: Math.ceil(toDisp.press(f.pePsia) * 1.03),
          logX: true,
          xFormat: (v) => (v < 1 ? v.toFixed(1) : fmt(v, 0)),
          yFormat: (v) => fmt(v, 0),
        });

        resultsHtml = `
          <div class="kpi-grid">
            <div class="kpi-card gas">
              <div class="kpi-label">Gas Flow Rate (qg)</div>
              <div class="kpi-value">${fmt(toDisp.gasRate(r.rateMscfD), 1)}</div>
              <div class="kpi-unit">${unitLabel.gasRate()}</div>
            </div>
            <div class="kpi-card primary">
              <div class="kpi-label">Ideal Rate (s = 0)</div>
              <div class="kpi-value">${fmt(toDisp.gasRate(r.idealRateMscfD), 1)}</div>
              <div class="kpi-unit">${unitLabel.gasRate()}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Flow Efficiency</div>
              <div class="kpi-value">${fmt(r.flowEfficiency * 100, 1)}%</div>
              <div class="kpi-unit">ΔP = ${fmt(toDisp.press(r.drawdownPsi), 1)} ${unitLabel.dp()}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Effective Wellbore (rwa)</div>
              <div class="kpi-value">${fmt(toDisp.len(r.effectiveRwFt), 3)}</div>
              <div class="kpi-unit">${unitLabel.len()} (s = ${fmt(f.skin, 1)})</div>
            </div>
          </div>
          <div class="panel">
            <div class="panel-header">
              <h2 class="panel-title">Gas Radial Pressure Profile (P² Approximation)</h2>
              <button class="btn btn-sm" id="btn-copy-darcy" type="button">Copy summary</button>
            </div>
            <div class="panel-body">
              <div class="chart-wrap">${chart}</div>
            </div>
          </div>
          <div class="formula-strip">
            <div class="formula-eq">qg [Mscf/d] = k · h · (P² − Pwf²) / [1422 · μg · Z · TR · (ln(re/rw) ${f.regime === 'pseudo_steady_state' ? '− 0.75 ' : ''}+ s)]</div>
            <div class="formula-ref">Pressure-squared approximation · Matches petrocalc/reservoir/darcy_flow.py</div>
          </div>
        `;
      }
    } catch (err) {
      resultsHtml = `<div class="notice error">${escapeHtml(err.message)}</div>`;
    }

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Well &amp; Reservoir Inputs</h2>
            ${presetSelectHtml('darcy')}
          </div>
          <div class="panel-body">
            <div class="seg-control">
              <button class="seg-btn ${isOil ? 'active' : ''}" data-d-fluid="oil" type="button">Oil</button>
              <button class="seg-btn ${!isOil ? 'active' : ''}" data-d-fluid="gas" type="button">Dry Gas</button>
            </div>
            <div class="seg-control">
              <button class="seg-btn ${f.regime === 'pseudo_steady_state' ? 'active' : ''}" data-d-reg="pseudo_steady_state" type="button">Pseudo-Steady (P̄)</button>
              <button class="seg-btn ${f.regime === 'steady_state' ? 'active' : ''}" data-d-reg="steady_state" type="button">Steady-State (Pe)</button>
            </div>
            <div class="form-grid">
              ${fieldHtml('f-k', 'Permeability (k)', f.kMd, 'mD')}
              ${fieldHtml('f-h', 'Net Pay (h)', fmtInput(toDisp.len(f.hFt)), unitLabel.len())}
              ${fieldHtml('f-pe', f.regime === 'steady_state' ? 'Boundary Pe' : 'Avg Pressure P̄', fmtInput(toDisp.press(f.pePsia)), unitLabel.press())}
              ${fieldHtml('f-pwf', 'Flowing Pwf', fmtInput(toDisp.press(f.pwfPsia)), unitLabel.press())}
              ${isOil ? `
                ${fieldHtml('f-mu', 'Oil Viscosity (μ)', f.muCp, unitLabel.mu())}
                ${fieldHtml('f-bo', 'Oil FVF (Bo)', f.bo, unitLabel.bo())}
              ` : `
                ${fieldHtml('f-mug', 'Gas Viscosity (μg)', f.muGCp, unitLabel.mu())}
                ${fieldHtml('f-z', 'Avg Z-Factor', f.zAvg, 'dimless')}
                ${fieldHtml('f-t', 'Reservoir Temp', fmtInput(toDisp.temp(f.temperatureF)), unitLabel.temp())}
              `}
              <div class="divider-label">Geometry &amp; Skin</div>
              ${fieldHtml('f-re', 'Drainage Radius (re)', fmtInput(toDisp.len(f.reFt)), unitLabel.len())}
              ${fieldHtml('f-rw', 'Wellbore Radius (rw)', fmtInput(toDisp.len(f.rwFt)), unitLabel.len())}
              <div class="field full">
                <label for="f-skin">Skin Factor (s) <span class="field-unit">${fmt(f.skin, 1)}</span></label>
                <input id="f-skin" type="number" step="0.5" value="${f.skin}" />
              </div>
            </div>
          </div>
        </div>
        <div class="results-stack">${resultsHtml}</div>
      </div>
    `;

    bindPreset();
    ws.querySelectorAll('[data-d-fluid]').forEach((b) => b.onclick = () => { f.fluid = b.dataset.dFluid; render(); });
    ws.querySelectorAll('[data-d-reg]').forEach((b) => b.onclick = () => { f.regime = b.dataset.dReg; render(); });
    bindNum('f-k', (x) => { f.kMd = x; });
    bindNum('f-h', (x) => { f.hFt = fromDisp.len(x); });
    bindNum('f-pe', (x) => { f.pePsia = fromDisp.press(x); });
    bindNum('f-pwf', (x) => { f.pwfPsia = fromDisp.press(x); });
    bindNum('f-mu', (x) => { f.muCp = x; });
    bindNum('f-bo', (x) => { f.bo = x; });
    bindNum('f-mug', (x) => { f.muGCp = x; });
    bindNum('f-z', (x) => { f.zAvg = x; });
    bindNum('f-t', (x) => { f.temperatureF = fromDisp.temp(x); });
    bindNum('f-re', (x) => { f.reFt = fromDisp.len(x); });
    bindNum('f-rw', (x) => { f.rwFt = fromDisp.len(x); });
    bindNum('f-skin', (x) => { f.skin = x; });

    const copyBtn = document.getElementById('btn-copy-darcy');
    if (copyBtn) copyBtn.onclick = () => {
      if (isOil) {
        const r = C.radialOilFlow({ kMd: f.kMd, hFt: f.hFt, peOrPavgPsia: f.pePsia, pwfPsia: f.pwfPsia, muCp: f.muCp, boRbStb: f.bo, reFt: f.reFt, rwFt: f.rwFt, skin: f.skin, regime: f.regime });
        copySummary([`PetroCalc Darcy Oil Flow`, `qo: ${fmt(toDisp.oilRate(r.rateStbD), 2)} ${unitLabel.oilRate()}`, `PI: ${fmt(toDisp.pi(r.productivityIndex), 4)} ${unitLabel.pi()} | FE: ${fmt(r.flowEfficiency * 100, 1)}%`]);
      } else {
        const r = C.radialGasFlow({ kMd: f.kMd, hFt: f.hFt, peOrPavgPsia: f.pePsia, pwfPsia: f.pwfPsia, muGCp: f.muGCp, zAvg: f.zAvg, temperatureF: f.temperatureF, reFt: f.reFt, rwFt: f.rwFt, skin: f.skin, regime: f.regime });
        copySummary([`PetroCalc Darcy Gas Flow`, `qg: ${fmt(toDisp.gasRate(r.rateMscfD), 2)} ${unitLabel.gasRate()}`, `FE: ${fmt(r.flowEfficiency * 100, 1)}% | rwa: ${fmt(toDisp.len(r.effectiveRwFt), 3)} ${unitLabel.len()}`]);
      }
    };
  }

  /* ── Tool 5: Material Balance ──────────────────────────────────── */
  function renderMbe(ws) {
    const m = state.mbe;
    const isGas = m.mode === 'gas';
    let resultsHtml = '';

    try {
      if (isGas) {
        const r = C.gasPzMaterialBalance(m.history, m.pAbPsia, m.zAb);
        const linePts = [
          { x: 0, y: toDisp.press(r.fittedInitialPzPsia) },
          { x: toDisp.gasVolBcf(r.ogipBcf), y: 0 },
        ];
        const scatterPts = r.points.map((p) => ({
          x: toDisp.gasVolBcf(p.gpBcf),
          y: toDisp.press(p.pzPsia),
          color: '#1b7a54',
        }));

        const chart = renderLineChart({
          series: [{ points: linePts, color: '#0b5d6b', dash: '5 3' }],
          scatter: scatterPts,
          xLabel: `Cumulative Gas Produced Gp (${unitLabel.gasVolBcf()})`,
          yLabel: `P / Z (${unitLabel.press()})`,
          xMin: 0,
          xMax: toDisp.gasVolBcf(r.ogipBcf) * 1.05,
          yMin: 0,
          yMax: toDisp.press(r.fittedInitialPzPsia) * 1.08,
          xFormat: (v) => fmt(v, 0),
          yFormat: (v) => fmt(v, 0),
          marker: { x: toDisp.gasVolBcf(r.ogipBcf), y: 0, color: '#b2630e', label: `OGIP = ${fmt(toDisp.gasVolBcf(r.ogipBcf), 1)}` },
        });

        resultsHtml = `
          <div class="kpi-grid">
            <div class="kpi-card gas">
              <div class="kpi-label">Estimated OGIP (G)</div>
              <div class="kpi-value">${fmt(toDisp.gasVolBcf(r.ogipBcf), 1)}</div>
              <div class="kpi-unit">${unitLabel.gasVolBcf()}</div>
            </div>
            <div class="kpi-card primary">
              <div class="kpi-label">Fit Quality (R²)</div>
              <div class="kpi-value">${r.rSquared.toFixed(4)}</div>
              <div class="kpi-unit">(P/Z)i = ${fmt(toDisp.press(r.fittedInitialPzPsia), 0)} ${unitLabel.press()}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">RF at Abandonment</div>
              <div class="kpi-value">${r.abandonmentRf !== null ? fmt(r.abandonmentRf * 100, 1) + '%' : '—'}</div>
              <div class="kpi-unit">Pab = ${fmt(toDisp.press(m.pAbPsia), 0)} ${unitLabel.press()}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Remaining Gas</div>
              <div class="kpi-value">${r.remainingGasBcf !== null ? fmt(toDisp.gasVolBcf(r.remainingGasBcf), 1) : '—'}</div>
              <div class="kpi-unit">${unitLabel.gasVolBcf()}</div>
            </div>
          </div>
          <div class="notice ${r.rSquared >= 0.95 ? 'info' : 'warn'}">${escapeHtml(r.diagnostic)}</div>
          <div class="panel">
            <div class="panel-header">
              <h2 class="panel-title">P/Z vs. Cumulative Gas Produced (Gp)</h2>
              <button class="btn btn-sm" id="btn-mbe-csv" type="button">Export CSV</button>
            </div>
            <div class="panel-body">
              <div class="chart-wrap">${chart}</div>
              <div class="chart-legend">
                <span class="legend-item"><span class="legend-dot" style="background:#1b7a54;"></span>Observed History</span>
                <span class="legend-item"><span class="legend-swatch" style="background:#0b5d6b;"></span>OLS Volumetric Line</span>
              </div>
            </div>
          </div>
          <div class="formula-strip">
            <div class="formula-eq">P/Z = (Pi/Zi) · (1 − Gp / G) &nbsp;·&nbsp; OGIP = −intercept / slope (Ordinary Least Squares)</div>
            <div class="formula-ref">Matches petrocalc/reservoir/material_balance.py</div>
          </div>
        `;
        ws._mbeGasResult = r;
      } else {
        const o = m.oil;
        const r = C.oilHavlenaOdeh({
          piPsia: o.piPsia, pPsia: o.pPsia, npMmstb: o.npMmstb, rpScfStb: o.rpScfStb, wpMmstb: o.wpMmstb,
          boiRbStb: o.boi, boRbStb: o.bo, rsiScfStb: o.rsi, rsScfStb: o.rs,
          bgiRcfScf: o.bgi, bgRcfScf: o.bg, bwRbStb: o.bw, mGasCap: o.mGasCap,
          swi: o.swiPct / 100, cw1Psi: o.cw1Psi, cf1Psi: o.cf1Psi, waterInfluxMmrb: o.weMmrb,
          knownOoipMmstb: o.knownOoip > 0 ? o.knownOoip : null,
        });

        const pct = (v) => Math.max(0, v * 100);
        resultsHtml = `
          <div class="kpi-grid">
            <div class="kpi-card oil">
              <div class="kpi-label">${o.knownOoip > 0 ? 'Known OOIP (N)' : 'Estimated OOIP (N)'}</div>
              <div class="kpi-value">${fmt(toDisp.oilVolMM(r.estimatedOoipMmstb), 2)}</div>
              <div class="kpi-unit">${unitLabel.oilVolMM()}</div>
            </div>
            <div class="kpi-card primary">
              <div class="kpi-label">Total Voidage (F)</div>
              <div class="kpi-value">${fmt(toDisp.rb(r.totalVoidageRb / 1e6), 2)}</div>
              <div class="kpi-unit">MM${unitLabel.rb()}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Total Expansion (Et)</div>
              <div class="kpi-value">${r.etRbStb.toFixed(4)}</div>
              <div class="kpi-unit">${unitLabel.bo()}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Water Influx (We)</div>
              <div class="kpi-value">${fmt(toDisp.rb(r.waterInfluxWeRb / 1e6), 2)}</div>
              <div class="kpi-unit">MM${unitLabel.rb()}</div>
            </div>
          </div>
          <div class="panel">
            <div class="panel-header"><h2 class="panel-title">Drive Mechanism Indices (Sum = 100%)</h2></div>
            <div class="panel-body">
              <div class="drive-bar">
                <div class="drive-seg" style="width:${pct(r.ddi)}%;background:#b2630e;" title="Depletion Drive Index: ${fmt(pct(r.ddi), 1)}%">${pct(r.ddi) >= 12 ? `DDI ${fmt(pct(r.ddi), 1)}%` : ''}</div>
                <div class="drive-seg" style="width:${pct(r.sdi)}%;background:#1b7a54;" title="Segregation (Gas Cap) Drive Index: ${fmt(pct(r.sdi), 1)}%">${pct(r.sdi) >= 12 ? `SDI ${fmt(pct(r.sdi), 1)}%` : ''}</div>
                <div class="drive-seg" style="width:${pct(r.cdi)}%;background:#6b7280;" title="Compaction/Water Expansion Index: ${fmt(pct(r.cdi), 1)}%">${pct(r.cdi) >= 12 ? `CDI ${fmt(pct(r.cdi), 1)}%` : ''}</div>
                <div class="drive-seg" style="width:${pct(r.wdi)}%;background:#2563a6;" title="Water Drive Index: ${fmt(pct(r.wdi), 1)}%">${pct(r.wdi) >= 12 ? `WDI ${fmt(pct(r.wdi), 1)}%` : ''}</div>
              </div>
              <div class="chart-legend" style="margin-top:12px;">
                <span class="legend-item"><span class="legend-dot" style="background:#b2630e;"></span>DDI (Depletion): ${fmt(r.ddi * 100, 1)}%</span>
                <span class="legend-item"><span class="legend-dot" style="background:#1b7a54;"></span>SDI (Gas Cap): ${fmt(r.sdi * 100, 1)}%</span>
                <span class="legend-item"><span class="legend-dot" style="background:#6b7280;"></span>CDI (Compaction): ${fmt(r.cdi * 100, 1)}%</span>
                <span class="legend-item"><span class="legend-dot" style="background:#2563a6;"></span>WDI (Aquifer): ${fmt(r.wdi * 100, 1)}%</span>
              </div>
              <div class="specs-grid" style="margin-top:14px;">
                <div class="spec-row"><span class="spec-key">Oil + Soln. Gas Expansion (Eo)</span><span class="spec-val">${r.eoRbStb.toFixed(5)} ${unitLabel.bo()}</span></div>
                <div class="spec-row"><span class="spec-key">Gas Cap Expansion (Eg)</span><span class="spec-val">${r.egRbStb.toFixed(5)} ${unitLabel.bo()}</span></div>
                <div class="spec-row"><span class="spec-key">Water/Rock Expansion (Efw)</span><span class="spec-val">${r.efwRbStb.toFixed(5)} ${unitLabel.bo()}</span></div>
                <div class="spec-row"><span class="spec-key">Pressure Drop (Pi − P)</span><span class="spec-val">${fmt(toDisp.press(o.piPsia - o.pPsia), 1)} ${unitLabel.dp()}</span></div>
              </div>
            </div>
          </div>
          <div class="formula-strip">
            <div class="formula-eq">F = N · (Eo + m·Eg + Efw) + We &nbsp;·&nbsp; DDI + SDI + CDI + WDI = 1.0</div>
            <div class="formula-ref">Havlena-Odeh (1963) formulation · Matches petrocalc/reservoir/material_balance.py</div>
          </div>
        `;
      }
    } catch (err) {
      resultsHtml = `<div class="notice error">${escapeHtml(err.message)}</div>`;
    }

    const inputBody = isGas ? `
      <div class="btn-row" style="margin-bottom:10px;justify-content:space-between;">
        <span style="font-size:12px;color:var(--text-secondary);">History Table (edit inline)</span>
        <div class="btn-row">
          <button class="btn btn-sm" id="btn-auto-z" type="button" title="Compute Z from gas gravity and reservoir temperature">Auto-Z</button>
          <button class="btn btn-sm btn-primary" id="btn-add-row" type="button">+ Row</button>
        </div>
      </div>
      <div class="data-table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Gp (${unitLabel.gasVolBcf()})</th>
              <th>P (${unitLabel.press()})</th>
              <th>Z</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            ${m.history.map((row, idx) => `
              <tr>
                <td><input type="number" step="any" data-row="${idx}" data-col="gp" value="${fmtInput(toDisp.gasVolBcf(row.gpBcf))}" /></td>
                <td><input type="number" step="any" data-row="${idx}" data-col="p" value="${fmtInput(toDisp.press(row.pressurePsia))}" /></td>
                <td><input type="number" step="0.001" data-row="${idx}" data-col="z" value="${row.zFactor}" /></td>
                <td>${m.history.length > 2 ? `<button class="row-del" data-del="${idx}" type="button" title="Remove row">×</button>` : ''}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div class="form-grid" style="margin-top:12px;">
        <div class="divider-label">Auto-Z &amp; Abandonment</div>
        ${fieldHtml('m-sg', 'Auto-Z Gravity (γg)', m.autoZGravity, 'air=1')}
        ${fieldHtml('m-t', 'Auto-Z Temp', fmtInput(toDisp.temp(m.autoZTempF)), unitLabel.temp())}
        ${fieldHtml('m-pab', 'Abandonment P', fmtInput(toDisp.press(m.pAbPsia)), unitLabel.press())}
        ${fieldHtml('m-zab', 'Abandonment Z', m.zAb, 'dimless')}
      </div>
    ` : `
      <div class="form-grid">
        ${fieldHtml('o-pi', 'Initial Pressure (Pi)', fmtInput(toDisp.press(m.oil.piPsia)), unitLabel.press())}
        ${fieldHtml('o-p', 'Current Pressure (P)', fmtInput(toDisp.press(m.oil.pPsia)), unitLabel.press())}
        ${fieldHtml('o-np', 'Cum. Oil (Np)', fmtInput(toDisp.oilVolMM(m.oil.npMmstb)), unitLabel.oilVolMM())}
        ${fieldHtml('o-rp', 'Cum. GOR (Rp)', fmtInput(toDisp.gor(m.oil.rpScfStb)), unitLabel.gor())}
        ${fieldHtml('o-wp', 'Cum. Water (Wp)', fmtInput(toDisp.oilVolMM(m.oil.wpMmstb)), unitLabel.oilVolMM())}
        ${fieldHtml('o-m', 'Gas Cap Ratio (m)', m.oil.mGasCap, 'dimless')}
        <div class="divider-label">PVT Properties</div>
        ${fieldHtml('o-boi', 'Boi', m.oil.boi, unitLabel.bo())}
        ${fieldHtml('o-bo', 'Bo', m.oil.bo, unitLabel.bo())}
        ${fieldHtml('o-rsi', 'Rsi', fmtInput(toDisp.gor(m.oil.rsi)), unitLabel.gor())}
        ${fieldHtml('o-rs', 'Rs', fmtInput(toDisp.gor(m.oil.rs)), unitLabel.gor())}
        ${fieldHtml('o-bgi', 'Bgi', m.oil.bgi, unitLabel.bg())}
        ${fieldHtml('o-bg', 'Bg', m.oil.bg, unitLabel.bg())}
        <div class="divider-label">Aquifer &amp; Rock</div>
        ${fieldHtml('o-we', 'Water Influx (We)', fmtInput(toDisp.rb(m.oil.weMmrb)), `MM${unitLabel.rb()}`)}
        ${fieldHtml('o-swi', 'Connate Water (Swi)', m.oil.swiPct, '%')}
        ${fieldHtml('o-n', 'Known OOIP (0=solve)', fmtInput(toDisp.oilVolMM(m.oil.knownOoip)), unitLabel.oilVolMM())}
      </div>
    `;

    ws.innerHTML = `
      <div class="workbench">
        <div class="panel">
          <div class="panel-header">
            <h2 class="panel-title">Material Balance Data</h2>
            ${presetSelectHtml('mbe')}
          </div>
          <div class="panel-body">
            <div class="seg-control">
              <button class="seg-btn ${isGas ? 'active' : ''}" data-mbe-mode="gas" type="button">Gas P/Z</button>
              <button class="seg-btn ${!isGas ? 'active' : ''}" data-mbe-mode="oil" type="button">Oil Havlena-Odeh</button>
            </div>
            ${inputBody}
          </div>
        </div>
        <div class="results-stack">${resultsHtml}</div>
      </div>
    `;

    bindPreset();
    ws.querySelectorAll('[data-mbe-mode]').forEach((b) => b.onclick = () => { m.mode = b.dataset.mbeMode; render(); });

    if (isGas) {
      ws.querySelectorAll('[data-row]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const i = Number(inp.dataset.row);
          const col = inp.dataset.col;
          const val = Number(inp.value);
          if (!Number.isFinite(val)) return;
          if (col === 'gp') m.history[i].gpBcf = fromDisp.gasVolBcf(val);
          else if (col === 'p') m.history[i].pressurePsia = fromDisp.press(val);
          else if (col === 'z') m.history[i].zFactor = val;
          render();
        });
      });
      ws.querySelectorAll('[data-del]').forEach((btn) => btn.onclick = () => {
        m.history.splice(Number(btn.dataset.del), 1);
        render();
      });
      const addBtn = document.getElementById('btn-add-row');
      if (addBtn) addBtn.onclick = () => {
        const last = m.history[m.history.length - 1];
        m.history.push({ gpBcf: last.gpBcf + 40, pressurePsia: Math.max(200, last.pressurePsia - 400), zFactor: last.zFactor });
        render();
      };
      const autoZBtn = document.getElementById('btn-auto-z');
      if (autoZBtn) autoZBtn.onclick = () => {
        try {
          m.history.forEach((row) => {
            row.zFactor = Number(C.calculateGasProperties({ pressurePsia: row.pressurePsia, temperatureF: m.autoZTempF, gasGravity: m.autoZGravity }).zFactor.toFixed(4));
          });
          m.zAb = Number(C.calculateGasProperties({ pressurePsia: m.pAbPsia, temperatureF: m.autoZTempF, gasGravity: m.autoZGravity }).zFactor.toFixed(4));
          showToast('Updated Z-factors using DAK correlation');
          render();
        } catch (err) {
          showToast(err.message);
        }
      };
      bindNum('m-sg', (x) => { m.autoZGravity = x; });
      bindNum('m-t', (x) => { m.autoZTempF = fromDisp.temp(x); });
      bindNum('m-pab', (x) => { m.pAbPsia = fromDisp.press(x); });
      bindNum('m-zab', (x) => { m.zAb = x; });
      const csvBtn = document.getElementById('btn-mbe-csv');
      if (csvBtn) csvBtn.onclick = () => {
        if (!ws._mbeGasResult) return;
        const rows = [
          [`Gp_${unitLabel.gasVolBcf()}`, `P_${unitLabel.press()}`, 'Z', `PZ_obs_${unitLabel.press()}`, `PZ_fit_${unitLabel.press()}`],
          ...ws._mbeGasResult.points.map((p) => [toDisp.gasVolBcf(p.gpBcf).toFixed(3), toDisp.press(p.pressurePsia).toFixed(2), p.zFactor.toFixed(4), toDisp.press(p.pzPsia).toFixed(2), toDisp.press(p.fittedPzPsia).toFixed(2)]),
        ];
        downloadCsv('gas_pz_material_balance.csv', rows);
      };
    } else {
      bindNum('o-pi', (x) => { m.oil.piPsia = fromDisp.press(x); });
      bindNum('o-p', (x) => { m.oil.pPsia = fromDisp.press(x); });
      bindNum('o-np', (x) => { m.oil.npMmstb = fromDisp.oilVolMM(x); });
      bindNum('o-rp', (x) => { m.oil.rpScfStb = fromDisp.gor(x); });
      bindNum('o-wp', (x) => { m.oil.wpMmstb = fromDisp.oilVolMM(x); });
      bindNum('o-m', (x) => { m.oil.mGasCap = x; });
      bindNum('o-boi', (x) => { m.oil.boi = x; });
      bindNum('o-bo', (x) => { m.oil.bo = x; });
      bindNum('o-rsi', (x) => { m.oil.rsi = fromDisp.gor(x); });
      bindNum('o-rs', (x) => { m.oil.rs = fromDisp.gor(x); });
      bindNum('o-bgi', (x) => { m.oil.bgi = x; });
      bindNum('o-bg', (x) => { m.oil.bg = x; });
      bindNum('o-we', (x) => { m.oil.weMmrb = fromDisp.rb(x); });
      bindNum('o-swi', (x) => { m.oil.swiPct = x; });
      bindNum('o-n', (x) => { m.oil.knownOoip = fromDisp.oilVolMM(Math.max(0, x)); });
    }
  }

  /* ── Event Helpers ─────────────────────────────────────────────── */
  function bindNum(id, setter) {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('change', () => {
      const val = Number(el.value);
      if (Number.isFinite(val)) {
        setter(val);
        render();
      }
    });
  }

  function bindPreset() {
    const sel = document.getElementById('preset-select');
    if (!sel) return;
    sel.addEventListener('change', () => {
      if (sel.value === '') return;
      const preset = PRESETS[state.tool][Number(sel.value)];
      if (preset) {
        preset.apply();
        showToast(`Loaded: ${preset.label}`);
        render();
      }
    });
  }

  function render() {
    document.querySelectorAll('.tool-tab').forEach((tab) => {
      const active = tab.dataset.tool === state.tool;
      tab.classList.toggle('active', active);
      tab.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.unit-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.unit === state.unit);
    });

    const ws = document.getElementById('workspace');
    if (state.tool === 'volumetrics') renderVolumetrics(ws);
    else if (state.tool === 'gas-pvt') renderGasPvt(ws);
    else if (state.tool === 'dca') renderDca(ws);
    else if (state.tool === 'darcy') renderDarcy(ws);
    else if (state.tool === 'mbe') renderMbe(ws);
  }

  // Global tab & unit toggle listeners
  document.querySelectorAll('.tool-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      state.tool = tab.dataset.tool;
      history.replaceState(null, '', `#${state.tool}`);
      render();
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

  // Restore hash route on load
  const initialHash = location.hash.replace('#', '');
  if (['volumetrics', 'gas-pvt', 'dca', 'darcy', 'mbe'].includes(initialHash)) {
    state.tool = initialHash;
  }

  render();
})();
