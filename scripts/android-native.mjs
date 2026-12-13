// Applies all of this app's native Android customisations to android/:
//   • Dynamic-Island cutout plugin (CutoutPlugin.java + MainActivity)
//   • black theme / splash, adaptive blue icon, notification icon, splash images
//   • vibration permission
//   • one fixed signing key (every APK installs over the previous one)
//   • version number from the GitHub build number
//
// Safe to run any number of times. Works on the committed android/ folder and
// on a freshly generated one (`npx cap add android`), so the APK build still
// works if the android/ folder was not uploaded to GitHub.
//
//   node scripts/android-native.mjs

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const ROOT = "android";
if (!existsSync(join(ROOT, "app", "build.gradle"))) {
  console.error("android/ project not found — run `npx cap add android` first.");
  process.exit(1);
}

const FILES = {
  "app/src/main/java/app/habits/levelup/CutoutPlugin.java": "package app.habits.levelup;\n\nimport android.graphics.Rect;\nimport android.os.Build;\nimport android.view.Display;\nimport android.view.DisplayCutout;\nimport android.view.WindowInsets;\nimport androidx.annotation.RequiresApi;\nimport com.getcapacitor.JSArray;\nimport com.getcapacitor.JSObject;\nimport com.getcapacitor.Plugin;\nimport com.getcapacitor.PluginCall;\nimport com.getcapacitor.PluginMethod;\nimport com.getcapacitor.annotation.CapacitorPlugin;\n\n/**\n * Reports the phone's camera cutout (punch-hole / waterdrop / notch) so the\n * web app can decide whether to show its Dynamic-Island style Focus pill.\n * Display cutouts exist from Android 9 (API 28); older phones report none.\n */\n@CapacitorPlugin(name = \"Cutout\")\npublic class CutoutPlugin extends Plugin {\n\n    @PluginMethod\n    public void getCutout(PluginCall call) {\n        JSArray rects = new JSArray();\n        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {\n            try {\n                readCutout(rects);\n            } catch (Exception ignored) {\n                // No cutout information available on this device.\n            }\n        }\n        JSObject result = new JSObject();\n        result.put(\"rects\", rects);\n        result.put(\"screenWidth\", getActivity().getResources().getDisplayMetrics().widthPixels);\n        call.resolve(result);\n    }\n\n    @RequiresApi(api = Build.VERSION_CODES.P)\n    private void readCutout(JSArray rects) {\n        DisplayCutout cutout = null;\n        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {\n            Display display = getActivity().getDisplay();\n            if (display != null) cutout = display.getCutout();\n        }\n        if (cutout == null) {\n            WindowInsets insets = getActivity().getWindow().getDecorView().getRootWindowInsets();\n            if (insets != null) cutout = insets.getDisplayCutout();\n        }\n        if (cutout == null) return;\n        for (Rect r : cutout.getBoundingRects()) {\n            JSObject o = new JSObject();\n            o.put(\"left\", r.left);\n            o.put(\"top\", r.top);\n            o.put(\"right\", r.right);\n            o.put(\"bottom\", r.bottom);\n            rects.put(o);\n        }\n    }\n}\n",
  "app/src/main/java/app/habits/levelup/MainActivity.java": "package app.habits.levelup;\n\nimport android.os.Bundle;\nimport androidx.activity.EdgeToEdge;\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {\n\n    @Override\n    protected void onCreate(Bundle savedInstanceState) {\n        // Custom native plugin: camera cutout shape (punch-hole vs notch).\n        registerPlugin(CutoutPlugin.class);\n        super.onCreate(savedInstanceState);\n        EdgeToEdge.enable(this);\n    }\n}\n",
  "app/src/main/res/values/styles.xml": "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<resources>\n\n    <!-- Base application theme. -->\n    <style name=\"AppTheme\" parent=\"Theme.AppCompat.DayNight.DarkActionBar\">\n        <item name=\"colorPrimary\">@color/app_black</item>\n        <item name=\"colorPrimaryDark\">@color/app_black</item>\n        <item name=\"colorAccent\">#3D9BFF</item>\n        <item name=\"android:windowBackground\">@color/app_black</item>\n    </style>\n\n    <style name=\"AppTheme.NoActionBar\" parent=\"Theme.AppCompat.DayNight.NoActionBar\">\n        <item name=\"windowActionBar\">false</item>\n        <item name=\"windowNoTitle\">true</item>\n        <item name=\"android:background\">@null</item>\n        <item name=\"android:windowBackground\">@color/app_black</item>\n    </style>\n\n    <style name=\"AppTheme.NoActionBarLaunch\" parent=\"Theme.SplashScreen\">\n        <item name=\"windowSplashScreenBackground\">@color/app_black</item>\n        <item name=\"windowSplashScreenAnimatedIcon\">@mipmap/ic_launcher_foreground</item>\n        <item name=\"postSplashScreenTheme\">@style/AppTheme.NoActionBar</item>\n        <item name=\"android:background\">@drawable/splash</item>\n    </style>\n</resources>\n",
  "app/src/main/res/values/ic_launcher_background.xml": "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<resources>\n    <color name=\"ic_launcher_background\">#111A30</color>\n    <color name=\"app_black\">#000000</color>\n</resources>\n",
  "app/src/main/res/drawable/ic_launcher_background.xml": "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<shape xmlns:android=\"http://schemas.android.com/apk/res/android\" android:shape=\"rectangle\">\n    <gradient android:angle=\"315\" android:startColor=\"#20314F\" android:centerColor=\"#111A30\" android:endColor=\"#04060C\" />\n</shape>\n",
  "app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml": "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<adaptive-icon xmlns:android=\"http://schemas.android.com/apk/res/android\">\n    <background android:drawable=\"@drawable/ic_launcher_background\"/>\n    <foreground android:drawable=\"@mipmap/ic_launcher_foreground\"/>\n</adaptive-icon>\n",
  "app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml": "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<adaptive-icon xmlns:android=\"http://schemas.android.com/apk/res/android\">\n    <background android:drawable=\"@drawable/ic_launcher_background\"/>\n    <foreground android:drawable=\"@mipmap/ic_launcher_foreground\"/>\n</adaptive-icon>\n"
};

// Shared debug signing key (password "android"). Not a secret: it only makes
// sure every build is signed the same way, so updates install over each other.
const KEYSTORE_BASE64 = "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";

const write = (rel, content) => {
  const file = join(ROOT, rel);
  mkdirSync(dirname(file), { recursive: true });
  if (!existsSync(file) || readFileSync(file, "utf8") !== content) writeFileSync(file, content);
};

for (const [rel, content] of Object.entries(FILES)) write(rel, content);
rmSync(join(ROOT, "app/src/main/res/drawable-v24/ic_launcher_foreground.xml"), { force: true });

// Vibration (haptics + alarm). Notification/exact-alarm permissions come from the plugin.
const manifestPath = join(ROOT, "app/src/main/AndroidManifest.xml");
let manifest = readFileSync(manifestPath, "utf8");
if (!manifest.includes("android.permission.VIBRATE")) {
  manifest = manifest.replace(
    '<uses-permission android:name="android.permission.INTERNET" />',
    '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.VIBRATE" />',
  );
  writeFileSync(manifestPath, manifest);
}

// Signing key + version number.
const keystorePath = join(ROOT, "app/habits-debug.keystore");
if (!existsSync(keystorePath)) writeFileSync(keystorePath, Buffer.from(KEYSTORE_BASE64, "base64"));

const gradlePath = join(ROOT, "app/build.gradle");
let gradle = readFileSync(gradlePath, "utf8");
if (!gradle.includes("GITHUB_RUN_NUMBER")) {
  gradle = gradle.replace(
    /versionCode \d+\s*\n\s*versionName "[^"]*"/,
    `// Every GitHub build gets a higher version number (clean in-place updates).
        versionCode Integer.parseInt(System.getenv("GITHUB_RUN_NUMBER") ?: "1")
        versionName "1.0." + (System.getenv("GITHUB_RUN_NUMBER") ?: "0")`,
  );
}
if (!gradle.includes("habits-debug.keystore")) {
  gradle = gradle.replace(
    /buildTypes \{\s*\n(\s*)release \{/,
    `// One fixed signing key for every build (local + GitHub). Without it each
    // GitHub run signs with a new random key, so a new APK can't be installed
    // over the old one ("App not installed") and uninstalling would wipe the
    // data stored on the phone.
    signingConfigs {
        debug {
            storeFile file("habits-debug.keystore")
            storePassword "android"
            keyAlias "androiddebugkey"
            keyPassword "android"
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.debug
        }
$1release {`,
  );
}
writeFileSync(gradlePath, gradle);

// Icons, adaptive icon layers, notification icon and splash images.
try {
  execFileSync(process.execPath, ["scripts/android-assets.mjs"], { stdio: "inherit" });
} catch {
  console.error("✗ Could not generate icons/splash (is sharp installed? run npm ci). The APK build would fail without them.");
  process.exit(1);
}

const ok = gradle.includes("GITHUB_RUN_NUMBER") && gradle.includes("habits-debug.keystore");
console.log(ok ? "✓ Android customisations applied" : "⚠ build.gradle could not be patched (signing/version)");
