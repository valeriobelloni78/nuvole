"use strict";
/* ------------------------------------------------------------------
   Quale cielo.

   Il cielo del video non si sceglie a occhio, e per una ragione precisa: lo
   strumento di ciascuna voce lo decide lo SPESSORE della nuvola sulla banda,
   quindi un cielo rado non fa mai sentire il Soffio e un cielo chiuso non fa
   mai sentire il Vetro. Guardare il cielo non basta: bisogna leggerlo come lo
   legge `Suono`.

   Qui si fa proprio quello, e nient'altro: per ogni seme si ripercorre il
   copione — gli stessi valori, le stesse fasi di deriva — e si misura, ogni
   decimo di secondo (il passo vero di `aggiornaDensita`), la copertura e la
   densità di ciascuna banda. Dalla copertura, con l'isteresi di `entra`/`esce`,
   si sa quante voci sarebbero sveglie; dalla densità al risveglio, in quale dei
   quattro tratti dell'asse cadrebbe la scelta dello strumento.

   Non si crea un solo nodo audio: questo giro non è il suono, è il presagio
   del suono, e costa un centesimo.

     node scegli.js                 i primi 120 semi
     node scegli.js 341 80 487      solo questi
------------------------------------------------------------------- */

const fs = require("fs");
const vm = require("vm");

/* motore.js è una sequenza di `const` di primo livello: la si esegue in un
   contesto a parte e si prendono i nomi che servono. */
const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(__dirname + "/motore.js", "utf8") +
  ";({PARAMS, AUDIO, CampoNuvole, fattoreGriglia, ORDINE_SPESSORE})", ctx);
const { PARAMS, AUDIO, CampoNuvole, fattoreGriglia, ORDINE_SPESSORE } =
  vm.runInContext("({PARAMS, AUDIO, CampoNuvole, fattoreGriglia, ORDINE_SPESSORE})", ctx);

const COP = JSON.parse(fs.readFileSync(__dirname + "/copione.json", "utf8"));
const FPS = COP.fps;
const OGNI = Math.max(1, Math.round(FPS / 10));     // un campione ogni 0,1 s
const NOMI = ["Onda", "Vetro", "Legno", "Soffio"];

function fasi(seme, f) {
  // la stessa accumulazione di mostra.js, rifatta qui per un seme qualunque
  const n = Math.abs(seme) * 997;
  let px = (n * 0.7919) % 4000, py = (n * 0.3571) % 4000, tm = (n * 1.6180) % 20000;
  const fuori = [];
  for (let i = 0; i < f; i++) {
    fuori.push([px, py, tm]);
    const p = COP.fotogrammi[i].p;
    const k = p.passoRif / p.passo;
    px += p.ventoX * k / FPS; py += p.ventoY * k / FPS; tm += 1 / FPS;
  }
  return fuori;
}

function prova(seme) {
  const F = COP.fotogrammi.length;
  const ph = fasi(seme, F);
  const sveglia = [];                 // quali voci sarebbero sveglie
  const tratti = [0, 0, 0, 0];        // quante scelte per tratto dell'asse
  let somma = 0, campioni = 0, vuoti = 0;
  /* I due estremi si contano a parte, perché contano più del mezzo: il primo
     secondo decide se si guarda, e gli ultimi sono il giunto del giro. Un
     cielo che si svuota proprio lì lascia il righello vuoto sulla chiusa. */
  let apre = 0, nApre = 0, chiude = 0, nChiude = 0;
  const DURATA = F / FPS;

  for (let f = 0; f < F; f += OGNI) {
    const r = COP.fotogrammi[f];
    Object.assign(PARAMS, r.p);
    const voci = r.a.voci, cols = r.g[0], rows = r.g[1];
    const [dx, dy, tm] = ph[f];
    sveglia.length = voci;
    let accese = 0;
    for (let i = 0; i < voci; i++) {
      const c0 = Math.floor((i / voci) * cols);
      const c1 = Math.max(c0 + 1, Math.floor(((i + 1) / voci) * cols));
      let s = 0, dentro = 0, n = 0;
      for (let c = c0; c < c1; c += 3)
        for (let y = 0; y < rows; y += 5) {
          const q = CampoNuvole.densita(c, y, dx, dy, tm);
          s += q; if (q > 0.5) dentro++; n++;
        }
      const densita = n ? s / n : 0, copertura = n ? dentro / n : 0;
      const era = !!sveglia[i];
      if (!era && copertura >= r.a.entra) {
        sveglia[i] = true;
        // il tratto in cui cadrebbe la scelta dello strumento
        const t = Math.min(1, Math.max(0, (densita - 0.05) / 0.80));
        const attivi = ORDINE_SPESSORE.filter((k) => r.a.strumenti[k]);
        if (attivi.length) tratti[attivi[Math.min(attivi.length - 1,
          Math.floor(t * attivi.length))]]++;
      } else if (era && copertura < r.a.esce) sveglia[i] = false;
      if (sveglia[i]) accese++;
    }
    somma += accese / voci; campioni++;
    if (accese === 0) vuoti++;
    const t = f / FPS;
    if (t < 3) { apre += accese / voci; nApre++; }
    if (t > DURATA - 6) { chiude += accese / voci; nChiude++; }
  }

  const risvegli = tratti.reduce((a, b) => a + b, 0);
  const quota = tratti.map((x) => (risvegli ? x / risvegli : 0));
  // il merito: voci sveglie quanto basta, i quattro timbri tutti rappresentati,
  // e nessun lungo silenzio. La quota minima pesa perché è lei che dice se un
  // timbro resta fuori per tutto il video.
  const piena = somma / campioni;
  const equilibrio = Math.min(...quota);
  const inizio = nApre ? apre / nApre : 0;
  const fine = nChiude ? chiude / nChiude : 0;
  const merito = equilibrio * 3 + (1 - Math.abs(piena - 0.45) * 2)
               - vuoti / campioni + inizio + fine;
  return { seme, piena, vuoti: vuoti / campioni, risvegli, quota, inizio, fine, merito };
}

const semi = process.argv.slice(2).length
  ? process.argv.slice(2).map(Number)
  : Array.from({ length: 120 }, (_, i) => i + 1);

const esiti = semi.map(prova).sort((a, b) => b.merito - a.merito);
console.log("seme   voci    vuoto  risvegli   " + NOMI.map(n => n.padStart(6)).join("") +
            "   apre chiude   merito");
for (const e of esiti.slice(0, 14)) {
  console.log(
    String(e.seme).padStart(4) + "  " + (e.piena * 100).toFixed(0).padStart(4) + "%  " +
    (e.vuoti * 100).toFixed(0).padStart(5) + "%  " + String(e.risvegli).padStart(8) + "   " +
    e.quota.map((q) => (q * 100).toFixed(0).padStart(5) + "%").join("") + "   " +
    (e.inizio * 100).toFixed(0).padStart(3) + "%  " +
    (e.fine * 100).toFixed(0).padStart(4) + "%   " + e.merito.toFixed(3));
}
