#!/usr/bin/env bash
# Freezes the Python backend into src-tauri/binaries/oppwire-backend-<target-triple> (the name Tauri expects).
set -euo pipefail
cd "$(dirname "$0")/../.." || exit 1
triple="$(rustc -vV | sed -n 's/^host: //p')"
ext=""; case "$triple" in *windows*) ext=".exe";; esac
cd backend || exit 1  # PyInstaller resolves relative --add-data against --specpath, so the paths below are absolute
work="$(mktemp -d)"; root="$PWD"
if command -v cygpath >/dev/null; then work="$(cygpath -m "$work")"; root="$(cygpath -m "$root")"; fi  # Git Bash on Windows
# macOS: the libraries packed inside the binary must carry the same signature as the app.
# Never empty (INFO is the default level) so "${sign[@]}" is safe under set -u on bash 3.2.
sign=(--log-level INFO)
if [ -n "${APPLE_SIGNING_IDENTITY:-}" ]; then
  sign+=(--codesign-identity "$APPLE_SIGNING_IDENTITY" --osx-entitlements-file "$root/../app/src-tauri/entitlements.plist")
fi
uv run --with pyinstaller pyinstaller --noconfirm --clean --onefile --name oppwire-backend \
  --add-data "$root/prompts:prompts" --add-data "$root/oppwire/migrations:oppwire/migrations" \
  --collect-submodules uvicorn --collect-submodules keyring.backends --collect-submodules alembic \
  --collect-submodules yt_dlp --collect-all yt_dlp_ejs --collect-data faster_whisper --collect-all ctranslate2 \
  --distpath ../app/src-tauri/binaries --workpath "$work" --specpath "$work" "${sign[@]}" \
  sidecar_entry.py
mv "../app/src-tauri/binaries/oppwire-backend$ext" "../app/src-tauri/binaries/oppwire-backend-$triple$ext"
echo "sidecar built: app/src-tauri/binaries/oppwire-backend-$triple$ext"
