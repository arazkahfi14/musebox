package id.koncoku.musemultiaccount;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.os.Build;

import java.util.Locale;

/**
 * Bahasa aplikasi (ID/EN) yang dipilih pengguna.
 * Disimpan di SharedPreferences "muse_settings" agar tidak reset saat
 * aplikasi ditutup. Diterapkan lewat attachBaseContext, sebelum
 * activity dibuat, jadi SEMUA string dari resources mengikuti bahasa
 * yang dipilih. Tidak menyentuh logika slot/proses WebActivity sama
 * sekali.
 */
public final class LocaleHelper {
    private static final String PREFS = "muse_settings";
    private static final String KEY_LANG = "lang";
    public static final String LANG_ID = "id";
    public static final String LANG_EN = "en";
    public static final String DEFAULT_LANG = LANG_ID;

    private LocaleHelper() {
    }

    public static String getLanguage(Context c) {
        String lang = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .getString(KEY_LANG, DEFAULT_LANG);
        return LANG_EN.equals(lang) ? LANG_EN : LANG_ID;
    }

    public static void setLanguage(Context c, String lang) {
        if (!LANG_EN.equals(lang) && !LANG_ID.equals(lang)) {
            lang = DEFAULT_LANG;
        }
        SharedPreferences prefs = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_LANG, lang).apply();
    }

    /** Bungkus context dengan locale pilihan pengguna (minSdk 29, jadi setLocale aman). */
    public static Context wrap(Context base) {
        Locale locale = new Locale(getLanguage(base));
        Locale.setDefault(locale);
        Configuration config = new Configuration(base.getResources().getConfiguration());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN_MR1) {
            config.setLocale(locale);
        } else {
            config.locale = locale;
        }
        return base.createConfigurationContext(config);
    }
}
