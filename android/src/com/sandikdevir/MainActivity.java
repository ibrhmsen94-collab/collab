package com.sandikdevir;

import android.app.Activity;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {
    private static final String HOST = "appassets.local";
    private static final String START = "https://" + HOST + "/index.html";
    /** Only these bundled files can ever be served to the page. */
    private static final Map<String, String> FILES = new HashMap<String, String>();
    static {
        FILES.put("index.html", "text/html");
        FILES.put("game.js", "text/javascript");
        FILES.put("three.module.min.js", "text/javascript");
        FILES.put("cannon-es.js", "text/javascript");
    }

    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        WebView.setWebContentsDebuggingEnabled(false);
        // Draw under the display cutout (API 28+ field, set reflectively: compiled against API 23).
        try {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.getClass().getField("layoutInDisplayCutoutMode").setInt(lp, 1);
            getWindow().setAttributes(lp);
        } catch (Throwable ignored) { }

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setAllowFileAccessFromFileURLs(false);
        s.setAllowUniversalAccessFromFileURLs(false);
        s.setGeolocationEnabled(false);
        s.setSaveFormData(false);
        s.setSupportMultipleWindows(false);
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setBlockNetworkLoads(true);
        web.setWebViewClient(new Client());
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setBackgroundColor(0xFF141A4A);
        setContentView(web);
        immersive();
        web.loadUrl(START);
    }

    /** Serves the whitelisted assets from a private https origin and refuses everything else. */
    private final class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri u = request.getUrl();
            String path = u.getPath();
            Map<String, String> headers = new HashMap<String, String>();
            headers.put("X-Content-Type-Options", "nosniff");
            headers.put("Cache-Control", "no-store");
            if ("https".equals(u.getScheme()) && HOST.equals(u.getHost()) && path != null && path.length() > 1) {
                String name = path.substring(1);
                String mime = FILES.get(name);
                if (mime != null) {
                    try {
                        return new WebResourceResponse(mime, "utf-8", 200, "OK", headers, getAssets().open(name));
                    } catch (IOException ignored) { }
                }
            }
            return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", headers,
                    new ByteArrayInputStream(new byte[0]));
        }

        // API 24+ callback; no @Override because the build compiles against API 23.
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !START.equals(request.getUrl().toString());
        }

        @Override
        @SuppressWarnings("deprecation")
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            return !START.equals(url);
        }
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) immersive();
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }
}
