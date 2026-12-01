#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────
# SOR-AB — Android build
#   bash scripts/build-android.sh debug
#   bash scripts/build-android.sh release      (requires signing env)
#
# Signing (CI secrets or .env):
#   ANDROID_KEYSTORE_PATH, ANDROID_KEYSTORE_PASSWORD,
#   ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD
# ─────────────────────────────────────────────────────────────
set -euo pipefail

VARIANT="${1:-debug}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "▶ SOR-AB Android — variant: $VARIANT"

if [ ! -d "android" ]; then
  echo "▸ android/ absent — adding Capacitor platform"
  pnpm cap:add:android
fi

# 1. Web build (single-file index.html) + Capacitor sync
echo "▸ Building web assets"
pnpm build
pnpm cap:sync android

# 2. Signing configuration (release only)
if [ "$VARIANT" = "release" ]; then
  if [ -n "${ANDROID_KEYSTORE_PATH:-}" ] && [ -f "${ANDROID_KEYSTORE_PATH}" ]; then
    echo "▸ Writing android/key.properties"
    printf 'storeFile=%s\nstorePassword=%s\nkeyAlias=%s\nkeyPassword=%s\n' \
      "$ANDROID_KEYSTORE_PATH" "$ANDROID_KEYSTORE_PASSWORD" "$ANDROID_KEY_ALIAS" "$ANDROID_KEY_PASSWORD" \
      > android/key.properties
  else
    echo "▸ No keystore provided — Gradle falls back to the debug signing config"
  fi
fi

# 3. Gradle
cd android
chmod +x gradlew 2>/dev/null || true
if [ "$VARIANT" = "release" ]; then
  ./gradlew assembleRelease --no-daemon --stacktrace
  OUTPUT="$ROOT/android/app/build/outputs/apk/release/app-release.apk"
else
  ./gradlew assembleDebug --no-daemon --stacktrace
  OUTPUT="$ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
fi

if [ -f "$OUTPUT" ]; then
  mkdir -p "$ROOT/build-artifacts"
  cp "$OUTPUT" "$ROOT/build-artifacts/"
  echo "✓ APK: $ROOT/build-artifacts/$(basename "$OUTPUT")"
else
  echo "✗ APK not found at $OUTPUT" >&2
  exit 1
fi
