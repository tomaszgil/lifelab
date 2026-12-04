#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export JAVA_HOME="${JAVA_HOME:-/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home}"
export ANDROID_HOME="$PWD/.android-sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export ANDROID_AVD_HOME="$PWD/.android-avd"
export ANDROID_USER_HOME="$PWD/.android-user"
mkdir -p "$ANDROID_AVD_HOME" "$ANDROID_USER_HOME"
avd=LifeLab_Pixel
adb="$ANDROID_HOME/platform-tools/adb"
if [ ! -f "$ANDROID_AVD_HOME/$avd.ini" ]; then
 printf 'no\n' | "$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager" create avd --name "$avd" --package 'system-images;android-36;google_apis;arm64-v8a' --device pixel_7 --path "$ANDROID_AVD_HOME/$avd.avd"
fi
"$ANDROID_HOME/emulator/emulator" -avd "$avd" -port 5556 -memory 2048 -no-boot-anim -timezone Europe/Warsaw > "$ANDROID_AVD_HOME/emulator.log" 2>&1 &
emulator_pid=$!
echo "Starting the LifeLab virtual phone…"
booted=false
for ((attempt=0;attempt<180;attempt++)); do
 if ! kill -0 "$emulator_pid" 2>/dev/null; then
  tail -50 "$ANDROID_AVD_HOME/emulator.log"
  exit 1
 fi
 if [ "$("$adb" -s emulator-5556 shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; then
  booted=true
  break
 fi
 sleep 1
done
if [ "$booted" != true ]; then echo 'Emulator did not finish booting. Check .android-avd/emulator.log.' >&2; exit 1; fi
"$adb" -s emulator-5556 install -r outputs/LifeLab-debug.apk
"$adb" -s emulator-5556 shell am start -n com.lifelab.personal/.MainActivity
echo 'LifeLab is open in the Android Emulator. Close the emulator window to stop it.'
wait "$emulator_pid"
