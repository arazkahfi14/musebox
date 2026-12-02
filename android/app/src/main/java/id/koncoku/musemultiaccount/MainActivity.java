package id.koncoku.musemultiaccount;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.Context;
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
            View row = inflater.inflate(R.layout.item_account, listContainer, false);
            ImageView avatar = row.findViewById(R.id.avatar);
            avatar.setImageResource(VoxelAvatar.drawableFor(name));
            avatar.setContentDescription(name);
            ((TextView) row.findViewById(R.id.account_name)).setText(name);
            ((TextView) row.findViewById(R.id.account_sub)).setText("Slot " + slot + " · " + getString(R.string.ketuk_untuk_membuka));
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
        final EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        input.setHint(R.string.nama_akun);
        input.setTextColor(getResources().getColor(R.color.text_primary));
        input.setHintTextColor(getResources().getColor(R.color.text_muted));
        int pad = (int) (16 * getResources().getDisplayMetrics().density);
        input.setPadding(pad, pad, pad, pad);
        new AlertDialog.Builder(this)
                .setTitle(R.string.tambah_akun)
                .setView(input)
                .setPositiveButton(R.string.tambah, new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface dialog, int which) {
                        String name = input.getText().toString().trim();
                        if (name.isEmpty()) {
                            name = getString(R.string.akun_default,
                                    AccountStore.load(MainActivity.this).size() + 1);
                        }
                        int slot = AccountStore.add(MainActivity.this, name);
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
                        new android.content.DialogInterface.OnClickListener() {
                            @Override
                            public void onClick(android.content.DialogInterface dialog, int which) {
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
                .setPositiveButton(R.string.hapus, new android.content.DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(android.content.DialogInterface dialog, int which) {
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
