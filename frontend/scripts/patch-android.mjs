/**
 * Patches the freshly generated Capacitor Android project in CI (or local builds) to:
 * 1. Declare RECORD_AUDIO, MODIFY_AUDIO_SETTINGS, and CAMERA permissions in AndroidManifest.xml.
 * 2. Extend Capacitor's BridgeWebChromeClient inside MainActivity.java so WebView mic/camera
 *    requests (Web Speech API, getUserMedia) work while keeping <input type="file"> working.
 * 3. Request runtime mic/camera permissions on app startup.
 * 4. Set the adaptive icon background color to match SantraSense's dark orchard theme (#022c22).
 */
import fs from "node:fs";
import path from "node:path";

const androidDir = path.resolve(process.cwd(), "android");
const manifestPath = path.join(androidDir, "app", "src", "main", "AndroidManifest.xml");
const mainActivityPath = path.join(
  androidDir,
  "app",
  "src",
  "main",
  "java",
  "in",
  "vidarbha",
  "santrasense",
  "MainActivity.java"
);
const icBgPath = path.join(androidDir, "app", "src", "main", "res", "values", "ic_launcher_background.xml");

if (!fs.existsSync(manifestPath)) {
  console.error("AndroidManifest.xml not found at:", manifestPath);
  process.exit(1);
}

// 1. Patch AndroidManifest.xml
let manifest = fs.readFileSync(manifestPath, "utf8");
const additions = [
  '<uses-permission android:name="android.permission.RECORD_AUDIO" />',
  '<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />',
  '<uses-permission android:name="android.permission.CAMERA" />',
  '<uses-feature android:name="android.hardware.camera" android:required="false" />',
  '<uses-feature android:name="android.hardware.microphone" android:required="false" />',
];

const missing = additions.filter((line) => !manifest.includes(line));
if (missing.length > 0) {
  manifest = manifest.replace(
    "</manifest>",
    `    ${missing.join("\n    ")}\n</manifest>`
  );
  fs.writeFileSync(manifestPath, manifest, "utf8");
  console.log("Patched AndroidManifest.xml with", missing.length, "entries.");
} else {
  console.log("AndroidManifest.xml already contains required permissions.");
}

// 2. Patch MainActivity.java (preserve BridgeWebChromeClient for <input type="file">)
const mainActivityJava = `package in.vidarbha.santrasense;

import android.Manifest;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;

import java.util.ArrayList;
import java.util.List;

public class MainActivity extends BridgeActivity {
    private static final int PERMISSION_REQUEST_CODE = 1001;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        requestRuntimePermissionsIfNeeded();
        installWebViewPermissionBridge();
    }

    @Override
    public void onStart() {
        super.onStart();
        installWebViewPermissionBridge();
    }

    private void requestRuntimePermissionsIfNeeded() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return;
        }
        String[] wanted = new String[] {
            Manifest.permission.RECORD_AUDIO,
            Manifest.permission.CAMERA
        };
        List<String> toRequest = new ArrayList<>();
        for (String perm : wanted) {
            if (ContextCompat.checkSelfPermission(this, perm) != PackageManager.PERMISSION_GRANTED) {
                toRequest.add(perm);
            }
        }
        if (!toRequest.isEmpty()) {
            ActivityCompat.requestPermissions(
                this,
                toRequest.toArray(new String[0]),
                PERMISSION_REQUEST_CODE
            );
        }
    }

    private void installWebViewPermissionBridge() {
        if (this.bridge == null) {
            return;
        }
        WebView webView = this.bridge.getWebView();
        if (webView == null) {
            return;
        }
        webView.setWebChromeClient(new BridgeWebChromeClient(this.bridge) {
            @Override
            public void onPermissionRequest(final PermissionRequest request) {
                runOnUiThread(() -> request.grant(request.getResources()));
            }
        });
    }
}
`;

fs.mkdirSync(path.dirname(mainActivityPath), { recursive: true });
fs.writeFileSync(mainActivityPath, mainActivityJava, "utf8");
console.log("Patched MainActivity.java with BridgeWebChromeClient permission handler.");

// 3. Patch adaptive icon background color to SantraSense dark orchard green
if (fs.existsSync(icBgPath)) {
  const bgXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">#022c22</color>
</resources>
`;
  fs.writeFileSync(icBgPath, bgXml, "utf8");
  console.log("Updated ic_launcher_background.xml to #022c22.");
}
