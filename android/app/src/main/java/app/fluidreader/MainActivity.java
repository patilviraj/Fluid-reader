package app.fluidreader;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.res.AssetManager;
import android.database.Cursor;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Fluid Reader for Android: the web app runs in a WebView and is served from the app's own files
 * at https://appassets.androidplatform.net/. The app has no INTERNET permission and every other
 * request is refused, so nothing leaves the device. Saved files go to Downloads/Fluid Reader.
 */
public class MainActivity extends Activity {
    static final String TAG = "FluidReader";
    static final String HOST = "appassets.androidplatform.net";
    static final String START = "https://" + HOST + "/index.html";
    static final int PICK = 41;

    WebView web;
    ValueCallback<Uri[]> pickCb;
    boolean pageReady;
    final List<Intent> pending = new ArrayList<>();
    final Handler ui = new Handler(Looper.getMainLooper());
    final ExecutorService io = Executors.newSingleThreadExecutor();
    final Map<String, Save> saves = Collections.synchronizedMap(new HashMap<>());
    int seq;

    static final Map<String, String> TYPES = new HashMap<>();
    static {
        TYPES.put("html", "text/html"); TYPES.put("js", "text/javascript"); TYPES.put("mjs", "text/javascript");
        TYPES.put("css", "text/css"); TYPES.put("json", "application/json"); TYPES.put("wasm", "application/wasm");
        TYPES.put("woff2", "font/woff2"); TYPES.put("woff", "font/woff"); TYPES.put("ttf", "font/ttf"); TYPES.put("otf", "font/otf");
        TYPES.put("png", "image/png"); TYPES.put("svg", "image/svg+xml"); TYPES.put("txt", "text/plain");
        TYPES.put("pdf", "application/pdf"); TYPES.put("gz", "application/gzip");
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.WHITE);
        web = new WebView(this);
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        // keep the page clear of the status bar, navigation bar, notch and keyboard
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
            } else {
                v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            }
            return WindowInsets.CONSUMED;
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        s.setSafeBrowsingEnabled(false);
        s.setMediaPlaybackRequiresUserGesture(true);

        web.addJavascriptInterface(new Bridge(), "FRAndroid");
        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(web, readAsset("android-shim.js"), Collections.singleton("https://" + HOST));
        }
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());

        if (b != null) web.restoreState(b);
        if (web.getUrl() == null) web.loadUrl(START);
        takeIntent(getIntent());
    }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); takeIntent(i); }
    @Override protected void onDestroy() { io.shutdown(); web.destroy(); super.onDestroy(); }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { back(); }

    /** Back closes the open menu or dialog (as Escape does); with nothing open, the app goes to the background. */
    void back() {
        web.evaluateJavascript("window.__frBack?window.__frBack():'none'", r -> {
            if (r == null || !r.contains("closed")) moveTaskToBack(true);
        });
    }

    // ---------- the page is served from the app's own files; nothing else is reachable ----------
    class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) {
                String p = u.getPath() == null ? "" : u.getPath().replaceFirst("^/+", "");
                if (p.isEmpty()) p = "index.html";
                if (p.contains("..")) return notFound();
                try {
                    InputStream in = getAssets().open(p, AssetManager.ACCESS_STREAMING);
                    String ext = p.contains(".") ? p.substring(p.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT) : "";
                    String type = TYPES.getOrDefault(ext, "application/octet-stream");
                    WebResourceResponse res = new WebResourceResponse(type, type.startsWith("text/") || type.endsWith("json") || type.endsWith("javascript") ? "utf-8" : null, in);
                    Map<String, String> h = new HashMap<>();
                    h.put("Access-Control-Allow-Origin", "https://" + HOST);
                    h.put("Cache-Control", "no-cache");
                    res.setResponseHeaders(h);
                    return res;
                } catch (IOException e) {
                    return notFound();
                }
            }
            if ("data".equals(u.getScheme()) || "blob".equals(u.getScheme())) return null;
            Log.w(TAG, "blocked request to " + u.getHost());
            return notFound();
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (HOST.equals(u.getHost())) return false;
            if ("https".equals(u.getScheme())) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
            }
            return true;
        }

        @Override
        public void onPageFinished(WebView v, String url) {
            if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) v.evaluateJavascript(readAsset("android-shim.js"), null);
            pageReady = true;
            ui.postDelayed(MainActivity.this::flushIntents, 1200);
        }
    }

    static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    String readAsset(String name) {
        try (InputStream in = getAssets().open(name)) {
            java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            return o.toString("UTF-8");
        } catch (IOException e) {
            return "";
        }
    }

    // ---------- choosing files to add ----------
    class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (pickCb != null) pickCb.onReceiveValue(null);
            pickCb = cb;
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("*/*");
            String[] acc = p.getAcceptTypes();
            List<String> mimes = new ArrayList<>();
            if (acc != null) for (String a : acc) for (String x : a.split(",")) {
                x = x.trim().toLowerCase(Locale.ROOT);
                if (x.isEmpty()) continue;
                if (x.contains("/")) mimes.add(x);
                else if (x.equals(".pdf")) mimes.add("application/pdf");
                else if (x.equals(".docx")) mimes.add("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
                else if (x.equals(".txt") || x.equals(".md")) mimes.add("text/plain");
                else if (x.equals(".jpg") || x.equals(".jpeg")) mimes.add("image/jpeg");
                else if (x.equals(".png")) mimes.add("image/png");
                else { mimes.clear(); break; } // an extension Android has no type for (.json, .zip …): let any file be chosen
            }
            if (!mimes.isEmpty()) i.putExtra(Intent.EXTRA_MIME_TYPES, mimes.toArray(new String[0]));
            if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try {
                startActivityForResult(i, PICK);
            } catch (Exception e) {
                pickCb = null;
                cb.onReceiveValue(null);
                return false;
            }
            return true;
        }

        @Override
        public boolean onConsoleMessage(ConsoleMessage m) {
            Log.i(TAG, "console " + m.messageLevel() + ": " + m.message());
            return true;
        }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != PICK || pickCb == null) return;
        Uri[] out = null;
        if (res == RESULT_OK && data != null) {
            ClipData c = data.getClipData();
            if (c != null) {
                out = new Uri[c.getItemCount()];
                for (int k = 0; k < out.length; k++) out[k] = c.getItemAt(k).getUri();
            } else if (data.getData() != null) out = new Uri[]{data.getData()};
        }
        pickCb.onReceiveValue(out);
        pickCb = null;
    }

    // ---------- PDFs and pictures opened or shared from other apps ----------
    void takeIntent(Intent i) {
        if (i == null) return;
        String a = i.getAction();
        if (!Intent.ACTION_VIEW.equals(a) && !Intent.ACTION_SEND.equals(a) && !Intent.ACTION_SEND_MULTIPLE.equals(a)) return;
        synchronized (pending) { pending.add(i); }
        if (pageReady) ui.postDelayed(this::flushIntents, 300);
    }

    @SuppressWarnings("deprecation")
    void flushIntents() {
        List<Intent> list;
        synchronized (pending) { list = new ArrayList<>(pending); pending.clear(); }
        for (Intent i : list) {
            List<Uri> uris = new ArrayList<>();
            if (Intent.ACTION_VIEW.equals(i.getAction()) && i.getData() != null) uris.add(i.getData());
            if (Intent.ACTION_SEND.equals(i.getAction())) {
                Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
                if (u != null) uris.add(u);
            }
            if (Intent.ACTION_SEND_MULTIPLE.equals(i.getAction())) {
                ArrayList<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
                if (l != null) uris.addAll(l);
            }
            if (!uris.isEmpty()) sendFiles(uris);
        }
    }

    void sendFiles(List<Uri> uris) {
        io.execute(() -> {
            List<String> ids = new ArrayList<>();
            ContentResolver cr = getContentResolver();
            for (Uri u : uris) {
                String name = "document", type = cr.getType(u);
                try (Cursor c = cr.query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                    if (c != null && c.moveToFirst() && c.getString(0) != null) name = c.getString(0);
                } catch (Exception ignored) { }
                if (type == null) type = name.toLowerCase(Locale.ROOT).endsWith(".pdf") ? "application/pdf" : "application/octet-stream";
                String id = "f" + (++seq);
                try (InputStream in = cr.openInputStream(u)) {
                    if (in == null) continue;
                    js("window.__frIn.begin(" + q(id) + "," + q(name) + "," + q(type) + ")");
                    byte[] buf = new byte[384 * 1024];
                    int n;
                    while ((n = fill(in, buf)) > 0) {
                        js("window.__frIn.chunk(" + q(id) + ",'" + Base64.encodeToString(buf, 0, n, Base64.NO_WRAP) + "')");
                    }
                    ids.add(id);
                } catch (Exception e) {
                    Log.w(TAG, "could not read " + u, e);
                    toast("Could not open " + name);
                }
            }
            if (!ids.isEmpty()) {
                StringBuilder sb = new StringBuilder("window.__frIn.end([");
                for (int k = 0; k < ids.size(); k++) sb.append(k > 0 ? "," : "").append(q(ids.get(k)));
                js(sb.append("])").toString());
            }
        });
    }

    /** Reads until the buffer is full or the stream ends; returns how many bytes were read. */
    static int fill(InputStream in, byte[] buf) throws IOException {
        int got = 0, n;
        while (got < buf.length && (n = in.read(buf, got, buf.length - got)) > 0) got += n;
        return got;
    }

    void js(String code) {
        final Object lock = new Object();
        final boolean[] done = {false};
        ui.post(() -> web.evaluateJavascript(code, r -> { synchronized (lock) { done[0] = true; lock.notifyAll(); } }));
        synchronized (lock) {
            long until = System.currentTimeMillis() + 15000;
            while (!done[0] && System.currentTimeMillis() < until) {
                try { lock.wait(500); } catch (InterruptedException e) { return; }
            }
        }
    }

    static String q(String s) {
        StringBuilder b = new StringBuilder("'");
        for (char c : s.toCharArray()) {
            if (c == '\'' || c == '\\') b.append('\\').append(c);
            else if (c < 0x20 || c == 0x2028 || c == 0x2029) b.append(String.format(Locale.ROOT, "\\u%04x", (int) c));
            else b.append(c);
        }
        return b.append("'").toString();
    }

    void toast(String t) { ui.post(() -> Toast.makeText(this, t, Toast.LENGTH_LONG).show()); }

    // ---------- saving files to Downloads/Fluid Reader ----------
    static class Save { Uri uri; OutputStream out; String name; }

    static String mimeFor(String name) {
        String n = name.toLowerCase(Locale.ROOT);
        if (n.endsWith(".pdf")) return "application/pdf";
        if (n.endsWith(".docx")) return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        if (n.endsWith(".zip")) return "application/zip";
        if (n.endsWith(".json")) return "application/json";
        if (n.endsWith(".md") || n.endsWith(".txt")) return "text/plain";
        if (n.endsWith(".png")) return "image/png";
        return "application/octet-stream";
    }

    class Bridge {
        @JavascriptInterface
        public String saveBegin(String name) {
            try {
                String safe = name.replaceAll("[\\\\/:*?\"<>|\\x00-\\x1f]", "_").trim();
                if (safe.isEmpty()) safe = "file";
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.MediaColumns.DISPLAY_NAME, safe);
                cv.put(MediaStore.MediaColumns.MIME_TYPE, mimeFor(safe));
                cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Fluid Reader");
                cv.put(MediaStore.MediaColumns.IS_PENDING, 1);
                Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                if (u == null) return "";
                Save sv = new Save();
                sv.uri = u;
                sv.name = safe;
                sv.out = getContentResolver().openOutputStream(u, "w");
                String id = "s" + (++seq);
                saves.put(id, sv);
                return id;
            } catch (Exception e) {
                Log.w(TAG, "save failed", e);
                return "";
            }
        }

        @JavascriptInterface
        public boolean saveChunk(String id, String b64) {
            Save sv = saves.get(id);
            if (sv == null) return false;
            try {
                sv.out.write(Base64.decode(b64, Base64.DEFAULT));
                return true;
            } catch (Exception e) {
                abort(id);
                return false;
            }
        }

        @JavascriptInterface
        public String saveEnd(String id) {
            Save sv = saves.remove(id);
            if (sv == null) return "";
            try {
                sv.out.close();
                ContentValues cv = new ContentValues();
                cv.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContentResolver().update(sv.uri, cv, null, null);
                String where = "Download/Fluid Reader/" + sv.name;
                String shown = sv.name;
                try (Cursor c = getContentResolver().query(sv.uri, new String[]{MediaStore.MediaColumns.DISPLAY_NAME}, null, null, null)) {
                    if (c != null && c.moveToFirst() && c.getString(0) != null) { shown = c.getString(0); where = "Download/Fluid Reader/" + shown; }
                }
                toast("Saved to " + where);
                return where;
            } catch (Exception e) {
                Log.w(TAG, "save failed", e);
                getContentResolver().delete(sv.uri, null, null);
                return "";
            }
        }

        @JavascriptInterface
        public void abort(String id) {
            Save sv = saves.remove(id);
            if (sv == null) return;
            try { sv.out.close(); } catch (Exception ignored) { }
            try { getContentResolver().delete(sv.uri, null, null); } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public String platform() { return "android"; }
    }
}
