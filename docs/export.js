/* Universal Chart Export Module — PNG, JPEG (2x Retina), and Excel (.xlsx) */
(function (root, factory) {
  const mod = factory();
  if (typeof module === 'object' && module.exports) module.exports = mod;
  if (root) root.PetroExport = mod;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  /* ── Helpers ──────────────────────────────────────────────────── */
  function slugify(s, fallback = 'chart') {
    const clean = String(s || '')
      .toLowerCase()
      .replace(/[—–]+/g, '-')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 56);
    return clean || fallback;
  }

  function sanitizeSheetName(name, used) {
    let base = String(name || 'Sheet')
      .replace(/[:\\/?*[\]]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || 'Sheet';
    base = base.slice(0, 31);
    let candidate = base;
    let i = 2;
    while (used.has(candidate.toLowerCase())) {
      const suffix = ` (${i++})`;
      candidate = base.slice(0, 31 - suffix.length) + suffix;
    }
    used.add(candidate.toLowerCase());
    return candidate;
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function escapeXml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function colLetters(idxZeroBased) {
    let n = idxZeroBased + 1;
    let out = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      out = String.fromCharCode(65 + rem) + out;
      n = Math.floor((n - 1) / 26);
    }
    return out;
  }

  /* ── Pure-JS Minimal OOXML (.xlsx) Writer (Zero-CDN Fallback) ── */
  const CRC_TABLE = (() => {
    const tbl = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      tbl[n] = c >>> 0;
    }
    return tbl;
  })();

  function crc32(bytes) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function utf8Bytes(str) {
    return new TextEncoder().encode(str);
  }

  function buildZipStore(files) {
    // files: Array<{ name: string, data: Uint8Array }>
    const locals = [];
    const centrals = [];
    let offset = 0;

    for (const file of files) {
      const nameB = utf8Bytes(file.name);
      const dataB = file.data;
      const crc = crc32(dataB);
      const size = dataB.length;

      // Local file header (30 bytes + name)
      const lh = new Uint8Array(30 + nameB.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034B50, true);
      lv.setUint16(4, 20, true); // version needed
      lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
      lv.setUint16(8, 0, true); // method: STORE
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0x5421, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameB.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameB, 30);
      locals.push(lh, dataB);

      // Central directory header (46 bytes + name)
      const ch = new Uint8Array(46 + nameB.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014B50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0x5421, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameB.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameB, 46);
      centrals.push(ch);

      offset += lh.length + dataB.length;
    }

    const cdSize = centrals.reduce((acc, b) => acc + b.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054B50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const totalLen = offset + cdSize + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const part of locals) { out.set(part, pos); pos += part.length; }
    for (const part of centrals) { out.set(part, pos); pos += part.length; }
    out.set(eocd, pos);
    return out;
  }

  function buildWorksheetXml(rows) {
    const colWidths = [];
    const body = rows.map((row, rIdx) => {
      const cells = (row || []).map((val, cIdx) => {
        if (val === null || val === undefined || val === '') return '';
        const textLen = typeof val === 'number' ? String(Number(val.toPrecision(8))).length : String(val).length;
        colWidths[cIdx] = Math.min(44, Math.max(colWidths[cIdx] || 10, textLen + 3));
        const ref = `${colLetters(cIdx)}${rIdx + 1}`;
        if (typeof val === 'number' && Number.isFinite(val)) {
          return `<c r="${ref}" t="n"><v>${val}</v></c>`;
        }
        return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(val)}</t></is></c>`;
      }).filter(Boolean).join('');
      return `<row r="${rIdx + 1}">${cells}</row>`;
    }).join('');

    const colsXml = colWidths.length
      ? `<cols>${colWidths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${(w || 12).toFixed(1)}" customWidth="1"/>`).join('')}</cols>`
      : '';

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
      + `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">`
      + `${colsXml}<sheetData>${body}</sheetData></worksheet>`;
  }

  function buildXlsxBytes(sheets) {
    // sheets: Array<{ name: string, rows: Array<Array<any>> }>
    const used = new Set();
    const safeSheets = sheets.map((s) => ({
      name: sanitizeSheetName(s.name, used),
      rows: s.rows || [],
    }));

    const overrides = safeSheets.map((_, i) =>
      `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    ).join('');
    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
      + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`
      + `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`
      + `<Default Extension="xml" ContentType="application/xml"/>`
      + `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>`
      + `${overrides}</Types>`;

    const rootRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
      + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`
      + `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>`
      + `</Relationships>`;

    const wbSheets = safeSheets.map((s, i) =>
      `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
    ).join('');
    const workbook = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
      + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`
      + `<sheets>${wbSheets}</sheets></workbook>`;

    const wbRelsItems = safeSheets.map((_, i) =>
      `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    ).join('');
    const wbRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`
      + `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wbRelsItems}</Relationships>`;

    const files = [
      { name: '[Content_Types].xml', data: utf8Bytes(contentTypes) },
      { name: '_rels/.rels', data: utf8Bytes(rootRels) },
      { name: 'xl/workbook.xml', data: utf8Bytes(workbook) },
      { name: 'xl/_rels/workbook.xml.rels', data: utf8Bytes(wbRels) },
      ...safeSheets.map((s, i) => ({
        name: `xl/worksheets/sheet${i + 1}.xml`,
        data: utf8Bytes(buildWorksheetXml(s.rows)),
      })),
    ];

    return buildZipStore(files);
  }

  function exportSheetsToXlsx(filename, sheets) {
    const fname = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
    // Prefer SheetJS if loaded (e.g. live GitHub Pages)
    if (typeof window !== 'undefined' && window.XLSX && window.XLSX.utils && window.XLSX.writeFile) {
      const wb = window.XLSX.utils.book_new();
      const used = new Set();
      for (const s of sheets) {
        const ws = window.XLSX.utils.aoa_to_sheet(s.rows || []);
        const colWidths = [];
        for (const row of (s.rows || [])) {
          (row || []).forEach((val, ci) => {
            if (val === null || val === undefined || val === '') return;
            const len = typeof val === 'number' ? String(Number(val.toPrecision(7))).length : String(val).length;
            colWidths[ci] = Math.min(44, Math.max(colWidths[ci] || 10, len + 3));
          });
        }
        ws['!cols'] = colWidths.map((wch) => ({ wch }));
        window.XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(s.name, used));
      }
      window.XLSX.writeFile(wb, fname);
      return fname;
    }

    // Zero-dependency pure-JS OOXML .xlsx fallback (works offline / sandboxed)
    const bytes = buildXlsxBytes(sheets);
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    triggerBlobDownload(blob, fname);
    return fname;
  }

  /* ── SVG → PNG / JPEG (2x Retina Canvas) ──────────────────────── */
  function exportSvgToImage(svgEl, format, filename, title = '') {
    return new Promise((resolve, reject) => {
      try {
        const isJpeg = format === 'jpeg' || format === 'jpg';
        const ext = isJpeg ? 'jpg' : 'png';
        const mime = isJpeg ? 'image/jpeg' : 'image/png';
        const fname = `${slugify(filename)}.${ext}`;

        const vb = (svgEl.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number);
        const svgW = (vb.length === 4 && vb[2] > 0) ? vb[2] : (svgEl.clientWidth || 620);
        const svgH = (vb.length === 4 && vb[3] > 0) ? vb[3] : (svgEl.clientHeight || 260);

        const clone = svgEl.cloneNode(true);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.setAttribute('width', String(svgW));
        clone.setAttribute('height', String(svgH));
        // Strip interactive hover overlays before rasterizing
        clone.querySelectorAll('.chart-hover').forEach((n) => n.remove());
        // Always normalize dark workstation palette to clean white-paper print palette on exported PNG/JPG
        const darkToLight = {
          '#121c25': '#faf8f2',
          '#0f1922': '#faf8f2',
          '#1d2b38': '#ebe6da',
          '#1e2e3d': '#ebe6da',
          '#263645': '#dcd5c7',
          '#26394a': '#dcd5c7',
          '#899aa8': '#74808a',
          '#94a7b7': '#74808a',
          '#b7c5d1': '#4c5a65',
          '#c5d2dc': '#4c5a65',
          '#e6ecf2': '#1c262e',
          '#e8eff5': '#1c262e',
          '#1a2733': '#eef2f5',
          '#243442': '#d6dce0',
          '#1f2a33': '#e6dfd1',
        };
        clone.querySelectorAll('*').forEach((el) => {
          ['fill', 'stroke'].forEach((attr) => {
            const val = (el.getAttribute(attr) || '').toLowerCase();
            if (darkToLight[val]) el.setAttribute(attr, darkToLight[val]);
          });
        });
        clone.querySelectorAll('text').forEach((t) => {
          const ff = t.getAttribute('font-family') || '';
          if (ff.includes('IBM Plex Mono')) t.setAttribute('font-family', 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace');
          else if (ff.includes('IBM Plex Sans')) t.setAttribute('font-family', 'system-ui, -apple-system, Segoe UI, Roboto, sans-serif');
        });

        const svgStr = new XMLSerializer().serializeToString(clone);
        const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(svgBlob);

        const img = new Image();
        img.onload = () => {
          try {
            const scale = 2; // crisp 2x export
            const padX = 24;
            const headH = title ? 40 : 16;
            const footH = 26;
            const canvasW = (svgW + padX * 2) * scale;
            const canvasH = (svgH + headH + footH) * scale;

            const canvas = document.createElement('canvas');
            canvas.width = canvasW;
            canvas.height = canvasH;
            const ctx = canvas.getContext('2d');
            ctx.scale(scale, scale);

            // Solid white background (essential for JPEG and clean slide PNGs)
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, svgW + padX * 2, svgH + headH + footH);

            if (title) {
              ctx.fillStyle = '#13202a';
              ctx.font = '600 14px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
              ctx.textBaseline = 'middle';
              ctx.fillText(title, padX, 22, svgW);
              ctx.strokeStyle = '#e6e2d8';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(padX, 36);
              ctx.lineTo(svgW + padX, 36);
              ctx.stroke();
            }

            ctx.drawImage(img, padX, headH, svgW, svgH);

            // Subtle attribution footer
            const dateStr = new Date().toISOString().slice(0, 10);
            ctx.fillStyle = '#7a8792';
            ctx.font = '400 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
            ctx.textBaseline = 'middle';
            ctx.textAlign = 'left';
            ctx.fillText('Oil & Gas Technical Calculator', padX, headH + svgH + 14);
            ctx.textAlign = 'right';
            ctx.fillText(dateStr, svgW + padX, headH + svgH + 14);

            URL.revokeObjectURL(url);
            canvas.toBlob((blob) => {
              if (!blob) { reject(new Error('Canvas export failed.')); return; }
              triggerBlobDownload(blob, fname);
              resolve(fname);
            }, mime, isJpeg ? 0.92 : undefined);
          } catch (err) {
            URL.revokeObjectURL(url);
            reject(err);
          }
        };
        img.onerror = (err) => {
          URL.revokeObjectURL(url);
          reject(err || new Error('Failed to rasterize SVG chart.'));
        };
        img.src = url;
      } catch (err) {
        reject(err);
      }
    });
  }

  /* ── Pure-JS CSV & OOXML (.xlsx) Reader (Zero-CDN Fallback) ───── */
  function parseDelimitedText(text) {
    const raw = String(text || '').replace(/^\uFEFF/, '');
    const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (!lines.length) return [];
    const sample = lines[0];
    const counts = {
      ',': (sample.match(/,/g) || []).length,
      '\t': (sample.match(/\t/g) || []).length,
      ';': (sample.match(/;/g) || []).length,
    };
    let delim = ',';
    if (counts['\t'] > counts[delim]) delim = '\t';
    if (counts[';'] > counts[delim]) delim = ';';

    return lines.map((line) => {
      const cells = [];
      let cur = '';
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
          else inQuotes = !inQuotes;
        } else if (ch === delim && !inQuotes) {
          cells.push(cur.trim());
          cur = '';
        } else {
          cur += ch;
        }
      }
      cells.push(cur.trim());
      return cells;
    });
  }

  function unescapeXml(str) {
    return String(str || '')
      .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  function colIndexFromRef(ref) {
    const m = /^([A-Z]+)/i.exec(String(ref || ''));
    if (!m) return -1;
    const letters = m[1].toUpperCase();
    let idx = 0;
    for (let i = 0; i < letters.length; i++) {
      idx = idx * 26 + (letters.charCodeAt(i) - 64);
    }
    return idx - 1;
  }

  async function inflateZipPayload(payload, method) {
    if (method === 0) return payload;
    if (method !== 8) throw new Error(`Unsupported ZIP compression method (${method}).`);
    if (typeof DecompressionStream !== 'undefined' && typeof Response !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const stream = new Blob([payload]).stream().pipeThrough(ds);
      const ab = await new Response(stream).arrayBuffer();
      return new Uint8Array(ab);
    }
    if (typeof require === 'function') {
      const zlib = require('zlib');
      return new Uint8Array(zlib.inflateRawSync(payload));
    }
    throw new Error('Deflate decompression is unavailable in this environment.');
  }

  async function parseXlsxBytes(bytes, sheetIndex = 0) {
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);

    let eocd = -1;
    const minOff = Math.max(0, u8.length - 65558);
    for (let i = u8.length - 22; i >= minOff; i--) {
      if (u8[i] === 0x50 && u8[i + 1] === 0x4b && u8[i + 2] === 0x05 && u8[i + 3] === 0x06) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) throw new Error('Invalid .xlsx archive (missing ZIP central directory).');

    const cdCount = dv.getUint16(eocd + 10, true);
    const cdOffset = dv.getUint32(eocd + 16, true);
    const decoder = new TextDecoder('utf-8');
    const entries = new Map();

    let pos = cdOffset;
    for (let k = 0; k < cdCount && pos + 46 <= u8.length; k++) {
      if (dv.getUint32(pos, true) !== 0x02014b50) break;
      const method = dv.getUint16(pos + 10, true);
      const compSize = dv.getUint32(pos + 20, true);
      const nameLen = dv.getUint16(pos + 28, true);
      const extraLen = dv.getUint16(pos + 30, true);
      const commentLen = dv.getUint16(pos + 32, true);
      const lho = dv.getUint32(pos + 42, true);
      const name = decoder.decode(u8.subarray(pos + 46, pos + 46 + nameLen)).replace(/^\/+/, '');
      entries.set(name, { method, compSize, lho });
      pos += 46 + nameLen + extraLen + commentLen;
    }

    async function readEntryText(path) {
      const e = entries.get(path);
      if (!e) return null;
      if (dv.getUint32(e.lho, true) !== 0x04034b50) throw new Error(`Corrupt ZIP entry: ${path}`);
      const fnLen = dv.getUint16(e.lho + 26, true);
      const exLen = dv.getUint16(e.lho + 28, true);
      const start = e.lho + 30 + fnLen + exLen;
      const payload = u8.subarray(start, start + e.compSize);
      const raw = await inflateZipPayload(payload, e.method);
      return decoder.decode(raw);
    }

    // Shared strings
    const sharedStrings = [];
    const ssXml = await readEntryText('xl/sharedStrings.xml');
    if (ssXml) {
      const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
      let siMatch;
      while ((siMatch = siRe.exec(ssXml)) !== null) {
        const inner = siMatch[1];
        const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tMatch;
        let combined = '';
        while ((tMatch = tRe.exec(inner)) !== null) {
          combined += unescapeXml(tMatch[1]);
        }
        sharedStrings.push(combined);
      }
    }

    // Workbook sheet names and paths
    const relMap = new Map();
    const relsXml = await readEntryText('xl/_rels/workbook.xml.rels');
    if (relsXml) {
      const relRe = /<Relationship\b([^>]+?)\/?>/g;
      let rm;
      while ((rm = relRe.exec(relsXml)) !== null) {
        const attrs = rm[1];
        const idM = /\bId="([^"]+)"/.exec(attrs);
        const tgtM = /\bTarget="([^"]+)"/.exec(attrs);
        if (idM && tgtM) {
          let tgt = tgtM[1].replace(/^\/+/, '');
          if (!tgt.startsWith('xl/')) tgt = `xl/${tgt}`;
          relMap.set(idM[1], tgt);
        }
      }
    }

    const sheets = [];
    const wbXml = await readEntryText('xl/workbook.xml');
    if (wbXml) {
      const shRe = /<sheet\b([^>]+?)\/?>/g;
      let sm;
      while ((sm = shRe.exec(wbXml)) !== null) {
        const attrs = sm[1];
        const nameM = /\bname="([^"]*)"/.exec(attrs);
        const ridM = /\b(?:r:)?id="([^"]+)"/.exec(attrs);
        const path = ridM ? relMap.get(ridM[1]) : null;
        if (path && entries.has(path)) {
          sheets.push({ name: unescapeXml(nameM ? nameM[1] : `Sheet${sheets.length + 1}`), path });
        }
      }
    }
    if (!sheets.length) {
      const wsPaths = [...entries.keys()].filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k)).sort();
      wsPaths.forEach((p, idx) => sheets.push({ name: `Sheet${idx + 1}`, path: p }));
    }
    if (!sheets.length) throw new Error('No worksheets found inside .xlsx file.');

    const safeIdx = Math.max(0, Math.min(sheetIndex, sheets.length - 1));
    const chosen = sheets[safeIdx];
    const wsXml = await readEntryText(chosen.path);
    if (!wsXml) throw new Error(`Missing worksheet XML: ${chosen.path}`);

    const rows = [];
    const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
    let rMatch;
    while ((rMatch = rowRe.exec(wsXml)) !== null) {
      const rowContent = rMatch[1];
      const rowArr = [];
      let seqCol = 0;
      const cellRe = /<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g;
      let cMatch;
      while ((cMatch = cellRe.exec(rowContent)) !== null) {
        const attrs = cMatch[1] || '';
        const body = cMatch[2] || '';
        const refM = /\br="([^"]+)"/.exec(attrs);
        const colIdx = refM ? colIndexFromRef(refM[1]) : seqCol;
        if (colIdx < 0) continue;
        seqCol = colIdx + 1;
        if (!body) { rowArr[colIdx] = ''; continue; }

        const typeM = /\bt="([^"]+)"/.exec(attrs);
        const cType = typeM ? typeM[1] : '';
        let val = '';
        if (cType === 'inlineStr') {
          const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
          let tm;
          while ((tm = tRe.exec(body)) !== null) val += unescapeXml(tm[1]);
        } else {
          const vM = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body);
          if (vM) {
            const rawV = vM[1];
            if (cType === 's') val = sharedStrings[Number(rawV)] ?? '';
            else if (cType === 'str') val = unescapeXml(rawV);
            else if (cType === 'b') val = rawV === '1';
            else if (cType === 'e') val = '';
            else val = (rawV !== '' && Number.isFinite(Number(rawV))) ? Number(rawV) : unescapeXml(rawV);
          }
        }
        rowArr[colIdx] = val;
      }
      for (let c = 0; c < rowArr.length; c++) {
        if (rowArr[c] === undefined) rowArr[c] = '';
      }
      if (rowArr.some((x) => x !== '')) rows.push(rowArr);
    }

    return {
      sheetName: chosen.name,
      sheetNames: sheets.map((s) => s.name),
      sheetIndex: safeIdx,
      rows,
    };
  }

  async function readSpreadsheetBuffer(arrayBuffer, filename, sheetIndex = 0) {
    const ext = String(filename || '').split('.').pop().toLowerCase();
    if (ext === 'csv' || ext === 'txt' || ext === 'tsv') {
      const text = new TextDecoder('utf-8').decode(new Uint8Array(arrayBuffer));
      return { sheetName: filename, sheetNames: [filename], sheetIndex: 0, rows: parseDelimitedText(text) };
    }
    if (typeof window !== 'undefined' && window.XLSX && window.XLSX.read && window.XLSX.utils) {
      const wb = window.XLSX.read(arrayBuffer, { type: 'array' });
      const sheetNames = wb.SheetNames || [];
      if (!sheetNames.length) throw new Error('Workbook contains no sheets.');
      const safeIdx = Math.max(0, Math.min(sheetIndex, sheetNames.length - 1));
      const sheetName = sheetNames[safeIdx];
      const rows = window.XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });
      return { sheetName, sheetNames, sheetIndex: safeIdx, rows };
    }
    if (ext === 'xlsx' || ext === 'xlsm') {
      return parseXlsxBytes(arrayBuffer, sheetIndex);
    }
    if (ext === 'xls' || ext === 'ods') {
      throw new Error(`Legacy .${ext} requires SheetJS online; please re-save as .xlsx or .csv.`);
    }
    throw new Error(`Unsupported file extension ".${ext}". Please upload .xlsx, .xls, or .csv.`);
  }

  async function readSpreadsheetFile(file, sheetIndex = 0) {
    const buf = await file.arrayBuffer();
    return readSpreadsheetBuffer(buf, file.name, sheetIndex);
  }

  return {
    slugify,
    sanitizeSheetName,
    buildXlsxBytes,
    exportSheetsToXlsx,
    exportSvgToImage,
    parseDelimitedText,
    parseXlsxBytes,
    readSpreadsheetBuffer,
    readSpreadsheetFile,
  };
});
