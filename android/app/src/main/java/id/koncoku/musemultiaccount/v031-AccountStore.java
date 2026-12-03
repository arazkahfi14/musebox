package id.koncoku.musemultiaccount;

import android.app.ActivityManager;
import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Tiap akun punya slot tetap 0-9; slot menentukan proses (:webN)
 * dan direktori data WebView (app_webview_accN), jadi menghapus
 * akun tidak pernah menggeser data akun lain.
 *
 * v0.3.0: tiap akun boleh punya "jobdesk" (teks bebas, boleh kosong).
 * Jobdesk disimpan di objek JSON akun yang sama, jadi ikut tersimpan
 * dan ikut terhapus bersama akun. Nama persona yang disarankan saat
 * menambah akun: Luffy, Zoro, Nami, Usopp, Robin, Brook, Jinbei.
 *
 * v0.3.1: tambah rename(), pencatat buka (openCount + lastOpened,
 * untuk footer kartu "Nx dibuka • Dibuka ..."), dan resetSession()
 * (hapus sesi slot itu saja, akun tetap ada).
 */
public class AccountStore {

    private static final String PREFS = "muse_accounts";
    private static final String KEY = "accounts_json";

    public static final int MAX = 10;

    public static final String[] COLORS = {
            "#5B8DEF", "#2BB673", "#F2994A", "#9B51E0", "#EB5757",
            "#F06292", "#00ACC1", "#7CB342", "#8D6E63", "#5C6BC0"
    };

    public static List<JSONObject> load(Context c) {
        List<JSONObject> out = new ArrayList<>();
        try {
            String raw = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "[]");
            JSONArray arr = new JSONArray(raw);
            for (int i = 0; i < arr.length(); i++) {
                out.add(arr.getJSONObject(i));
            }
        } catch (Exception ignored) {
        }

        // Urutkan berdasarkan slot agar tampilan stabil.
        for (int i = 0; i < out.size(); i++) {
            for (int j = i + 1; j < out.size(); j++) {
                if (out.get(j).optInt("slot", 99) < out.get(i).optInt("slot", 99)) {
                    JSONObject t = out.get(i);
                    out.set(i, out.get(j));
                    out.set(j, t);
                }
            }
        }
        return out;
    }

    public static void save(Context c, List<JSONObject> list) {
        JSONArray arr = new JSONArray();
        for (JSONObject o : list) {
            arr.put(o);
        }
        c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putString(KEY, arr.toString()).apply();
    }

    /** Tambah akun baru di slot kosong pertama. Mengembalikan slot, atau -1 bila penuh. */
    public static int add(Context c, String name) {
        return add(c, name, "");
    }

    /** Tambah akun baru di slot kosong pertama, dengan jobdesk (boleh kosong). */
    public static int add(Context c, String name, String jobdesk) {
        List<JSONObject> list = load(c);
        if (list.size() >= MAX) {
            return -1;
        }

        boolean[] used = new boolean[MAX];
        for (JSONObject o : list) {
            int s = o.optInt("slot", -1);
            if (s >= 0 && s < MAX) {
                used[s] = true;
            }
        }

        int slot = -1;
        for (int i = 0; i < MAX; i++) {
            if (!used[i]) {
                slot = i;
                break;
            }
        }
        if (slot < 0) {
            return -1;
        }

        try {
            JSONObject o = new JSONObject();
            o.put("id", UUID.randomUUID().toString());
            o.put("slot", slot);
            o.put("name", name);
            o.put("jobdesk", jobdesk == null ? "" : jobdesk);
            o.put("color", COLORS[slot % COLORS.length]);
            list.add(o);
            save(c, list);
            return slot;
        } catch (Exception e) {
            return -1;
        }
    }

    /** Ubah jobdesk akun di slot tertentu (teks bebas, boleh dikosongkan). */
    public static void updateJobdesk(Context c, int slot, String jobdesk) {
        List<JSONObject> list = load(c);
        for (JSONObject o : list) {
            if (o.optInt("slot", -1) == slot) {
                try {
                    o.put("jobdesk", jobdesk == null ? "" : jobdesk);
                } catch (Exception ignored) {
                }
                break;
            }
        }
        save(c, list);
    }

    /** v0.3.1: ubah nama akun di slot tertentu (menu ⋮ → Ubah Nama). */
    public static void rename(Context c, int slot, String name) {
        if (name == null || name.trim().isEmpty()) return;
        List<JSONObject> list = load(c);
        for (JSONObject o : list) {
            if (o.optInt("slot", -1) == slot) {
                try {
                    o.put("name", name.trim());
                } catch (Exception ignored) {
                }
                break;
            }
        }
        save(c, list);
    }

    /** v0.3.1: catat satu kali buka akun (dipanggil MainActivity.openAccount).
     * openCount naik 1, lastOpened = sekarang (epoch ms). */
    public static void recordOpen(Context c, int slot) {
        List<JSONObject> list = load(c);
        for (JSONObject o : list) {
            if (o.optInt("slot", -1) == slot) {
                try {
                    o.put("openCount", o.optInt("openCount", 0) + 1);
                    o.put("lastOpened", System.currentTimeMillis());
                } catch (Exception ignored) {
                }
                break;
            }
        }
        save(c, list);
    }

    /** v0.3.1: berapa kali akun ini dibuka (0 bila belum pernah). */
    public static int openCount(Context c, int slot) {
        List<JSONObject> list = load(c);
        for (JSONObject o : list) {
            if (o.optInt("slot", -1) == slot) {
                return o.optInt("openCount", 0);
            }
        }
        return 0;
    }

    /** v0.3.1: kapan terakhir akun ini dibuka (epoch ms, 0 bila belum pernah). */
    public static long lastOpened(Context c, int slot) {
        List<JSONObject> list = load(c);
        for (JSONObject o : list) {
            if (o.optInt("slot", -1) == slot) {
                return o.optLong("lastOpened", 0);
            }
        }
        return 0;
    }

    /**
     * v0.3.1: reset sesi SATU slot saja (menu ⋮ → Reset Sesi).
     * Menghapus data observer (kuota/badge/identitas/sesi) + direktori
     * data WebView slot itu, lalu mematikan proses WebView-nya.
     * Akun (nama + jobdesk) TETAP ada di daftar.
     */
    public static void resetSession(Context c, int slot) {
        QuotaStore.clearSlot(c, slot);
        try {
            ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            if (am != null) {
                am.killBackgroundProcesses(c.getPackageName());
            }
        } catch (Exception ignored) {
        }
        deleteDir(new File(c.getApplicationInfo().dataDir, "app_webview_acc" + slot));
    }

    /** Hapus akun di slot tertentu, termasuk seluruh data login WebView slot itu. */
    public static void delete(Context c, int slot) {
        List<JSONObject> list = load(c);
        boolean removed = false;
        for (int i = 0; i < list.size(); i++) {
            if (list.get(i).optInt("slot", -1) == slot) {
                list.remove(i);
                removed = true;
                break;
            }
        }
        if (!removed) {
            return;
        }
        save(c, list);

        // Hapus juga data observer (kuota, badge) milik slot ini.
        QuotaStore.clearSlot(c, slot);

        // Matikan proses WebView slot itu (kalau sedang jalan di background),
        // lalu hapus direktori datanya supaya akun baru di slot ini mulai bersih.
        try {
            ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            if (am != null) {
                am.killBackgroundProcesses(c.getPackageName());
            }
        } catch (Exception ignored) {
        }

        deleteDir(new File(c.getApplicationInfo().dataDir, "app_webview_acc" + slot));
    }

    private static void deleteDir(File d) {
        if (d == null || !d.exists()) {
            return;
        }
        if (d.isDirectory()) {
            File[] children = d.listFiles();
            if (children != null) {
                for (File child : children) {
                    deleteDir(child);
                }
            }
        }
        d.delete();
    }
}
