"use strict";
/* ------------------------------------------------------------------
   Il video dimostrativo: l'app intera che lavora — la finestra, il righello,
   il quadrante e i comandi che si muovono da sé.

   Qui non si ridisegna nulla a mano: a disegnare è `index.html`, cioè l'app,
   aperta in un Chrome senza schermo e fotografata un fotogramma per volta.
   Quel che si vede è perciò il pannello vero, con i suoi archi, le sue targhe
   e le sue dissolvenze, e non una ricostruzione che invecchierebbe al primo
   ritocco dell'interfaccia.

   Tre cose vanno tolte di mano al browser, altrimenti il video dipenderebbe
   da quanto va veloce la macchina:

     · l'orologio del cielo — `Cielo.loop` si ferma, e le tre fasi di deriva
       gliele si posano addosso a ogni fotogramma, calcolate una volta sola
       nel copione;
     · le animazioni e le transizioni del CSS — si mettono tutte in pausa e si
       fanno avanzare di 1/fps per fotogramma (`document.getAnimations()`), così
       il respiro del punto e l'accendersi delle bande sono scanditi dal video
       e non dal tempo vero;
     · il motore audio — non suona: il suono lo rende `audio.html` fuori tempo
       reale. Allo scheduler si sostituisce, fotogramma per fotogramma, lo
       stato che quella simulazione ha registrato, così il righello e il
       quadrante dicono esattamente quel che si sente.

   Due passaggi, in due momenti diversi:

     --comandi     apre l'app, esegue il copione sui comandi veri e scrive
                   `copione.json`: per ogni fotogramma i valori che il pannello
                   ha prodotto in PARAMS e in AUDIO. È la traduzione, e la fa
                   il pannello: qui non si ricopia una sola formula.
     --fotogrammi  riesegue lo stesso copione e, con `stato.json` alla mano,
                   fotografa. Esce BGRA grezzo sullo stdout, per `monta`.
------------------------------------------------------------------- */

const fs = require("fs");
const { pagina, attendi } = require("./cdp.js");
const png = require("./png.js");
const C = require("./copione.js");

const RADICE = require("path").resolve(__dirname, "..");

const arg = (k, d) => {
  const i = process.argv.indexOf("--" + k);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : d;
};
const SEME   = +arg("seme", C.SEME);
const DURATA = +arg("durata", C.DURATA);
const FPS    = +arg("fps", C.FPS);
const N      = Math.round(DURATA * FPS);
/* Per provare: quanti fotogrammi rendere davvero. Le dissolvenze restano
   calcolate sulla durata intera, così il fotogramma n è quello che sarebbe. */
const FINO   = Math.min(N, +arg("prova", N));
const DA     = Math.max(0, +arg("da", 0));   // da quale fotogramma (per guardare)

/* La dissolvenza: l'app affiora dal cielo e vi si riscioglie. Fa da giunta
   quando il post gira in tondo, e accompagna le due dissolvenze del suono. */
const DISS_IN = 0.5, DISS_OUT = 1.5;

/* --- quel che si fa alla pagina appena è aperta --------------------- */
const PREPARA = `(() => {
  Cielo.loop = function () {};                 // l'orologio del cielo lo batto io

  // il motore non suona: il suono è di audio.html, lo stato lo inietto io
  Suono.avvia = function () { this.attivo = true; };
  Suono.ferma = function () { this.attivo = false; };
  Suono.impostaVoci = function (n) { AUDIO.voci = n; };
  Suono.riallineaVoci = function () {};
  Suono.volume = function (v) { AUDIO.volume = v; };
  Suono.colore = function (hz) { AUDIO.colore = hz; };
  Suono.riverbero = function (v) { AUDIO.riverbero = v; };

  Soglia.entra();                 // si entra subito: la soglia non è il soggetto
  Soglia.vivo = false;
  Soglia.el.remove();

  window.__avanza = function (dt) {
    document.body.getBoundingClientRect();     // le transizioni nuove esistano
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = (a.currentTime || 0) + dt * 1000;
    }
  };

  // un comando: scrive il valore e batte l'evento, come farebbe una mano
  window.__comando = function (id, v) {
    const el = document.getElementById(id);
    if (!el || +el.value === v) return;
    el.value = v;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };
  window.__strumento = function (i, acceso) {
    if (AUDIO.strumenti[i] === acceso) return;
    document.getElementById("scelta").children[i].click();
  };

  // lo stato del suono, quello registrato dalla simulazione
  window.__suono = function (fronte, voci) {
    Suono.attivo = true;
    Suono.fronte = fronte;
    Suono.voci = voci.map((x) =>
      x ? { frase: 1, iFrase: x[0] - 1, strumento: x[1] } : { frase: null });
    Pannello.aggiornaQuadrante();
  };

  return { w: Cielo.w, h: Cielo.h, cols: Cielo.cols, rows: Cielo.rows,
           dpr: devicePixelRatio };
})()`;

/* Un fotogramma: i comandi, le fasi, lo stato del suono, l'orologio, il cielo. */
function FOTOGRAMMA(v, strumenti, fasi, suono, velo) {
  return `(() => {
    ${Object.keys(v).map((k) => `__comando(${JSON.stringify(k)}, ${v[k]});`).join("\n    ")}
    ${strumenti.map((s, i) => `__strumento(${i}, ${s});`).join(" ")}
    ${suono ? `__suono(${suono.fronte}, ${JSON.stringify(suono.voci)});` : ""}
    document.querySelector(".stanza").style.opacity = ${velo.toFixed(4)};
    Cielo.phaseX = ${fasi[0]}; Cielo.phaseY = ${fasi[1]}; Cielo.tempo = ${fasi[2]};
    __avanza(${1 / FPS});
    Cielo.render();
    return [PARAMS.soglia, AUDIO.voci];
  })()`;
}

/* La dissolvenza, con lo stesso addolcimento del copione. */
function velo(t) {
  const a = DISS_IN > 0 ? Math.min(1, t / DISS_IN) : 1;
  const b = DISS_OUT > 0 ? Math.min(1, (DURATA - t) / DISS_OUT) : 1;
  const x = Math.min(a, b);
  return x * x * (3 - 2 * x);
}

/* Le tre fasi di deriva, fotogramma per fotogramma. Non si possono scrivere in
   forma chiusa come nel reel — là il vento è fermo, qui lo si muove — e quindi
   si accumulano, con lo stesso passo del video: è la somma che l'app farebbe
   nel suo `loop` se ogni fotogramma durasse esattamente 1/fps. */
function fasi(copione) {
  const n = Math.abs(SEME) * 997;
  let px = (n * 0.7919) % 4000, py = (n * 0.3571) % 4000, tm = (n * 1.6180) % 20000;
  const fuori = [];
  for (let f = 0; f < copione.length; f++) {
    fuori.push([px, py, tm]);
    const p = copione[f].p;
    const k = p.passoRif / p.passo;         // colonne al secondo alla grana reale
    px += p.ventoX * k / FPS;
    py += p.ventoY * k / FPS;
    tm += 1 / FPS;
  }
  return fuori;
}

async function apri() {
  const s = await pagina();
  await s.invia("Page.enable");
  await s.invia("Runtime.enable");
  await s.invia("Emulation.setDeviceMetricsOverride", {
    width: C.VISTA.w, height: C.VISTA.h,
    deviceScaleFactor: C.FUORI.w / C.VISTA.w, mobile: false,
  });
  const pronto = new Promise((r) => s.su("Page.loadEventFired", r));
  await s.invia("Page.navigate", { url: "file://" + RADICE + "/index.html?lang=it" });
  await pronto;
  await attendi(700);
  s.misure = await s.valuta(PREPARA);
  return s;
}

/* ------------------------------------------------------------------
   Primo passaggio: il copione tradotto dal pannello vero.
------------------------------------------------------------------- */
async function comandi() {
  const s = await apri();
  const fotogrammi = [];
  for (let f = 0; f < N; f++) {
    const { valori, strumenti } = C.valori(f, FPS);
    const stato = await s.valuta(`(() => {
      ${Object.keys(valori).map((k) => `__comando(${JSON.stringify(k)}, ${valori[k]});`).join("\n      ")}
      ${strumenti.map((x, i) => `__strumento(${i}, ${x});`).join(" ")}
      return {
        p: { soglia: PARAMS.soglia, ventoX: PARAMS.ventoX, ventoY: PARAMS.ventoY,
             passo: PARAMS.passo, passoRif: PARAMS.passoRif,
             scalaForma: PARAMS.scalaForma, scalaMassa: PARAMS.scalaMassa,
             morphMassa: PARAMS.morphMassa, ampiezza: PARAMS.ampiezza },
        a: { volume: AUDIO.volume, voci: AUDIO.voci, entra: AUDIO.entra,
             esce: AUDIO.esce, finestra: AUDIO.finestra,
             attesaFronte: AUDIO.attesaFronte, riverbero: AUDIO.riverbero,
             lettureMin: AUDIO.lettureMin, lettureMax: AUDIO.lettureMax,
             lettureFronte: AUDIO.lettureFronte,
             apertura: AUDIO.apertura, larghezza: AUDIO.larghezza,
             colore: AUDIO.colore, respiro: AUDIO.respiro,
             registro: AUDIO.registro, bpm: AUDIO.bpm,
             strumenti: AUDIO.strumenti.slice() },
        g: [Cielo.cols, Cielo.rows],
      };
    })()`);
    fotogrammi.push(stato);
  }
  const f = fasi(fotogrammi);
  fotogrammi.forEach((x, i) => { x.f = f[i]; });
  const fuori = {
    seme: SEME, fps: FPS, durata: DURATA,
    vista: [C.VISTA.w, C.VISTA.h], fuori: [C.FUORI.w, C.FUORI.h],
    finestra: [s.misure.w, s.misure.h], fotogrammi,
  };
  fs.writeFileSync(arg("out", "copione.json"), JSON.stringify(fuori));
  console.error("  finestra " + s.misure.w + "x" + s.misure.h +
    " · campo " + s.misure.cols + "x" + s.misure.rows +
    " · " + N + " fotogrammi · dpr " + s.misure.dpr.toFixed(4));
  s.fine();
}

/* ------------------------------------------------------------------
   Secondo passaggio: i fotogrammi, in BGRA, sullo stdout.
------------------------------------------------------------------- */
async function fotogrammi() {
  const copione = JSON.parse(fs.readFileSync(arg("copione", "copione.json"), "utf8"));
  const stato = fs.existsSync(arg("stato", "stato.json"))
    ? JSON.parse(fs.readFileSync(arg("stato", "stato.json"), "utf8")) : null;
  const s = await apri();

  const scrivi = (b) => new Promise((r) =>
    process.stdout.write(b) ? r() : process.stdout.once("drain", r));

  for (let f = DA; f < DA + FINO && f < N; f++) {
    const { valori, strumenti } = C.valori(f, FPS);
    const suono = stato
      ? { fronte: stato.fronte[f], voci: stato.fotogrammi[f] } : null;
    await s.valuta(FOTOGRAMMA(valori, strumenti, copione.fotogrammi[f].f,
                              suono, velo(f / FPS)));
    const r = await s.invia("Page.captureScreenshot",
      { format: "png", captureBeyondViewport: false });
    const img = png.daBuffer(Buffer.from(r.data, "base64"));
    await scrivi(Buffer.from(img.dati.buffer, img.dati.byteOffset, img.dati.length));
    if (f % 60 === 0) console.error("    " + f + "/" + N);
  }
  s.fine();
}

const modo = process.argv[2];
(modo === "--comandi" ? comandi() : fotogrammi())
  .then(() => process.exit(0))
  .catch((e) => { console.error("ERRORE", e); process.exit(1); });
