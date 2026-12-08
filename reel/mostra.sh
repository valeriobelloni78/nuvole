#!/bin/sh
# ------------------------------------------------------------------
# Il post dimostrativo: Nuvole che lavora. L'app intera — la finestra, il
# righello, il quadrante, i comandi — e una mano che gira le manopole.
#
#   ./mostra.sh              cielo 341, 40 s
#   ./mostra.sh 80 30        un altro cielo, trenta secondi
#   ./mostra.sh 341 40 muto  senza suono (lo stato del righello resta: a
#                            scriverlo è la simulazione, non l'audio)
#
# Non si ridisegna nulla: a disegnare è index.html, aperta in un Chrome senza
# schermo e fotografata fotogramma per fotogramma. Il copione dei comandi sta
# in copione.js ed è l'unica partitura: lo leggono tutt'e tre i passaggi.
# ------------------------------------------------------------------
set -e
QUI="$(cd "$(dirname "$0")" && pwd)"
cd "$QUI"

SEME="${1:-$(node copione.js --seme)}"
DURATA="${2:-$(node copione.js --durata)}"
MUTO="${3:-}"
FPS="${FPS:-$(node copione.js --fps)}"
PORTA="${PORTA:-8734}"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PROFILO="$(mktemp -d)"
FUORI="mostra-$SEME.mp4"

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

# Primo passaggio: il copione eseguito sui comandi veri. Le formule del
# pannello non si ricopiano da nessuna parte — le applica il pannello.
echo "· il copione, letto dal pannello"
node mostra.js --comandi --seme "$SEME" --durata "$DURATA" --fps "$FPS"

# Secondo: il suono, e con esso lo stato che il righello mostrerà.
echo "· il suono: $DURATA s resi fuori tempo reale"
rm -f suono.wav suono.txt stato.json
python3 servi.py "$PORTA" & PID_SERVER=$!
sleep 1
"$CHROME" --headless=new --disable-gpu --no-sandbox \
  --user-data-dir="$PROFILO" \
  "http://127.0.0.1:$PORTA/audio.html?seme=$SEME&durata=$DURATA&fps=$FPS&copione=copione.json" \
  > /dev/null 2>&1 & PID_CHROME=$!
ATTESA=0
while [ ! -f suono.txt ]; do
  sleep 1
  ATTESA=$((ATTESA + 1))
  if [ "$ATTESA" -gt 180 ]; then echo "il suono non è arrivato: mi fermo"; exit 1; fi
done
sleep 1
kill "$PID_CHROME" 2>/dev/null || true; PID_CHROME=""
kill "$PID_SERVER" 2>/dev/null || true; PID_SERVER=""
sed 's/^/  /' suono.txt

SUONO=suono.wav
if [ "$MUTO" = "muto" ]; then echo "· senza suono"; SUONO=nessuno.wav; fi

# Terzo: i fotogrammi. L'app disegna, Chrome fotografa, monta impacchetta.
LARG=$(node copione.js --misure | cut -d' ' -f1)
ALT=$(node copione.js --misure | cut -d' ' -f2)
FOTOGRAMMI=$(node -e "process.stdout.write(String(Math.round($DURATA * $FPS)))")
echo "· i fotogrammi, e il montaggio ($FOTOGRAMMI a ${LARG}x${ALT})"
node mostra.js --fotogrammi --seme "$SEME" --durata "$DURATA" --fps "$FPS" \
  | ./monta --audio "$SUONO" --out "$FUORI" \
            --w "$LARG" --h "$ALT" --fps "$FPS" --frames "$FOTOGRAMMI" 2>/dev/null

ls -lh "$FUORI" | awk '{print "  " $9 " — " $5}'
