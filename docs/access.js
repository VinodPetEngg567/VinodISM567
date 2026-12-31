/* Compulsory Study Setup & Email-Triggered Access Gate */
(function () {
  'use strict';

  // Paste your deployed Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec)
  // See docs/apps_script/SETUP.md for 5-minute setup instructions.
  const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzvnsBBP3WQSRgisU0lpVNchUyhAif0qeR4ce818pB1WNjBv_xaKzpm6lvWLIg4sIRkbA/exec';
  const OWNER_CC_EMAIL = 'ramana.vinod567@gmail.com';
  const STORAGE_ACCESS = 'ogtc_access_grant_v1';

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
  }

  function hasValidDetails(meta) {
    if (!meta || typeof meta !== 'object') return false;
    const req = ['engineer', 'email', 'company', 'field', 'well'];
    for (const k of req) {
      if (!String(meta[k] || '').trim()) return false;
    }
    return isValidEmail(meta.email);
  }

  function missingDetailFields(meta) {
    const m = meta || {};
    const missing = [];
    if (!String(m.engineer || '').trim()) missing.push('Engineer Name');
    if (!String(m.email || '').trim()) missing.push('Email ID');
    else if (!isValidEmail(m.email)) missing.push('Valid Email ID');
    if (!String(m.company || '').trim()) missing.push('Company / Asset Team');
    if (!String(m.field || '').trim()) missing.push('Field / Basin');
    if (!String(m.well || '').trim()) missing.push('Well Name / ID');
    return missing;
  }

  function getGrant() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_ACCESS) || 'null');
      return (raw && typeof raw === 'object') ? raw : null;
    } catch (_) {
      return null;
    }
  }

  function saveGrant(meta) {
    const cleanEmail = String(meta.email || '').trim().toLowerCase();
    const rec = {
      unlocked: true,
      email: cleanEmail,
      engineer: String(meta.engineer || '').trim(),
      company: String(meta.company || '').trim(),
      field: String(meta.field || '').trim(),
      well: String(meta.well || '').trim(),
      unlockedAt: new Date().toISOString(),
    };
    try { localStorage.setItem(STORAGE_ACCESS, JSON.stringify(rec)); } catch (_) { /* ignore */ }
    return rec;
  }

  function clearGrant() {
    try { localStorage.removeItem(STORAGE_ACCESS); } catch (_) { /* ignore */ }
  }

  function isUnlocked(currentMeta = null) {
    const g = getGrant();
    if (!g || !g.unlocked || !hasValidDetails(g)) return false;
    if (currentMeta && String(currentMeta.email || '').trim()) {
      const curEmail = String(currentMeta.email || '').trim().toLowerCase();
      if (curEmail !== g.email) return false;
    }
    return true;
  }

  function getEndpointUrl() {
    return String(APPS_SCRIPT_URL || '').trim();
  }

  function isEndpointConfigured() {
    const u = getEndpointUrl();
    return u.startsWith('https://');
  }

  async function postToMailer(payload) {
    const url = getEndpointUrl();
    if (!isEndpointConfigured()) {
      throw new Error(
        `Email delivery endpoint is not configured yet. Deploy docs/apps_script/Code.gs and set APPS_SCRIPT_URL in docs/access.js to enable automatic password emails (CC: ${OWNER_CC_EMAIL}).`
      );
    }
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) {
      throw new Error(`Email service returned HTTP ${resp.status}. Please try again.`);
    }
    let data;
    try {
      data = await resp.json();
    } catch (_) {
      throw new Error('Unexpected response from email service. Confirm the Google Apps Script Web App is deployed with "Anyone" access.');
    }
    if (!data || data.ok === false) {
      throw new Error((data && data.error) || 'Failed to communicate with email service.');
    }
    return data;
  }

  async function requestPassword(meta) {
    const missing = missingDetailFields(meta);
    if (missing.length) {
      throw new Error(`Please fill all required details first: ${missing.join(', ')}.`);
    }
    return postToMailer({
      action: 'request_password',
      engineer: String(meta.engineer).trim(),
      email: String(meta.email).trim(),
      company: String(meta.company).trim(),
      field: String(meta.field).trim(),
      well: String(meta.well).trim(),
    });
  }

  async function verifyAndUnlock(meta, password) {
    const missing = missingDetailFields(meta);
    if (missing.length) {
      throw new Error(`Please fill all required details first: ${missing.join(', ')}.`);
    }
    const cleanPass = String(password || '').trim();
    if (!cleanPass) {
      throw new Error('Please enter the access password sent to your email (or click Generate Password).');
    }
    const res = await postToMailer({
      action: 'verify_password',
      email: String(meta.email).trim(),
      password: cleanPass,
    });
    if (!res.valid) {
      throw new Error(res.error || 'Invalid or expired access password.');
    }
    const grant = saveGrant(meta);
    return grant;
  }

  window.PetroAccess = {
    OWNER_CC_EMAIL,
    isValidEmail,
    hasValidDetails,
    missingDetailFields,
    getGrant,
    clearGrant,
    isUnlocked,
    isEndpointConfigured,
    requestPassword,
    verifyAndUnlock,
  };
})();
