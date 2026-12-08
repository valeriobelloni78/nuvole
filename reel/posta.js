#!/usr/bin/env node
"use strict";
/* ------------------------------------------------------------------
   Il post 4:5: in alto la finestra con le nuvole che scorrono, sotto il
   righello delle bande — quello vero dell'app — e in basso il testo.

   Questo file non disegna niente: tiene le misure e prepara le pagine che
   Chrome deve disegnare.

     node posta.js --sfondo              lo strato fermo (contorno, filetti, testo)
     node posta.js --atlante bande.json  le targhette del righello, tutte in fila
     node posta.js --rettangolo          dove vanno i puntini: «x,y,w,h»
     node posta.js --righello            dove va il righello: «x,y,w,h»
     node posta.js --misure              «larghezza altezza» del fotogramma
     node posta.js --finestra            «larghezza altezza» del solo vetro

   Così la geometria sta scritta una volta sola: il CSS delle pagine e gli
   argomenti di fotogrammi.js escono dagli stessi numeri, e non possono
   sfasarsi di un pixel.
------------------------------------------------------------------- */
const fs = require("fs");
const path = require("path");

const LARG = 1080, ALT = 1350;          // il 4:5 del feed
const MARG = 70;
const VETRO_L = LARG - MARG * 2;        // 940, contorno compreso
const VETRO_A = Math.round(VETRO_L * 0.62);   // la proporzione della finestra dell'app
const VETRO_Y = MARG;

/* Tutto il minuto tecnico dell'app è tarato su uno schermo; qui il fotogramma
   finisce dentro un telefono, già rimpicciolito. Si ingrandisce perciò nella
   stessa misura dei puntini — 16/9, il rapporto fra la grana del video e
   quella dell'app — e non di più: resta il disegno dell'app, letto da lontano. */
const K = 16 / 9;
const RIG_STACCO = 30;                  // il `gap` della .stanza, ingrandito
const RIG_Y = VETRO_Y + VETRO_A + RIG_STACCO;
const RIG_A = 36;                       // filetto + padding + riga di testo
const RIG_CORPO = 18;                   // 10px nell'app
const RIG_PAD = 11;                     // 6px nell'app
const RIG_BARRA = 3;                    // 2px nell'app: la barra della banda accesa
const VOCI = 6;

const TESTO_Y = RIG_Y + RIG_A + 70;

/* Il rettangolo dei puntini è l'INTERNO del vetro: il contorno bianco da 1px
   resta dello strato fermo, e nessun puntino lo scavalca. */
const DENTRO = [MARG + 1, VETRO_Y + 1, VETRO_L - 2, VETRO_A - 2];
const RIGHELLO = [MARG, RIG_Y, VETRO_L, RIG_A];

const TESTO =
  "La finestra è divisa in bande verticali immaginarie: quando una nuvola " +
  "entra in una banda, una melodia si attiva. Le bande sono attraversate in " +
  "momenti diversi e per durate diverse, le melodie creano quindi delle " +
  "sovrapposizioni che si formano e si sciolgono come le nuvole che le hanno " +
  "chiamate.";

/* Le iniziali degli strumenti non si riscrivono qui: si leggono dal dizionario
   italiano dell'app, dove stanno sotto `sig.<chiave>`. Se Valerio rinomina uno
   strumento, il righello del post lo segue da sé. */
function sigle() {
  const app = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  return ["onda", "vetro", "legno", "soffio"].map((k) => {
    const m = app.match(new RegExp('"sig\\.' + k + '":\\s*"([^"]*)"'));
    if (!m) throw new Error("non trovo sig." + k + " in index.html");
    return m[1];                        // la prima occorrenza è l'italiano
  });
}

/* La chiave di una targhetta, e la targhetta stessa. L'elenco ordinato di
   queste chiavi è il contratto fra l'atlante e fotogrammi.js: tutt'e due lo
   ricavano dallo stesso bande.json con la stessa regola, e così la riga n
   dell'immagine è sempre la targhetta n. */
function chiavi(bande) {
  const viste = new Set(["."]);          // il puntino della banda spenta
  for (const f of bande.fotogrammi) {
    for (const v of f) if (v) viste.add(v[0] + "|" + v[1]);
  }
  return [...viste].sort();
}

const COLONNE = 8;                       // l'atlante sta in griglia, non in colonna

function paginaSfondo() {
  const cella = VETRO_L / VOCI;
  let bande = "";
  for (let i = 0; i < VOCI; i++) {
    const fine = i === VOCI - 1 ? "" : "border-right:1px solid rgba(255,255,255,.22);";
    bande += `<div style="position:absolute;left:${(i * cella).toFixed(3)}px;top:0;` +
             `width:${cella.toFixed(3)}px;height:${RIG_A}px;${fine}"></div>`;
  }
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8">
<title>Nuvole · post · strato fermo</title>
<!-- GENERATO DA posta.js — non si modifica a mano: le misure stanno lì. -->
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${LARG}px; height: ${ALT}px; overflow: hidden; }
  body {
    background: #5e9bc9; color: #fff;
    font-family: "Helvetica Neue", Helvetica, Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  /* La finestra: il contorno e basta. Dentro non si disegna nulla qui —
     i puntini li mette fotogrammi.js, a ogni fotogramma. */
  .vetro {
    position: absolute;
    left: ${MARG}px; top: ${VETRO_Y}px;
    width: ${VETRO_L}px; height: ${VETRO_A}px;
    border: 1px solid rgba(255, 255, 255, 0.8);
  }
  /* Il righello: qui solo ciò che non si muove — il filetto sopra e i
     separatori fra le bande. Targhette e barre le mette fotogrammi.js. */
  .righello {
    position: absolute;
    left: ${MARG}px; top: ${RIG_Y}px;
    width: ${VETRO_L}px; height: ${RIG_A}px;
    border-top: 1px solid rgba(255, 255, 255, 0.38);
  }
  .testo {
    position: absolute;
    left: ${MARG}px; right: ${MARG}px;
    top: ${TESTO_Y}px; bottom: ${MARG}px;
    display: flex; align-items: center; justify-content: center;
    text-align: center;
  }
  .testo p {
    max-width: 880px;
    font-size: 34px; line-height: 1.62; font-weight: 300;
    color: rgba(255, 255, 255, 0.96);
    text-wrap: pretty;      /* niente righe orfane in fondo */
  }
</style>
</head>
<body>
  <div class="vetro"></div>
  <div class="righello">${bande}</div>
  <div class="testo"><p>${TESTO}</p></div>
</body>
</html>
`;
}

/* L'atlante: ogni targhetta disegnata una volta sola, bianca sul cielo, nella
   casella che le spetta. fotogrammi.js ne ricava la copertura confrontandola
   col celeste, e la ridipinge con l'opacità che la banda ha in quell'istante
   (0.55 spenta, 1 accesa). */
function paginaAtlante(bande) {
  const sig = sigle();
  const elenco = chiavi(bande);
  const cella = Math.round(VETRO_L / VOCI);
  const righe = Math.ceil(elenco.length / COLONNE);

  const caselle = elenco.map((k, i) => {
    const x = (i % COLONNE) * cella, y = Math.floor(i / COLONNE) * RIG_A;
    let dentro;
    if (k === ".") dentro = "·";
    else {
      const [n, st] = k.split("|");
      dentro = String(n).padStart(2, "0") + '<span class="strum">' + sig[+st] + "</span>";
    }
    return `<div class="casella" style="left:${x}px;top:${y}px">${dentro}</div>`;
  }).join("");

  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8">
<title>Nuvole · post · targhette</title>
<!-- GENERATO DA posta.js: ${elenco.length} targhette, ${COLONNE} per riga. -->
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body { width: ${cella * COLONNE}px; height: ${righe * RIG_A}px; overflow: hidden; }
  body { background: #5e9bc9; -webkit-font-smoothing: antialiased; }
  .casella {
    position: absolute;
    width: ${cella}px; height: ${RIG_A}px;
    padding-top: ${RIG_PAD}px;
    text-align: center;
    color: #ffffff;
    font-family: ui-monospace, "SF Mono", SFMono-Regular, Menlo, Consolas,
                 "Liberation Mono", monospace;
    font-size: ${RIG_CORPO}px; letter-spacing: 0.16em; text-transform: uppercase;
    line-height: 1.2;
  }
  .strum { opacity: 0.55; margin-left: ${Math.round(5 * K)}px; }
</style>
</head>
<body>${caselle}</body>
</html>
`;
}

/* Il modulo si lascia richiedere da fotogrammi.js — gli serve `chiavi`, cioè
   l'ordine delle targhette nell'atlante — e fa da riga di comando solo quando
   è lui a essere eseguito. */
const che = require.main === module ? process.argv[2] : null;
if (che === null)                { /* richiesto come modulo: non scrive nulla */ }
else if (che === "--rettangolo") process.stdout.write(DENTRO.join(","));
else if (che === "--righello")   process.stdout.write(RIGHELLO.join(","));
else if (che === "--misure")     process.stdout.write(LARG + " " + ALT);
else if (che === "--finestra")   process.stdout.write((VETRO_L - 2) + " " + (VETRO_A - 2));
else if (che === "--atlante") {
  const bande = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
  process.stdout.write(paginaAtlante(bande));
} else if (che === "--atlante-misure") {
  const bande = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
  const cella = Math.round(VETRO_L / VOCI);
  process.stdout.write((cella * COLONNE) + " " + (Math.ceil(chiavi(bande).length / COLONNE) * RIG_A));
} else process.stdout.write(paginaSfondo());

module.exports = { chiavi, COLONNE, RIG_A, RIG_BARRA, VOCI, VETRO_L };
