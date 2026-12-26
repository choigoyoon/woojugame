package io.github.choigoyoon.woojugame;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.speech.tts.TextToSpeech;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Locale;

public class MainActivity extends AppCompatActivity {

    private static final String APP_ORIGIN = "https://appassets.androidplatform.net";
    private static final String START_URL = APP_ORIGIN + "/dist/index.html";

    private static final String NATIVE_SHIM_JS =
        "(function(){" +
        "if(window.__ujuNativeShimApplied)return;" +
        "window.__ujuNativeShimApplied=true;" +
        "var needNativeTts=!window.speechSynthesis;" +
        "if(!needNativeTts){try{var vs=window.speechSynthesis.getVoices();if(!vs||vs.length===0)needNativeTts=true;}catch(e){needNativeTts=true;}}" +
        "if(needNativeTts&&window.__ujuAndroidTTS){" +
        "window.SpeechSynthesisUtterance=function(t){this.text=String(t||'');this.lang='ko-KR';this.rate=0.92;this.volume=0.85;};" +
        "var koVoice={lang:'ko-KR',name:'Android Korean TTS',localService:true,default:true};" +
        "window.speechSynthesis={" +
        "speaking:false,pending:false,paused:false," +
        "getVoices:function(){return window.__ujuAndroidTTS.isReady()?[koVoice]:[];}," +
        "speak:function(u){try{if(u&&u.text)window.__ujuAndroidTTS.speak(String(u.text),Number(u.rate||0.92));}catch(e){}}," +
        "cancel:function(){try{window.__ujuAndroidTTS.stop();}catch(e){}}," +
        "pause:function(){},resume:function(){}" +
        "};" +
        "}" +
        "if(window.__ujuAndroidHaptics){" +
        "navigator.vibrate=function(p){try{var raw=Array.isArray(p)?(p.length?Number(p[0]):0):Number(p);var ms=Number.isFinite(raw)?raw:20;if(ms>0)window.__ujuAndroidHaptics.vibrate(Math.min(200,Math.round(ms)));return true;}catch(e){return false;}};" +
        "}" +
        "})();";

    private WebView webView;
    private volatile TextToSpeech tts;
    private volatile boolean ttsReady = false;
    private long lastBackPressMs = 0L;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        applyImmersiveFullscreen();

        initKoreanTts();

        webView = new WebView(this);
        WebView.setWebContentsDebuggingEnabled(false);
        webView.setBackgroundColor(Color.parseColor("#121C39"));
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);
        webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
        webView.setVerticalScrollBarEnabled(false);
        webView.setHorizontalScrollBarEnabled(false);

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setGeolocationEnabled(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setSupportZoom(false);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);
        settings.setTextZoom(100);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        webView.addJavascriptInterface(new AndroidTtsBridge(), "__ujuAndroidTTS");
        webView.addJavascriptInterface(new AndroidHapticsBridge(this), "__ujuAndroidHaptics");
        webView.addJavascriptInterface(new AndroidUpdateBridge(this), "__ujuAndroidUpdate");

        if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
            WebViewCompat.addDocumentStartJavaScript(
                webView,
                NATIVE_SHIM_JS,
                Collections.singleton(APP_ORIGIN)
            );
        }

        final WebViewAssetLoader assetLoader = new WebViewAssetLoader.Builder()
            .setDomain("appassets.androidplatform.net")
            .addPathHandler("/dist/", new WebViewAssetLoader.AssetsPathHandler(this))
            .build();

        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request != null ? request.getUrl() : null;
                // Block all external URL navigations inside child-directed offline WebView (Google Play Families Policy)
                return url == null || !"appassets.androidplatform.net".equals(url.getHost());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (url == null || !"appassets.androidplatform.net".equals(url.getHost())) {
                    return new WebResourceResponse(
                        "text/plain",
                        "UTF-8",
                        403,
                        "Offline Mode",
                        Collections.emptyMap(),
                        new ByteArrayInputStream("Offline".getBytes(StandardCharsets.UTF_8))
                    );
                }
                WebResourceResponse response = assetLoader.shouldInterceptRequest(url);
                if (response == null) {
                    return new WebResourceResponse(
                        "text/plain",
                        "UTF-8",
                        404,
                        "Not Found",
                        Collections.emptyMap(),
                        new ByteArrayInputStream(new byte[0])
                    );
                }
                String path = url.getPath() != null ? url.getPath().toLowerCase(Locale.US) : "";
                String mime = response.getMimeType();
                if (mime == null || "text/plain".equals(mime) || "application/octet-stream".equals(mime)) {
                    if (path.endsWith(".webp")) response.setMimeType("image/webp");
                    else if (path.endsWith(".png")) response.setMimeType("image/png");
                    else if (path.endsWith(".ttf")) response.setMimeType("font/ttf");
                    else if (path.endsWith(".woff2")) response.setMimeType("font/woff2");
                    else if (path.endsWith(".html")) response.setMimeType("text/html");
                }
                return response;
            }

            @Override
            public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                if (view == webView) {
                    if (webView.getParent() instanceof ViewGroup) {
                        ((ViewGroup) webView.getParent()).removeView(webView);
                    }
                    try { webView.destroy(); } catch (Throwable ignored) {}
                    webView = null;
                    recreate();
                    return true;
                }
                return super.onRenderProcessGone(view, detail);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                view.requestFocus(View.FOCUS_DOWN);
                view.evaluateJavascript(NATIVE_SHIM_JS + ";window.dispatchEvent(new Event('focus'));", null);
            }
        });

        setContentView(webView);
        webView.requestFocus(View.FOCUS_DOWN);
        setupSafeBackNavigation();

        if (savedInstanceState == null || webView.restoreState(savedInstanceState) == null) {
            webView.loadUrl(START_URL);
        }
    }

    private void initKoreanTts() {
        try {
            tts = new TextToSpeech(getApplicationContext(), status -> {
                if (status == TextToSpeech.SUCCESS && tts != null) {
                    int res = tts.setLanguage(Locale.KOREAN);
                    ttsReady = (res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED);
                }
            });
        } catch (Throwable ignored) {
            ttsReady = false;
        }
    }

    private void setupSafeBackNavigation() {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView == null) {
                    finish();
                    return;
                }
                final String probeJs =
                    "(function(){" +
                    "if(typeof window.__ujuBack==='function')return window.__ujuBack();" +
                    "var ids=['backup-close-btn','codex-quiz-close','daily-close','guard-close','qr-close','cancel'];" +
                    "for(var i=0;i<ids.length;i++){var el=document.getElementById(ids[i]);if(el&&!el.hidden&&el.offsetParent!==null){el.click();return 'handled';}}" +
                    "var h=document.getElementById('home');" +
                    "if(h&&!h.hidden){if(h.getAttribute('aria-disabled')!=='true'){h.click();}return 'in_mode';}" +
                    "return 'lobby';" +
                    "})();";
                webView.evaluateJavascript(probeJs, result -> {
                    if (result != null && result.contains("lobby")) {
                        long now = System.currentTimeMillis();
                        if (now - lastBackPressMs < 2000L) {
                            finish();
                        } else {
                            lastBackPressMs = now;
                            Toast.makeText(MainActivity.this, "한 번 더 누르면 오락실을 닫아요", Toast.LENGTH_SHORT).show();
                        }
                    }
                });
            }
        });
    }

    private void applyImmersiveFullscreen() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat controller =
            WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.hide(WindowInsetsCompat.Type.systemBars());
            controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            );
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (webView != null && !webView.hasFocus()) {
            webView.requestFocus(View.FOCUS_DOWN);
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            applyImmersiveFullscreen();
            if (webView != null) {
                webView.requestFocus(View.FOCUS_DOWN);
                webView.evaluateJavascript("window.dispatchEvent(new Event('focus'));", null);
            }
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) {
            webView.saveState(outState);
        }
    }

    @Override
    protected void onPause() {
        if (tts != null) {
            try { tts.stop(); } catch (Throwable ignored) {}
        }
        if (webView != null) {
            webView.evaluateJavascript("window.dispatchEvent(new Event('pagehide'));", null);
            webView.onPause();
        }
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.requestFocus(View.FOCUS_DOWN);
            webView.evaluateJavascript("window.dispatchEvent(new Event('pageshow'));window.dispatchEvent(new Event('focus'));", null);
        }
        applyImmersiveFullscreen();
    }

    @Override
    protected void onDestroy() {
        ttsReady = false;
        TextToSpeech engine = tts;
        tts = null;
        if (engine != null) {
            try {
                engine.stop();
                engine.shutdown();
            } catch (Throwable ignored) {}
        }
        if (webView != null) {
            try {
                if (webView.getParent() instanceof ViewGroup) {
                    ((ViewGroup) webView.getParent()).removeView(webView);
                }
                webView.stopLoading();
                webView.setWebChromeClient(null);
                webView.destroy();
            } catch (Throwable ignored) {}
            webView = null;
        }
        super.onDestroy();
    }

    private final class AndroidTtsBridge {
        @JavascriptInterface
        public boolean isReady() {
            return ttsReady && tts != null;
        }

        @JavascriptInterface
        public void speak(String text, float rate) {
            if (!ttsReady || tts == null || text == null || text.trim().isEmpty()) return;
            try {
                String safe = text.length() > 400 ? text.substring(0, 400) : text;
                float clamped = Math.max(0.75f, Math.min(1.25f, rate));
                tts.setSpeechRate(clamped);
                tts.speak(safe, TextToSpeech.QUEUE_FLUSH, null, "uju_tts");
            } catch (Throwable ignored) {}
        }

        @JavascriptInterface
        public void stop() {
            if (tts != null) {
                try { tts.stop(); } catch (Throwable ignored) {}
            }
        }
    }

    private static final class AndroidHapticsBridge {
        private final Vibrator vibrator;

        AndroidHapticsBridge(Context context) {
            Vibrator v = null;
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    VibratorManager vm = (VibratorManager) context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                    if (vm != null) v = vm.getDefaultVibrator();
                } else {
                    v = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
                }
            } catch (Throwable ignored) {}
            this.vibrator = v;
        }

        @SuppressWarnings("deprecation")
        @JavascriptInterface
        public void vibrate(int ms) {
            if (vibrator == null || !vibrator.hasVibrator() || ms <= 0) return;
            int clampedMs = Math.min(200, ms);
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createOneShot(clampedMs, VibrationEffect.DEFAULT_AMPLITUDE));
                } else {
                    vibrator.vibrate(clampedMs);
                }
            } catch (Throwable ignored) {}
        }
    }

    private static final class AndroidUpdateBridge {
        private final Context context;

        AndroidUpdateBridge(Context context) {
            this.context = context;
        }

        @JavascriptInterface
        public String getVersionName() {
            return BuildConfig.VERSION_NAME;
        }

        @JavascriptInterface
        public int getVersionCode() {
            return BuildConfig.VERSION_CODE;
        }

        @JavascriptInterface
        public String getChannel() {
            return BuildConfig.UPDATE_CHANNEL;
        }

        @JavascriptInterface
        public boolean openUpdate() {
            try {
                String pkg = context.getPackageName();
                if ("play".equals(BuildConfig.UPDATE_CHANNEL) || BuildConfig.UPDATE_HUB_URL == null || BuildConfig.UPDATE_HUB_URL.isEmpty()) {
                    try {
                        Intent market = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg));
                        market.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        context.startActivity(market);
                        return true;
                    } catch (Throwable ignored) {
                        Intent webPlay = new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + pkg));
                        webPlay.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        context.startActivity(webPlay);
                        return true;
                    }
                }
                Intent hub = new Intent(Intent.ACTION_VIEW, Uri.parse(BuildConfig.UPDATE_HUB_URL + "&from=" + BuildConfig.VERSION_CODE));
                hub.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(hub);
                return true;
            } catch (Throwable ignored) {
                return false;
            }
        }
    }
}
