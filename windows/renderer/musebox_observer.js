/* MuseBox v0.3.0 — page observer for muse.ai.
 *
 * Runs inside the account WebView (Android) or WebContentsView (Windows).
 * It does four things:
 *   1. Quota sync: reads the subscription quota, first via the Next.js
 *      RSC "fetchSubscriptionAction" server action, then via a DOM
 *      fallback on the "Usage" section of the page.
 *   2. Badge signal: watches for new assistant messages with a
 *      MutationObserver and hooks window.Notification.
 *   3. Identity: reads the account display name from the page title.
 *   4. Approvals: reads the approval count from the status panel.
 *   5. Session: reads /api/session (401 = signed out, else vm_state /
 *      vm_name when present).
 *
 * Results are delivered to the native bridge (window.MuseBridge on
 * Android) when present, and ALWAYS mirrored to window.__musebox*
 * globals (polled by the Windows/Electron build).
 *
 * Everything is wrapped in try/catch: this script must never break the
 * page. It is injected on every page load; the install guard below
 * prevents double installation.
 */
(function () {
    'use strict';
    if (window.__museboxObserverInstalled) return;
    window.__museboxObserverInstalled = true;

    // Fallback Next-Action id (40 hex chars). The live id is searched in
    // the page's JS chunks first; this value is only a last resort.
    var FALLBACK_ACTION_ID = '406cd44441421b58cea8309747129141947de9f499';

    /* ---------------- sinks ---------------- */

    function emitQuota(obj) {
        try { window.__museboxQuota = obj; } catch (e) {}
        try {
            if (window.MuseBridge && window.MuseBridge.onQuota) {
                window.MuseBridge.onQuota(JSON.stringify(obj));
            }
        } catch (e) {}
    }

    function emitUnread(preview) {
        var p = (preview || '').toString();
        try { window.__museboxUnread = { preview: p, at: Date.now() }; } catch (e) {}
        try {
            if (window.MuseBridge && window.MuseBridge.onUnread) {
                window.MuseBridge.onUnread(p);
            }
        } catch (e) {}
    }

    function emitIdentity(name) {
        try { window.__museboxIdentity = name; } catch (e) {}
        try {
            if (window.MuseBridge && window.MuseBridge.onIdentity) {
                window.MuseBridge.onIdentity(name);
            }
        } catch (e) {}
    }

    function emitApprovals(n) {
        try { window.__museboxApprovals = n; } catch (e) {}
        try {
            if (window.MuseBridge && window.MuseBridge.onApprovals) {
                window.MuseBridge.onApprovals(n);
            }
        } catch (e) {}
    }

    function emitSession(s) {
        try { window.__museboxSession = s; } catch (e) {}
        try {
            if (window.MuseBridge && window.MuseBridge.onSession) {
                window.MuseBridge.onSession(JSON.stringify(s));
            }
        } catch (e) {}
    }

    /* ---------------- quota: RSC path ---------------- */

    function fmtDate(ms) {
        try {
            return new Date(ms).toLocaleDateString(navigator.language || 'id-ID', { day: 'numeric', month: 'short' });
        } catch (e) {
            try { return new Date(ms).toDateString(); } catch (e2) { return ''; }
        }
    }

    // Extract the "subscription" object out of an RSC payload. The payload
    // may carry the JSON string-escaped (\"subscription\"), so both the raw
    // and the unescaped text are tried. A small brace matcher pulls the
    // object out; JSON.parse does the rest.
    function findSubscriptionObject(text) {
        var hay = text;
        var start = hay.indexOf('"subscription"');
        if (start < 0) {
            hay = text.replace(/\\"/g, '"');
            start = hay.indexOf('"subscription"');
            if (start < 0) return null;
        }
        var colon = hay.indexOf(':', start);
        var brace = hay.indexOf('{', colon);
        if (brace < 0) return null;
        var depth = 0;
        var inStr = false;
        var esc = false;
        for (var i = brace; i < hay.length; i++) {
            var ch = hay.charAt(i);
            if (inStr) {
                if (esc) esc = false;
                else if (ch === '\\') esc = true;
                else if (ch === '"') inStr = false;
            } else {
                if (ch === '"') inStr = true;
                else if (ch === '{') depth++;
                else if (ch === '}') {
                    depth--;
                    if (depth === 0) {
                        try { return JSON.parse(hay.slice(brace, i + 1)); } catch (e) { return null; }
                    }
                }
            }
        }
        return null;
    }

    function pickFields(sub) {
        var out = {
            planName: null,
            weeklyUsedPercent: -1,
            weeklyResetText: null,
            weeklyResetAt: null,
            additionalUsedPercent: -1,
            additionalLeftText: null,
            additionalPermanent: false
        };
        if (!sub || typeof sub !== 'object') return out;
        var usage = sub.usage || {};
        if (typeof usage.percentUsed === 'number') out.weeklyUsedPercent = usage.percentUsed;
        if (typeof usage.resetsAt === 'number') {
            out.weeklyResetAt = usage.resetsAt * 1000;
            out.weeklyResetText = fmtDate(out.weeklyResetAt);
        }
        if (typeof sub.statusSubtitle === 'string' && !out.weeklyResetAt) {
            var sm = sub.statusSubtitle.match(/resets?\s+on\s+(.+)/i);
            out.weeklyResetText = sm ? sm[1].trim() : sub.statusSubtitle;
        }
        if (typeof sub.usageRowValueLabel === 'string') {
            var pm = sub.usageRowValueLabel.match(/(\d+(?:\.\d+)?)\s*%/);
            if (pm) out.weeklyUsedPercent = parseFloat(pm[1]);
        }
        if (typeof sub.usageRowLabel === 'string' && sub.usageRowLabel) out.planName = sub.usageRowLabel;
        if (sub.tier && typeof sub.tier.name === 'string' && sub.tier.name) out.planName = sub.tier.name;
        if (typeof sub.topupRowValueLabel === 'string') {
            var qm = sub.topupRowValueLabel.match(/(\d+(?:\.\d+)?)\s*%/);
            if (qm) out.additionalUsedPercent = parseFloat(qm[1]);
            var lm = sub.topupRowValueLabel.match(/\(([^)]*left[^)]*)\)/i);
            if (lm) out.additionalLeftText = lm[1].trim();
            if (/never\s+expires/i.test(sub.topupRowValueLabel)) out.additionalPermanent = true;
        }
        if (typeof sub.topupTotal === 'number' && typeof sub.topupBalance === 'number' && sub.topupTotal > 0) {
            out.additionalUsedPercent = Math.round((1 - sub.topupBalance / sub.topupTotal) * 1000) / 10;
        }
        if (typeof sub.topupRowLabel === 'string' && sub.topupRowLabel) {
            if (/never\s+expires/i.test(sub.topupRowLabel)) out.additionalPermanent = true;
        }
        return out;
    }

    // Find the Next-Action id of "fetchSubscriptionAction": first in inline
    // scripts, then in the fetched /_next/static chunks (the hex id closest
    // to the action name wins). Falls back to FALLBACK_ACTION_ID.
    var actionIdCache = null;
    function findActionId(callback) {
        if (actionIdCache) { callback(actionIdCache); return; }
        try {
            var inline = document.querySelectorAll('script:not([src])');
            for (var i = 0; i < inline.length; i++) {
                var t = inline[i].textContent || '';
                if (t.indexOf('fetchSubscriptionAction') >= 0) {
                    var m = t.match(/([0-9a-f]{40,42})/);
                    if (m) { actionIdCache = m[1]; callback(m[1]); return; }
                }
            }
        } catch (e) {}
        var chunks = [];
        try {
            var srcs = document.querySelectorAll('script[src*="_next/static"]');
            for (var j = 0; j < srcs.length; j++) chunks.push(srcs[j].src);
        } catch (e) {}
        var idx = 0;
        function nextChunk() {
            if (idx >= chunks.length) { callback(FALLBACK_ACTION_ID); return; }
            var url = chunks[idx++];
            fetch(url, { credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(function (txt) {
                var pos = txt.indexOf('fetchSubscriptionAction');
                if (pos >= 0) {
                    var re = /[0-9a-f]{40,42}/g;
                    var best = null;
                    var bestDist = Infinity;
                    var mm;
                    while ((mm = re.exec(txt))) {
                        var d = Math.abs(mm.index - pos);
                        if (d < bestDist) { bestDist = d; best = mm[0]; }
                    }
                    if (best) { actionIdCache = best; callback(best); return; }
                }
                nextChunk();
            }).catch(function () { nextChunk(); });
        }
        if (chunks.length) nextChunk();
        else callback(FALLBACK_ACTION_ID);
    }

    /* ---------------- quota: DOM fallback ---------------- */

    function domQuota() {
        try {
            var text = document.body ? document.body.innerText : '';
            if (!text) return null;
            var lines = text.split('\n');
            var start = -1;
            for (var i = 0; i < lines.length; i++) {
                if (/^\s*usage\s*$/i.test(lines[i])) { start = i; break; }
            }
            if (start < 0) return null;
            var section = [];
            for (var j = start + 1; j < lines.length; j++) {
                if (/^\s*(language|appearance|meta account|redeem invite code)\s*$/i.test(lines[j])) break;
                section.push(lines[j]);
            }
            var weekly = [];
            var additional = [];
            var inAdd = false;
            for (var k = 0; k < section.length; k++) {
                if (/additional tokens/i.test(section[k])) { inAdd = true; continue; }
                (inAdd ? additional : weekly).push(section[k]);
            }
            var out = {
                planName: null,
                weeklyUsedPercent: -1,
                weeklyResetText: null,
                weeklyResetAt: null,
                additionalUsedPercent: -1,
                additionalLeftText: null,
                additionalPermanent: false
            };
            var wtext = weekly.join('\n');
            var wm = wtext.match(/(\d{1,3})%\s*used/);
            if (wm) out.weeklyUsedPercent = parseFloat(wm[1]);
            var rm = wtext.match(/weekly\s+limit\s+resets?(?:\s+on)?\s+([^\n]+)/i);
            if (rm) out.weeklyResetText = rm[1].trim();
            var atext = additional.join('\n');
            if (atext) {
                var am = atext.match(/(\d{1,3})%\s*used/);
                if (am) out.additionalUsedPercent = parseFloat(am[1]);
                var lm = atext.match(/\(([^)]*left[^)]*)\)/i);
                if (lm) out.additionalLeftText = lm[1].trim();
                if (/never\s+expires/i.test(atext)) out.additionalPermanent = true;
            }
            if (out.weeklyUsedPercent < 0 && out.additionalUsedPercent < 0) return null;
            return out;
        } catch (e) {
            return null;
        }
    }

    /* ---------------- quota: driver ---------------- */

    function runQuotaFetch() {
        findActionId(function (id) {
            fetch('/', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Next-Action': id,
                    'Accept': 'text/x-component',
                    'Content-Type': 'text/plain;charset=UTF-8'
                },
                body: JSON.stringify([{ includeAgreement: false }])
            }).then(function (r) { return r.text(); }).then(function (txt) {
                var sub = findSubscriptionObject(txt);
                var res = sub ? pickFields(sub) : null;
                if (!res || (res.weeklyUsedPercent < 0 && res.additionalUsedPercent < 0)) {
                    res = domQuota() || res;
                }
                if (res) { res.lastSyncAt = Date.now(); emitQuota(res); }
            }).catch(function () {
                var res = domQuota();
                if (res) { res.lastSyncAt = Date.now(); emitQuota(res); }
            });
        });
    }

    /* ---------------- badge: new assistant messages ---------------- */

    function countAssistant() {
        try {
            return document.querySelectorAll(
                '[aria-label*="Assistant message" i], [data-testid*="assistant-message" i]'
            ).length;
        } catch (e) {
            return 0;
        }
    }

    function newestAssistantPreview() {
        try {
            var els = document.querySelectorAll(
                '[aria-label*="Assistant message" i], [data-testid*="assistant-message" i]'
            );
            if (!els.length) return '';
            var t = (els[els.length - 1].innerText || '').replace(/\s+/g, ' ').trim();
            return t.slice(0, 140);
        } catch (e) {
            return '';
        }
    }

    var assistantCount = -1;
    setTimeout(function () { assistantCount = countAssistant(); }, 2500);

    var badgeDebounce = null;
    try {
        var badgeObserver = new MutationObserver(function () {
            if (badgeDebounce) return;
            badgeDebounce = setTimeout(function () {
                badgeDebounce = null;
                if (assistantCount < 0) { assistantCount = countAssistant(); return; }
                var now = countAssistant();
                if (now > assistantCount) {
                    assistantCount = now;
                    emitUnread(newestAssistantPreview());
                    // Quota usually moves after a chat request: re-sync.
                    setTimeout(runQuotaFetch, 2200);
                } else if (now < assistantCount) {
                    assistantCount = now;
                }
                checkIdentity();
                checkApprovals();
            }, 400);
        });
        if (document.documentElement) {
            badgeObserver.observe(document.documentElement, { childList: true, subtree: true });
        }
    } catch (e) {}

    /* ---------------- badge: Notification hook ---------------- */

    try {
        if (typeof window.Notification === 'function') {
            var OrigNotification = window.Notification;
            var WrappedNotification = function (title, opts) {
                try {
                    emitUnread((opts && opts.body) ? opts.body : (title || ''));
                } catch (e) {}
                return Reflect.construct(OrigNotification, [title, opts], WrappedNotification);
            };
            WrappedNotification.prototype = OrigNotification.prototype;
            WrappedNotification.permission = OrigNotification.permission;
            if (OrigNotification.requestPermission) {
                WrappedNotification.requestPermission = OrigNotification.requestPermission.bind(OrigNotification);
            }
            try {
                if ('maxActions' in OrigNotification) WrappedNotification.maxActions = OrigNotification.maxActions;
            } catch (e) {}
            window.Notification = WrappedNotification;
        }
    } catch (e) {}

    /* ---------------- identity + approvals (bonus signals) ---------------- */

    var lastIdentity = null;
    function checkIdentity() {
        var name = null;
        try {
            var m = (document.title || '').match(/Chat\s*[—\-]\s*(.+)$/i);
            if (m) name = m[1].trim();
        } catch (e) {}
        if (!name) {
            try {
                var el = document.querySelector('[data-testid*="identity" i]');
                if (el && el.textContent) name = el.textContent.trim();
            } catch (e) {}
        }
        if (name && name !== lastIdentity) {
            lastIdentity = name;
            emitIdentity(name);
        }
    }

    var lastApprovals = -1;
    function checkApprovals() {
        try {
            var panel = document.querySelector('[data-testid="hatch-status-panel-sliding-surface"]');
            if (!panel) return;
            var m = (panel.innerText || '').match(/Approvals?\s*\(?(\d+)\)?/i);
            if (m) {
                var n = parseInt(m[1], 10);
                if (n !== lastApprovals) {
                    lastApprovals = n;
                    emitApprovals(n);
                }
            }
        } catch (e) {}
    }

    /* ---------------- session / VM status (bonus signal) ---------------- */

    // Status sesi dibaca dari /api/session (endpoint yang sama dipakai
    // aplikasi Muse untuk mengetahui kondisi sesi/VM). 401 = sesi sudah
    // berakhir (harus login ulang). Bila ada, vm_state/vm_name ikut
    // dibaca. Gagal jaringan diam-diam diabaikan (bukan tanda logout).
    function findKeyDeep(obj, key) {
        if (!obj || typeof obj !== 'object') return null;
        if (typeof obj[key] === 'string') return obj[key];
        for (var k in obj) {
            if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
            var v = findKeyDeep(obj[k], key);
            if (v) return v;
        }
        return null;
    }

    var lastSessionKey = '';
    function checkSession() {
        try {
            fetch('/api/session', { credentials: 'same-origin' }).then(function (r) {
                if (r.status === 401) {
                    var s = { state: 'signed-out', vmState: null, vmName: null, at: Date.now() };
                    var key = 'signed-out';
                    if (key !== lastSessionKey) { lastSessionKey = key; emitSession(s); }
                    return;
                }
                if (!r.ok) return;
                r.text().then(function (txt) {
                    var vmState = null;
                    var vmName = null;
                    try {
                        var obj = JSON.parse(txt);
                        vmState = findKeyDeep(obj, 'vm_state') || findKeyDeep(obj, 'vmState');
                        vmName = findKeyDeep(obj, 'vm_name') || findKeyDeep(obj, 'vmName');
                    } catch (e) {
                        var m1 = txt.match(/"vm_state"\s*:\s*"([^"]*)"/);
                        if (m1) vmState = m1[1];
                        var m2 = txt.match(/"vm_name"\s*:\s*"([^"]*)"/);
                        if (m2) vmName = m2[1];
                    }
                    var s2 = { state: 'ok', vmState: vmState, vmName: vmName, at: Date.now() };
                    var key2 = 'ok|' + (vmState || '') + '|' + (vmName || '');
                    if (key2 !== lastSessionKey) { lastSessionKey = key2; emitSession(s2); }
                }).catch(function () {});
            }).catch(function () {});
        } catch (e) {}
    }

    /* ---------------- schedule ---------------- */

    setTimeout(function () {
        runQuotaFetch();
        checkIdentity();
        checkApprovals();
        checkSession();
    }, 1400);

    setInterval(function () {
        checkIdentity();
        checkApprovals();
    }, 5000);

    setInterval(checkSession, 30000);

    // Manual trigger for the native side (activity resume / manual refresh).
    window.__museboxSyncQuota = function () {
        try { runQuotaFetch(); } catch (e) {}
    };
})();
