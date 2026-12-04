# LifeLab Android prototype

Local-first Capacitor Android app. No backend, accounts, or Web Push.

## Preview
`npm ci`, `npm run build`, then `npm run preview`. Open http://127.0.0.1:4173. Browser preview uses localStorage and cannot schedule background notifications.

## Local Android build without Android Studio

This Mac uses Homebrew Java 21 and Google Android command-line tools. No emulator or Android Studio is needed.

One-time prerequisites:

```sh
brew install openjdk@21
brew install --cask android-commandlinetools
```

After reviewing and accepting the Google Android SDK licence, install the SDK into this project:

```sh
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
sdkmanager --sdk_root="$PWD/.android-sdk" "platform-tools" "platforms;android-36" "build-tools;35.0.0"
```

Run `npm run apk` to test, bundle, sync and build `outputs/LifeLab-debug.apk`. The script selects the local SDK and Java automatically; it does not change your shell settings. First build downloads Gradle and Maven dependencies. SDK and Gradle caches are ignored local files.

For USB installation, enable Android Developer options and USB debugging, connect the phone, unlock it and accept the Mac's debugging prompt. Run `npm run phone` to build and install, preserving existing app data when the signing key matches. Otherwise, copy the APK to your phone and open it to install.

This APK uses a development signing key. Keep the key at `~/.android/debug.keystore` for compatible future debug updates. A signed release build is a separate step before wider distribution.

Native records use Capacitor Preferences in app-private device storage, with Android automatic backup disabled. Export backups regularly.

## Reminders
Enable notification permission and Alarms & reminders permission. Test in Settings: schedules a real local notification in 10 seconds. Close the app and lock the phone. Test reboot recovery and Done/Skip notification actions on your device before relying on reminders. Force-stop and revoked permissions can prevent delivery. Android may delay reminders, especially without exact-alarm access.

This prototype schedules the next 60 days, capped at 450 reminders. Open the app at least monthly, and more often for dense schedules. Pending count is visible in Settings. Indefinite background replenishment is not implemented.

## Verification
Five schedule tests cover stable randomness, spacing, rotation, validation, and Warsaw time. Browser creation and Done history survive reload. Native delivery still needs testing on an Android device. The first local debug APK built successfully on 3 December 2026 using Java 21, SDK 36 and Gradle 8.14.3. All seven tests pass.

## Android emulator

Run `npm run emulator` to open the LifeLab Pixel virtual phone, install the current `outputs/LifeLab-debug.apk`, and launch LifeLab. Run `npm run apk` first when you have changed the code. Closing the emulator window stops it; its app data stays in `.android-avd/` for the next launch.

This setup uses an ARM Android 16 system image and Apple hardware acceleration. No Android Studio is required. The initial download and first boot take longer; later starts can use the saved snapshot.

In LifeLab Settings, enable reminders and grant Android notification and Alarms & reminders permissions, return to LifeLab, and tap Test in 10 seconds. Use the emulator's Home or power button to check delivery with LifeLab in the background. Also test on the physical phone before relying on delivery.
