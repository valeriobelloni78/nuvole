#!/bin/sh
# ------------------------------------------------------------------
# Il post 4:5 per il feed: in alto la finestra con le nuvole che scorrono,
# sotto il righello delle bande — quello dell'app, con le sue targhette — e
# in basso il testo. Sfondo celeste, scritte bianche.
#
#   ./posta.sh             cielo 80, 30 s
#   ./posta.sh 127 20      un altro cielo, 20 secondi
#   ./posta.sh 80 30 muto  senza suono (il righello resta: la simulazione
#                          gira comunque, è lei a dire che cosa suona)
#
# Usa la stessa macchina del reel — `estrai.py`, `audio.html`, `monta` — e
# cambia la messa in pagina: lo strato fermo (contorno, filetti, testo) lo
# disegna Chrome una volta, le targhette del righello una volta sola tutte
# insieme, e i fotogrammi ci ricadono sopra.
# ------------------------------------------------------------------
set -e
QUI="$(cd "$(dirname "$0")" && pwd)"
cd "$QUI"

SEME="${1:-80}"
DURATA="${2:-30}"
MUTO="${3:-}"
FPS="${FPS:-30}"
PORTA="${PORTA:-8732}"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
PROFILO="$(mktemp -d)"
FUORI="post-$SEME.mp4"

pulisci() {
  [ -n "$PID_CHROME" ] && kill "$PID_CHROME" 2>/dev/null || true
  [ -n "$PID_SERVER" ] && kill "$PID_SERVER" 2>/dev/null || true
  rm -rf "$PROFILO"
}
trap pulisci EXIT INT TERM

scatta() {   # pagina, png, larghezza, altezza
  "$CHROME" --headless --disable-gpu --hide-scrollbars \
    --window-size="$3,$4" --force-device-scale-factor=1 \
    --screenshot="$QUI/$2" --virtual-time-budget=2500 \
    "file://$QUI/$1" 2>/dev/null
}

echo "· il motore, da index.html"
python3 estrai.py

if [ ! -x ./monta ] || [ monta.swift -nt ./monta ]; then
  echo "· compilo monta.swift"
  swiftc -O monta.swift -o monta
fi

LARG=$(node posta.js --misure | cut -d' ' -f1)
ALT=$(node posta.js --misure | cut -d' ' -f2)
RETT=$(node posta.js --rettangolo)
RIGH=$(node posta.js --righello)
VW=$(node posta.js --finestra | cut -d' ' -f1)
VA=$(node posta.js --finestra | cut -d' ' -f2)

# Le bande delle voci sono quelle della FINESTRA, non del fotogramma: il cielo
# che si sente è quello che si vede dentro il vetro. E la stessa simulazione
# che fa il suono scrive bande.json, cioè che cosa mostra il righello.
echo "· il suono e il righello: $DURATA s resi fuori tempo reale (finestra ${VW}x${VA})"
rm -f suono.wav suono.txt bande.json
python3 servi.py "$PORTA" & PID_SERVER=$!
sleep 1
"$CHROME" --headless=new --disable-gpu --no-sandbox \
  --user-data-dir="$PROFILO" \
  "http://127.0.0.1:$PORTA/audio.html?seme=$SEME&durata=$DURATA&w=$VW&h=$VA&fps=$FPS" \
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

echo "· lo strato fermo e le targhette"
node posta.js --sfondo > sfondo.html
scatta sfondo.html sfondo.png "$LARG" "$ALT"
node posta.js --atlante bande.json > atlante.html
AW=$(node posta.js --atlante-misure bande.json | cut -d' ' -f1)
AA=$(node posta.js --atlante-misure bande.json | cut -d' ' -f2)
scatta atlante.html atlante.png "$AW" "$AA"

SUONO=suono.wav
if [ "$MUTO" = "muto" ]; then echo "· senza suono"; SUONO=nessuno.wav; fi

echo "· i fotogrammi, e il montaggio"
FOTOGRAMMI=$(node -e "process.stdout.write(String(Math.round($DURATA * $FPS)))")
node fotogrammi.js \
    --seme "$SEME" --durata "$DURATA" --fps "$FPS" --w "$LARG" --h "$ALT" \
    --sfondo sfondo.png --rettangolo "$RETT" \
    --bande bande.json --atlante atlante.png --righello "$RIGH" 2>/dev/null \
  | ./monta --audio "$SUONO" --out "$FUORI" \
            --w "$LARG" --h "$ALT" --fps "$FPS" --frames "$FOTOGRAMMI" 2>/dev/null

ls -lh "$FUORI" | awk '{print "  " $9 " — " $5}'
