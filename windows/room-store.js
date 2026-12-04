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

// Pisahkan kiriman jatuh tempo berdasarkan apakah tab akunnya sedang
// terbuka. Yang tab-nya tidak ada TETAP 'queued' (bukan gagal) — relay
// akan mencoba lagi di tick berikutnya.
function classifyDue(due, openSlots) {
  const open = new Set(openSlots || []);
  const toDeliver = [];
  const skippedNoTab = [];
  for (const item of due) {
    if (open.has(item.slot)) toDeliver.push(item);
    else skippedNoTab.push(item);
  }
  return { toDeliver, skippedNoTab };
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
// muse.ai TIDAK punya API resmi untuk mengirim pesan dari luar, jadi
// satu-satunya jalan relay adalah otomasi DOM: cari kolom ketik, isi
// teks, tekan kirim. Bila Meta mengubah DOM muse.ai, selector di bawah
// bisa tidak lagi cocok — relay menandai 'failed' (bukan crash), dan
// perbaikan = perbarui daftar selector ini saja.
// Aturan defensif: coba BEBERAPA selector (jangan asumsi satu), jangan
// pernah melempar keluar (selalu kembalikan string JSON), dan jangan
// ulangi pengiriman dalam satu eksekusi.
function buildRelaySendScript(taggedText) {
  return `(function(){try{
    var TEXT = ${JSON.stringify(taggedText)};
    function visible(el){ try{ return !!el && el.offsetParent !== null; }catch(e){ return false; } }
    function findInput(){
      var cands = [
        'textarea[data-testid*="composer" i]',
        'textarea[placeholder]',
        '[contenteditable="true"][data-testid*="composer" i]',
        '[contenteditable="true"][role="textbox"]',
        '[contenteditable="true"]',
        'textarea',
        '[role="textbox"]'
      ];
      for (var i = 0; i < cands.length; i++) {
        try {
          var els = document.querySelectorAll(cands[i]);
          for (var j = 0; j < els.length; j++) {
            var el = els[j];
            if (visible(el) || el === document.activeElement) return el;
          }
        } catch (e) {}
      }
      return null;
    }
    var input = findInput();
    if (!input) return JSON.stringify({ ok: false, error: 'no-input' });
    try { input.focus(); } catch (e) {}
    var isTextarea = (input.tagName || '').toUpperCase() === 'TEXTAREA';
    var isEditable = !!input.isContentEditable;
    try {
      if (isTextarea && typeof window !== 'undefined' && window.HTMLTextAreaElement) {
        var setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set;
        setter.call(input, TEXT);
      } else if (isEditable) {
        var done = false;
        try { done = document.execCommand('insertText', false, TEXT); } catch (e) {}
        if (!done) { try { input.textContent = TEXT; } catch (e2) {} }
      } else {
        try { input.value = TEXT; } catch (e3) {}
      }
    } catch (e) {
      try { input.value = TEXT; } catch (e4) { return JSON.stringify({ ok: false, error: 'set-text-failed' }); }
    }
    try { input.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
    try { input.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {}
    function findSendBtn(){
      var cands = [
        'button[data-testid*="send" i]',
        'button[aria-label*="send" i]',
        'button[type="submit"]'
      ];
      for (var i = 0; i < cands.length; i++) {
        try {
          var els = document.querySelectorAll(cands[i]);
          for (var j = 0; j < els.length; j++) {
            var b = els[j];
            if (!b.disabled && visible(b)) return b;
          }
        } catch (e) {}
      }
      return null;
    }
    var btn = findSendBtn();
    if (btn) { try { btn.click(); } catch (e) {} return JSON.stringify({ ok: true, via: 'button' }); }
    try {
      input.focus();
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }));
      return JSON.stringify({ ok: true, via: 'enter' });
    } catch (e) { return JSON.stringify({ ok: false, error: 'submit-failed' }); }
  }catch(e){ return JSON.stringify({ ok: false, error: 'exception:' + String((e && e.message) || e) }); }})();`;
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
  classifyDue,
  markDelivery,
  resetFailedDeliveries,
  applyReply,
  roomSummary,
  roomTag,
  buildRelaySendScript,
  buildLastReplyScript,
};
