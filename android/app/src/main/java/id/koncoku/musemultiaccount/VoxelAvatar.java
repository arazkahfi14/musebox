package id.koncoku.musemultiaccount;

/**
 * Avatar voxel per huruf pertama nama akun (konsep MuseBox #3 Voxel Pixel).
 * Warna ditentukan hurufnya saja -- bukan slot -- jadi akun baru dengan
 * huruf awal yang sama selalu dapat warna yang sama dan bisa ditebak.
 * Asetnya PNG nyata di res/drawable/avatar_<huruf>.png, dibuat oleh
 * tools/gen_voxel_assets.py (kubus oblique 5x7, warna golden-angle).
 * Huruf di luar A-Z/0-9 memakai avatar_default ("?").
 */
public final class VoxelAvatar {
    private VoxelAvatar() {
    }

    private static final int[] LETTERS = {
            R.drawable.avatar_a, R.drawable.avatar_b, R.drawable.avatar_c,
            R.drawable.avatar_d, R.drawable.avatar_e, R.drawable.avatar_f,
            R.drawable.avatar_g, R.drawable.avatar_h, R.drawable.avatar_i,
            R.drawable.avatar_j, R.drawable.avatar_k, R.drawable.avatar_l,
            R.drawable.avatar_m, R.drawable.avatar_n, R.drawable.avatar_o,
            R.drawable.avatar_p, R.drawable.avatar_q, R.drawable.avatar_r,
            R.drawable.avatar_s, R.drawable.avatar_t, R.drawable.avatar_u,
            R.drawable.avatar_v, R.drawable.avatar_w, R.drawable.avatar_x,
            R.drawable.avatar_y, R.drawable.avatar_z
    };

    private static final int[] DIGITS = {
            R.drawable.avatar_0, R.drawable.avatar_1, R.drawable.avatar_2,
            R.drawable.avatar_3, R.drawable.avatar_4, R.drawable.avatar_5,
            R.drawable.avatar_6, R.drawable.avatar_7, R.drawable.avatar_8,
            R.drawable.avatar_9
    };

    /** Drawable avatar untuk sebuah nama akun (huruf pertama, kapital). */
    public static int drawableFor(String name) {
        char c = '?';
        if (name != null) {
            String t = name.trim();
            if (!t.isEmpty()) {
                c = Character.toUpperCase(t.charAt(0));
            }
        }
        if (c >= 'A' && c <= 'Z') {
            return LETTERS[c - 'A'];
        }
        if (c >= '0' && c <= '9') {
            return DIGITS[c - '0'];
        }
        return R.drawable.avatar_default;
    }
}
