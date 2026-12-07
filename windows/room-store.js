// room-store.js — logika murni Ruang Kru (tanpa Electron).
//
// Dipakai main.js; bisa diuji dengan `node` biasa (tanpa Electron).
// Semua fungsi di sini murni (operasi pada objek biasa) kecuali
// pembangun skrip DOM di bawah (mengembalikan string).
//
// Bentuk data room.json (di folder data, lokal saja):
//   { version: 1, messages: [RoomMessage] }
//   RoomMessage = {
//     id, fromSlot, fromName, target ('all' | nomor slot),
//     text, createdAt,
//     deliveries: { "<slot>": { status: 'queued'|'delivered'|'failed',
//                               at, error? } },
//     replies: [ { id, fromSlot, fromName, text, createdAt, via: 'relay' } ],
//     replySeen: { "<slot>": true }   // balasan slot itu sudah ditangkap
//   }
//
// Anti-duplikat (aturan keras):
//   - selectDueDeliveries() HANYA mengembalikan deliveries 'queued' —
//     yang sudah 'delivered'/'failed' tidak pernah dipilih lagi.
//   - Balasan relay hanya ditangkap sekali per slot (replySeen).
//   - Balasan (replies) BUKAN pesan room — tidak pernah di-relay ulang.
'use strict';

const ROOM_MAX_MESSAGES = 200;
const ROOM_MAX_TEXT = 2000;

function newMessageId() {
  return 'rm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}

function newReplyId() {
  return 'rp_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}

// Daftar slot tujuan sebuah pesan: 'all' = semua akun kecuali pengirim;
// target satu slot = slot itu bila akunnya masih ada dan bukan pengirim.
// Akun yang sudah dihapus otomatis keluar dari daftar tujuan.
function roomTargets(message, accounts) {
  const list = accounts || [];
  if (message.target === 'all') {
    return list.filter((a) => a.slot !== message.fromSlot).map((a) => a.slot);
  }
  const t = Number(message.target);
  const exists = list.some((a) => a.slot === t);
  if (exists && t !== message.fromSlot) return [t];
  return [];
}

function createRoomMessage({ fromSlot, fromName, target, text, now }) {
  const clean = String(text || '').trim().slice(0, ROOM_MAX_TEXT);
  return {
    id: newMessageId(),
    fromSlot,
    fromName,
    target,
    text: clean,
    createdAt: now || Date.now(),
    deliveries: {},
    replies: [],
    replySeen: {},
  };
}

// Inisialisasi deliveries 'queued' untuk semua target (dipanggil saat post).
function initDeliveries(message, accounts) {
  for (const slot of roomTargets(message, accounts)) {
    message.deliveries[String(slot)] = { status: 'queued', at: message.createdAt };
  }
  return message;
}

// Pilih kiriman yang JATUH TEMPO untuk relay: status 'queued', target
// masih ada, relay global aktif, relay per-akun target aktif.
// TIDAK mengubah apa pun (murni seleksi).
function selectDueDeliveries(room, accounts, relayEnabledFor) {
  const due = [];
  for (const message of (room.messages || [])) {
    for (const slot of roomTargets(message, accounts)) {
      const d = message.deliveries[String(slot)];
      if (!d || d.status !== 'queued') continue;
      if (typeof relayEnabledFor === 'function' && !relayEnabledFor(slot)) continue;
      due.push({ message, slot });
    }
  }
  return due;
}

// Tandai hasil kirim satu target.
function markDelivery(message, slot, status, error) {
  const d = { status, at: Date.now() };
  if (error) d.error = String(error).slice(0, 200);
  message.deliveries[String(slot)] = d;
  return d;
}

// Kembalikan 'failed' -> 'queued' (tombol "Coba lagi"). Mengembalikan
// jumlah target yang di-reset.
function resetFailedDeliveries(room, messageId) {
  const msg = (room.messages || []).find((m) => m.id === messageId);
  if (!msg) return 0;
  let n = 0;
  for (const key of Object.keys(msg.deliveries || {})) {
    if (msg.deliveries[key].status === 'failed') {
      msg.deliveries[key] = { status: 'queued', at: Date.now() };
      n++;
    }
  }
  return n;
}

// Tambah balasan relay ke sebuah pesan. Menolak bila: pesan tidak ada,
// balasan slot itu sudah ditangkap (replySeen), atau teks kosong.
function applyReply(room, messageId, slot, fromName, text, now) {
  const msg = (room.messages || []).find((m) => m.id === messageId);
  if (!msg) return null;
  msg.replySeen = msg.replySeen || {};
  if (msg.replySeen[String(slot)]) return null; // sudah ditangkap — anti-duplikat
  const clean = String(text || '').trim().slice(0, 2000);
  if (!clean) return null;
  msg.replySeen[String(slot)] = true;
  msg.replies = msg.replies || [];
  const reply = {
    id: newReplyId(),
    fromSlot: slot,
    fromName,
    text: clean,
    createdAt: now || Date.now(),
    via: 'relay',
  };
  msg.replies.push(reply);
  return reply;
}

// Ringkasan untuk state() + badge tab Room.
function roomSummary(room, relayEnabled) {
  let queued = 0;
  let failed = 0;
  let delivered = 0;
  for (const m of (room.messages || [])) {
    for (const d of Object.values(m.deliveries || {})) {
      if (d.status === 'queued') queued++;
      else if (d.status === 'failed') failed++;
      else if (d.status === 'delivered') delivered++;
    }
  }
  return {
    total: (room.messages || []).length,
    queued,
    failed,
    delivered,
    relayEnabled: relayEnabled !== false,
  };
}

// Tag di awal pesan yang diantar relay (supaya Muse tujuan tahu ini
// pesan room, bukan perintah langsung Araz).
function roomTag(senderName, text) {
  return '[Room — dari ' + senderName + ']: ' + text;
}

// --- Otomasi DOM di webview muse.ai (FRAGILE — baca dengan saksama) ---
// muse.ai TIDAK punya API resmi untuk mengirim pesan dari luar. Relay
// memakai probe DOM untuk menemukan composer/tombol kirim, input native
// Electron untuk mengetik, lalu probe lagi untuk membuktikan pesan benar-
// benar terkirim. Skrip di bawah tidak pernah mengklaim sukses hanya karena
// tombol diklik atau Enter disintesis. Bila Meta mengubah DOM muse.ai,
// perbarui selector/scoring di helper ini saja.
function relayDomHelpers() {
  return `
    function normalizeText(value) {
      return String(value || '').replace(/\s+/g, ' ').trim();
    }
    function elementText(el) {
      if (!el) return '';
      if (typeof el.value === 'string') return el.value;
      return el.innerText || el.textContent || '';
    }
    function elementLabel(el) {
      return [
        el.getAttribute && el.getAttribute('aria-label'),
        el.getAttribute && el.getAttribute('title'),
        el.getAttribute && el.getAttribute('data-testid'),
        el.getAttribute && el.getAttribute('placeholder'),
        el.innerText || el.textContent || ''
      ].join(' ').toLowerCase();
    }
    function rectScore(el) {
      try {
        var r = el.getBoundingClientRect();
        return r && r.width > 0 && r.height > 0 ? 20 : 0;
      } catch (e) { return 0; }
    }
    function findComposer() {
      var selectors = [
        'textarea[data-testid*="composer" i]',
        '[contenteditable="true"][data-testid*="composer" i]',
        'textarea[placeholder]',
        '[contenteditable="true"][role="textbox"]',
        '[contenteditable="true"]',
        'textarea',
        '[role="textbox"]'
      ];
      var seen = [];
      var best = null;
      var bestScore = -1;
      for (var i = 0; i < selectors.length; i++) {
        var els = [];
        try { els = document.querySelectorAll(selectors[i]); } catch (e) {}
        for (var j = 0; j < els.length; j++) {
          var el = els[j];
          if (seen.indexOf(el) >= 0) continue;
          seen.push(el);
          var tag = (el.tagName || '').toUpperCase();
          var type = String(el.getAttribute && el.getAttribute('type') || '').toLowerCase();
          if (el.disabled || el.readOnly) continue;
          if (tag === 'INPUT' && ['password', 'email', 'search', 'hidden'].indexOf(type) >= 0) continue;
          if (el.getAttribute && el.getAttribute('aria-hidden') === 'true') continue;
          var label = elementLabel(el);
          var score = rectScore(el);
          if (label.indexOf('composer') >= 0) score += 50;
          if (/message|pesan|chat|ask|tulis|ketik/.test(label)) score += 30;
          if (el.isContentEditable) score += 10;
          if (tag === 'TEXTAREA') score += 10;
          try {
            var r = el.getBoundingClientRect();
            if (r && r.top > window.innerHeight * 0.45) score += 5;
          } catch (e) {}
          if (score > bestScore) { best = el; bestScore = score; }
        }
      }
      return best;
    }
    function findSendButton() {
      var buttons = [];
      try { buttons = document.querySelectorAll('button'); } catch (e) {}
      var best = null;
      var bestScore = -1;
      for (var i = 0; i < buttons.length; i++) {
        var b = buttons[i];
        var label = elementLabel(b);
        if (/stop|cancel|batal|voice|microphone|mic|attach|upload|lampiran/.test(label)) continue;
        var score = rectScore(b);
        if (/send|kirim/.test(label)) score += 50;
        if (String(b.getAttribute && b.getAttribute('type') || '').toLowerCase() === 'submit') score += 20;
        if (score > bestScore && score >= 20) { best = b; bestScore = score; }
      }
      return best;
    }
    function userMessages() {
      try {
        return document.querySelectorAll('[aria-label*="User message" i], [data-testid*="user-message" i], [data-message-author-role="user"]');
      } catch (e) { return []; }
    }
  `;
}

function buildRelayProbeScript(taggedText) {
  return `(function(){try{
    var TEXT = ${JSON.stringify(taggedText)};
    ${relayDomHelpers()}
    var composer = findComposer();
    var send = findSendButton();
    var users = userMessages();
    var bodyText = '';
    try { bodyText = normalizeText(document.body && document.body.innerText).slice(0, 300000); } catch (e) {}
    var title = document.title || '';
    var loginLikely = /sign in|log in|login|masuk/i.test(title + ' ' + bodyText.slice(0, 5000));
    return JSON.stringify({
      ok: true,
      url: location.href,
      host: location.hostname || '',
      title: title,
      composerFound: !!composer,
      composerText: composer ? elementText(composer) : '',
      sendFound: !!send,
      sendDisabled: !!(send && send.disabled),
      alreadyInPage: !!TEXT && bodyText.indexOf(normalizeText(TEXT)) >= 0,
      userCount: users.length || 0,
      lastUserText: users.length ? normalizeText(elementText(users[users.length - 1])).slice(0, 2000) : '',
      loginLikely: loginLikely
    });
  }catch(e){ return JSON.stringify({ ok: false, error: String((e && e.message) || e) }); }})();`;
}

function buildRelayFocusScript() {
  return `(function(){try{
    ${relayDomHelpers()}
    var composer = findComposer();
    if (!composer) return JSON.stringify({ ok: false, error: 'no-input' });
    composer.focus();
    try {
      if (typeof composer.setSelectionRange === 'function') {
        var len = String(composer.value || '').length;
        composer.setSelectionRange(len, len);
      } else if (composer.isContentEditable && window.getSelection && document.createRange) {
        var range = document.createRange();
        range.selectNodeContents(composer);
        range.collapse(false);
        var selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      }
    } catch (e) {}
    return JSON.stringify({ ok: true, composerText: elementText(composer) });
  }catch(e){ return JSON.stringify({ ok: false, error: String((e && e.message) || e) }); }})();`;
}

function buildRelaySetTextScript(taggedText) {
  return `(function(){try{
    var TEXT = ${JSON.stringify(taggedText)};
    ${relayDomHelpers()}
    var composer = findComposer();
    if (!composer) return JSON.stringify({ ok: false, error: 'no-input' });
    composer.focus();
    var tag = (composer.tagName || '').toUpperCase();
    if (tag === 'TEXTAREA' && window.HTMLTextAreaElement) {
      var setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
      setter.call(composer, TEXT);
    } else if (composer.isContentEditable) {
      var inserted = false;
      try {
        document.execCommand('selectAll', false, null);
        inserted = document.execCommand('insertText', false, TEXT);
      } catch (e) {}
      if (!inserted) composer.textContent = TEXT;
    } else {
      composer.value = TEXT;
    }
    try {
      composer.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: TEXT }));
    } catch (e) {
      try { composer.dispatchEvent(new Event('input', { bubbles: true })); } catch (e2) {}
    }
    try { composer.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    return JSON.stringify({ ok: true, composerText: elementText(composer) });
  }catch(e){ return JSON.stringify({ ok: false, error: String((e && e.message) || e) }); }})();`;
}

function buildRelayClickSendScript() {
  return `(function(){try{
    ${relayDomHelpers()}
    var send = findSendButton();
    if (!send) return JSON.stringify({ ok: false, error: 'no-send-button' });
    if (send.disabled) return JSON.stringify({ ok: false, error: 'send-disabled' });
    send.click();
    return JSON.stringify({ ok: true, via: 'button' });
  }catch(e){ return JSON.stringify({ ok: false, error: String((e && e.message) || e) }); }})();`;
}

// Baca balasan asisten TERAKHIR di halaman (selector yang sama dipakai
// observer musebox_observer.js untuk badge pesan masuk —
// '[aria-label*="Assistant message"]' / '[data-testid*="assistant-message"]').
// Dipakai relay untuk menangkap balasan (best-effort).
function buildLastReplyScript() {
  return `(function(){try{
    var els = document.querySelectorAll('[aria-label*="Assistant message" i], [data-testid*="assistant-message" i]');
    if (!els.length) return JSON.stringify({ ok: false, error: 'no-assistant' });
    var t = (els[els.length - 1].innerText || '').replace(/\\s+/g, ' ').trim();
    return JSON.stringify({ ok: true, text: t.slice(0, 2000) });
  }catch(e){ return JSON.stringify({ ok: false, error: String((e && e.message) || e) }); }})();`;
}

module.exports = {
  ROOM_MAX_MESSAGES,
  ROOM_MAX_TEXT,
  newMessageId,
  newReplyId,
  roomTargets,
  createRoomMessage,
  initDeliveries,
  selectDueDeliveries,
  markDelivery,
  resetFailedDeliveries,
  applyReply,
  roomSummary,
  roomTag,
  buildRelayProbeScript,
  buildRelayFocusScript,
  buildRelaySetTextScript,
  buildRelayClickSendScript,
  buildLastReplyScript,
};
