package id.koncoku.musemultiaccount;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ComponentName;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.LayoutInflater;
import android.view.MenuItem;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.PopupMenu;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.EditText;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * Daftar akun MuseBox (beranda) — v0.3.1 restyle Neo-Bento ala Muse Multi.
 *
 * v0.3.0: tiap baris akun menampilkan jobdesk (bila diisi), baris
 * kuota dari sinkron terakhir, dan penanda pesan belum dibaca
 * (titik merah + cuplikan pesan). Jobdesk diisi saat menambah akun
 * atau lewat tekan-lama pada baris akun. Nama persona yang
 * disarankan: Luffy, Zoro, Nami, Usopp, Robin, Brook, Jinbei.
 *
 * v0.3.1: kulit baru — latar krem, header banner teal, filter dock,
 * kartu akun bento putih (avatar inisial + pil status + kotak kuota
 * + footer "Nx dibuka" + tombol Buka + strip pemakaian), dock bawah
 * 3 tab (Akun/Monitor/Sesi) + FAB "+ Tambah". Semua perilaku v0.3.0
 * dipertahankan: sinkron kuota via observer, badge pesan + Approval,
 * jobdesk, status sesi, tambah/rename/reset/hapus akun, ganti bahasa.
 * Pil status memakai 2 baris tetap (speck §4b, opsi fallback).
 * "Sesi OK" (warm) = tidak signed-out DAN ada data sesi/kuota
 * tersimpan. Pil "RAM Aktif" dan durasi total sesi TIDAK dibawa
 * (MuseBox tidak punya konsep WebView hangat / tidak mencatat durasi).
 */
public class MainActivity extends Activity {

    private static final int TAB_AKUN = 0;
    private static final int TAB_MONITOR = 1;
    private static final int TAB_SESI = 2;

    private static final int FILTER_SEMUA = 0;
    private static final int FILTER_AKTIF = 1;
    private static final int FILTER_BARU = 2;

    /** Siklus aksen avatar per huruf pertama nama (speck §4a). */
    private static final int[] ACCENTS = {
            R.color.teal, R.color.yellow, R.color.pink, R.color.lavender, R.color.orange
    };

    private ScrollView scrollView;
    private LinearLayout listContainer;
    private LinearLayout monitorPage;
    private LinearLayout sesiPage;
    private TextView addButton;
    private TextView emptyText;
    private TextView liveText;
    private TextView headerStatus;
    private TextView sectionCount;

    private LinearLayout filterAll;
    private LinearLayout filterActive;
    private LinearLayout filterNew;
    private TextView filterAllLabel;
    private TextView filterActiveLabel;
    private TextView filterNewLabel;
    private TextView filterAllCount;
    private TextView filterActiveCount;
    private TextView filterNewCount;

    private LinearLayout tabAkun;
    private LinearLayout tabMonitor;
    private LinearLayout tabSesi;
    private ImageView tabAkunIcon;
    private ImageView tabMonitorIcon;
    private ImageView tabSesiIcon;
    private TextView tabAkunLabel;
    private TextView tabMonitorLabel;
    private TextView tabSesiLabel;
    private TextView tabAkunBadge;
    private TextView tabMonitorBadge;
    private TextView tabSesiBadge;

    private int currentTab = TAB_AKUN;
    private int currentFilter = FILTER_SEMUA;

    /** Data satu slot yang sudah dikumpulkan untuk render. */
    private static final class SlotInfo {
        JSONObject account;
        int slot;
        String name;
        String jobdesk;
        int accentRes;
        String initials;
        boolean hasSession;
        boolean hasQuota;
        boolean signedOut;
        boolean sessionOk;
        String vmState;
        QuotaStore.QuotaData quota;
        long quotaTime;
        boolean unread;
        int approvals;
        String identity;
        int openCount;
        long lastOpened;
    }

    @Override
    protected void attachBaseContext(Context newBase) {
        super.attachBaseContext(LocaleHelper.wrap(newBase));
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        scrollView = findViewById(R.id.scroll_content);
        listContainer = findViewById(R.id.account_list);
        monitorPage = findViewById(R.id.monitor_page);
        sesiPage = findViewById(R.id.sesi_page);
        addButton = findViewById(R.id.add_account_button);
        emptyText = findViewById(R.id.empty_text);
        liveText = findViewById(R.id.live_text);
        headerStatus = findViewById(R.id.header_status);
        sectionCount = findViewById(R.id.section_count);

        filterAll = findViewById(R.id.filter_all);
        filterActive = findViewById(R.id.filter_active);
        filterNew = findViewById(R.id.filter_new);
        filterAllLabel = findViewById(R.id.filter_all_label);
        filterActiveLabel = findViewById(R.id.filter_active_label);
        filterNewLabel = findViewById(R.id.filter_new_label);
        filterAllCount = findViewById(R.id.filter_all_count);
        filterActiveCount = findViewById(R.id.filter_active_count);
        filterNewCount = findViewById(R.id.filter_new_count);

        tabAkun = findViewById(R.id.tab_akun);
        tabMonitor = findViewById(R.id.tab_monitor);
        tabSesi = findViewById(R.id.tab_sesi);
        tabAkunIcon = findViewById(R.id.tab_akun_icon);
        tabMonitorIcon = findViewById(R.id.tab_monitor_icon);
        tabSesiIcon = findViewById(R.id.tab_sesi_icon);
        tabAkunLabel = findViewById(R.id.tab_akun_label);
        tabMonitorLabel = findViewById(R.id.tab_monitor_label);
        tabSesiLabel = findViewById(R.id.tab_sesi_label);
        tabAkunBadge = findViewById(R.id.tab_akun_badge);
        tabMonitorBadge = findViewById(R.id.tab_monitor_badge);
        tabSesiBadge = findViewById(R.id.tab_sesi_badge);

        addButton.setText("+ " + getString(R.string.tambah));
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
        findViewById(R.id.refresh_button).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                render();
                Toast.makeText(MainActivity.this, R.string.disegarkan, Toast.LENGTH_SHORT).show();
            }
        });

        filterAll.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                currentFilter = FILTER_SEMUA;
                render();
            }
        });
        filterActive.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                currentFilter = FILTER_AKTIF;
                render();
            }
        });
        filterNew.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                currentFilter = FILTER_BARU;
                render();
            }
        });

        tabAkun.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                setTab(TAB_AKUN);
            }
        });
        tabMonitor.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                setTab(TAB_MONITOR);
            }
        });
        tabSesi.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                setTab(TAB_SESI);
            }
        });

        render();
    }

    @Override
    protected void onResume() {
        super.onResume();
        render();
    }

    private void setTab(int tab) {
        if (currentTab == tab) return;
        currentTab = tab;
        render();
        scrollView.post(new Runnable() {
            @Override
            public void run() {
                scrollView.scrollTo(0, 0);
            }
        });
    }

    /* ================= render ================= */

    private void render() {
        List<JSONObject> accounts = AccountStore.load(this);
        List<SlotInfo> infos = new ArrayList<SlotInfo>();
        for (int i = 0; i < accounts.size(); i++) {
            infos.add(collect(accounts.get(i)));
        }

        renderHeader(infos);
        List<SlotInfo> shown = filtered(infos);
        renderFilter(infos, shown);
        renderTabs(infos);

        if (currentTab == TAB_AKUN) {
            renderAccountList(shown, infos);
        } else if (currentTab == TAB_MONITOR) {
            renderMonitorPage(infos);
        } else {
            renderSesiPage(infos);
        }

        boolean canAdd = accounts.size() < AccountStore.MAX;
        addButton.setEnabled(canAdd);
        addButton.setAlpha(canAdd ? 1f : 0.5f);
    }

    private SlotInfo collect(JSONObject account) {
        SlotInfo s = new SlotInfo();
        s.account = account;
        s.slot = account.optInt("slot", 0);
        s.name = account.optString("name", "Akun");
        s.jobdesk = account.optString("jobdesk", "");
        s.accentRes = accentFor(s.name);
        s.initials = initialsFor(s.name);
        s.hasSession = QuotaStore.loadSessionJson(this, s.slot) != null;
        s.hasQuota = QuotaStore.loadQuotaJson(this, s.slot) != null;
        s.signedOut = QuotaStore.isSignedOut(this, s.slot);
        // Sesi OK: tidak signed-out DAN ada data sesi/kuota tersimpan.
        // Masalah VM (mis. sleeping) TIDAK membuat sesi tidak OK — VM
        // ditampilkan terpisah lewat pil VM.
        s.sessionOk = !s.signedOut && (s.hasSession || s.hasQuota);
        s.vmState = QuotaStore.vmState(this, s.slot);
        s.quota = QuotaStore.loadQuota(this, s.slot);
        s.quotaTime = QuotaStore.loadQuotaTime(this, s.slot);
        s.unread = QuotaStore.isUnread(this, s.slot);
        s.approvals = QuotaStore.loadApprovals(this, s.slot);
        s.identity = QuotaStore.loadIdentity(this, s.slot);
        s.openCount = AccountStore.openCount(this, s.slot);
        s.lastOpened = AccountStore.lastOpened(this, s.slot);
        return s;
    }

    private List<SlotInfo> filtered(List<SlotInfo> infos) {
        List<SlotInfo> out = new ArrayList<SlotInfo>();
        for (int i = 0; i < infos.size(); i++) {
            SlotInfo s = infos.get(i);
            if (currentFilter == FILTER_AKTIF && !s.sessionOk) continue;
            if (currentFilter == FILTER_BARU && (s.hasSession || s.hasQuota)) continue;
            out.add(s);
        }
        return out;
    }

    /** Header: pil LIVE + pil status (Online/Siap/Offline). */
    private void renderHeader(List<SlotInfo> infos) {
        long latestSync = 0;
        int online = 0;
        int signedOutCount = 0;
        for (int i = 0; i < infos.size(); i++) {
            SlotInfo s = infos.get(i);
            if (s.quotaTime > latestSync) latestSync = s.quotaTime;
            if (s.sessionOk) online++;
            if (s.signedOut) signedOutCount++;
        }
        if (latestSync > 0) {
            liveText.setText(getString(R.string.live, QuotaStore.formatSyncTime(latestSync)));
        } else {
            liveText.setText(R.string.siap);
        }
        if (online > 0) {
            setHeaderStatus(R.string.online, R.color.teal_bg, R.color.teal_ink);
        } else if (signedOutCount > 0) {
            setHeaderStatus(R.string.offline, R.color.pink_soft, R.color.pink_deep);
        } else {
            setHeaderStatus(R.string.siap, R.color.surface_sand, R.color.ink);
        }
    }

    private void setHeaderStatus(int textRes, int bgRes, int fgRes) {
        headerStatus.setText(textRes);
        headerStatus.setTextColor(getColor(fgRes));
        headerStatus.setBackground(pillDrawable(getColor(bgRes), 20));
    }

    /** Filter dock + pil jumlah "n/total profil". */
    private void renderFilter(List<SlotInfo> infos, List<SlotInfo> shown) {
        int aktif = 0;
        int baru = 0;
        for (int i = 0; i < infos.size(); i++) {
            SlotInfo s = infos.get(i);
            if (s.sessionOk) aktif++;
            if (!s.hasSession && !s.hasQuota) baru++;
        }
        sectionCount.setText(shown.size() + "/" + infos.size() + " " + getString(R.string.profil));
        styleFilterSegment(filterAll, filterAllLabel, filterAllCount,
                currentFilter == FILTER_SEMUA, infos.size());
        styleFilterSegment(filterActive, filterActiveLabel, filterActiveCount,
                currentFilter == FILTER_AKTIF, aktif);
        styleFilterSegment(filterNew, filterNewLabel, filterNewCount,
                currentFilter == FILTER_BARU, baru);
    }

    private void styleFilterSegment(LinearLayout seg, TextView label, TextView count,
            boolean selected, int n) {
        count.setText(String.valueOf(n));
        if (selected) {
            seg.setBackground(pillDrawable(getColor(R.color.canvas_bg), 19));
            label.setTextColor(getColor(R.color.ink));
            count.setBackground(pillDrawable(getColor(R.color.yellow), 20));
            count.setTextColor(getColor(R.color.ink));
        } else {
            seg.setBackground(null);
            label.setTextColor(getColor(R.color.filter_text_unselected));
            count.setBackground(pillDrawable(getColor(R.color.white_16), 20));
            count.setTextColor(getColor(R.color.filter_bubble_text));
        }
    }

    /** Dock bawah: status tab + badge + visibilitas halaman + FAB. */
    private void renderTabs(List<SlotInfo> infos) {
        int online = 0;
        int signedOutCount = 0;
        for (int i = 0; i < infos.size(); i++) {
            SlotInfo s = infos.get(i);
            if (s.sessionOk) online++;
            if (s.signedOut) signedOutCount++;
        }
        String monitorBadge = null;
        if (!infos.isEmpty()) {
            if (online == infos.size()) {
                monitorBadge = "OK";
            } else if (signedOutCount > 0) {
                monitorBadge = "!";
            }
        }
        styleTab(tabAkun, tabAkunIcon, tabAkunLabel, tabAkunBadge,
                currentTab == TAB_AKUN, String.valueOf(infos.size()));
        styleTab(tabMonitor, tabMonitorIcon, tabMonitorLabel, tabMonitorBadge,
                currentTab == TAB_MONITOR, monitorBadge);
        styleTab(tabSesi, tabSesiIcon, tabSesiLabel, tabSesiBadge,
                currentTab == TAB_SESI, online > 0 ? String.valueOf(online) : null);

        listContainer.setVisibility(currentTab == TAB_AKUN ? View.VISIBLE : View.GONE);
        monitorPage.setVisibility(currentTab == TAB_MONITOR ? View.VISIBLE : View.GONE);
        sesiPage.setVisibility(currentTab == TAB_SESI ? View.VISIBLE : View.GONE);
        addButton.setVisibility(currentTab == TAB_AKUN ? View.VISIBLE : View.GONE);
    }

    private void styleTab(LinearLayout tab, ImageView icon, TextView label, TextView badge,
            boolean selected, String badgeText) {
        if (selected) {
            tab.setBackground(pillDrawable(getColor(R.color.canvas_bg), 24));
            icon.setColorFilter(getColor(R.color.ink));
            label.setTextColor(getColor(R.color.ink));
        } else {
            tab.setBackground(null);
            icon.setColorFilter(getColor(R.color.dock_unselected));
            label.setTextColor(getColor(R.color.dock_unselected));
        }
        if (badgeText == null) {
            badge.setVisibility(View.GONE);
        } else {
            badge.setText(badgeText);
            badge.setVisibility(View.VISIBLE);
        }
    }

    /* ================= halaman Akun: kartu bento ================= */

    private void renderAccountList(List<SlotInfo> shown, List<SlotInfo> all) {
        listContainer.removeAllViews();
        emptyText.setVisibility(shown.isEmpty() ? View.VISIBLE : View.GONE);
        int maxOpens = 1;
        for (int i = 0; i < all.size(); i++) {
            if (all.get(i).openCount > maxOpens) maxOpens = all.get(i).openCount;
        }
        LayoutInflater inflater = LayoutInflater.from(this);
        for (int i = 0; i < shown.size(); i++) {
            final SlotInfo s = shown.get(i);
            View card = inflater.inflate(R.layout.item_account, listContainer, false);
            fillCard(card, s, maxOpens);
            listContainer.addView(card);
        }
    }

    private void fillCard(View card, final SlotInfo s, int maxOpens) {
        int accent = getColor(s.accentRes);

        // Border kartu: 1.5dp warna aksen bila sesi OK, 1dp subtle bila tidak.
        GradientDrawable cardBg = (GradientDrawable) card.getBackground().mutate();
        if (s.sessionOk) {
            cardBg.setStroke(dp(1.5f), accent);
        } else {
            cardBg.setStroke(dp(1), getColor(R.color.border_subtle));
        }

        // Avatar inisial + titik (merah bila ada pesan, teal bila warm).
        TextView avatar = card.findViewById(R.id.avatar);
        avatar.setText(s.initials);
        avatar.setTextColor(accent);
        GradientDrawable avatarBg = (GradientDrawable) avatar.getBackground().mutate();
        avatarBg.setColor(withAlpha(accent, 41)); // aksen 16%
        avatarBg.setStroke(dp(1.5f), withAlpha(accent, 140)); // aksen 55%
        View warmDot = card.findViewById(R.id.warm_dot);
        View unreadDot = card.findViewById(R.id.unread_dot);
        if (s.unread) {
            unreadDot.setVisibility(View.VISIBLE);
            warmDot.setVisibility(View.GONE);
        } else if (s.sessionOk) {
            unreadDot.setVisibility(View.GONE);
            warmDot.setVisibility(View.VISIBLE);
        } else {
            unreadDot.setVisibility(View.GONE);
            warmDot.setVisibility(View.GONE);
        }

        ((TextView) card.findViewById(R.id.account_name)).setText(s.name);

        TextView jobdeskView = card.findViewById(R.id.account_jobdesk);
        if (s.jobdesk != null && !s.jobdesk.trim().isEmpty()) {
            jobdeskView.setText(s.jobdesk.trim());
            jobdeskView.setVisibility(View.VISIBLE);
        } else {
            jobdeskView.setVisibility(View.GONE);
        }

        TextView detectedView = card.findViewById(R.id.account_detected);
        if (s.identity != null && !s.identity.trim().isEmpty()) {
            detectedView.setText(getString(R.string.terdeteksi, s.identity.trim()));
            detectedView.setVisibility(View.VISIBLE);
        } else {
            detectedView.setVisibility(View.GONE);
        }

        // Pil status — baris 1: sesi + VM; baris 2: cookie/pesan/approval.
        LinearLayout row1 = card.findViewById(R.id.pills_row1);
        LinearLayout row2 = card.findViewById(R.id.pills_row2);
        row1.removeAllViews();
        row2.removeAllViews();
        if (s.signedOut) {
            row1.addView(makePillDot(getString(R.string.sesi_kedaluwarsa),
                    R.color.danger_red_14, R.color.danger_ink, R.color.danger_red));
        } else if (s.sessionOk) {
            row1.addView(makePillDot(getString(R.string.sesi_aktif),
                    R.color.teal_bg, R.color.teal_ink, R.color.teal));
        }
        if (s.hasSession) {
            TextView vmPill = makeVmPill(s.vmState);
            if (vmPill != null) row1.addView(vmPill);
        }
        if (s.hasSession || s.hasQuota) {
            row2.addView(makePill(getString(R.string.cookie_tersimpan),
                    R.color.lavender_bg, R.color.lavender_deep));
        }
        if (s.unread) {
            row2.addView(makePill(getString(R.string.pesan_baru_pill),
                    R.color.pink_bg, R.color.pink_deep));
        }
        if (s.approvals > 0) {
            row2.addView(makePill(s.approvals + " " + getString(R.string.kuota_approval),
                    R.color.yellow_bg, R.color.yellow_ink));
        }
        row1.setVisibility(row1.getChildCount() > 0 ? View.VISIBLE : View.GONE);
        row2.setVisibility(row2.getChildCount() > 0 ? View.VISIBLE : View.GONE);

        // Kotak kuota (sembunyi bila belum ada data).
        LinearLayout quotaBox = card.findViewById(R.id.quota_box);
        if (s.quota != null && s.quota.hasData) {
            quotaBox.setVisibility(View.VISIBLE);
            TextView planView = card.findViewById(R.id.quota_plan);
            if (s.quota.planName != null && !s.quota.planName.isEmpty()) {
                planView.setText(s.quota.planName);
                planView.setVisibility(View.VISIBLE);
            } else {
                planView.setVisibility(View.GONE);
            }
            TextView syncView = card.findViewById(R.id.quota_sync);
            if (s.quota.syncedAt > 0) {
                syncView.setText(getString(R.string.sync,
                        QuotaStore.formatSyncTime(s.quota.syncedAt)));
                syncView.setVisibility(View.VISIBLE);
            } else {
                syncView.setVisibility(View.GONE);
            }
            // Weekly.
            TextView weeklyValue = card.findViewById(R.id.quota_weekly_value);
            View weeklyFill = card.findViewById(R.id.quota_weekly_fill);
            View weeklySpacer = card.findViewById(R.id.quota_weekly_spacer);
            if (s.quota.weeklyUsedPercent >= 0) {
                int pct = (int) Math.round(s.quota.weeklyUsedPercent);
                String value = QuotaStore.trimPercent(s.quota.weeklyUsedPercent) + "% used";
                if (s.quota.weeklyResetText != null && !s.quota.weeklyResetText.isEmpty()) {
                    value += " • Reset " + s.quota.weeklyResetText;
                }
                weeklyValue.setText(value);
                int barColor = pct >= 90 ? getColor(R.color.danger_red)
                        : pct >= 70 ? getColor(R.color.yellow) : getColor(R.color.teal);
                weeklyFill.setBackgroundColor(barColor);
                setBarFill(weeklyFill, weeklySpacer, pct, 3);
            } else {
                weeklyValue.setText("");
                weeklyFill.setBackgroundColor(getColor(R.color.teal));
                setBarFill(weeklyFill, weeklySpacer, 0, 3);
            }
            // Additional.
            TextView addLabel = card.findViewById(R.id.quota_add_label);
            String addLabelText = getString(R.string.kuota_box_tambahan);
            if (s.quota.additionalPermanent) {
                addLabelText += " • " + getString(R.string.kuota_box_permanen);
            }
            addLabel.setText(addLabelText);
            TextView addValue = card.findViewById(R.id.quota_add_value);
            View addFill = card.findViewById(R.id.quota_add_fill);
            View addSpacer = card.findViewById(R.id.quota_add_spacer);
            String addText = "";
            int addPct = -1;
            if (s.quota.additionalUsedPercent >= 0) {
                addPct = (int) Math.round(s.quota.additionalUsedPercent);
                addText = QuotaStore.trimPercent(s.quota.additionalUsedPercent) + "% used";
            }
            if (s.quota.additionalLeftText != null && !s.quota.additionalLeftText.isEmpty()) {
                if (!addText.isEmpty()) addText += " • ";
                addText += s.quota.additionalLeftText;
            }
            addValue.setText(addText);
            addFill.setBackgroundColor(getColor(R.color.lavender_deep));
            setBarFill(addFill, addSpacer, addPct, 3);
        } else {
            quotaBox.setVisibility(View.GONE);
        }

        // Footer: Nx dibuka + terakhir dibuka + tombol Buka.
        ((TextView) card.findViewById(R.id.footer_opens)).setText(
                getString(R.string.x_dibuka, s.openCount));
        String openedLine = "muse.ai • ";
        if (s.lastOpened > 0) {
            openedLine += getString(R.string.dibuka, QuotaStore.formatSyncTime(s.lastOpened));
        } else {
            openedLine += getString(R.string.ketuk_untuk_membuka);
        }
        ((TextView) card.findViewById(R.id.footer_opened)).setText(openedLine);

        TextView openButton = card.findViewById(R.id.open_button);
        openButton.setText(getString(R.string.buka) + " ↗");
        GradientDrawable openBg = new GradientDrawable();
        openBg.setShape(GradientDrawable.RECTANGLE);
        openBg.setCornerRadius(dp(18));
        if (s.sessionOk) {
            openBg.setColor(getColor(R.color.yellow));
            openBg.setStroke(dp(1.5f), getColor(R.color.ink));
            openButton.setTextColor(getColor(R.color.ink));
        } else {
            openBg.setColor(getColor(R.color.teal));
            openButton.setTextColor(getColor(R.color.surface_white));
        }
        openButton.setBackground(openBg);
        openButton.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openAccount(s.slot, s.name);
            }
        });

        // Strip pemakaian: openCount / maxOpens (min 6% bila >0).
        View usageFill = card.findViewById(R.id.usage_fill);
        View usageSpacer = card.findViewById(R.id.usage_spacer);
        usageFill.setBackgroundColor(accent);
        int usagePct = 0;
        if (s.openCount > 0) {
            usagePct = Math.max(6, (int) Math.round(s.openCount * 100.0 / Math.max(1, maxOpens)));
        }
        setBarFill(usageFill, usageSpacer, usagePct, 6);

        card.findViewById(R.id.menu_button).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showAccountMenu(v, s.slot, s.name, s.jobdesk);
            }
        });
        card.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                openAccount(s.slot, s.name);
            }
        });
        // v0.3.0: tekan-lama = edit jobdesk akun ini.
        card.setOnLongClickListener(new View.OnLongClickListener() {
            @Override
            public boolean onLongClick(View v) {
                showJobdeskDialog(s.slot, s.name, s.jobdesk);
                return true;
            }
        });
    }

    /** Pil VM dari vmState mentah observer. */
    private TextView makeVmPill(String vmState) {
        if (vmState == null || vmState.trim().isEmpty()) {
            // Sesi ada tapi tanpa info VM — tampilkan "VM unknown"
            // seperti screenshot Muse Multi.
            return makePillDot(getString(R.string.vm_unknown),
                    R.color.yellow_bg, R.color.yellow_ink, R.color.yellow);
        }
        String low = vmState.toLowerCase();
        String text = "VM " + vmState;
        if (low.contains("live") || low.contains("running") || low.contains("active")) {
            return makePillDot(text, R.color.teal_bg, R.color.teal_ink, R.color.teal);
        }
        if (low.contains("sleep") || low.contains("idle") || low.contains("paus")) {
            return makePillDot(text, R.color.surface_sand, R.color.ink, R.color.text_muted_light);
        }
        if (low.contains("error") || low.contains("fail") || low.contains("dead")) {
            return makePillDot(text, R.color.danger_red_14, R.color.danger_ink, R.color.danger_red);
        }
        return makePillDot(getString(R.string.vm_unknown),
                R.color.yellow_bg, R.color.yellow_ink, R.color.yellow);
    }

    /* ================= halaman Monitor ================= */

    private void renderMonitorPage(List<SlotInfo> infos) {
        monitorPage.removeAllViews();
        if (infos.isEmpty()) {
            monitorPage.addView(makeEmptyLine());
            return;
        }
        for (int i = 0; i < infos.size(); i++) {
            final SlotInfo s = infos.get(i);
            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setBackground(getResources().getDrawable(R.drawable.bg_card));
            LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            cardLp.bottomMargin = dp(12);
            card.setLayoutParams(cardLp);
            int pad = dp(14);
            card.setPadding(pad, pad, pad, pad);

            TextView name = new TextView(this);
            name.setText(s.name);
            name.setTextSize(16);
            name.setTypeface(Typeface.DEFAULT_BOLD);
            name.setTextColor(getColor(R.color.ink));
            card.addView(name);

            TextView line = new TextView(this);
            line.setTextSize(13);
            line.setTextColor(getColor(R.color.text_secondary));
            LinearLayout.LayoutParams lineLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            lineLp.topMargin = dp(4);
            line.setLayoutParams(lineLp);
            if (s.quota != null && s.quota.hasData) {
                StringBuilder sb = new StringBuilder();
                if (s.quota.weeklyUsedPercent >= 0) {
                    sb.append("Weekly ")
                            .append(QuotaStore.trimPercent(s.quota.weeklyUsedPercent)).append("%");
                }
                if (s.quota.additionalUsedPercent >= 0) {
                    if (sb.length() > 0) sb.append(" • ");
                    sb.append("Additional ")
                            .append(QuotaStore.trimPercent(s.quota.additionalUsedPercent)).append("%");
                }
                if (sb.length() == 0 && s.quota.planName != null && !s.quota.planName.isEmpty()) {
                    sb.append(s.quota.planName);
                }
                line.setText(sb.toString());
            } else {
                line.setText(R.string.belum_kuota);
            }
            card.addView(line);

            if (s.quota != null && s.quota.weeklyUsedPercent >= 0) {
                LinearLayout bar = makeBarTrack();
                View fill = new View(this);
                fill.setLayoutParams(new LinearLayout.LayoutParams(
                        0, LinearLayout.LayoutParams.MATCH_PARENT, 0));
                View spacer = new View(this);
                spacer.setLayoutParams(new LinearLayout.LayoutParams(
                        0, LinearLayout.LayoutParams.MATCH_PARENT, 100));
                int pct = (int) Math.round(s.quota.weeklyUsedPercent);
                fill.setBackgroundColor(pct >= 90 ? getColor(R.color.danger_red)
                        : pct >= 70 ? getColor(R.color.yellow) : getColor(R.color.teal));
                bar.addView(fill);
                bar.addView(spacer);
                setBarFill(fill, spacer, pct, 3);
                card.addView(bar);
            }

            TextView sync = new TextView(this);
            sync.setTextSize(11);
            sync.setTextColor(getColor(R.color.text_muted_light));
            LinearLayout.LayoutParams syncLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            syncLp.topMargin = dp(4);
            sync.setLayoutParams(syncLp);
            if (s.quotaTime > 0) {
                sync.setText(getString(R.string.sync, QuotaStore.formatSyncTime(s.quotaTime)));
            } else {
                sync.setText("");
            }
            card.addView(sync);

            card.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    openAccount(s.slot, s.name);
                }
            });
            monitorPage.addView(card);
        }
    }

    /* ================= halaman Sesi ================= */

    private void renderSesiPage(List<SlotInfo> infos) {
        sesiPage.removeAllViews();
        if (infos.isEmpty()) {
            sesiPage.addView(makeEmptyLine());
            return;
        }
        for (int i = 0; i < infos.size(); i++) {
            final SlotInfo s = infos.get(i);
            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setBackground(getResources().getDrawable(R.drawable.bg_card));
            LinearLayout.LayoutParams cardLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            cardLp.bottomMargin = dp(12);
            card.setLayoutParams(cardLp);
            int pad = dp(14);
            card.setPadding(pad, pad, pad, pad);

            TextView name = new TextView(this);
            name.setText(s.name);
            name.setTextSize(16);
            name.setTypeface(Typeface.DEFAULT_BOLD);
            name.setTextColor(getColor(R.color.ink));
            card.addView(name);

            LinearLayout pills = new LinearLayout(this);
            pills.setOrientation(LinearLayout.HORIZONTAL);
            LinearLayout.LayoutParams pillsLp = new LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
            pillsLp.topMargin = dp(6);
            pills.setLayoutParams(pillsLp);
            if (s.signedOut) {
                pills.addView(makePillDot(getString(R.string.sesi_kedaluwarsa),
                        R.color.danger_red_14, R.color.danger_ink, R.color.danger_red));
            } else if (s.sessionOk) {
                pills.addView(makePillDot(getString(R.string.sesi_aktif),
                        R.color.teal_bg, R.color.teal_ink, R.color.teal));
            } else {
                pills.addView(makePill(getString(R.string.belum_login),
                        R.color.surface_sand, R.color.ink));
            }
            if (s.hasSession) {
                TextView vmPill = makeVmPill(s.vmState);
                if (vmPill != null) pills.addView(vmPill);
            }
            card.addView(pills);

            card.setOnClickListener(new View.OnClickListener() {
                @Override
                public void onClick(View v) {
                    openAccount(s.slot, s.name);
                }
            });
            sesiPage.addView(card);
        }
    }

    private TextView makeEmptyLine() {
        TextView t = new TextView(this);
        t.setText(R.string.empty_text);
        t.setTextSize(14);
        t.setTextColor(getColor(R.color.text_muted_light));
        t.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.topMargin = dp(16);
        t.setLayoutParams(lp);
        return t;
    }

    /* ================= helper tampilan ================= */

    private int dp(float v) {
        return (int) (v * getResources().getDisplayMetrics().density + 0.5f);
    }

    private int withAlpha(int color, int alpha) {
        return Color.argb(alpha, Color.red(color), Color.green(color), Color.blue(color));
    }

    private GradientDrawable pillDrawable(int color, int radiusDp) {
        GradientDrawable d = new GradientDrawable();
        d.setShape(GradientDrawable.RECTANGLE);
        d.setColor(color);
        d.setCornerRadius(dp(radiusDp));
        return d;
    }

    private TextView makePill(String text, int bgRes, int fgRes) {
        TextView tv = new TextView(this);
        tv.setText(text);
        tv.setTextSize(11);
        tv.setTypeface(Typeface.DEFAULT_BOLD);
        tv.setTextColor(getColor(fgRes));
        tv.setBackground(pillDrawable(getColor(bgRes), 20));
        tv.setPadding(dp(8), dp(3), dp(8), dp(3));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.rightMargin = dp(6);
        tv.setLayoutParams(lp);
        return tv;
    }

    private TextView makePillDot(String text, int bgRes, int fgRes, int dotRes) {
        TextView tv = makePill(text, bgRes, fgRes);
        GradientDrawable dot = new GradientDrawable();
        dot.setShape(GradientDrawable.OVAL);
        dot.setColor(getColor(dotRes));
        dot.setSize(dp(6), dp(6));
        tv.setCompoundDrawablesWithIntrinsicBounds(dot, null, null, null);
        tv.setCompoundDrawablePadding(dp(5));
        return tv;
    }

    /** Bar (LinearLayout weightSum 100): isi = pct% (min bila >0), sisanya spacer. */
    private void setBarFill(View fill, View spacer, int pct, int minPct) {
        int w = 0;
        if (pct > 0) {
            w = Math.max(minPct, Math.min(100, pct));
        }
        LinearLayout.LayoutParams lpFill =
                (LinearLayout.LayoutParams) fill.getLayoutParams();
        lpFill.weight = w;
        fill.setLayoutParams(lpFill);
        LinearLayout.LayoutParams lpSpacer =
                (LinearLayout.LayoutParams) spacer.getLayoutParams();
        lpSpacer.weight = 100 - w;
        spacer.setLayoutParams(lpSpacer);
    }

    /** Trek bar kuota (putih, 6dp) untuk halaman Monitor. */
    private LinearLayout makeBarTrack() {
        LinearLayout bar = new LinearLayout(this);
        bar.setOrientation(LinearLayout.HORIZONTAL);
        bar.setBackground(getResources().getDrawable(R.drawable.bg_quota_track));
        bar.setClipToOutline(true);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT, dp(6));
        lp.topMargin = dp(6);
        bar.setLayoutParams(lp);
        bar.setWeightSum(100);
        return bar;
    }

    /** Aksen akun dari huruf pertama nama (siklus 5 warna palet). */
    private int accentFor(String name) {
        int idx = 0;
        if (name != null && !name.trim().isEmpty()) {
            char c = Character.toUpperCase(name.trim().charAt(0));
            if (c >= 'A' && c <= 'Z') {
                idx = (c - 'A') % ACCENTS.length;
            } else {
                idx = Math.abs(name.trim().hashCode()) % ACCENTS.length;
            }
        }
        return ACCENTS[idx];
    }

    /** Inisial 2 huruf: huruf pertama kata 1 + kata 2 (atau 2 huruf pertama). */
    private String initialsFor(String name) {
        if (name == null || name.trim().isEmpty()) return "?";
        String[] words = name.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        sb.append(Character.toUpperCase(words[0].charAt(0)));
        if (words.length > 1) {
            sb.append(Character.toUpperCase(words[1].charAt(0)));
        } else if (words[0].length() > 1) {
            sb.append(Character.toUpperCase(words[0].charAt(1)));
        }
        return sb.toString();
    }

    /* ================= dialog + menu ================= */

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
        nameInput.setTextColor(getResources().getColor(R.color.ink));
        nameInput.setHintTextColor(getResources().getColor(R.color.text_muted_light));
        container.addView(nameInput);

        TextView personaHint = new TextView(this);
        personaHint.setText(R.string.persona_hint);
        personaHint.setTextColor(getResources().getColor(R.color.text_muted_light));
        personaHint.setTextSize(12);
        personaHint.setPadding(0, pad / 2, 0, pad / 2);
        container.addView(personaHint);

        final EditText jobdeskInput = new EditText(this);
        jobdeskInput.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        jobdeskInput.setHint(R.string.jobdesk_hint);
        jobdeskInput.setTextColor(getResources().getColor(R.color.ink));
        jobdeskInput.setHintTextColor(getResources().getColor(R.color.text_muted_light));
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
        input.setTextColor(getResources().getColor(R.color.ink));
        input.setHintTextColor(getResources().getColor(R.color.text_muted_light));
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

    /** v0.3.1: dialog ubah nama akun (menu ⋮ → Ubah Nama). */
    private void showRenameDialog(final int slot, String currentName) {
        final EditText input = new EditText(this);
        input.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_WORDS);
        input.setHint(R.string.nama_akun);
        input.setText(currentName == null ? "" : currentName);
        input.setTextColor(getResources().getColor(R.color.ink));
        input.setHintTextColor(getResources().getColor(R.color.text_muted_light));
        int pad = (int) (16 * getResources().getDisplayMetrics().density);
        input.setPadding(pad, pad, pad, pad);
        new AlertDialog.Builder(this)
                .setTitle(R.string.ubah_nama)
                .setView(input)
                .setPositiveButton(R.string.simpan, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        String name = input.getText().toString().trim();
                        if (!name.isEmpty()) {
                            AccountStore.rename(MainActivity.this, slot, name);
                            render();
                        }
                    }
                })
                .setNegativeButton(R.string.batal, null)
                .show();
    }

    /** v0.3.1: menu ⋮ pada kartu akun (ganti tombol hapus × yang lama). */
    private void showAccountMenu(View anchor, final int slot, final String name, final String jobdesk) {
        PopupMenu menu = new PopupMenu(this, anchor);
        menu.getMenu().add(0, 1, 0, R.string.ubah_nama);
        menu.getMenu().add(0, 2, 0, R.string.reset_sesi);
        menu.getMenu().add(0, 3, 0, R.string.hapus_akun);
        menu.setOnMenuItemClickListener(new PopupMenu.OnMenuItemClickListener() {
            @Override
            public boolean onMenuItemClick(MenuItem item) {
                int id = item.getItemId();
                if (id == 1) {
                    showRenameDialog(slot, name);
                    return true;
                }
                if (id == 2) {
                    confirmReset(slot, name);
                    return true;
                }
                if (id == 3) {
                    confirmDelete(slot, name);
                    return true;
                }
                return false;
            }
        });
        menu.show();
    }

    /** v0.3.1: konfirmasi reset sesi satu slot (login ikut terhapus, akun tetap ada). */
    private void confirmReset(final int slot, final String name) {
        new AlertDialog.Builder(this)
                .setTitle(R.string.reset_sesi)
                .setMessage(getString(R.string.reset_konfirmasi, name))
                .setPositiveButton(R.string.reset_sesi, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        AccountStore.resetSession(MainActivity.this, slot);
                        render();
                        Toast.makeText(MainActivity.this, R.string.sesi_direset, Toast.LENGTH_SHORT).show();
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
        AccountStore.recordOpen(this, slot);
        Intent intent = new Intent();
        intent.setComponent(new ComponentName(getPackageName(), getPackageName() + ".WebActivity" + slot));
        intent.putExtra("slot", slot);
        intent.putExtra("name", name);
        startActivity(intent);
    }
}
