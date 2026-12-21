package net.starfall;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.IOException;
import java.util.HashMap;
import java.util.Map;

// Hosts the built site/ (packed under assets/site) in a full-screen WebView.
// ES modules don't load from file://, so assets are served from a fake https origin.
public class MainActivity extends Activity {
  static final String HOST = "appassets.androidplatform.net";
  static final Map<String, String> MIME = new HashMap<>();
  static {
    String[] m = { "html", "text/html", "js", "text/javascript", "mjs", "text/javascript", "css", "text/css",
      "json", "application/json", "png", "image/png", "jpg", "image/jpeg", "webp", "image/webp", "svg", "image/svg+xml",
      "ogg", "audio/ogg", "glb", "model/gltf-binary", "gltf", "model/gltf+json", "bin", "application/octet-stream",
      "hdr", "application/octet-stream", "wasm", "application/wasm", "txt", "text/plain", "md", "text/plain" };
    for (int i = 0; i < m.length; i += 2) MIME.put(m[i], m[i + 1]);
  }
  WebView web;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    web = new WebView(this);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        if (!HOST.equals(r.getUrl().getHost())) return null;
        String p = r.getUrl().getPath();
        if (p == null || p.equals("/")) p = "/index.html";
        String ext = p.substring(p.lastIndexOf('.') + 1).toLowerCase();
        String type = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
        try {
          return new WebResourceResponse(type, type.startsWith("text/") || type.endsWith("json") ? "utf-8" : null,
            getAssets().open("site" + p));
        } catch (IOException e) {
          WebResourceResponse nf = new WebResourceResponse("text/plain", "utf-8", null);
          nf.setStatusCodeAndReasonPhrase(404, "Not Found");
          return nf;
        }
      }
    });
    setContentView(web);
    immersive();
    if (b == null) web.loadUrl("https://" + HOST + "/index.html");
    else web.restoreState(b);
  }

  void immersive() {
    web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
      | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
      | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
  }

  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
  @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); web.saveState(b); }
  @Override protected void onPause() { super.onPause(); web.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }

  // Back = Esc (pause menu / leave screen), same as the desktop key.
  @Override public void onBackPressed() {
    String u = web.getUrl(); // an http server replaces the page instead of running inside it (SERVERS): back returns to the game
    if (u != null && !HOST.equals(android.net.Uri.parse(u).getHost()) && web.canGoBack()) { web.goBack(); return; }
    web.evaluateJavascript("['keydown','keyup'].forEach(t=>document.dispatchEvent(new KeyboardEvent(t,{key:'Escape',code:'Escape',keyCode:27,bubbles:true})))", null);
  }
}
