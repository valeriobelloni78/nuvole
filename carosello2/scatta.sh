#!/bin/sh
# Scatta le tre tavole del secondo carosello a 1080x1350 (il formato 4:5).
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
QUI="$(cd "$(dirname "$0")" && pwd)"
for n in 1 2 3; do
  "$CHROME" --headless --disable-gpu --hide-scrollbars \
    --window-size=1080,1350 --force-device-scale-factor=1 \
    --screenshot="$QUI/nuvole2-$n.png" \
    --virtual-time-budget=2500 \
    "file://$QUI/genera.html?n=$n" 2>/dev/null
  echo "nuvole2-$n.png"
done
