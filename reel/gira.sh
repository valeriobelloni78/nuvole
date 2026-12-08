#!/bin/sh
# ------------------------------------------------------------------
# Un minuto di Nuvole: video verticale + suono, in un file .mp4.
#
#   ./gira.sh                 cielo 487, 60 s, 1080x1920, 30 fps
#   ./gira.sh 135 45          un altro cielo, 45 secondi
#
# Tre passi: si rifà `motore.js` dall'app, si rende il suono in un
# OfflineAudioContext dentro Chrome, si disegnano i fotogrammi e si monta
# tutto con AVFoundation. Nessuna registrazione dello schermo, nessun
# fotogramma perso: lo stesso cielo dà sempre lo stesso minuto.
# ------------------------------------------------------------------
set -e
QUI="$(cd "$(dirname "$0")" && pwd)"
cd "$QUI"

SEME="${1:-487}"
DURATA="${2:-60}"
LARG="${3:-1080}"
ALT="${4:-1920}"
FPS="${5:-30}"
PORTA="${PORTA:-8731}"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PROFILO="$(mktemp -d)"
FUORI="nuvole-$SEME.mp4"

pulisci() {
  [ -n "$PID_CHROME" ] && kill "$PID_CHROME" 2>/dev/null || true
  [ -n "$PID_SERVER" ] && kill "$PID_SERVER" 2>/dev/null || true
  rm -rf "$PROFILO"
}
trap pulisci EXIT INT TERM

echo "· il motore, da index.html"
python3 estrai.py

if [ ! -x ./monta ] || [ monta.swift -nt ./monta ]; then
  echo "· compilo monta.swift"
  swiftc -O monta.swift -o monta
fi

echo "· il suono: $DURATA s resi fuori tempo reale"
rm -f suono.wav suono.txt
python3 servi.py "$PORTA" & PID_SERVER=$!
sleep 1
"$CHROME" --headless=new --disable-gpu --no-sandbox \
  --user-data-dir="$PROFILO" \
  "http://127.0.0.1:$PORTA/audio.html?seme=$SEME&durata=$DURATA&w=$LARG&h=$ALT" \
  > /dev/null 2>&1 & PID_CHROME=$!

# il rendering offline è veloce, ma non istantaneo: si aspetta il file
ATTESA=0
while [ ! -f suono.wav ]; do
  sleep 1
  ATTESA=$((ATTESA + 1))
  if [ "$ATTESA" -gt 180 ]; then echo "il suono non è arrivato: mi fermo"; exit 1; fi
done
sleep 1
kill "$PID_CHROME" 2>/dev/null || true; PID_CHROME=""
kill "$PID_SERVER" 2>/dev/null || true; PID_SERVER=""
sed 's/^/  /' suono.txt

echo "· i fotogrammi, e il montaggio"
FOTOGRAMMI=$(node -e "process.stdout.write(String(Math.round($DURATA * $FPS)))")
NUVOLE_VERBOSO=1 node fotogrammi.js \
    --seme "$SEME" --durata "$DURATA" --fps "$FPS" --w "$LARG" --h "$ALT" 2>/dev/null \
  | ./monta --audio suono.wav --out "$FUORI" \
            --w "$LARG" --h "$ALT" --fps "$FPS" --frames "$FOTOGRAMMI" 2>/dev/null

ls -lh "$FUORI" | awk '{print "  " $9 " — " $5}'
