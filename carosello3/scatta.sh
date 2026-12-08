#!/bin/sh
# Scatta le sei tavole del terzo carosello a 1080x1350 (il formato 4:5).
# Prima rifà `../reel/motore.js`: il campo-nuvole di queste tavole viene da
# lì, non da una copia, e dev'essere quello di `index.html` di oggi.
set -e
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
QUI="$(cd "$(dirname "$0")" && pwd)"
python3 "$QUI/../reel/estrai.py"
for n in 1 2 3 4 5 6; do
  "$CHROME" --headless --disable-gpu --hide-scrollbars \
    --window-size=1080,1350 --force-device-scale-factor=1 \
    --screenshot="$QUI/nuvole3-$n.png" \
    --virtual-time-budget=2500 \
    "file://$QUI/genera.html?n=$n" 2>/dev/null
  echo "nuvole3-$n.png"
done
