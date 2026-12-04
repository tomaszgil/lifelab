#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:$HOME/.asdf/shims:$PATH"
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home}"
export ANDROID_HOME="${ANDROID_HOME:-$PWD/.android-sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export GRADLE_USER_HOME="${GRADLE_USER_HOME:-$PWD/.gradle-cache}"
if [ ! -x "$JAVA_HOME/bin/java" ]; then
  echo 'Java 21 missing. Install it with: brew install openjdk@21' >&2
  exit 1
fi
if [ ! -d "$ANDROID_HOME/platforms/android-36" ]; then
  echo 'Android SDK 36 missing. Complete SDK setup described in README.md.' >&2
  exit 1
fi
npm test
npm run android
(cd android && ./gradlew --no-daemon assembleDebug)
mkdir -p outputs
cp android/app/build/outputs/apk/debug/app-debug.apk outputs/LifeLab-debug.apk
echo "APK ready: $PWD/outputs/LifeLab-debug.apk"
if [ "${1:-}" = '--install' ]; then
  "$ANDROID_HOME/platform-tools/adb" install -r outputs/LifeLab-debug.apk
fi
