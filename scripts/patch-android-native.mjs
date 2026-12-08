import fs from 'node:fs';
import path from 'node:path';

// 1) Patch AndroidManifest.xml (Permissions + Android 11+ TTS_SERVICE <queries>!)
const manifestPath = 'android/app/src/main/AndroidManifest.xml';
let xml = fs.readFileSync(manifestPath, 'utf8');

const perms = [
  'android.permission.CAMERA',
  'android.permission.RECORD_AUDIO',
  'android.permission.VIBRATE',
  'android.permission.WAKE_LOCK',
  'android.permission.MODIFY_AUDIO_SETTINGS',
];

let permBlock = '<uses-permission android:name="android.permission.INTERNET" />';
for (const p of perms) {
  if (!xml.includes(p)) {
    permBlock += `\n    <uses-permission android:name="${p}" />`;
  }
}
if (!xml.includes('android.hardware.camera')) {
  permBlock += '\n    <uses-feature android:name="android.hardware.camera" android:required="false" />';
  permBlock += '\n    <uses-feature android:name="android.hardware.camera.front" android:required="false" />';
}
xml = xml.replace(
  /<uses-permission android:name="android\.permission\.INTERNET"\s*\/>/,
  permBlock
);

// Mandatory on Android 11+ (API 30+) so TextToSpeech can discover Google/Samsung TTS engines
if (!xml.includes('android.intent.action.TTS_SERVICE')) {
  xml = xml.replace(
    '</manifest>',
    '    <queries>\n        <intent>\n            <action android:name="android.intent.action.TTS_SERVICE" />\n        </intent>\n    </queries>\n</manifest>'
  );
}

if (!xml.includes('android:hardwareAccelerated')) {
  xml = xml.replace('<application', '<application android:hardwareAccelerated="true"');
}
if (!xml.includes('android:usesCleartextTraffic')) {
  xml = xml.replace('<application', '<application android:usesCleartextTraffic="true"');
}
fs.writeFileSync(manifestPath, xml, 'utf8');
console.log('Patched AndroidManifest.xml successfully.');

// 2) Dynamically find MainActivity.java under android/app/src/main/java
function findMainActivity(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findMainActivity(full);
      if (found) return found;
    } else if (entry.name === 'MainActivity.java') {
      return full;
    }
  }
  return null;
}

const mainActPath = findMainActivity('android/app/src/main/java');
if (!mainActPath) {
  console.error('ERROR: Could not locate MainActivity.java!');
  process.exit(1);
}

const existing = fs.readFileSync(mainActPath, 'utf8');
const pkgMatch = existing.match(/^package\s+([^;]+);/m);
const pkgName = pkgMatch ? pkgMatch[1] : 'com.ringpulse.boxing';
console.log('Patching MainActivity.java at:', mainActPath, 'package:', pkgName);

const nativeMainActivity = `package ${pkgName};

import android.media.AudioAttributes;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import java.util.Locale;

public class MainActivity extends BridgeActivity implements TextToSpeech.OnInitListener {
    private TextToSpeech tts;
    private volatile boolean isTtsReady = false;
    private volatile boolean bridgeAttached = false;
    private volatile float currentRate = 1.05f;
    private volatile String pendingText = null;
    private volatile String pendingLang = null;
    private volatile String pendingFallbackEn = null;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        tts = new TextToSpeech(this, this);
        attachNativeAudioBridge();
    }

    @Override
    public void onStart() {
        super.onStart();
        attachNativeAudioBridge();
    }

    private void attachNativeAudioBridge() {
        if (bridgeAttached) return;
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            WebSettings settings = webView.getSettings();
            settings.setMediaPlaybackRequiresUserGesture(false);
            settings.setDomStorageEnabled(true);
            settings.setJavaScriptEnabled(true);
            webView.addJavascriptInterface(new WebAppInterface(), "AndroidTTS");
            bridgeAttached = true;
        }
    }

    private static boolean containsArabic(String text) {
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c >= 0x0600 && c <= 0x06FF) return true;
        }
        return false;
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS && tts != null) {
            isTtsReady = true;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build();
                tts.setAudioAttributes(attrs);
            }
            tts.setSpeechRate(currentRate);
            tts.setLanguage(Locale.US);
            if (pendingText != null) {
                String txt = pendingText;
                String lng = pendingLang;
                String fb = pendingFallbackEn;
                pendingText = null;
                pendingLang = null;
                pendingFallbackEn = null;
                speakInternal(txt, lng, fb);
            }
        }
    }

    private void speakInternal(String text, String langCode, String fallbackEn) {
        if (text == null || text.trim().isEmpty()) return;
        if (!isTtsReady || tts == null) {
            pendingText = text;
            pendingLang = langCode;
            pendingFallbackEn = fallbackEn;
            return;
        }
        runOnUiThread(() -> {
            if (tts == null || !isTtsReady) return;
            try {
                String spokenText = text;
                boolean wantsArabic = containsArabic(text) || (langCode != null && langCode.toLowerCase().startsWith("ar"));
                if (wantsArabic) {
                    int arRes = tts.setLanguage(new Locale("ar", "SA"));
                    if (arRes == TextToSpeech.LANG_MISSING_DATA || arRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                        tts.setLanguage(Locale.US);
                        if (fallbackEn != null && !fallbackEn.trim().isEmpty()) {
                            spokenText = fallbackEn;
                        }
                    }
                } else {
                    int enRes = tts.setLanguage(Locale.US);
                    if (enRes == TextToSpeech.LANG_MISSING_DATA || enRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                        tts.setLanguage(Locale.getDefault());
                    }
                }
                tts.setSpeechRate(currentRate);
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                    Bundle params = new Bundle();
                    params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, AudioManager.STREAM_MUSIC);
                    params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
                    tts.speak(spokenText, TextToSpeech.QUEUE_FLUSH, params, "rp_" + System.currentTimeMillis());
                } else {
                    tts.speak(spokenText, TextToSpeech.QUEUE_FLUSH, null);
                }
            } catch (Exception ignored) {
            }
        });
    }

    public class WebAppInterface {
        @JavascriptInterface
        public void speak(String text) {
            speakInternal(text, "en-US", text);
        }

        @JavascriptInterface
        public void speakWithLang(String text, String langCode) {
            speakInternal(text, langCode, text);
        }

        @JavascriptInterface
        public void speakWithFallback(String text, String langCode, String fallbackEn) {
            speakInternal(text, langCode, fallbackEn);
        }

        @JavascriptInterface
        public void setRate(float rate) {
            currentRate = Math.max(0.6f, Math.min(1.8f, rate));
            if (tts != null && isTtsReady) {
                runOnUiThread(() -> {
                    try {
                        tts.setSpeechRate(currentRate);
                    } catch (Exception ignored) {
                    }
                });
            }
        }

        @JavascriptInterface
        public void stop() {
            if (tts != null) {
                runOnUiThread(() -> {
                    try {
                        tts.stop();
                    } catch (Exception ignored) {
                    }
                });
            }
        }
    }

    @Override
    public void onDestroy() {
        if (tts != null) {
            try {
                tts.stop();
                tts.shutdown();
            } catch (Exception ignored) {
            }
        }
        super.onDestroy();
    }
}
`;

fs.writeFileSync(mainActPath, nativeMainActivity, 'utf8');
console.log('Patched MainActivity.java with AndroidTTS bridge successfully.');

// 3) Replace default Capacitor Android launcher icons with modern RingPulse boxing-gloves icons
const androidResDir = 'android/app/src/main/res';
const iconSrcDir = 'public/icons/android';
const densities = ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi'];

if (fs.existsSync(androidResDir) && fs.existsSync(iconSrcDir)) {
  for (const d of densities) {
    const targetDir = path.join(androidResDir, `mipmap-${d}`);
    fs.mkdirSync(targetDir, { recursive: true });

    const mappings = [
      [`ic_launcher_${d}.png`, 'ic_launcher.png'],
      [`ic_launcher_round_${d}.png`, 'ic_launcher_round.png'],
      [`ic_launcher_foreground_${d}.png`, 'ic_launcher_foreground.png'],
    ];
    for (const [srcName, dstName] of mappings) {
      const srcFile = path.join(iconSrcDir, srcName);
      if (fs.existsSync(srcFile)) {
        const baseName = dstName.replace(/\.png$/i, '');
        for (const ext of ['.webp', '.jpg', '.jpeg']) {
          const conflicting = path.join(targetDir, `${baseName}${ext}`);
          if (fs.existsSync(conflicting)) {
            fs.unlinkSync(conflicting);
          }
        }
        fs.copyFileSync(srcFile, path.join(targetDir, dstName));
      }
    }
  }

  const valuesDir = path.join(androidResDir, 'values');
  fs.mkdirSync(valuesDir, { recursive: true });
  fs.writeFileSync(
    path.join(valuesDir, 'ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#03080C</color>\n</resources>\n`,
    'utf8'
  );

  const anydpiDir = path.join(androidResDir, 'mipmap-anydpi-v26');
  fs.mkdirSync(anydpiDir, { recursive: true });
  const adaptiveIconXml = `<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n`;
  fs.writeFileSync(path.join(anydpiDir, 'ic_launcher.xml'), adaptiveIconXml, 'utf8');
  fs.writeFileSync(path.join(anydpiDir, 'ic_launcher_round.xml'), adaptiveIconXml, 'utf8');

  // 4) Remove Capacitor's default splash.png across ALL drawable* directories to prevent
  //    Gradle ":app:mergeDebugResources Duplicate resources" conflicts with drawable/splash.xml
  //    and prevent density-specific default splash.png files from overriding our dark splash.
  for (const entry of fs.readdirSync(androidResDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (entry.name !== 'drawable' && !entry.name.startsWith('drawable-')) continue;
    const dirPath = path.join(androidResDir, entry.name);
    for (const file of fs.readdirSync(dirPath)) {
      if (/^splash(\.9)?\.(png|webp|jpe?g|xml)$/i.test(file)) {
        fs.unlinkSync(path.join(dirPath, file));
      }
    }
  }

  // 5) Configure jet-black launch splash background with centered boxing gloves icon
  const drawableDir = path.join(androidResDir, 'drawable');
  fs.mkdirSync(drawableDir, { recursive: true });
  const splashPngSrc = path.join(iconSrcDir, 'ic_launcher_xxxhdpi.png');
  const hasSplashLogo = fs.existsSync(splashPngSrc);
  if (hasSplashLogo) {
    fs.copyFileSync(splashPngSrc, path.join(drawableDir, 'ringpulse_splash_logo.png'));
  }
  const splashDrawableXml = hasSplashLogo
    ? `<?xml version="1.0" encoding="utf-8"?>\n<layer-list xmlns:android="http://schemas.android.com/apk/res/android">\n    <item android:drawable="@color/ic_launcher_background" />\n    <item android:width="144dp" android:height="144dp" android:gravity="center">\n        <bitmap android:src="@drawable/ringpulse_splash_logo" android:gravity="fill" />\n    </item>\n</layer-list>\n`
    : `<?xml version="1.0" encoding="utf-8"?>\n<layer-list xmlns:android="http://schemas.android.com/apk/res/android">\n    <item android:drawable="@color/ic_launcher_background" />\n</layer-list>\n`;
  fs.writeFileSync(path.join(drawableDir, 'splash.xml'), splashDrawableXml, 'utf8');

  const stylesPath = path.join(valuesDir, 'styles.xml');
  if (fs.existsSync(stylesPath)) {
    let stylesXml = fs.readFileSync(stylesPath, 'utf8');
    if (stylesXml.includes('@drawable/splash')) {
      // Already points to @drawable/splash which we just replaced cleanly
    } else if (stylesXml.includes('AppTheme.NoActionBarLaunch')) {
      stylesXml = stylesXml.replace(
        /<item name="android:background">[^<]*<\/item>/,
        '<item name="android:background">@drawable/splash</item>'
      );
      fs.writeFileSync(stylesPath, stylesXml, 'utf8');
    }
  }
  console.log('Patched Android launcher icons, wake lock, and dark splash screen successfully.');
}

