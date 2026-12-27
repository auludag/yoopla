#!/bin/zsh
# Kullanım: ./build.sh            -> build/Yoopla.app (Universal: arm64 + x86_64) oluşturur
#           ./build.sh --install  -> ayrıca /Applications klasörüne kopyalar
#           ./build.sh --release  -> GitHub Releases için .zip + SHA-256 üretir
set -euo pipefail
cd "$(dirname "$0")"

APP="build/Yoopla.app"
rm -rf build
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"

echo "→ Simge oluşturuluyor"
swift scripts/make_icon.swift build/icon_1024.png >/dev/null
ICONSET=build/AppIcon.iconset
mkdir -p "$ICONSET"
for s in 16 32 128 256 512; do
  sips -z $s $s build/icon_1024.png --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
  d=$((s * 2))
  sips -z $d $d build/icon_1024.png --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns "$ICONSET" -o "$APP/Contents/Resources/AppIcon.icns"

echo "→ Derleniyor (Universal Binary: arm64 + x86_64)"
mkdir -p build/constvals build/bins
FRAMEWORKS=(-framework AppKit -framework WebKit -framework MediaPlayer -framework CoreGraphics -framework Carbon -framework AppIntents)

swiftc -O -target arm64-apple-macos13.0 "${FRAMEWORKS[@]}" \
  Sources/*.swift -o build/bins/Yoopla-arm64
swiftc -O -target x86_64-apple-macos13.0 "${FRAMEWORKS[@]}" \
  Sources/*.swift -o build/bins/Yoopla-x86_64
lipo -create -output "$APP/Contents/MacOS/Yoopla" build/bins/Yoopla-arm64 build/bins/Yoopla-x86_64

# Kısayollar (AppIntents) üstverisini üret (mümkünse)
if xcrun --find appintentsmetadataprocessor >/dev/null 2>&1; then
  swiftc -emit-const-values -emit-const-values-path build/constvals/AutomationIntents.swiftconstvalues \
    -target "$(uname -m)-apple-macos13.0" \
    -typecheck Sources/*.swift >/dev/null 2>&1 || true
  if [[ -f build/constvals/AutomationIntents.swiftconstvalues ]]; then
    xcrun appintentsmetadataprocessor \
      --bundle-identifier com.adnn.yoopla \
      --target-triple "$(uname -m)-apple-macos13.0" \
      --binary-file "$APP/Contents/MacOS/Yoopla" \
      --module-name Yoopla \
      --const-values-file build/constvals/AutomationIntents.swiftconstvalues \
      --output-directory "$APP/Contents/Resources" >/dev/null 2>&1 || true
  fi
fi

cp -X Resources/Info.plist "$APP/Contents/Info.plist"
cp -X Resources/studio.css "$APP/Contents/Resources/studio.css"
cp -X Resources/skins.css "$APP/Contents/Resources/skins.css"
cp -X Resources/audio_tap.js "$APP/Contents/Resources/audio_tap.js"
cp -X Resources/studio_i18n.js "$APP/Contents/Resources/studio_i18n.js"
cp -X Resources/ytm_api.js "$APP/Contents/Resources/ytm_api.js"
cp -X Resources/studio_extras.js "$APP/Contents/Resources/studio_extras.js"
cp -X Resources/studio_skins.js "$APP/Contents/Resources/studio_skins.js"
cp -X Resources/studio_ui.js "$APP/Contents/Resources/studio_ui.js"
if [[ -d Resources/AppIcons ]]; then
  mkdir -p "$APP/Contents/Resources/AppIcons"
  cp -X Resources/AppIcons/*.png "$APP/Contents/Resources/AppIcons/"
fi

STAGE="/tmp/Yoopla.app"
rm -rf "$STAGE"
ditto --norsrc --noextattr "$APP" "$STAGE"
xattr -cr "$STAGE"

DEV_ID="$(security find-identity -v -p codesigning 2>/dev/null | sed -n 's/.*"\(Developer ID Application:[^"]*\)".*/\1/p' | head -n 1)"
NOTARY_PROFILE="${YOOPLA_NOTARY_PROFILE:-yoopla-notary}"

if [[ "${1:-}" == "--notarize" ]]; then
  if [[ -z "$DEV_ID" ]]; then
    echo "✗ 'Developer ID Application' sertifikası bulunamadı."
    echo "  Xcode → Settings → Accounts → Manage Certificates… → '+' → Developer ID Application"
    rm -rf "$STAGE"
    exit 1
  fi
  echo "→ İmzalanıyor (Developer ID + Hardened Runtime): $DEV_ID"
  codesign --force --deep --options runtime --timestamp --sign "$DEV_ID" "$STAGE"
else
  echo "→ İmzalanıyor (ad-hoc)"
  codesign --force --deep --sign - "$STAGE"
fi

rm -rf "$APP"
ditto --norsrc --noextattr "$STAGE" "$APP"

if [[ "${1:-}" == "--install" ]]; then
  echo "→ /Applications klasörüne kuruluyor"
  rm -rf "/Applications/Yoopla.app"
  ditto --norsrc --noextattr "$STAGE" "/Applications/Yoopla.app"
  if [[ -n "$DEV_ID" ]]; then
    codesign --force --deep --options runtime --timestamp --sign "$DEV_ID" "/Applications/Yoopla.app"
  else
    codesign --force --deep --sign - "/Applications/Yoopla.app"
  fi
  rm -rf "$STAGE"
  echo "✓ Kuruldu: /Applications/Yoopla.app"
elif [[ "${1:-}" == "--notarize" ]]; then
  VERSION="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' Resources/Info.plist)"
  TMP_ZIP="/tmp/Yoopla-notary.zip"
  OUT_ZIP="build/Yoopla-v${VERSION}-universal.zip"
  rm -f "$TMP_ZIP" "$OUT_ZIP"
  echo "→ Apple Notary Service'e gönderiliyor (profil: $NOTARY_PROFILE)..."
  ditto -c -k --keepParent "$STAGE" "$TMP_ZIP"
  xcrun notarytool submit "$TMP_ZIP" --keychain-profile "$NOTARY_PROFILE" --wait
  rm -f "$TMP_ZIP"
  echo "→ Notarization bileti gömülüyor (staple)..."
  xcrun stapler staple "$STAGE"
  rm -rf "$APP"
  ditto --norsrc --noextattr "$STAGE" "$APP"
  echo "→ Gatekeeper doğrulanıyor..."
  spctl --assess --type exec --verbose "$STAGE"
  echo "→ Release paketi oluşturuluyor: $OUT_ZIP"
  ditto -c -k --keepParent "$STAGE" "$OUT_ZIP"
  rm -rf "$STAGE"
  echo "✓ Hazır (Notarized): $OUT_ZIP"
  shasum -a 256 "$OUT_ZIP"
elif [[ "${1:-}" == "--release" ]]; then
  VERSION="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' Resources/Info.plist)"
  OUT_ZIP="build/Yoopla-v${VERSION}-universal.zip"
  echo "→ Release paketi oluşturuluyor: $OUT_ZIP"
  ditto -c -k --keepParent "$STAGE" "$OUT_ZIP"
  rm -rf "$STAGE"
  echo "✓ Hazır: $OUT_ZIP"
  shasum -a 256 "$OUT_ZIP"
else
  rm -rf "$STAGE"
  echo "✓ Hazır: $APP"
fi
