"use strict";
/* ------------------------------------------------------------------
   Quale cielo, per una tavola ferma.

   Un video perdona un cielo mediocre: passa. Una tavola no — resta ferma
   sotto gli occhi finché chi guarda non scorre — e i criteri sono perciò
   altri che nel reel, dove conta che si sentano tutti e quattro i timbri.
   Qui non c'è suono: conta solo il disegno.

   Due misure, le stesse con cui fu scelto il 487 del primo carosello:

     copertura — quanta parte della tavola è nuvola (puntini con densità
                 oltre 0.5). Sotto il 24% la tavola è un cielo vuoto con
                 due fiocchi; oltre il 40% è un muro bianco e il contorno
                 della finestra non si legge più.
     settori   — la tavola si divide in nove, e in ognuno dei nove deve
                 esserci nuvola. Un cielo tutto da una parte, su un'immagine
                 grande così, non si legge come una scelta: si legge come
                 un errore.

   Il campo non è copiato: viene da `../reel/motore.js`, che `estrai.py`
   ricava da `index.html`.

     python3 ../reel/estrai.py && node scegli.js
     node scegli.js 487 341 80          solo questi
------------------------------------------------------------------- */

const fs = require("fs");
const vm = require("vm");

const MOTORE = __dirname + "/../reel/motore.js";
if (!fs.existsSync(MOTORE)) {
  console.error("manca ../reel/motore.js: `python3 ../reel/estrai.py`");
  process.exit(1);
}
const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(MOTORE, "utf8"), ctx);
const { PARAMS, CampoNuvole } =
  vm.runInContext("({PARAMS, CampoNuvole})", ctx);

/* La geometria della tavola, la stessa di genera.html. */
const VETRO = { w: 1000, h: 1250 };
const PASSO = 16;
const COLS = Math.floor((VETRO.w - PASSO) / PASSO) + 1;
const ROWS = Math.floor((VETRO.h - PASSO) / PASSO) + 1;
const K = PASSO / PARAMS.passo;

function prova(seme) {
  const n = Math.abs(seme) * 997;
  const dx = (n * 0.7919) % 4000, dy = (n * 0.3571) % 4000, tm = (n * 1.6180) % 20000;
  const settori = new Array(9).fill(0), quanti = new Array(9).fill(0);
  let dentro = 0, tutti = 0, somma = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const q = CampoNuvole.densita(c * K, r * K, dx, dy, tm);
      const s = Math.min(2, Math.floor(r * 3 / ROWS)) * 3 +
                Math.min(2, Math.floor(c * 3 / COLS));
      quanti[s]++;
      if (q > 0.5) { dentro++; settori[s]++; }
      somma += q; tutti++;
    }
  }
  const copertura = dentro / tutti;
  const perSettore = settori.map((x, i) => x / quanti[i]);
  return { seme, copertura, media: somma / tutti,
           minimo: Math.min(...perSettore), perSettore };
}

const semi = process.argv.slice(2).length
  ? process.argv.slice(2).map(Number)
  : Array.from({ length: 600 }, (_, i) => i + 1);

const buoni = semi.map(prova)
  .filter((e) => e.copertura >= 0.24 && e.copertura <= 0.40 && e.minimo >= 0.04)
  // in testa quelli col settore più povero più ricco: sono i meglio distribuiti
  .sort((a, b) => b.minimo - a.minimo);

console.log("semi provati: " + semi.length + " · buoni: " + buoni.length);
console.log("seme  copertura  settore più povero   i nove settori");
for (const e of buoni.slice(0, 20)) {
  console.log(String(e.seme).padStart(4) + "    " +
    (e.copertura * 100).toFixed(1).padStart(5) + "%   " +
    (e.minimo * 100).toFixed(1).padStart(14) + "%   " +
    e.perSettore.map((x) => (x * 100).toFixed(0).padStart(3)).join(" "));
}
