#!/usr/bin/env bash
# Check the compiled launch path of the APK, including the order of Android calls.
set -euo pipefail
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
: "${sdk:?Set ANDROID_HOME to your installed Android SDK}"
apk="${1:-$(dirname "$0")/../build/LittleSteps.apk}"
"$sdk/build-tools/${BUILD_TOOLS:-36.1.0}/dexdump" -d "$apk" | awk '
  /\|\[[0-9a-f]+\]/ { launch = ($0 ~ /com\.rebelware\.littlesteps\.MainActivity\.onCreate:/) }
  launch && /invoke-.*\.setContentView:/ { content=NR }
  launch && /invoke-.*\.setNight:/ { theme=NR }
  /invoke-.*Landroid\/view\/Window;\.getInsetsController:/ { premature=1 }
  /invoke-.*\.getWindowInsetsController:/ { controller=1 }
  END {
    if(!content || !theme || content>=theme || premature || !controller) {
      print "FAIL: unexpected window initialization in the APK" > "/dev/stderr"
      exit 1
    }
    print "PASS: content is installed before the theme and insets use a view controller"
  }
'
