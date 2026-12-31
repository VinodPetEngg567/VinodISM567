/**
 * Oil & Gas Calculators — Google Apps Script Access Password & Email Trigger
 *
 * Deploy as Web App (signed in as ramana.vinod567@gmail.com):
 *   Execute as: Me
 *   Who has access: Anyone
 *
 * Copy the resulting .../exec URL into docs/access.js (APPS_SCRIPT_URL).
 */

var OWNER_CC_EMAIL = 'ramana.vinod567@gmail.com';
var CODE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
var PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || '').trim());
}

function generateAccessCode(len) {
  var code = '';
  for (var i = 0; i < (len || 8); i++) {
    var idx = Math.floor(Math.random() * PASSWORD_ALPHABET.length);
    code += PASSWORD_ALPHABET.charAt(idx);
  }
  return code;
}

function storeKeyForEmail(email) {
  return 'ogtc_pwd_' + String(email || '').trim().toLowerCase();
}

function doGet() {
  return jsonResponse({
    ok: true,
    service: 'Oil & Gas Calculators Access Mailer',
    cc: OWNER_CC_EMAIL,
  });
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);
    var action = String(payload.action || '').trim();

    if (action === 'request_password') {
      var engineer = String(payload.engineer || '').trim();
      var email = String(payload.email || '').trim();
      var company = String(payload.company || '').trim();
      var field = String(payload.field || '').trim();
      var well = String(payload.well || '').trim();

      if (!engineer || !company || !field || !well || !isValidEmail(email)) {
        return jsonResponse({
          ok: false,
          error: 'All project details and a valid email address are required.',
        });
      }

      var code = generateAccessCode(8);
      var expiresAt = Date.now() + CODE_TTL_MS;
      var props = PropertiesService.getScriptProperties();
      props.setProperty(
        storeKeyForEmail(email),
        JSON.stringify({
          code: code,
          expiresAt: expiresAt,
          engineer: engineer,
          company: company,
          field: field,
          well: well,
        })
      );

      var timestamp = Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd HH:mm:ss') + ' UTC';
      var subject = 'Oil & Gas Calculators — Suite Access Password (' + field + ' / ' + well + ')';
      var plainBody = [
        'Hello ' + engineer + ',',
        '',
        'Thanks for your interest in the tool, for feedback, you may please email me (ramana.vinod567@gmail.com).',
        '',
        'Here is your access password for the Oil & Gas Calculators engineering suite:',
        '',
        '    Access Password: ' + code,
        '    Valid For:       24 hours',
        '',
        'Submitted Details:',
        '  Engineer: ' + engineer,
        '  Email:    ' + email,
        '  Company:  ' + company,
        '  Field:    ' + field,
        '  Well:     ' + well,
        '  Time:     ' + timestamp,
        '',
        'Enter this password on the Home setup page to unlock Reservoir, Drilling, and Production tools.',
        '',
        '— Oil & Gas Calculators (Developed by Vinod Kumar Madem)',
      ].join('\n');

      var htmlBody =
        '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;color:#1c262e;line-height:1.5;">' +
        '<h2 style="margin:0 0 12px;color:#1d5a6d;">Oil &amp; Gas Calculators — Access Password</h2>' +
        '<p>Hello <strong>' + escapeHtml(engineer) + '</strong>,</p>' +
        '<p>Thanks for your interest in the tool, for feedback, you may please email me (<a href="mailto:ramana.vinod567@gmail.com" style="color:#1d5a6d;">ramana.vinod567@gmail.com</a>).</p>' +
        '<p>Use the one-time suite password below to unlock access:</p>' +
        '<div style="background:#f3efe7;border:1px solid #dcd5c7;border-left:4px solid #1d5a6d;padding:12px 16px;margin:14px 0;font-size:20px;font-weight:700;letter-spacing:2px;color:#1c262e;">' +
        escapeHtml(code) +
        '</div>' +
        '<table style="border-collapse:collapse;width:100%;font-size:13px;margin:12px 0;">' +
        rowHtml('Engineer', engineer) +
        rowHtml('Email ID', email) +
        rowHtml('Company / Team', company) +
        rowHtml('Field / Basin', field) +
        rowHtml('Well Name / ID', well) +
        rowHtml('Requested At', timestamp) +
        '</table>' +
        '<p style="font-size:12px;color:#4c5a65;">This password expires in 24 hours. Enter it on the Home page to access Reservoir, Drilling, and Production calculators.</p>' +
        '</div>';

      MailApp.sendEmail({
        to: email,
        cc: OWNER_CC_EMAIL,
        subject: subject,
        body: plainBody,
        htmlBody: htmlBody,
      });

      return jsonResponse({
        ok: true,
        message: 'Access password emailed to ' + email + '.',
      });
    }

    if (action === 'verify_password') {
      var vEmail = String(payload.email || '').trim();
      var vPass = String(payload.password || '').trim().toUpperCase();
      if (!isValidEmail(vEmail) || !vPass) {
        return jsonResponse({ ok: true, valid: false, error: 'Email and password are required.' });
      }

      var propsV = PropertiesService.getScriptProperties();
      var storedRaw = propsV.getProperty(storeKeyForEmail(vEmail));
      if (!storedRaw) {
        return jsonResponse({ ok: true, valid: false, error: 'No generated password found for this email. Click Generate Password first.' });
      }
      var rec = JSON.parse(storedRaw);
      if (Date.now() > Number(rec.expiresAt || 0)) {
        return jsonResponse({ ok: true, valid: false, error: 'Password has expired. Click Generate Password to receive a new one.' });
      }
      if (vPass !== String(rec.code || '').toUpperCase()) {
        return jsonResponse({ ok: true, valid: false, error: 'Incorrect password. Please check your email and try again.' });
      }
      return jsonResponse({ ok: true, valid: true });
    }

    return jsonResponse({ ok: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function rowHtml(label, val) {
  return '<tr><td style="padding:4px 8px;border-bottom:1px solid #eae4d8;color:#4c5a65;width:140px;">' +
    escapeHtml(label) +
    '</td><td style="padding:4px 8px;border-bottom:1px solid #eae4d8;font-weight:600;">' +
    escapeHtml(val) +
    '</td></tr>';
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
