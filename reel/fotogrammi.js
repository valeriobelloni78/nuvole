#!/usr/bin/env node
"use strict";
/* ------------------------------------------------------------------
   I fotogrammi del reel: il cielo di Nuvole disegnato a mano, in piedi.

   Non si apre un browser e non si registra lo schermo. Il campo-nuvole è
   quello dell'app — `motore.js`, estratto da index.html — e i puntini li
   rasterizza questo file, un fotogramma alla volta, e li manda a `monta.swift`
   da un tubo. Così il video non dipende dal computer che lo fa: niente
   fotogrammi persi, niente scatti, e lo stesso seme dà sempre lo stesso minuto.

   Le fasi all'istante t sono calcolate con la stessa formula chiusa di
   audio.html: immagine e suono guardano lo stesso cielo nello stesso istante.
------------------------------------------------------------------- */

const fs = require("fs");
const path = require("path");

/* motore.js è un file da <script>: non esporta nulla. Lo si esegue qui dentro
   e se ne prendono i simboli — è il modo di non averne una seconda copia. */
const motore = fs.readFileSync(path.join(__dirname, "motore.js"), "utf8");
const prendi = new Function(motore + "\n return { PARAMS, CampoNuvole, fattoreGriglia };");
const { PARAMS, CampoNuvole, fattoreGriglia } = prendi();

/* --- argomenti ----------------------------------------------------- */
const A = {};
for (let i = 2; i < process.argv.length; i += 2) A[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];
const num = (k, d) => (A[k] !== undefined && isFinite(+A[k]) ? +A[k] : d);

const SEME   = num("seme", 487);
const DURATA = num("durata", 60);
const FPS    = num("fps", 30);
const LARG   = num("w", 1080);
const ALT    = num("h", 1920);
/* La grana del video è più larga di quella dell'app (16 px contro 9), come
   nelle tavole del carosello: un fotogramma da 1080 px, su un telefono, è già
   rimpicciolito, e alla grana dell'app i puntini vi si impastano. */
const PASSO  = num("passo", 16);
/* L'immagine entra in fretta e esce piano, e le due cose hanno ragioni
   diverse. In entrata: chi scorre il feed decide in mezzo secondo, e un cielo
   vuoto in apertura è mezzo secondo buttato — i puntini ci sono quasi subito,
   mentre il suono sale con la sua dissolvenza di 1,5 s, che è quella di
   `Suono.avvia` e non si tocca. In uscita: il reel gira in tondo, e le nuvole
   si ritirano nel cielo insieme al suono, così la ripartenza non è uno strappo
   ma un respiro. */
const DISS_IN  = num("dissIn", 0.6);
const DISS_OUT = num("dissOut", 2.0);   // la stessa che chiude il suono

/* --- lo stato in cui l'app si apre (le stesse formule di audio.html) --- */
PARAMS.soglia     = 0.10 + (30 / 100) * (0.21 - 0.10);
PARAMS.ventoX     = (36 / 100) * 2.5;
PARAMS.ventoY     = PARAMS.ventoX * 0.18;
PARAMS.passo      = 9;
PARAMS.scalaForma = 0.115 - (50 / 100) * 0.080;
PARAMS.scalaMassa = PARAMS.scalaForma * 0.267;
PARAMS.morphMassa = (40 / 100) * 0.030;

/* --- dove va il cielo ------------------------------------------------
   Senza argomenti il cielo occupa tutto il fotogramma: è il reel. Con
   `--sfondo` e `--rettangolo` si parte invece da un'immagine già disegnata
   (il testo, il contorno della finestra) e i puntini si fermano dentro il
   rettangolo indicato: è il post, dove la finestra è una finestra e non
   tutto lo schermo. */
const SFONDO = A.sfondo || null;
const BANDE   = A.bande || null;        // il righello, fotogramma per fotogramma
const ATLANTE = A.atlante || null;      // le targhette, già disegnate da Chrome
let [RX, RY, RW, RH] = (A.rettangolo || "").split(",").map(Number);
if (![RX, RY, RW, RH].every((n) => Number.isFinite(n))) {
  RX = 0; RY = 0; RW = LARG; RH = ALT;
}

const COLS = Math.floor((RW - PASSO) / PASSO) + 1;
const ROWS = Math.floor((RH - PASSO) / PASSO) + 1;
const OFFX = RX + (RW - (COLS - 1) * PASSO) / 2;
const OFFY = RY + (RH - (ROWS - 1) * PASSO) / 2;
const K    = PASSO / PARAMS.passo;          // da colonna del video a unità di campo
const R_BASE = PARAMS.raggioBase   * K;
const R_NUV  = PARAMS.raggioNuvola * K;

const n0 = Math.abs(SEME) * 997;
const PX0 = (n0 * 0.7919) % 4000;
const PY0 = (n0 * 0.3571) % 4000;
const TM0 = (n0 * 1.6180) % 20000;
const KV  = 1 / fattoreGriglia();

const CEL = PARAMS.celeste, NUV = PARAMS.nuvola;

/* La dissolvenza non agisce sul colore ma sulla densità: i puntini non
   sbiadiscono verso il bianco, si ritirano nel cielo da cui erano affiorati —
   che è poi il modo in cui una nuvola se ne va, in quest'app. */
function velo(t) {
  const a = DISS_IN  > 0 ? Math.min(1, t / DISS_IN) : 1;
  const b = DISS_OUT > 0 ? Math.min(1, (DURATA - t) / DISS_OUT) : 1;
  return Math.max(0, Math.min(a, b));
}

/* --- il righello delle bande ------------------------------------------
   Le targhette non si disegnano qui: non c'è modo di comporre un carattere
   senza un carattere. Chrome le ha disegnate tutte in un atlante, una per
   casella; qui si ritaglia quella che serve e la si ridipinge con l'opacità
   che la banda ha in quell'istante. La copertura di ogni pixel si ricava
   confrontandolo col celeste, che è il fondo su cui l'atlante è stato reso. */
let RIG = null;
if (BANDE && ATLANTE) {
  const P = require("./posta");
  const dati = JSON.parse(require("fs").readFileSync(BANDE, "utf8"));
  if (dati.fps !== FPS) throw new Error("bande.json è a " + dati.fps + " fps, il video a " + FPS);
  let [gx, gy, gw, gh] = (A.righello || "").split(",").map(Number);
  if (![gx, gy, gw, gh].every((n) => Number.isFinite(n))) throw new Error("manca --righello");
  const elenco = P.chiavi(dati);
  const indice = new Map(elenco.map((k, i) => [k, i]));
  RIG = {
    dati, gx, gy, gw, gh,
    voci: dati.voci,
    cella: gw / dati.voci,
    atl: require("./png").leggi(ATLANTE),
    cellaAtl: Math.round(P.VETRO_L / P.VOCI),
    altAtl: P.RIG_A,
    colonne: P.COLONNE,
    barra: P.RIG_BARRA,
    indice,
    // quanto è avanzata l'accensione di ciascuna banda: la barra in 0,4 s e
    // il colore in 0,25 s, come le due transizioni del CSS dell'app
    aBarra: new Array(dati.voci).fill(0),
    aColore: new Array(dati.voci).fill(0),
  };
}

const TOT = Math.round(DURATA * FPS);
const pix = Buffer.allocUnsafe(LARG * ALT * 4);     // BGRA, come lo vuole AVFoundation

/* Lo strato fermo: o il cielo sereno e basta, o l'immagine che Chrome ha
   disegnato. Si prepara una volta sola e ogni fotogramma ci ricade sopra. */
const base = Buffer.allocUnsafe(LARG * ALT * 4);
if (SFONDO) {
  const im = require("./png").leggi(SFONDO);
  if (im.larg !== LARG || im.alt !== ALT) {
    throw new Error("lo sfondo è " + im.larg + "x" + im.alt + ", il video " + LARG + "x" + ALT);
  }
  im.dati.copy(base);
} else {
  for (let i = 0; i < base.length; i += 4) {
    base[i] = CEL.b; base[i + 1] = CEL.g; base[i + 2] = CEL.r; base[i + 3] = 255;
  }
}

function fotogramma(t) {
  base.copy(pix);
  const dx = PX0 + PARAMS.ventoX * KV * t;
  const dy = PY0 + PARAMS.ventoY * KV * t;
  const tm = TM0 + t;
  const f = velo(t);

  for (let r = 0; r < ROWS; r++) {
    const cy = OFFY + r * PASSO;
    for (let c = 0; c < COLS; c++) {
      const cx = OFFX + c * PASSO;
      const q = CampoNuvole.densita(c * K, r * K, dx, dy, tm) * f;

      const cr = CEL.r + (NUV.r - CEL.r) * q;
      const cg = CEL.g + (NUV.g - CEL.g) * q;
      const cb = CEL.b + (NUV.b - CEL.b) * q;
      const rad = R_BASE + (R_NUV - R_BASE) * q;

      // il puntino, con il bordo sfumato su un pixel: è quel che fa la tela
      // del browser, ed è ciò che tiene la matrice regolare invece che seghettata
      // il puntino si ferma al rettangolo: deve stare *dentro* la finestra,
      // non scavalcarne il contorno
      const x0 = Math.max(RX, Math.floor(cx - rad - 1)), x1 = Math.min(RX + RW - 1, Math.ceil(cx + rad + 1));
      const y0 = Math.max(RY, Math.floor(cy - rad - 1)), y1 = Math.min(RY + RH - 1, Math.ceil(cy + rad + 1));
      for (let y = y0; y <= y1; y++) {
        const dy2 = (y + 0.5 - cy) * (y + 0.5 - cy);
        let o = (y * LARG + x0) * 4;
        for (let x = x0; x <= x1; x++, o += 4) {
          const ddx = x + 0.5 - cx;
          const d = Math.sqrt(ddx * ddx + dy2);
          const a = rad + 0.5 - d;
          if (a <= 0) continue;
          const cov = a >= 1 ? 1 : a;
          pix[o]     += (cb - pix[o])     * cov;
          pix[o + 1] += (cg - pix[o + 1]) * cov;
          pix[o + 2] += (cr - pix[o + 2]) * cov;
        }
      }
    }
  }
}

/* Un pixel bianco posato sopra il celeste, con la sua copertura. */
function posa(o, cop) {
  if (cop <= 0) return;
  const c = cop >= 1 ? 1 : cop;
  pix[o]     += (255 - pix[o])     * c;
  pix[o + 1] += (255 - pix[o + 1]) * c;
  pix[o + 2] += (255 - pix[o + 2]) * c;
}

const addolcisci = (x) => x * x * (3 - 2 * x);   // l'`ease` del CSS, a occhio

function righello(f, dt) {
  const R = RIG;
  const stato = R.dati.fotogrammi[Math.min(R.dati.fotogrammi.length - 1, f)];

  for (let i = 0; i < R.voci; i++) {
    const acceso = !!stato[i];
    const vai = (v, secondi) => {
      const passo = dt / secondi;
      return acceso ? Math.min(1, v + passo) : Math.max(0, v - passo);
    };
    R.aBarra[i]  = vai(R.aBarra[i], 0.4);
    R.aColore[i] = vai(R.aColore[i], 0.25);

    const x0 = R.gx + i * R.cella;
    const opac = 0.55 + 0.45 * addolcisci(R.aColore[i]);

    // la targhetta, ritagliata dall'atlante e centrata nella banda
    const k = stato[i] ? stato[i][0] + "|" + stato[i][1] : ".";
    const n = R.indice.get(k);
    if (n !== undefined) {
      const sx = (n % R.colonne) * R.cellaAtl;
      const sy = Math.floor(n / R.colonne) * R.altAtl;
      const dx0 = Math.round(x0 + (R.cella - R.cellaAtl) / 2);
      for (let y = 0; y < R.altAtl; y++) {
        const dy = R.gy + y;
        if (dy < 0 || dy >= ALT) continue;
        for (let x = 0; x < R.cellaAtl; x++) {
          const dx = dx0 + x;
          if (dx < 0 || dx >= LARG) continue;
          // copertura = quanto quel pixel si è schiarito rispetto al celeste
          const r = R.atl.dati[((sy + y) * R.atl.larg + (sx + x)) * 4 + 2];
          const cop = (r - CEL.r) / (NUV.r - CEL.r);
          if (cop > 0.002) posa((dy * LARG + dx) * 4, cop * opac);
        }
      }
    }

    // la barra della banda accesa: cresce da sinistra, sopra il filetto
    const largBarra = R.cella * addolcisci(R.aBarra[i]);
    if (largBarra > 0.5) {
      for (let y = R.gy - 1; y < R.gy - 1 + R.barra; y++) {
        if (y < 0 || y >= ALT) continue;
        for (let x = Math.round(x0); x < Math.round(x0 + largBarra); x++) {
          if (x < 0 || x >= LARG) continue;
          posa((y * LARG + x) * 4, 1);
        }
      }
    }
  }
}

for (let i = 0; i < TOT; i++) {
  fotogramma(i / FPS);
  if (RIG) righello(i, 1 / FPS);
  let scritti = 0;
  while (scritti < pix.length) scritti += fs.writeSync(1, pix, scritti, pix.length - scritti);
  if (process.env.NUVOLE_VERBOSO && i % 60 === 0) {
    process.stderr.write("fotogramma " + i + " / " + TOT + "\n");
  }
}
