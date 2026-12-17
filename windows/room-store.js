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

function createRoomMessage({ fromSlot, fromName, target, text, now, round, kind, parentId, maxText }) {
  const clean = String(text || '').trim().slice(0, maxText || ROOM_MAX_TEXT);
  return {
    id: newMessageId(),
    fromSlot,
    fromName,
    target,
    text: clean,
    // v1.0.4 grup: round 0 = pesan asli; round 1+ = rangkuman balasan
    // yang diteruskan ke semua akun (kind 'digest', parentId = pesan asal).
    round: Number(round) || 0,
    kind: kind || 'post',
    parentId: parentId || null,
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

// ---------- v1.0.4: status balasan + mode grup (rangkuman) ----------
// Status balasan per target disimpan di delivery: reply = 'waiting'
// (terkirim, balasan belum tertangkap) | 'done' | 'none' (menyerah).
const REPLY_RETRY_WINDOW_MS = 6 * 60 * 60 * 1000; // coba tangkap balasan tertunda maks 6 jam
const DIGEST_MAX_TEXT = 6000;
const DIGEST_REPLY_MAX = 1200;
const ROOM_MAX_ROUNDS = 2;

function setReplyState(message, slot, replyState) {
  const d = message.deliveries && message.deliveries[String(slot)];
  if (d) d.reply = replyState;
  return d;
}

// Kiriman yang sudah terkirim tapi balasannya belum tertangkap (mis.
// aplikasi ditutup saat menunggu). Murni seleksi.
function selectPendingReplies(room, accounts, relayEnabledFor, now) {
  const t = now || Date.now();
  const out = [];
  for (const message of (room.messages || [])) {
    for (const slot of roomTargets(message, accounts)) {
      const d = message.deliveries[String(slot)];
      if (!d || d.status !== 'delivered') continue;
      if (message.replySeen && message.replySeen[String(slot)]) continue;
      if (d.reply === 'done' || d.reply === 'none') continue;
      if (t - (d.at || 0) > REPLY_RETRY_WINDOW_MS) continue;
      if (typeof relayEnabledFor === 'function' && !relayEnabledFor(slot)) continue;
      out.push({ message, slot });
    }
  }
  return out;
}

// Target sudah "selesai" untuk keperluan rangkuman: balasan tertangkap,
// menyerah menunggu balasan, gagal, atau tertahan (login/PIN) — yang
// tertahan tidak boleh membuat grup macet selamanya.
function deliverySettled(message, slot) {
  const d = message.deliveries && message.deliveries[String(slot)];
  if (!d) return true;
  if (message.replySeen && message.replySeen[String(slot)]) return true;
  if (d.status === 'failed') return true;
  // 'late' = balasan belum tertangkap setelah batas tunggu; tetap dicoba
  // ditangkap belakangan, tapi tidak menahan rangkuman grup.
  if (d.status === 'delivered') return d.reply === 'none' || d.reply === 'done' || d.reply === 'late';
  return d.status === 'queued' && /^waiting-(login|pin)$/.test(d.error || '');
}

// Rangkuman siap dikirim bila: masih di bawah batas putaran, belum
// pernah dibuat, minimal satu balasan, dan semua target sudah selesai.
function digestReady(message, accounts, maxRounds) {
  if (message.digestId) return false;
  if ((Number(message.round) || 0) >= (Number(maxRounds) || 0)) return false;
  if (!(message.replies || []).length) return false;
  return roomTargets(message, accounts).every((slot) => deliverySettled(message, slot));
}

function clip(text, max) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

function buildDigestText(message) {
  const head = 'Balasan kru untuk pesan ' + (message.fromName || 'Ruang Kru') +
    ': "' + clip(message.text, 300) + '". Silakan tanggapi bila perlu.';
  const lines = (message.replies || []).map((r) => '- ' + (r.fromName || ('Akun ' + (r.fromSlot + 1))) + ': ' + clip(r.text, DIGEST_REPLY_MAX));
  let text = head;
  for (const line of lines) {
    if ((text + '\n' + line).length > DIGEST_MAX_TEXT) { text += '\n- (balasan lain dipotong)'; break; }
    text += '\n' + line;
  }
  return text;
}

// Buat pesan rangkuman (round + 1), tandai pesan asal. Pesan ke semua akun
// -> rangkuman ke SEMUA akun (termasuk pengirim). Pesan langsung ke satu
// akun -> balasannya diteruskan ke pengirim saja.
function digestTarget(message) {
  if (message.target === 'all') return 'all';
  return Number(message.fromSlot) >= 0 ? Number(message.fromSlot) : 'all';
}

function createDigest(room, message, accounts, now) {
  const digest = createRoomMessage({
    fromSlot: -1,
    fromName: 'Ruang Kru',
    target: digestTarget(message),
    text: buildDigestText(message),
    now,
    round: (Number(message.round) || 0) + 1,
    kind: 'digest',
    parentId: message.id,
    maxText: DIGEST_MAX_TEXT,
  });
  initDeliveries(digest, accounts);
  message.digestId = digest.id;
  room.messages.push(digest);
  return digest;
}

function normalizeMaxRounds(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.max(0, Math.min(ROOM_MAX_ROUNDS, Math.round(n)));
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
      // v1.0.4 FIX: di dalam template literal, \s harus ditulis \\s. Versi lama
      // jadi /s+/ (menghapus huruf 's'), sehingga cek pesan terkirim selalu meleset.
      return String(value || '').replace(/\\s+/g, ' ').trim();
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

// ---------- v1.0.4: skrip untuk jendela relay offscreen ----------
// Selector di bawah DIVERIFIKASI ke muse.ai asli (2026-12-17):
//   pesan  : [data-message-item="true"][data-message-role="user"|"assistant"]
//            + data-message-id; pesan user punya span surrogate
//            "User message: <teks>" (textContent, tetap ada walau tab hidden)
//   isi    : [data-hatch-assistant-message-body]
//   ngetik : [aria-busy="true"] di dalam pesan asisten yang sedang streaming
//   memuat : [data-hatch-loading-state] (mis. chat_history)
//   kolom  : textarea[aria-label="Message"]
// Tab yang TIDAK tampil tidak pernah memuat riwayat chat (tetap
// "Loading chat"), karena itu relay memakai jendela offscreen sendiri.
function museDomHelpers() {
  return relayDomHelpers() + `
    function museComposer() {
      return document.querySelector('textarea[aria-label="Message"]') ||
        document.querySelector('[data-hatch-chat-composer-anchor] textarea') ||
        findComposer();
    }
    function museItems() {
      return [].slice.call(document.querySelectorAll('[data-message-item="true"]'));
    }
    function itemText(el) {
      return normalizeText(el ? el.textContent : '');
    }
    function findTaggedUser(items, needle) {
      if (!needle) return null;
      for (var i = items.length - 1; i >= 0; i--) {
        var it = items[i];
        if (it.getAttribute('data-message-role') !== 'user') continue;
        if (itemText(it).indexOf(needle) >= 0) return it;
      }
      return null;
    }
  `;
}

// Potongan awal teks ber-tag yang dipakai untuk mencari pesan di chat
// (surrogate bisa memotong teks panjang).
function tagNeedle(taggedText) {
  return String(taggedText || '').replace(/\s+/g, ' ').trim().slice(0, 120);
}

function buildWorkerProbeScript(taggedText) {
  return `(function(){try{
    var NEEDLE = ${JSON.stringify(tagNeedle(taggedText))};
    ${museDomHelpers()}
    var composer = museComposer();
    var items = museItems();
    var users = items.filter(function(e){ return e.getAttribute('data-message-role') === 'user'; });
    var hit = findTaggedUser(items, NEEDLE);
    var head = normalizeText(document.body ? document.body.textContent : '').slice(0, 3000);
    return JSON.stringify({
      ok: true,
      host: location.hostname || '',
      composerFound: !!composer,
      composerText: composer ? elementText(composer) : '',
      loading: !!document.querySelector('[data-hatch-loading-state="chat_history"]'),
      login: !composer && (/Log into Muse|Use another account|Continue with/i.test(head) || !!document.querySelector('input[type="password"]')),
      userCount: users.length,
      itemCount: items.length,
      taggedId: hit ? (hit.getAttribute('data-message-id') || '') : '',
      alreadyInPage: !!hit
    });
  }catch(e){ return JSON.stringify({ ok: false, error: String((e && e.message) || e) }); }})();`;
}

function buildWorkerFocusScript() {
  return `(function(){try{
    ${museDomHelpers()}
    var c = museComposer();
    if (!c) return JSON.stringify({ ok: false, error: 'no-input' });
    c.focus();
    try { var n = String(c.value || '').length; if (c.setSelectionRange) c.setSelectionRange(n, n); } catch (e) {}
    return JSON.stringify({ ok: true, composerText: elementText(c) });
  }catch(e){ return JSON.stringify({ ok: false, error: String((e && e.message) || e) }); }})();`;
}

function buildWorkerSetTextScript(taggedText) {
  return `(function(){try{
    var TEXT = ${JSON.stringify(taggedText)};
    ${museDomHelpers()}
    var c = museComposer();
    if (!c) return JSON.stringify({ ok: false, error: 'no-input' });
    c.focus();
    if ((c.tagName || '').toUpperCase() === 'TEXTAREA') {
      Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set.call(c, TEXT);
    } else if (c.isContentEditable) {
      document.execCommand('selectAll', false, null);
      if (!document.execCommand('insertText', false, TEXT)) c.textContent = TEXT;
    } else { c.value = TEXT; }
    try { c.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: TEXT })); }
    catch (e) { c.dispatchEvent(new Event('input', { bubbles: true })); }
    return JSON.stringify({ ok: true, composerText: elementText(c) });
  }catch(e){ return JSON.stringify({ ok: false, error: String((e && e.message) || e) }); }})();`;
}

// Balasan untuk pesan ber-tag: semua pesan asisten SETELAH pesan user
// itu sampai pesan user berikutnya. busy = masih streaming.
function buildWorkerReplyScript(taggedText) {
  return `(function(){try{
    var NEEDLE = ${JSON.stringify(tagNeedle(taggedText))};
    ${museDomHelpers()}
    var items = museItems();
    var hit = findTaggedUser(items, NEEDLE);
    if (!hit) return JSON.stringify({ ok: true, found: false });
    var idx = items.indexOf(hit);
    // Teks satu pesan asisten: isi body (tanpa span surrogate); pesan yang
    // sudah tervirtualisasi hanya punya surrogate "Assistant message: ...".
    function assistantText(it) {
      var body = it.querySelector('[data-hatch-assistant-message-body]');
      if (body) {
        var c = body.cloneNode(true);
        c.querySelectorAll('[data-message-accessibility-surrogate],[data-copy-exclude]').forEach(function(x){ x.remove(); });
        var t = normalizeText(c.textContent);
        if (t) return t;
      }
      var s = it.querySelector('[data-message-accessibility-surrogate]');
      return s ? normalizeText(s.textContent).replace(/^Assistant message:\\s*/i, '') : '';
    }
    var parts = []; var busy = false; var count = 0; var last = null;
    for (var i = idx + 1; i < items.length; i++) {
      var it = items[i];
      var role = it.getAttribute('data-message-role');
      if (role === 'user') break;
      if (role !== 'assistant') continue;
      count++;
      last = it;
      var t = assistantText(it);
      if (t) parts.push(t);
    }
    // Masih "mengetik" = pesan asisten terakhir sedang streaming.
    busy = !!(last && last.querySelector('[aria-busy="true"]'));
    return JSON.stringify({ ok: true, found: true, busy: busy, count: count, text: parts.join('\\n\\n').slice(0, 4000) });
  }catch(e){ return JSON.stringify({ ok: false, error: String((e && e.message) || e) }); }})();`;
}

module.exports = {
  setReplyState,
  selectPendingReplies,
  deliverySettled,
  digestReady,
  buildDigestText,
  digestTarget,
  createDigest,
  normalizeMaxRounds,
  tagNeedle,
  buildWorkerProbeScript,
  buildWorkerFocusScript,
  buildWorkerSetTextScript,
  buildWorkerReplyScript,
  ROOM_MAX_ROUNDS,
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
