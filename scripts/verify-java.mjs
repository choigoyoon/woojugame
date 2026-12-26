import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAIN_ACTIVITY = path.join(
  ROOT,
  'android/app/src/main/java/io/github/choigoyoon/woojugame/MainActivity.java'
);

const STUBS = {
  'android/annotation/SuppressLint.java': `package android.annotation;
import java.lang.annotation.*;
@Retention(RetentionPolicy.CLASS)
public @interface SuppressLint { String[] value(); }`,
  'android/content/Context.java': `package android.content;
public class Context {
  public static final String VIBRATOR_MANAGER_SERVICE = "vibrator_manager";
  public static final String VIBRATOR_SERVICE = "vibrator";
  public Object getSystemService(String name) { return null; }
  public Context getApplicationContext() { return this; }
  public String getPackageName() { return "io.github.choigoyoon.woojugame"; }
  public void startActivity(Intent intent) {}
}`,
  'android/content/Intent.java': `package android.content;
import android.net.Uri;
public class Intent {
  public static final String ACTION_VIEW = "android.intent.action.VIEW";
  public static final int FLAG_ACTIVITY_NEW_TASK = 0x10000000;
  public Intent(String action, Uri uri) {}
  public Intent addFlags(int flags) { return this; }
}`,
  'android/graphics/Color.java': `package android.graphics;
public class Color { public static int parseColor(String s) { return 0; } }`,
  'android/net/Uri.java': `package android.net;
public class Uri {
  public static Uri parse(String s) { return new Uri(); }
  public String getHost() { return ""; }
  public String getPath() { return ""; }
}`,
  'android/os/Build.java': `package android.os;
public class Build {
  public static class VERSION { public static int SDK_INT = 36; }
  public static class VERSION_CODES { public static final int O = 26; public static final int S = 31; }
}`,
  'android/os/Bundle.java': `package android.os;
public class Bundle {}`,
  'android/os/VibrationEffect.java': `package android.os;
public class VibrationEffect {
  public static final int DEFAULT_AMPLITUDE = -1;
  public static VibrationEffect createOneShot(long ms, int amp) { return new VibrationEffect(); }
}`,
  'android/os/Vibrator.java': `package android.os;
public class Vibrator {
  public boolean hasVibrator() { return true; }
  public void vibrate(VibrationEffect v) {}
  @Deprecated public void vibrate(long ms) {}
}`,
  'android/os/VibratorManager.java': `package android.os;
public class VibratorManager { public Vibrator getDefaultVibrator() { return null; } }`,
  'android/speech/tts/TextToSpeech.java': `package android.speech.tts;
import android.content.Context;
import android.os.Bundle;
import java.util.Locale;
public class TextToSpeech {
  public interface OnInitListener { void onInit(int status); }
  public static final int SUCCESS = 0;
  public static final int LANG_MISSING_DATA = -1;
  public static final int LANG_NOT_SUPPORTED = -2;
  public static final int QUEUE_FLUSH = 0;
  public TextToSpeech(Context c, OnInitListener l) {}
  public int setLanguage(Locale loc) { return 0; }
  public int setSpeechRate(float rate) { return 0; }
  public int speak(CharSequence text, int queueMode, Bundle params, String utteranceId) { return 0; }
  public int stop() { return 0; }
  public void shutdown() {}
}`,
  'android/view/KeyEvent.java': `package android.view;
public class KeyEvent {}`,
  'android/view/View.java': `package android.view;
import android.content.Context;
public class View {
  public static final int OVER_SCROLL_NEVER = 2;
  public static final int FOCUS_DOWN = 130;
  public View() {}
  public View(Context c) {}
  public void setBackgroundColor(int c) {}
  public void setFocusable(boolean b) {}
  public void setFocusableInTouchMode(boolean b) {}
  public void setOverScrollMode(int m) {}
  public void setVerticalScrollBarEnabled(boolean b) {}
  public void setHorizontalScrollBarEnabled(boolean b) {}
  public boolean hasFocus() { return true; }
  public boolean requestFocus(int d) { return true; }
  public Object getParent() { return null; }
}`,
  'android/view/ViewGroup.java': `package android.view;
import android.content.Context;
public class ViewGroup extends View {
  public ViewGroup() {}
  public ViewGroup(Context c) { super(c); }
  public void removeView(View v) {}
}`,
  'android/view/Window.java': `package android.view;
public class Window {
  public void addFlags(int f) {}
  public View getDecorView() { return new View(); }
}`,
  'android/view/WindowManager.java': `package android.view;
public class WindowManager {
  public static class LayoutParams { public static final int FLAG_KEEP_SCREEN_ON = 128; }
}`,
  'android/webkit/JavascriptInterface.java': `package android.webkit;
import java.lang.annotation.*;
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface JavascriptInterface {}`,
  'android/webkit/ValueCallback.java': `package android.webkit;
public interface ValueCallback<T> { void onReceiveValue(T value); }`,
  'android/webkit/RenderProcessGoneDetail.java': `package android.webkit;
public class RenderProcessGoneDetail {}`,
  'android/webkit/WebBackForwardList.java': `package android.webkit;
public class WebBackForwardList {}`,
  'android/webkit/WebChromeClient.java': `package android.webkit;
public class WebChromeClient {}`,
  'android/webkit/WebResourceRequest.java': `package android.webkit;
import android.net.Uri;
public interface WebResourceRequest { Uri getUrl(); }`,
  'android/webkit/WebResourceResponse.java': `package android.webkit;
import java.io.InputStream;
import java.util.Map;
public class WebResourceResponse {
  public WebResourceResponse(String m, String e, int s, String r, Map<String, String> h, InputStream d) {}
  public String getMimeType() { return ""; }
  public void setMimeType(String m) {}
}`,
  'android/webkit/WebSettings.java': `package android.webkit;
public class WebSettings {
  public static final int LOAD_DEFAULT = -1;
  public void setJavaScriptEnabled(boolean b) {}
  public void setDomStorageEnabled(boolean b) {}
  public void setMediaPlaybackRequiresUserGesture(boolean b) {}
  public void setAllowFileAccess(boolean b) {}
  public void setAllowContentAccess(boolean b) {}
  public void setGeolocationEnabled(boolean b) {}
  public void setJavaScriptCanOpenWindowsAutomatically(boolean b) {}
  public void setSupportMultipleWindows(boolean b) {}
  public void setSupportZoom(boolean b) {}
  public void setBuiltInZoomControls(boolean b) {}
  public void setDisplayZoomControls(boolean b) {}
  public void setTextZoom(int z) {}
  public void setCacheMode(int m) {}
}`,
  'android/webkit/WebView.java': `package android.webkit;
import android.content.Context;
import android.os.Bundle;
import android.view.ViewGroup;
public class WebView extends ViewGroup {
  public WebView(Context c) { super(c); }
  public static void setWebContentsDebuggingEnabled(boolean enabled) {}
  public WebSettings getSettings() { return new WebSettings(); }
  public void addJavascriptInterface(Object o, String name) {}
  public void setWebChromeClient(WebChromeClient c) {}
  public void setWebViewClient(WebViewClient c) {}
  public void evaluateJavascript(String script, ValueCallback<String> cb) {}
  public void loadUrl(String url) {}
  public WebBackForwardList restoreState(Bundle inState) { return null; }
  public WebBackForwardList saveState(Bundle outState) { return null; }
  public void onPause() {}
  public void onResume() {}
  public void stopLoading() {}
  public void destroy() {}
}`,
  'android/webkit/WebViewClient.java': `package android.webkit;
public class WebViewClient {
  public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return false; }
  public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return null; }
  public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { return false; }
  public void onPageFinished(WebView v, String url) {}
}`,
  'android/widget/Toast.java': `package android.widget;
import android.content.Context;
public class Toast {
  public static final int LENGTH_SHORT = 0;
  public static Toast makeText(Context c, CharSequence t, int d) { return new Toast(); }
  public void show() {}
}`,
  'androidx/activity/OnBackPressedCallback.java': `package androidx.activity;
public abstract class OnBackPressedCallback {
  public OnBackPressedCallback(boolean enabled) {}
  public abstract void handleOnBackPressed();
}`,
  'androidx/activity/OnBackPressedDispatcher.java': `package androidx.activity;
public class OnBackPressedDispatcher {
  public void addCallback(Object owner, OnBackPressedCallback cb) {}
}`,
  'androidx/appcompat/app/AppCompatActivity.java': `package androidx.appcompat.app;
import android.content.Context;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import androidx.activity.OnBackPressedDispatcher;
public class AppCompatActivity extends Context {
  protected void onCreate(Bundle savedInstanceState) {}
  protected void onSaveInstanceState(Bundle outState) {}
  protected void onPause() {}
  protected void onResume() {}
  protected void onDestroy() {}
  public boolean dispatchKeyEvent(KeyEvent event) { return false; }
  public void onWindowFocusChanged(boolean hasFocus) {}
  public Window getWindow() { return new Window(); }
  public void setContentView(View v) {}
  public void recreate() {}
  public void finish() {}
  public OnBackPressedDispatcher getOnBackPressedDispatcher() { return new OnBackPressedDispatcher(); }
}`,
  'androidx/core/view/WindowCompat.java': `package androidx.core.view;
import android.view.View;
import android.view.Window;
public class WindowCompat {
  public static void setDecorFitsSystemWindows(Window w, boolean fit) {}
  public static WindowInsetsControllerCompat getInsetsController(Window w, View v) { return new WindowInsetsControllerCompat(); }
}`,
  'androidx/core/view/WindowInsetsCompat.java': `package androidx.core.view;
public class WindowInsetsCompat {
  public static final class Type { public static int systemBars() { return 7; } }
}`,
  'androidx/core/view/WindowInsetsControllerCompat.java': `package androidx.core.view;
public class WindowInsetsControllerCompat {
  public static final int BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE = 2;
  public void hide(int types) {}
  public void setSystemBarsBehavior(int b) {}
}`,
  'androidx/webkit/WebViewAssetLoader.java': `package androidx.webkit;
import android.content.Context;
import android.net.Uri;
import android.webkit.WebResourceResponse;
public class WebViewAssetLoader {
  public interface PathHandler { WebResourceResponse handle(String path); }
  public static final class AssetsPathHandler implements PathHandler {
    public AssetsPathHandler(Context c) {}
    public WebResourceResponse handle(String path) { return null; }
  }
  public static final class Builder {
    public Builder setDomain(String d) { return this; }
    public Builder addPathHandler(String p, PathHandler h) { return this; }
    public WebViewAssetLoader build() { return new WebViewAssetLoader(); }
  }
  public WebResourceResponse shouldInterceptRequest(Uri url) { return null; }
}`,
  'androidx/webkit/WebViewCompat.java': `package androidx.webkit;
import android.webkit.WebView;
import java.util.Set;
public class WebViewCompat {
  public static Object addDocumentStartJavaScript(WebView w, String s, Set<String> rules) { return null; }
}`,
  'androidx/webkit/WebViewFeature.java': `package androidx.webkit;
public class WebViewFeature {
  public static final String DOCUMENT_START_SCRIPT = "DOCUMENT_START_SCRIPT";
  public static boolean isFeatureSupported(String f) { return true; }
}`,
  'io/github/choigoyoon/woojugame/BuildConfig.java': `package io.github.choigoyoon.woojugame;
public final class BuildConfig {
  public static final String VERSION_NAME = "1.1.1";
  public static final int VERSION_CODE = 9;
  public static final String UPDATE_CHANNEL = "family";
  public static final String UPDATE_HUB_URL = "https://choigoyoon.github.io/woojugame/?update=1";
}`,
};

function findJavac() {
  const exe = process.platform === 'win32' ? 'javac.exe' : 'javac';
  if (process.env.JAVA_HOME) {
    const candidate = path.join(process.env.JAVA_HOME, 'bin', exe);
    if (fs.existsSync(candidate)) return candidate;
  }
  try {
    execFileSync(exe, ['-version'], { stdio: 'ignore' });
    return exe;
  } catch {}
  if (process.platform === 'win32') {
    for (const vendor of ['Microsoft', 'Eclipse Adoptium', 'Java']) {
      const base = path.join('C:\\Program Files', vendor);
      if (!fs.existsSync(base)) continue;
      const dirs = fs.readdirSync(base).filter(d => d.toLowerCase().startsWith('jdk')).sort().reverse();
      for (const dir of dirs) {
        const candidate = path.join(base, dir, 'bin', 'javac.exe');
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return null;
}

function extractJavaConcatenatedString(javaSrc, varName) {
  const re = new RegExp(`${varName}\\s*=\\s*([\\s\\S]*?);\\s*\\n`);
  const match = javaSrc.match(re);
  if (!match) throw new Error(`Missing Java JS literal block: ${varName}`);
  const chunks = [];
  const strRe = /"((?:\\.|[^"\\])*)"/g;
  let m;
  while ((m = strRe.exec(match[1])) !== null) {
    chunks.push(JSON.parse(`"${m[1]}"`));
  }
  if (chunks.length === 0) throw new Error(`Empty Java JS literal block: ${varName}`);
  return chunks.join('');
}

export function verifyAndroidJava() {
  const javaSrc = fs.readFileSync(MAIN_ACTIVITY, 'utf8');

  // 1. Compile embedded JavaScript bridge scripts in V8 so syntax errors inside Java strings fail fast
  const nativeShimJs = extractJavaConcatenatedString(javaSrc, 'NATIVE_SHIM_JS');
  const probeJs = extractJavaConcatenatedString(javaSrc, 'probeJs');
  new vm.Script(nativeShimJs, { filename: 'MainActivity:NATIVE_SHIM_JS.js' });
  new vm.Script(probeJs, { filename: 'MainActivity:probeJs.js' });

  // 2. Compile MainActivity.java into real JVM .class bytecode when OpenJDK javac is available
  const javacPath = findJavac();
  if (!javacPath) {
    return {
      ok: true,
      javacPath: null,
      compiledWithJavac: false,
      embeddedScripts: 2,
      classFiles: [],
    };
  }

  const workDir = path.join(os.tmpdir(), 'uju-javac-check');
  const stubDir = path.join(workDir, 'stubs');
  const classDir = path.join(workDir, 'classes');
  fs.mkdirSync(classDir, { recursive: true });

  const stubPaths = [];
  for (const [rel, content] of Object.entries(STUBS)) {
    const target = path.join(stubDir, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content, 'utf8');
    stubPaths.push(target);
  }

  execFileSync(
    javacPath,
    ['-encoding', 'UTF-8', '-d', classDir, MAIN_ACTIVITY, ...stubPaths],
    { stdio: 'pipe' }
  );

  const pkgClassDir = path.join(classDir, 'io/github/choigoyoon/woojugame');
  const classFiles = fs.existsSync(pkgClassDir) ? fs.readdirSync(pkgClassDir).sort() : [];
  if (!classFiles.includes('MainActivity.class')) {
    throw new Error('javac finished without emitting MainActivity.class');
  }

  return {
    ok: true,
    javacPath,
    compiledWithJavac: true,
    embeddedScripts: 2,
    classFiles,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = verifyAndroidJava();
  console.log(JSON.stringify(res));
}
