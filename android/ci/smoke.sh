#!/bin/bash
# Phone test, run on an Android emulator by GitHub: installs the app, opens it and checks it works.
set -u
APK="$1"; PKG=app.fluidreader.debug
cd "$(dirname "$0")"
sleep 20  # let the emulator's home screen settle first
adb shell settings put global hide_error_dialogs 1  # the slow emulator's own "not responding" boxes would cover screenshots
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
adb install -r "$APK" || exit 1
adb logcat -c
adb shell am start -W -n $PKG/app.fluidreader.MainActivity
sleep 20
PID=$(adb shell pidof $PKG | tr -d '\r')
echo "app process: $PID"
adb forward tcp:9222 localabstract:webview_devtools_remote_$PID
node smoke.js scan.pdf; R=$?
echo "--- sharing a PDF to the app from Android"
ROW=$(adb shell content query --uri content://media/external/downloads --projection _id:_display_name | tr -d '\r' | grep "Shared from phone.pdf" | tail -1)
echo "$ROW"
SID=$(echo "$ROW" | sed -n 's/.*_id=\([0-9]*\).*/\1/p')
if [ -n "$SID" ]; then
  adb shell am start -a android.intent.action.SEND -t application/pdf --eu android.intent.extra.STREAM "content://media/external/downloads/$SID" -n $PKG/app.fluidreader.MainActivity
  sleep 8
  node share.js || R=1
else echo "FAIL the saved PDF was not found in Downloads"; R=1; fi
echo "--- files saved by the app"
adb shell ls -l "/sdcard/Download/Fluid\\ Reader/" || R=1
echo "--- app log"
adb logcat -d -s FluidReader:* | tail -80
if adb logcat -d -s FluidReader:* | grep -q "blocked request"; then echo "FAIL the app tried to reach the network"; R=1; fi
echo "--- screenshot (base64 PNG)"
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true; sleep 1
adb exec-out screencap -p > shot.png && echo "SHOT-BEGIN" && base64 -w 0 shot.png && echo && echo "SHOT-END"
exit $R
