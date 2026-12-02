package id.koncoku.musemultiaccount;

import android.app.Activity;
import android.app.DownloadManager;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.OutputStream;
import java.util.ArrayList;

/**
 * Satu WebView per slot akun, masing-masing jalan di prosesnya sendiri
 * (activity WebActivity0..9 di proses :web0..:web9) dengan data directory
 * suffix "accN".
 * Mendukung download http(s) via DownloadManager, serta blob:/data:
 * dari dalam chat via JS bridge (perbaikan ala v0.13).
 * Mikrofon & kamera diteruskan ke halaman agar mode suara bisa jalan.
 *
 * v0.1.1: slot diambil dari nama komponen alias yang diluncurkan
 * (bukan cuma dari extra intent), onNewIntent yang nyasar ke slot
 * lain dialihkan ke alias yang benar, dan proses yang direbut slot
 * lain tidak lagi diam-diam membuka akun yang salah.
 */
public class WebActivity extends Activity {
    // Slot yang suffix-nya sudah dipakai proses ini (-1 = belum ada).
    private static int sDataDirSlot = -1;

    private WebView webView;
    private ValueCallback<Uri[]> fileChooserCallback;
    private static final int REQ_FILE = 1001;
    private static final int REQ_PERMS = 1002;

    private int slot = 0;
    private String accountName = "Muse";

    @Override
    protected void attachBaseContext(Context newBase) {
        super.attachBaseContext(LocaleHelper.wrap(newBase));
    }

    /**
     * Slot yang sebenarnya: nama komponen activity (…WebActivityN) adalah
     * sumber yang paling bisa dipercaya; extra "slot" hanya cadangan.
     * Extra bisa hilang/tertukar saat intent dikirim ulang ke instance
     * yang sudah ada, sedangkan komponen tidak pernah bohong.
     * (v0.1.2: komponen sudah berupa activity asli, bukan alias lagi.)
     */
    private static int resolveSlot(Intent intent) {
        if (intent != null && intent.getComponent() != null) {
            String cls = intent.getComponent().getClassName();
            int at = cls.lastIndexOf("WebActivity");
            String marker = "WebActivity";
            if (at < 0) {
                at = cls.lastIndexOf("WebAlias");
                marker = "WebAlias";
            }
            if (at >= 0) {
                try {
                    int s = Integer.parseInt(cls.substring(at + marker.length()));
                    if (s >= 0 && s < 10) {
                        return s;
                    }
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return intent != null ? intent.getIntExtra("slot", 0) : 0;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        slot = resolveSlot(getIntent());
        String name = getIntent().getStringExtra("name");
        if (name != null && !name.isEmpty()) {
            accountName = name;
        }
        // WAJIB sebelum WebView pertama dibuat di proses ini.
        // Kalau proses ini sudah terlanjur memakai suffix slot lain,
        // JANGAN diam-diam membuka akun yang salah — gagal dengan jelas.
        if (sDataDirSlot == -1) {
            try {
                WebView.setDataDirectorySuffix("acc" + slot);
                sDataDirSlot = slot;
            } catch (Exception e) {
                Toast.makeText(this, R.string.slot_salah, Toast.LENGTH_LONG).show();
                finish();
                return;
            }
        } else if (sDataDirSlot != slot) {
            Toast.makeText(this, R.string.slot_salah, Toast.LENGTH_LONG).show();
            finish();
            return;
        }
        setContentView(R.layout.activity_web);
        ((TextView) findViewById(R.id.account_pill)).setText(accountName + " · slot " + slot);
        findViewById(R.id.back_button).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                goBackOrFinish();
            }
        });
        findViewById(R.id.account_pill).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        });
        findViewById(R.id.close_button).setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        });
        webView = findViewById(R.id.webview);
        setupWebView();
        requestNeededPermissions();
        if (savedInstanceState == null) {
            webView.loadUrl("https://muse.ai");
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        int newSlot = resolveSlot(intent);
        if (newSlot != slot) {
            // Intent untuk slot lain nyasar ke instance ini (mis. task
            // lama yang diangkat lagi) — alihkan ke alias yang benar
            // daripada menampilkan akun yang salah.
            Intent relaunch = new Intent();
            relaunch.setComponent(new ComponentName(getPackageName(), getPackageName() + ".WebActivity" + newSlot));
            relaunch.putExtra("slot", newSlot);
            String n = intent.getStringExtra("name");
            if (n != null) {
                relaunch.putExtra("name", n);
            }
            startActivity(relaunch);
            finish();
        }
    }

    private void setupWebView() {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setSupportZoom(true);
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false);
        webView.addJavascriptInterface(new JsBridge(), "MuseBridge");

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith("blob:") || url.startsWith("data:")) {
                    handleSpecialDownload(url, null);
                    return true;
                }
                return false;
            }
        });

        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition,
                                        String mimetype, long contentLength) {
                if (url.startsWith("blob:") || url.startsWith("data:")) {
                    handleSpecialDownload(url, URLUtil.guessFileName(url, contentDisposition, mimetype));
                } else {
                    downloadViaManager(url, userAgent, contentDisposition, mimetype);
                }
            }
        });

        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                ArrayList<String> grant = new ArrayList<>();
                for (String resource : request.getResources()) {
                    if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resource)
                            && hasPermission(android.Manifest.permission.RECORD_AUDIO)) {
                        grant.add(resource);
                    }
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resource)
                            && hasPermission(android.Manifest.permission.CAMERA)) {
                        grant.add(resource);
                    }
                }
                if (!grant.isEmpty()) {
                    request.grant(grant.toArray(new String[0]));
                } else {
                    request.deny();
                }
            }

            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (fileChooserCallback != null) {
                    fileChooserCallback.onReceiveValue(null);
                }
                fileChooserCallback = callback;
                Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,
                        params.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                startActivityForResult(Intent.createChooser(intent, getString(R.string.pilih_file)), REQ_FILE);
                return true;
            }
        });
    }

    private boolean hasPermission(String permission) {
        return checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    private void requestNeededPermissions() {
        ArrayList<String> missing = new ArrayList<>();
        if (!hasPermission(android.Manifest.permission.RECORD_AUDIO)) {
            missing.add(android.Manifest.permission.RECORD_AUDIO);
        }
        if (!hasPermission(android.Manifest.permission.CAMERA)) {
            missing.add(android.Manifest.permission.CAMERA);
        }
        if (!missing.isEmpty()) {
            requestPermissions(missing.toArray(new String[0]), REQ_PERMS);
        }
    }

    /** blob: diambil lewat fetch di halaman; data: diurai langsung di Java. */
    private void handleSpecialDownload(String url, String suggestedName) {
        if (url.startsWith("data:")) {
            try {
                int comma = url.indexOf(',');
                String meta = url.substring(5, comma);
                String data = url.substring(comma + 1);
                String mime = "application/octet-stream";
                byte[] bytes;
                if (meta.contains(";base64")) {
                    mime = meta.substring(0, meta.indexOf(';'));
                    bytes = Base64.decode(data, Base64.DEFAULT);
                } else {
                    bytes = Uri.decode(data).getBytes("UTF-8");
                }
                String name = suggestedName != null ? suggestedName
                        : ("muse-file-" + System.currentTimeMillis() + extensionFor(mime));
                saveBytes(name, mime, bytes);
            } catch (Exception e) {
                showToast(getString(R.string.download_gagal, e.getMessage()));
            }
            return;
        }
        // blob: — minta halaman membacanya lalu mengirim base64 ke bridge.
        String name = suggestedName != null ? suggestedName
                : ("muse-file-" + System.currentTimeMillis());
        try {
            String js = "(function(){var u=" + JSONObject.quote(url)
                    + ";fetch(u).then(function(r){return r.blob();})"
                    + ".then(function(b){var fr=new FileReader();"
                    + "fr.onloadend=function(){var p=fr.result.split(',');"
                    + "MuseBridge.saveBlob(" + JSONObject.quote(name) + ",b.type,p[1]);};"
                    + "fr.readAsDataURL(b);})"
                    + ".catch(function(e){MuseBridge.saveError(''+e);});})();";
            webView.evaluateJavascript(js, null);
        } catch (Exception e) {
            showToast(getString(R.string.download_gagal, e.getMessage()));
        }
    }

    private void downloadViaManager(String url, String userAgent, String contentDisposition, String mimetype) {
        try {
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
            request.setMimeType(mimetype);
            request.addRequestHeader("User-Agent", userAgent);
            String cookie = CookieManager.getInstance().getCookie(url);
            if (cookie != null) {
                request.addRequestHeader("Cookie", cookie);
            }
            String fileName = URLUtil.guessFileName(url, contentDisposition, mimetype);
            request.setTitle(fileName);
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm != null) {
                dm.enqueue(request);
                showToast(getString(R.string.tersimpan_download, fileName));
            }
        } catch (Exception e) {
            showToast(getString(R.string.download_gagal, e.getMessage()));
        }
    }

    private String extensionFor(String mime) {
        if (mime == null) {
            return "";
        }
        if (mime.contains("png")) return ".png";
        if (mime.contains("jpeg") || mime.contains("jpg")) return ".jpg";
        if (mime.contains("webp")) return ".webp";
        if (mime.contains("pdf")) return ".pdf";
        if (mime.contains("zip")) return ".zip";
        if (mime.equals("application/vnd.android.package-archive")) return ".apk";
        if (mime.contains("plain")) return ".txt";
        if (mime.contains("json")) return ".json";
        if (mime.contains("mp4")) return ".mp4";
        if (mime.contains("mp3")) return ".mp3";
        return "";
    }

    private void saveBytes(final String name, final String mime, final byte[] bytes) {
        new Thread(new Runnable() {
            @Override
            public void run() {
                boolean ok = false;
                try {
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = getContentResolver().insert(
                            MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri != null) {
                        OutputStream out = getContentResolver().openOutputStream(uri);
                        if (out != null) {
                            out.write(bytes);
                            out.close();
                            ok = true;
                        }
                    }
                } catch (Exception ignored) {
                }
                final boolean done = ok;
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        if (done) {
                            showToast(getString(R.string.tersimpan_download, name));
                        } else {
                            showToast(getString(R.string.download_gagal, name));
                        }
                    }
                });
            }
        }).start();
    }

    private void showToast(final String message) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                Toast.makeText(WebActivity.this, message, Toast.LENGTH_LONG).show();
            }
        });
    }

    public class JsBridge {
        @JavascriptInterface
        public void saveBlob(String name, String mime, String base64) {
            String finalName = name;
            if (mime != null && !mime.isEmpty() && !name.contains(".")) {
                finalName = name + extensionFor(mime);
            }
            try {
                saveBytes(finalName, mime, Base64.decode(base64, Base64.DEFAULT));
            } catch (Exception e) {
                showToast(getString(R.string.download_gagal, e.getMessage()));
            }
        }

        @JavascriptInterface
        public void saveError(String error) {
            showToast(getString(R.string.download_gagal, error));
        }
    }

    private void goBackOrFinish() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            finish();
        }
    }

    @Override
    public void onBackPressed() {
        goBackOrFinish();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE) {
            if (fileChooserCallback == null) {
                return;
            }
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) {
                        results[i] = data.getClipData().getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
            }
            fileChooserCallback.onReceiveValue(results);
            fileChooserCallback = null;
        }
    }

    @Override
    protected void onPause() {
        super.onPause();
        try {
            CookieManager.getInstance().flush();
        } catch (Exception ignored) {
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
