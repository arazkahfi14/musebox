package id.koncoku.musemultiaccount;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.os.Bundle;
import android.text.InputType;
import android.view.LayoutInflater;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.List;

/**
 * Daftar akun MuseBox (beranda).
 *
 * v0.3.0: tiap baris akun menampilkan jobdesk (bila diisi), baris
 * kuota dari sinkron terakhir, dan penanda pesan belum dibaca
 * (titik merah + cuplikan pesan). Jobdesk diisi saat menambah akun
 * atau lewat tekan-lama pada baris akun. Nama persona yang
 * disarankan: Luffy, Zoro, Nami, Usopp, Robin, Brook, Jinbei.
 */
public class MainActivity extends Activity {

    private LinearLayout listContainer;
    private Button addButton;
    private TextView emptyText;

    @Override
    protected void attachBaseContext(Context newBase) {
        super.attachBaseContext(LocaleHelper.wrap(newBase));
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);
        listContainer = findViewById(R.id.account_list);
        addButton = findViewById(R.id.add_account_button);
        emptyText = findViewById(R.id.empty_text);
        addButton.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showAddDialog();
            }
        });
        findViewById(R.id.settings_button).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showSettingsDialog();
            }
        });
        render();
    }

    @Override
    protected void onResume() {
        super.onResume();
        render();
    }

    private void render() {
        List<JSONObject> accounts = AccountStore.load(this);
        listContainer.removeAllViews();
        emptyText.setVisibility(accounts.isEmpty() ? View.VISIBLE : View.GONE);
        LayoutInflater inflater = LayoutInflater.from(this);
        for (int i = 0; i < accounts.size(); i++) {
            final JSONObject account = accounts.get(i);
            final int slot = account.optInt("slot", i);
            final String name = account.optString("name", "Akun");
            final String jobdesk = account.optString("jobdesk", "");

            View row = inflater.inflate(R.layout.item_account, listContainer, false);
            ImageView avatar = row.findViewById(R.id.avatar);
            avatar.setImageResource(VoxelAvatar.drawableFor(name));
            avatar.setContentDescription(name);

            ((TextView) row.findViewById(R.id.account_name)).setText(name);

            // v0.3.0: jobdesk di bawah nama (sembunyi bila kosong).
            TextView jobdeskView = row.findViewById(R.id.account_jobdesk);
            if (jobdesk != null && !jobdesk.trim().isEmpty()) {
                jobdeskView.setText(jobdesk.trim());
                jobdeskView.setVisibility(View.VISIBLE);
            } else {
                jobdeskView.setVisibility(View.GONE);
            }

            // v0.3.0: baris kuota dari sinkron terakhir (sembunyi bila belum ada).
            TextView quotaView = row.findViewById(R.id.account_quota);
            String quotaLine = QuotaStore.quotaLine(this, slot);
            if (quotaLine != null) {
                quotaView.setText(quotaLine);
                quotaView.setVisibility(View.VISIBLE);
            } else {
                quotaView.setVisibility(View.GONE);
            }

            // v0.3.0: penanda pesan belum dibaca (titik merah + cuplikan).
            TextView unreadView = row.findViewById(R.id.account_unread);
            View unreadDot = row.findViewById(R.id.unread_dot);
            if (QuotaStore.isUnread(this, slot)) {
                String preview = QuotaStore.loadUnreadPreview(this, slot);
                String text = getString(R.string.pesan_baru);
                if (preview != null && !preview.trim().isEmpty()) {
                    String shortPreview = preview.trim();
                    if (shortPreview.length() > 60) {
                        shortPreview = shortPreview.substring(0, 60) + "…";
                    }
                    text += " " + shortPreview;
                }
                unreadView.setText(text);
                unreadView.setVisibility(View.VISIBLE);
                unreadDot.setVisibility(View.VISIBLE);
            } else {
                unreadView.setVisibility(View.GONE);
                unreadDot.setVisibility(View.GONE);
            }

            // v0.3.0: bila ada masalah sesi (mis. sesi berakhir), tampilkan
            // itu di baris sub menggantikan ajakan buka — lebih penting.
            String sessionProblem = QuotaStore.sessionLine(this, slot);
            if (sessionProblem != null) {
                ((TextView) row.findViewById(R.id.account_sub)).setText(sessionProblem);
            } else {
                ((TextView) row.findViewById(R.id.account_sub)).setText("Slot " + slot + " · " + getString(R.string.ketuk_untuk_membuka));
            }

            row.findViewById(R.id.delete_button).setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    confirmDelete(slot, name);
                }
            });
            row.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    openAccount(slot, name);
                }
            });
            // v0.3.0: tekan-lama = edit jobdesk akun ini.
            row.setOnLongClickListener(new View.OnLongClickListener() {
                @Override
                public boolean onLongClick(View v) {
                    showJobdeskDialog(slot, name, jobdesk);
                    return true;
                }
            });
            listContainer.addView(row);
        }

        boolean canAdd = accounts.size() < AccountStore.MAX;
        addButton.setEnabled(canAdd);
        addButton.setAlpha(canAdd ? 1f : 0.5f);
    }

    private void showAddDialog() {
        if (AccountStore.load(this).size() >= AccountStore.MAX) {
            Toast.makeText(this, R.string.maks_akun, Toast.LENGTH_SHORT).show();
            return;
        }

        // v0.3.0: nama + saran persona + jobdesk (opsional) dalam satu dialog.
        LinearLayout container = new LinearLayout(this);
        container.setOrientation(LinearLayout.VERTICAL);
        int pad = (int) (16 * getResources().getDisplayMetrics().density);
        container.setPadding(pad, pad, pad, pad);

        final EditText nameInput = new EditText(this);
        nameInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        nameInput.setHint(R.string.nama_akun);
        nameInput.setTextColor(getResources().getColor(R.color.text_primary));
        nameInput.setHintTextColor(getResources().getColor(R.color.text_muted));
        container.addView(nameInput);

        TextView personaHint = new TextView(this);
        personaHint.setText(R.string.persona_hint);
        personaHint.setTextColor(getResources().getColor(R.color.text_muted));
        personaHint.setTextSize(12);
        personaHint.setPadding(0, pad / 2, 0, pad / 2);
        container.addView(personaHint);

        final EditText jobdeskInput = new EditText(this);
        jobdeskInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        jobdeskInput.setHint(R.string.jobdesk_hint);
        jobdeskInput.setTextColor(getResources().getColor(R.color.text_primary));
        jobdeskInput.setHintTextColor(getResources().getColor(R.color.text_muted));
        container.addView(jobdeskInput);

        new AlertDialog.Builder(this)
                .setTitle(R.string.tambah_akun)
                .setView(container)
                .setPositiveButton(R.string.tambah, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        String name = nameInput.getText().toString().trim();
                        if (name.isEmpty()) {
                            name = getString(R.string.akun_default,
                                    AccountStore.load(MainActivity.this).size() + 1);
                        }
                        String jobdesk = jobdeskInput.getText().toString().trim();
                        int slot = AccountStore.add(MainActivity.this, name, jobdesk);
                        if (slot >= 0) {
                            render();
                            openAccount(slot, name);
                        } else {
                            Toast.makeText(MainActivity.this, R.string.maks_akun, Toast.LENGTH_SHORT).show();
                        }
                    }
                })
                .setNegativeButton(R.string.batal, null)
                .show();
    }

    /** v0.3.0: dialog edit jobdesk untuk satu akun (tekan-lama pada baris akun). */
    private void showJobdeskDialog(final int slot, String name, String currentJobdesk) {
        final EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        input.setHint(R.string.jobdesk_hint);
        input.setText(currentJobdesk == null ? "" : currentJobdesk);
        input.setTextColor(getResources().getColor(R.color.text_primary));
        input.setHintTextColor(getResources().getColor(R.color.text_muted));
        int pad = (int) (16 * getResources().getDisplayMetrics().density);
        input.setPadding(pad, pad, pad, pad);
        new AlertDialog.Builder(this)
                .setTitle(getString(R.string.edit_jobdesk) + " — " + name)
                .setView(input)
                .setPositiveButton(R.string.simpan, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        AccountStore.updateJobdesk(MainActivity.this, slot,
                                input.getText().toString().trim());
                        Toast.makeText(MainActivity.this, R.string.jobdesk_disimpan, Toast.LENGTH_SHORT).show();
                        render();
                    }
                })
                .setNegativeButton(R.string.batal, null)
                .show();
    }

    /** Dialog Pengaturan: pilihan bahasa ID/EN. Disimpan persisten, lalu activity dibuat ulang. */
    private void showSettingsDialog() {
        final String[] langs = {LocaleHelper.LANG_ID, LocaleHelper.LANG_EN};
        CharSequence[] labels = {
                getString(R.string.bahasa_indonesia),
                getString(R.string.bahasa_inggris)
        };
        int checked = LocaleHelper.LANG_EN.equals(LocaleHelper.getLanguage(this)) ? 1 : 0;
        new AlertDialog.Builder(this)
                .setTitle(R.string.bahasa)
                .setSingleChoiceItems(labels, checked,
                        new DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(DialogInterface dialog, int which) {
                                String chosen = langs[which];
                                if (!chosen.equals(LocaleHelper.getLanguage(MainActivity.this))) {
                                    LocaleHelper.setLanguage(MainActivity.this, chosen);
                                    dialog.dismiss();
                                    recreate();
                                } else {
                                    dialog.dismiss();
                                }
                            }
                        })
                .setNegativeButton(R.string.batal, null)
                .show();
    }

    private void confirmDelete(final int slot, final String name) {
        new AlertDialog.Builder(this)
                .setTitle(R.string.hapus_akun)
                .setMessage(getString(R.string.hapus_konfirmasi, name))
                .setPositiveButton(R.string.hapus, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        AccountStore.delete(MainActivity.this, slot);
                        render();
                        Toast.makeText(MainActivity.this, R.string.akun_dihapus, Toast.LENGTH_SHORT).show();
                    }
                })
                .setNegativeButton(R.string.batal, null)
                .show();
    }

    private void openAccount(int slot, String name) {
        Intent intent = new Intent();
        intent.setComponent(new ComponentName(getPackageName(), getPackageName() + ".WebActivity" + slot));
        intent.putExtra("slot", slot);
        intent.putExtra("name", name);
        startActivity(intent);
    }
}
