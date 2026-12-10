# Fit Journey — Android APK Build, Signing & Distribution Guide

Your existing **Fit Journey** web application (`https://fit-journey.ai.studio`) is packaged with **Capacitor 7** into a complete native Android project inside `/android`:

- **App Name:** `Fit Journey`
- **Package ID:** `com.fitjourney.app`
- **Brand Theme:** Obsidian Charcoal (`#0B0B0D`) + Brushed Gold (`#C9A45C`) launcher icons, splash screens, status bar, and navigation bar
- **Built-in Android Features:** Offline connectivity banner, Android hardware back-button handling (closes modals / returns to home tab / double-tap to exit), external link browser handling, WhatsApp deep linking, file download handler, and live Firebase + backend API integration.

---

## 1. Prerequisites (For Local APK Builds)

1. Install **Node.js 22 LTS** (`https://nodejs.org`)
2. Install **Android Studio** (`https://developer.android.com/studio`) — includes JDK 21 and the Android SDK automatically.

> **Prefer not to install Android Studio?** Push this project to GitHub and run the included workflow (`.github/workflows/android-apk.yml`) under your repository's **Actions** tab to build and download `app-debug.apk` and signed `app-release.apk` directly in your browser.

---

## 2. Create & Securely Store Your Android Release Signing Key

```bash
keytool -genkeypair -v \
  -keystore android/app/fit-journey-release.jks \
  -alias fitjourney \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

Keep `fit-journey-release.jks` and its passwords safely backed up in a password manager (never commit `.jks` or `keystore.properties` to Git).

### Local Signing (`android/keystore.properties`, gitignored)
Copy `android/keystore.properties.example` to `android/keystore.properties` and fill in your credentials:
```properties
storeFile=fit-journey-release.jks
storePassword=YOUR_KEYSTORE_PASSWORD
keyAlias=fitjourney
keyPassword=YOUR_KEY_PASSWORD
```

### GitHub Actions Signing Secrets
Add these under **GitHub Repo → Settings → Secrets and variables → Actions**:
- `ANDROID_KEYSTORE_BASE64` (base64-encoded `fit-journey-release.jks`)
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS` (`fitjourney`)
- `ANDROID_KEY_PASSWORD`

---

## 3. Build Debug & Signed Release APKs

```bash
npm install
npm run android:sync
npm run android:build:debug
npm run android:build:release
```

Output APK files:
- **Debug APK:** `android/app/build/outputs/apk/debug/app-debug.apk`
- **Signed Release APK:** `android/app/build/outputs/apk/release/app-release.apk`

---

## 4. Firebase Auth Checklist
Under Firebase Console → **Authentication → Settings → Authorized domains**, ensure both `fit-journey.ai.studio` and `localhost` are added.

---

## 5. Share With Clients
Rename `app-release.apk` to `Fit-Journey-v1.0.0.apk`:
- **WhatsApp:** Send as a **Document** attachment in client chats.
- **Instagram & Website:** Upload to Google Drive (*Anyone with the link → Viewer*) or GitHub Releases and share the download link.

---

## 6. Update the APK After Web App Changes
1. Increment `versionCode` and `versionName` in `android/app/build.gradle`.
2. Run `npm run android:sync && npm run android:build:release` (or push to GitHub Actions).
3. Distribute the new signed APK using the same `.jks` keystore so Android updates cleanly over existing installs.
