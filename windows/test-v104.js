// Unit test v1.0.4 (Ruang Kru jadi grup) — jalankan: node windows/test-v104.js
// Menguji logika MURNI di room-store.js: status balasan, rangkuman grup,
// batas putaran, dan skrip halaman (dijalankan di DOM tiruan sederhana).
'use strict';
const assert = require('assert');
const rs = require('./room-store.js');

const accounts = [
  { slot: 0, name: 'Mamen' },
  { slot: 1, name: 'Luffy' },
  { slot: 2, name: 'Nami' },
];
const all = () => true;

function newRoom() { return { version: 1, messages: [] }; }
function post(room, fromSlot, target, text) {
  const m = rs.createRoomMessage({ fromSlot, fromName: accounts[fromSlot].name, target, text, now: 1000 });
  rs.initDeliveries(m, accounts);
  room.messages.push(m);
  return m;
}

// --- 1. batas putaran ---
assert.strictEqual(rs.normalizeMaxRounds(undefined), 1);
assert.strictEqual(rs.normalizeMaxRounds('x'), 1);
assert.strictEqual(rs.normalizeMaxRounds(-3), 0);
assert.strictEqual(rs.normalizeMaxRounds(9), 2);
assert.strictEqual(rs.normalizeMaxRounds(0), 0);
console.log('ok - normalizeMaxRounds');

// --- 2. rangkuman baru dibuat setelah semua tujuan selesai ---
{
  const room = newRoom();
  const m = post(room, 0, 'all', 'Halo kru');
  assert.strictEqual(m.round, 0);
  assert.deepStrictEqual(Object.keys(m.deliveries).sort(), ['1', '2']);
  assert.strictEqual(rs.digestReady(m, accounts, 1), false, 'belum ada balasan');

  rs.markDelivery(m, 2, 'delivered');
  rs.setReplyState(m, 2, 'waiting');
  rs.applyReply(room, m.id, 2, 'Nami', 'Halo juga dari Nami');
  rs.setReplyState(m, 2, 'done');
  assert.strictEqual(rs.digestReady(m, accounts, 1), false, 'Luffy belum dicoba');

  // Luffy logout -> tertahan, tidak boleh membuat grup macet.
  rs.markDelivery(m, 1, 'queued', 'waiting-login');
  assert.strictEqual(rs.digestReady(m, accounts, 1), true);
  assert.strictEqual(rs.digestReady(m, accounts, 0), false, 'mode 0 = tidak diteruskan');

  const d = rs.createDigest(room, m, accounts, 2000);
  assert.strictEqual(d.kind, 'digest');
  assert.strictEqual(d.round, 1);
  assert.strictEqual(d.parentId, m.id);
  assert.strictEqual(d.target, 'all');
  assert.strictEqual(m.digestId, d.id);
  assert.deepStrictEqual(Object.keys(d.deliveries).sort(), ['0', '1', '2'], 'rangkuman ke semua termasuk pengirim');
  assert(d.text.includes('Nami: Halo juga dari Nami'));
  assert(d.text.includes('Halo kru'));
  assert.strictEqual(rs.digestReady(m, accounts, 1), false, 'tidak dobel');

  // Rangkuman putaran 1 tidak diteruskan lagi bila batas = 1, tapi boleh bila batas = 2.
  rs.markDelivery(d, 0, 'delivered');
  rs.applyReply(room, d.id, 0, 'Mamen', 'Oke noted');
  rs.markDelivery(d, 1, 'queued', 'waiting-login');
  rs.markDelivery(d, 2, 'failed', 'send-failed');
  assert.strictEqual(rs.digestReady(d, accounts, 1), false);
  assert.strictEqual(rs.digestReady(d, accounts, 2), true);
  const d2 = rs.createDigest(room, d, accounts, 3000);
  assert.strictEqual(d2.round, 2);
  assert.strictEqual(rs.digestReady(d2, accounts, 2), false, 'putaran 2 = batas akhir');
}
console.log('ok - rangkuman grup + batas putaran');

// --- 3. pesan langsung: balasan diteruskan ke pengirim saja ---
{
  const room = newRoom();
  const m = post(room, 0, 2, 'Nami tolong cek');
  rs.markDelivery(m, 2, 'delivered');
  rs.applyReply(room, m.id, 2, 'Nami', 'Siap');
  assert.strictEqual(rs.digestReady(m, accounts, 1), true);
  const d = rs.createDigest(room, m, accounts, 2000);
  assert.strictEqual(d.target, 0);
  assert.deepStrictEqual(Object.keys(d.deliveries), ['0']);
}
console.log('ok - pesan langsung -> balasan ke pengirim');

// --- 4. balasan tertunda ---
{
  const room = newRoom();
  const m = post(room, 0, 'all', 'Cek balasan');
  rs.markDelivery(m, 1, 'delivered');
  rs.setReplyState(m, 1, 'late');
  rs.markDelivery(m, 2, 'delivered');
  rs.setReplyState(m, 2, 'none');
  const now = m.deliveries['1'].at + 1000;
  let p = rs.selectPendingReplies(room, accounts, all, now);
  assert.deepStrictEqual(p.map((x) => x.slot), [1]);
  assert.deepStrictEqual(rs.selectPendingReplies(room, accounts, (s) => s !== 1, now), [], 'relay per-akun dimatikan');
  assert.deepStrictEqual(rs.selectPendingReplies(room, accounts, all, now + 7 * 3600 * 1000), [], 'lewat 6 jam berhenti');
  // 'late' dianggap selesai untuk rangkuman (tidak menahan grup).
  rs.applyReply(room, m.id, 2, 'Nami', 'x'); // Nami punya balasan
  assert.strictEqual(rs.digestReady(m, accounts, 1), true);
  // Balasan dobel ditolak.
  assert.strictEqual(rs.applyReply(room, m.id, 2, 'Nami', 'lagi'), null);
}
console.log('ok - balasan tertunda + anti-dobel');

// --- 5. panjang rangkuman dibatasi ---
{
  const room = newRoom();
  const m = post(room, 0, 'all', 'Panjang');
  for (const s of [1, 2]) { rs.markDelivery(m, s, 'delivered'); rs.applyReply(room, m.id, s, accounts[s].name, 'a'.repeat(2000)); }
  const d = rs.createDigest(room, m, accounts, 2000);
  assert(d.text.length <= 6000, 'rangkuman maks 6000 karakter');
  assert(d.text.includes('…'), 'balasan panjang dipotong');
}
console.log('ok - batas panjang rangkuman');

// --- 6. skrip halaman di DOM tiruan (struktur muse.ai asli) ---
{
  class El {
    constructor(attrs, children, text) { this.attrs = attrs || {}; this.children = children || []; this._text = text || ''; this.tagName = 'DIV'; }
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
    get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
    matches(sel) {
      const rest = sel.replace(/\[[^\]]+\]/g, '').trim();
      if (rest && rest.toLowerCase() !== this.tagName.toLowerCase()) return false; // tag/selector lain: hanya cocok bila tag sama
      const parts = sel.match(/\[[^\]]+\]/g) || [];
      return parts.every((p) => {
        const m = p.match(/^\[([^=\]]+)(?:="([^"]*)")?\]$/);
        return m && (m[2] === undefined ? m[1] in this.attrs : this.attrs[m[1]] === m[2]);
      });
    }
    all() { return this.children.flatMap((c) => [c, ...c.all()]); }
    querySelectorAll(sel) { const list = sel.split(',').map((s) => s.trim()); return this.all().filter((e) => list.some((s) => e.matches(s))); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    cloneNode() { const c = new El({ ...this.attrs }, this.children.map((x) => x.cloneNode()), this._text); c.parent = null; c.children.forEach((x) => { x.parent = c; }); return c; }
    remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); }
  }
  const link = (e) => { e.children.forEach((c) => { c.parent = e; link(c); }); return e; };
  const user = (id, text) => new El({ 'data-message-item': 'true', 'data-message-role': 'user', 'data-message-id': id }, [
    new El({ 'data-message-accessibility-surrogate': '' }, [], 'User message: ' + text),
  ]);
  const asst = (text, busy) => new El({ 'data-message-item': 'true', 'data-message-role': 'assistant' }, [
    new El({ 'data-hatch-assistant-message-body': 'true' }, [
      new El({ 'data-message-accessibility-surrogate': '' }, [], 'Assistant message: ' + text),
      new El({}, [], text),
    ]),
    ...(busy ? [new El({ 'aria-busy': 'true' })] : []),
  ]);
  const tagged = rs.roomTag('Mamen', 'Halo   kru semua');
  function runIn(body, script) {
    const doc = link(new El({}, [body]));
    doc.body = body;
    const fn = new Function('document', 'location', 'window', 'InputEvent', 'Event', 'return ' + script);
    return JSON.parse(fn(doc, { hostname: 'muse.ai' }, {}, function () {}, function () {}));
  }
  const page = (busy) => new El({}, [
    user('u1', 'pertanyaan lama'),
    asst('jawaban lama'),
    user('u2', tagged),
    asst('Halo Mamen,'),
    asst('ini Nami.', busy),
    user('u3', 'pesan lain sesudahnya'),
    asst('bukan untuk room'),
  ]);
  let r = runIn(page(false), rs.buildWorkerReplyScript(tagged));
  assert.strictEqual(r.found, true);
  assert.strictEqual(r.busy, false);
  assert.strictEqual(r.count, 2);
  assert.strictEqual(r.text, 'Halo Mamen,\n\nini Nami.', 'teks tanpa label surrogate, tanpa pesan sesudahnya');
  r = runIn(page(true), rs.buildWorkerReplyScript(tagged));
  assert.strictEqual(r.busy, true, 'masih streaming');
  r = runIn(page(false), rs.buildWorkerReplyScript(rs.roomTag('Mamen', 'tidak ada')));
  assert.strictEqual(r.found, false);
  const probe = runIn(page(false), rs.buildWorkerProbeScript(tagged));
  assert.strictEqual(probe.taggedId, 'u2');
  assert.strictEqual(probe.userCount, 3);
  assert.strictEqual(probe.composerFound, false);
}
console.log('ok - skrip baca balasan (DOM tiruan muse.ai)');

console.log('SEMUA TEST v1.0.4 LULUS');
