package id.koncoku.musemultiaccount;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * MuseBox v0.3.0 — penyimpanan hasil observer halaman (kuota, badge
 * pesan belum dibaca, identitas, jumlah approval) per slot akun.
 *
 * Data ditulis oleh WebActivity lewat JsBridge (MuseBridge) dan dibaca
 * oleh MainActivity untuk ditampilkan di daftar akun. Disimpan di
 * SharedPreferences terpisah ("musebox_quota_v03") supaya tidak
 * bercampur dengan daftar akun di AccountStore. Dihapus per slot
 * lewat clearSlot() saat akun dihapus.
 */
public class QuotaStore {

    private static final String PREFS = "musebox_quota_v03";

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static String key(String kind, int slot) {
        return kind + "_" + slot;
    }

    /* ---------------- kuota ---------------- */

    public static void saveQuota(Context c, int slot, String json) {
        if (json == null) return;
        prefs(c).edit()
                .putString(key("quota", slot), json)
                .putLong(key("quota_time", slot), System.currentTimeMillis())
                .apply();
    }

    public static String loadQuotaJson(Context c, int slot) {
        return prefs(c).getString(key("quota", slot), null);
    }

    public static long loadQuotaTime(Context c, int slot) {
        return prefs(c).getLong(key("quota_time", slot), 0);
    }

    /* ---------------- badge pesan belum dibaca ---------------- */

    public static void setUnread(Context c, int slot, String preview) {
        prefs(c).edit()
                .putBoolean(key("unread", slot), true)
                .putString(key("unread_preview", slot), preview == null ? "" : preview)
                .putLong(key("unread_time", slot), System.currentTimeMillis())
                .apply();
    }

    public static void clearUnread(Context c, int slot) {
        prefs(c).edit()
                .putBoolean(key("unread", slot), false)
                .remove(key("unread_preview", slot))
                .apply();
    }

    public static boolean isUnread(Context c, int slot) {
        return prefs(c).getBoolean(key("unread", slot), false);
    }

    public static String loadUnreadPreview(Context c, int slot) {
        return prefs(c).getString(key("unread_preview", slot), "");
    }

    /* ---------------- identitas + approval (sinyal bonus) ---------------- */

    public static void saveIdentity(Context c, int slot, String name) {
        if (name == null) return;
        prefs(c).edit().putString(key("identity", slot), name).apply();
    }

    public static String loadIdentity(Context c, int slot) {
        return prefs(c).getString(key("identity", slot), null);
    }

    public static void saveApprovals(Context c, int slot, int count) {
        prefs(c).edit().putInt(key("approvals", slot), count).apply();
    }

    public static int loadApprovals(Context c, int slot) {
        return prefs(c).getInt(key("approvals", slot), -1);
    }

    /* ---------------- sesi / VM (sinyal bonus) ---------------- */

    public static void saveSession(Context c, int slot, String json) {
        if (json == null) return;
        prefs(c).edit().putString(key("session", slot), json).apply();
    }

    public static String loadSessionJson(Context c, int slot) {
        return prefs(c).getString(key("session", slot), null);
    }

    /**
     * Baris status sesi untuk daftar akun. Null bila sesi tampak normal
     * (atau belum ada data): hanya masalah yang ditampilkan.
     */
    public static String sessionLine(Context c, int slot) {
        String json = loadSessionJson(c, slot);
        if (json == null) return null;
        try {
            JSONObject o = new JSONObject(json);
            String state = o.optString("state", "");
            if ("signed-out".equals(state)) {
                return c.getString(R.string.sesi_berakhir);
            }
            String vm = o.optString("vmState", "");
            if (vm != null && !vm.isEmpty()) {
                String low = vm.toLowerCase(Locale.getDefault());
                if (low.contains("stop") || low.contains("sleep") || low.contains("suspend")
                        || low.contains("terminat") || low.contains("offline")
                        || low.contains("error") || low.contains("fail")) {
                    return "VM: " + vm;
                }
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    /** Hapus semua data observer untuk satu slot (dipanggil saat akun dihapus). */
    public static void clearSlot(Context c, int slot) {
        prefs(c).edit()
                .remove(key("quota", slot))
                .remove(key("quota_time", slot))
                .remove(key("unread", slot))
                .remove(key("unread_preview", slot))
                .remove(key("unread_time", slot))
                .remove(key("identity", slot))
                .remove(key("approvals", slot))
                .remove(key("session", slot))
                .apply();
    }

    /* ---------------- format baris kuota untuk daftar akun ---------------- */

    private static String trimPct(double v) {
        if (v == Math.floor(v)) return String.valueOf((int) v);
        return String.valueOf(Math.round(v * 10) / 10.0);
    }

    /**
     * Satu baris ringkas, contoh (ID):
     * "Pro • Mingguan 42% • reset 7 Des • Tambahan 10% used • sync 21.30"
     * Mengembalikan null bila belum ada data kuota tersimpan.
     */
    public static String quotaLine(Context c, int slot) {
        String json = loadQuotaJson(c, slot);
        if (json == null) return null;
        try {
            JSONObject o = new JSONObject(json);
            StringBuilder sb = new StringBuilder();
            String plan = o.optString("planName", "");
            double weekly = o.optDouble("weeklyUsedPercent", -1);
            String reset = o.optString("weeklyResetText", "");
            double add = o.optDouble("additionalUsedPercent", -1);
            String addLeft = o.optString("additionalLeftText", "");
            boolean permanent = o.optBoolean("additionalPermanent", false);

            if (plan != null && !plan.isEmpty()) {
                sb.append(plan).append(" • ");
            }
            if (weekly >= 0) {
                sb.append(c.getString(R.string.kuota_mingguan)).append(" ")
                        .append(trimPct(weekly)).append("%");
                if (reset != null && !reset.isEmpty()) {
                    sb.append(" • ").append(c.getString(R.string.kuota_reset)).append(" ").append(reset);
                }
            }
            if (add >= 0) {
                if (sb.length() > 0) sb.append(" • ");
                sb.append(c.getString(R.string.kuota_tambahan)).append(" ")
                        .append(trimPct(add)).append("% ")
                        .append(c.getString(R.string.kuota_used));
                if (addLeft != null && !addLeft.isEmpty()) {
                    sb.append(" (").append(addLeft).append(")");
                } else if (permanent) {
                    sb.append(" (").append(c.getString(R.string.kuota_permanen)).append(")");
                }
            }
            int approvals = loadApprovals(c, slot);
            if (approvals > 0) {
                if (sb.length() > 0) sb.append(" • ");
                sb.append(c.getString(R.string.kuota_approval)).append(" (").append(approvals).append(")");
            }
            if (sb.length() == 0) return null;
            long t = loadQuotaTime(c, slot);
            if (t > 0) {
                SimpleDateFormat f = new SimpleDateFormat("HH.mm", Locale.getDefault());
                sb.append(" • ").append(c.getString(R.string.kuota_sync)).append(" ")
                        .append(f.format(new Date(t)));
            }
            return sb.toString();
        } catch (Exception e) {
            return null;
        }
    }
}
