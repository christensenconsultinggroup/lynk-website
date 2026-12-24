#!/usr/bin/env bash
# Copies the five apps into demo/ (try-it-now demos with sample data, kept in each visitor's browser)
# and builds the free offline demo zips in downloads/.
# Run from the lynk-site folder: bash scripts/copy-demos.sh /path/to/folder-with-apps
set -euo pipefail
SRC="${1:-..}"
mkdir -p demo downloads
for pair in "supply:supply:Supply" "books:books:Books" "pharmacy:pharmacy:Pharmacy" "emr:clinic:Clinic" "sign:sign:Sign"; do
  IFS=: read -r from to name <<< "$pair"
  [ -f "$SRC/$from/index.html" ] || { echo "skip $from"; continue; }
  rm -rf "demo/$to"; mkdir -p "demo/$to/js"
  cp "$SRC/$from"/*.html "demo/$to/"; cp "$SRC/$from"/*.css "demo/$to/" 2>/dev/null || true
  cp "$SRC/$from"/js/*.js "demo/$to/js/"
  for f in sw.js manifest.webmanifest; do [ -f "$SRC/$from/$f" ] && cp "$SRC/$from/$f" "demo/$to/"; done
  for d in vendor fonts icons; do if [ -d "$SRC/$from/$d" ]; then mkdir -p "demo/$to/$d"; cp "$SRC/$from/$d"/* "demo/$to/$d/"; fi; done
  # the PDF, Excel and PDF-reading libraries go inside the demo, so it works with no internet
  mkdir -p "demo/$to/vendor/webfonts"; cp scripts/vendor/*.js "demo/$to/vendor/"; cp scripts/vendor/webfonts/* "demo/$to/vendor/webfonts/"
  sed -i -E 's#https://fonts.googleapis.com/css2\?family=Inter[^"]*#vendor/webfonts/webfonts.css#g' "demo/$to"/*.html
  for f in "demo/$to"/*.html "demo/$to"/js/*.js; do
    sed -i -e 's#https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js#vendor/jspdf.umd.min.js#g' \
      -e 's#https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js#vendor/pdf.min.js#g' \
      -e 's#https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js#vendor/pdf.worker.min.js#g' \
      -e 's#https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js#vendor/xlsx.full.min.js#g' "$f"
  done
  cat > "demo/$to/START HERE.txt" <<TXT
Lynk $name: free offline demo
==============================
1. Unzip this folder anywhere (for example your Desktop).
2. Double-click index.html. It opens in your web browser. No internet or sign-up needed.
3. Explore with the sample company. Your changes stay in this browser on this computer.

This demo is for trying Lynk only. Do not enter real patient, client or business records:
demo data is not backed up and is not protected like the paid versions.

For real use, choose one of:
- Lynk Cloud: sign in from any computer, tablet or phone; data is backed up and shared with your team.
- Lynk Desktop: installs on Windows, Mac or Linux and keeps working without internet.
See the Download page on our website.
TXT
  rm -f "downloads/lynk-$to-offline-demo.zip"
  (cd demo && zip -qr "../downloads/lynk-$to-offline-demo.zip" "$to")
  rm -f "demo/$to/START HERE.txt"
  echo "demo/$to + downloads/lynk-$to-offline-demo.zip"
done
