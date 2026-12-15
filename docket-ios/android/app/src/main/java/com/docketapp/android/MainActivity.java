package com.docketapp.android;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.content.pm.PackageManager;
import android.widget.FrameLayout;

import androidx.webkit.WebViewAssetLoader;

/** Shows the bundled Docket page. All data lives on the team server; this only carries the screen. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/assets/index.html";
    private static final int PICK = 41;
    private static final int ASK = 42;
    private static final int MIC = 43;
    private PermissionRequest micAsk;
    private boolean inFront = false;

    private WebView web;
    private ValueCallback<Uri[]> chooser;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        paintBars((getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES ? "dark" : "light");
        FrameLayout root = new FrameLayout(this);
        
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBuiltInZoomControls(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        s.setMediaPlaybackRequiresUserGesture(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "DocketAndroid");
        Updater.listener = new Updater.Listener() {
            @Override public void onState(final String json) {
                runOnUiThread(new Runnable() {
                    @Override public void run() { if (web != null) web.evaluateJavascript("window.__docketUpdate && window.__docketUpdate(" + json + ")", null); }
                });
            }
        };

        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { /* nothing can open it */ }
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                recreate();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            // Voice messages: the page may use the microphone, only our own page, and only after the user allowed it to the app.
            @Override
            public void onPermissionRequest(final PermissionRequest req) {
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        boolean mic = false;
                        for (String r : req.getResources()) if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) mic = true;
                        if (!mic || req.getOrigin() == null || !HOST.equals(req.getOrigin().getHost())) { req.deny(); return; }
                        if (checkSelfPermission("android.permission.RECORD_AUDIO") == PackageManager.PERMISSION_GRANTED) {
                            req.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE });
                        } else {
                            if (micAsk != null) micAsk.deny();
                            micAsk = req;
                            requestPermissions(new String[] { "android.permission.RECORD_AUDIO" }, MIC);
                        }
                    }
                });
            }

            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = cb;
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                java.util.ArrayList<String> types = new java.util.ArrayList<String>();
                String[] acc = p.getAcceptTypes();
                for (int k = 0; acc != null && k < acc.length; k++) { if (acc[k] != null && acc[k].contains("/")) types.add(acc[k].trim()); }
                if (types.isEmpty()) types.add("*/*");
                i.setType("*/*");
                i.putExtra(Intent.EXTRA_MIME_TYPES, types.toArray(new String[0]));
                if (p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                try {
                    startActivityForResult(Intent.createChooser(i, "Choose a file"), PICK);
                } catch (ActivityNotFoundException e) {
                    chooser = null;
                    cb.onReceiveValue(null);
                }
                return true;
            }
        });

        if (b != null) web.restoreState(b);
        else web.loadUrl(START);
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == PICK && chooser != null) {
            Uri[] out = res == RESULT_OK ? WebChromeClient.FileChooserParams.parseResult(res, data) : null;
            chooser.onReceiveValue(out);
            chooser = null;
        } else {
            super.onActivityResult(req, res, data);
        }
    }

    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        if (req == ASK) {
            final boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
            if (ok) Alerts.schedule(this); else Alerts.off(this);
            if (web != null) web.evaluateJavascript("window.__docketAlerts && window.__docketAlerts('" + (ok ? "granted" : "denied") + "')", null);
        } else if (req == MIC) {
            PermissionRequest r = micAsk; micAsk = null;
            if (r != null) {
                if (res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED) r.grant(new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE }); else r.deny();
            }
        } else {
            super.onRequestPermissionsResult(req, perms, res);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        if (web != null) web.saveState(b);
    }

    @Override
    protected void onResume() {
        super.onResume();
        inFront = true;
        if (web != null) {
            web.onResume();
            web.evaluateJavascript("document.dispatchEvent(new Event('visibilitychange'))", null);
        }
    }

    @Override
    protected void onPause() {
        inFront = false;
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            ((ViewGroup) web.getParent()).removeView(web);
            web.destroy();
        }
        super.onDestroy();
    }

    /** Status and navigation bar colours follow the page's light or dark look. */
    private void paintBars(String scheme) {
        boolean dark = "dark".equals(scheme);
        int c = Color.parseColor(dark ? "#1b1816" : "#f1ede7");
        getWindow().setStatusBarColor(c);
        getWindow().setNavigationBarColor(c);
        if (Build.VERSION.SDK_INT >= 23) {
            View d = getWindow().getDecorView();
            int f = d.getSystemUiVisibility();
            if (!dark) f |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR; else f &= ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= 26) {
                if (!dark) f |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR; else f &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            d.setSystemUiVisibility(f);
        }
    }

    private class Bridge {
        /** The page hands over the team login (on) or takes it back (off). Alerts need the notification permission on Android 13 and up. */
        @JavascriptInterface
        public void alerts(final String json) {
            try {
                final org.json.JSONObject o = new org.json.JSONObject(json);
                if (!o.optBoolean("on")) { Alerts.off(MainActivity.this); return; }
                Alerts.save(MainActivity.this, o.getString("server"), o.getString("code"), o.getString("uid"), o.getString("token"));
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                            requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, ASK);
                        } else {
                            Alerts.schedule(MainActivity.this);
                            if (web != null) web.evaluateJavascript("window.__docketAlerts && window.__docketAlerts('granted')", null);
                        }
                    }
                });
            } catch (Exception e) { /* a malformed message from the page is ignored */ }
        }

        /** An alert the page got over its live connection while the app is out of sight. */
        @JavascriptInterface
        public void notify(String title, String body, String tag) {
            if (inFront) return;
            Alerts.show(MainActivity.this, title, body, tag);
        }

        /** The newest alert number the page has handled, so the background job does not show it again. */
        @JavascriptInterface
        public void seen(long n) { Alerts.markSeen(MainActivity.this, n); }

        /** The build number of this copy (the page compares it with the newest release). */
        @JavascriptInterface
        public String appVersion() {
            try {
                android.content.pm.PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
                return String.valueOf(Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode);
            } catch (Exception e) { return "0"; }
        }

        /** Downloads the newer APK and gives it to Android's installer (the person confirms there). */
        @JavascriptInterface
        public void install(String url, long size, String sha256) {
            Updater.start(MainActivity.this, url, size, sha256);
        }

        // A shared file is handed to the system browser, which downloads it.
        @JavascriptInterface
        public void open(final String url) {
            if (url == null || !(url.startsWith("https://") || url.startsWith("http://"))) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (ActivityNotFoundException e) { /* nothing can open it */ }
                }
            });
        }

        @JavascriptInterface
        public void theme(final String scheme) {
            runOnUiThread(new Runnable() {
                @Override public void run() { paintBars(scheme); }
            });
        }
    }
}
