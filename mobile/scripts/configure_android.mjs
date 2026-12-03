// Настраивает сгенерированную папку mobile/android/ под требования ТЗ и local_auth.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const androidDir = path.join(root, "android");
if (!fs.existsSync(androidDir)) {
  console.error("Папка android/ не найдена. Сначала выполните: flutter create . --platforms android");
  process.exit(1);
}

// 1. AndroidManifest.xml: разрешения GPS, сети и биометрии + название приложения
const manifestPath = path.join(androidDir, "app/src/main/AndroidManifest.xml");
let manifest = fs.readFileSync(manifestPath, "utf8");
const permissions = [
  "android.permission.INTERNET",
  "android.permission.ACCESS_FINE_LOCATION",
  "android.permission.ACCESS_COARSE_LOCATION",
  "android.permission.USE_BIOMETRIC",
];
const missingPerms = permissions
  .filter((p) => !manifest.includes(p))
  .map((p) => `    <uses-permission android:name="${p}"/>`)
  .join("\n");
if (missingPerms) {
  manifest = manifest.replace("<application", `${missingPerms}\n    <application`);
}
manifest = manifest.replace(/android:label="[^"]*"/, 'android:label="Школьный Табель"');
fs.writeFileSync(manifestPath, manifest);

// 2. MainActivity.kt: FlutterFragmentActivity для BiometricPrompt (local_auth)
function findFile(dir, filename) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const found = findFile(full, filename);
      if (found) return found;
    } else if (entry.name === filename) {
      return full;
    }
  }
  return null;
}

const mainKt = findFile(path.join(androidDir, "app/src/main"), "MainActivity.kt");
if (mainKt) {
  const pkgMatch = fs.readFileSync(mainKt, "utf8").match(/^package\s+([^\r\n]+)/m);
  const pkg = pkgMatch ? pkgMatch[1].trim() : "ru.school.classcheck";
  fs.writeFileSync(
    mainKt,
    `package ${pkg}

import android.content.Intent
import android.net.Uri
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterFragmentActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "ru.school.classcheck/updater")
            .setMethodCallHandler { call, result ->
                if (call.method == "openUrl") {
                    val url = call.argument<String>("url")
                    if (url.isNullOrBlank()) {
                        result.success(false)
                        return@setMethodCallHandler
                    }
                    try {
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url))
                        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        startActivity(intent)
                        result.success(true)
                    } catch (_: Exception) {
                        result.success(false)
                    }
                } else {
                    result.notImplemented()
                }
            }
    }
}
`,
  );
}

// 3. build.gradle(.kts): minSdk = 28 (Android 9.0+)
const gradleKts = path.join(androidDir, "app/build.gradle.kts");
const gradleGroovy = path.join(androidDir, "app/build.gradle");
if (fs.existsSync(gradleKts)) {
  let g = fs.readFileSync(gradleKts, "utf8");
  g = g.replace(/minSdk\s*=\s*[^\r\n]+/, "minSdk = 28");
  fs.writeFileSync(gradleKts, g);
} else if (fs.existsSync(gradleGroovy)) {
  let g = fs.readFileSync(gradleGroovy, "utf8");
  g = g.replace(/minSdkVersion\s+[^\r\n]+/, "minSdkVersion 28");
  fs.writeFileSync(gradleGroovy, g);
}

// 4. styles.xml: Theme.AppCompat для FlutterFragmentActivity + local_auth
const resDir = path.join(androidDir, "app/src/main/res");
for (const entry of fs.readdirSync(resDir, { withFileTypes: true })) {
  if (!entry.isDirectory() || !entry.name.startsWith("values")) continue;
  const stylesPath = path.join(resDir, entry.name, "styles.xml");
  if (!fs.existsSync(stylesPath)) continue;
  let xml = fs.readFileSync(stylesPath, "utf8");
  const targetTheme = entry.name.includes("night")
    ? "Theme.AppCompat.NoActionBar"
    : "Theme.AppCompat.Light.NoActionBar";
  xml = xml.replace(/parent="[^"]*"/g, `parent="${targetTheme}"`);
  fs.writeFileSync(stylesPath, xml);
}

console.log("Android configuration applied.");
