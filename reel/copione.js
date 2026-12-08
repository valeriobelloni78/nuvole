"use strict";
/* ------------------------------------------------------------------
   Il copione: che cosa fa la mano sui comandi, secondo per secondo.

   È l'unica partitura del video dimostrativo, e la leggono tutt'e tre i
   passaggi — la lettura dei parametri, la simulazione del suono, i
   fotogrammi — così l'immagine e il suono non possono discordare.

   Un gesto è il movimento di un comando da dov'è a un valore, in un tempo:
   `{ t: 3, id: "vento", verso: 82, durata: 3 }`. L'andamento è addolcito in
   partenza e in arrivo (smoothstep), perché un cursore che scatta non somiglia
   a una mano. Un gesto senza `durata` è uno scatto solo: il clic su un
   quadretto (`{ t: 22.5, str: 0 }` spegne o accende uno strumento).

   I valori sono quelli dell'`input`, non quelli di PARAMS o di AUDIO: è il
   pannello a tradurli, con le sue formule, e qui non se ne sa nulla.

   ANCHE LE VOCI RESTANO FUORI, e per un'altra ragione. `Suono.impostaVoci`
   ricostruisce le bande da capo: le voci in corso si congedano tutte insieme e
   l'insieme riparte dal silenzio. Trascinando il comando da sei a dieci lo si
   fa quattro volte di fila, e in mezzo al video si apriva un buco. In pagina
   si accetta, perché è un gesto che si sceglie di fare; in un video è uno
   strappo, e lo si nota.

   LA GRANA RESTA FUORI, e non per gusto. Il campo è funzione di `(col - dx)`,
   dove `col` è l'indice di colonna: a parità di fase accumulata, cambiare
   `PARAMS.passo` cambia l'indice che compete a ogni pixel, e il cielo salta
   altrove di colpo (misurato: a passo 9 e a passo 6, con le stesse fasi, la
   stessa riga di pixel dà densità del tutto diverse). In pagina è un gesto che
   si fa una volta e si guarda; in un video di quaranta secondi sarebbe uno
   stacco, e sembrerebbe un difetto della compressione.
------------------------------------------------------------------- */

const FPS     = 30;
const DURATA  = 40;                 // secondi
const SEME    = 17;                 // il cielo (si cambia dalla riga di comando)

/* L'inquadratura. La pagina si impagina a 1404 px di larghezza — la misura
   più stretta in cui l'app sta tutta dentro un rettangolo 4:5 senza che la
   finestra scenda sotto i suoi 980 px — e si rasterizza a 1080/1404, cioè
   direttamente alla risoluzione del post: nessun ricampionamento. */
const VISTA   = { w: 1404, h: 1755 };
const FUORI   = { w: 1080, h: 1350 };

/* I valori di partenza dei comandi: sono quelli scritti negli `input` di
   index.html. Se là cambia un `value`, qui va cambiato. */
const PARTENZA = {
  sereno: 30, vento: 36, grana: 9, ampiezza: 50, muta: 40,
  volume: 55, riverbero: 38, voci: 6, sensibilita: 64,
  dispersione: 3, avanzamento: 50, ripetizione: 0, apertura: 50,
  respiro: 50, colore: 100, larghezza: 100, registro: 0,
};

/* La coreografia. Un gesto ogni due o tre secondi, mai due insieme se non
   per coppie che dicono la stessa cosa (il cielo che si riapre: sereno e
   vento tornano indietro insieme). Fra un gesto e l'altro si sta fermi: è lì
   che si guarda il cielo e si ascolta. */
const GESTI = [
  { t:  3.0, id: "vento",       verso: 84, durata: 2.6 },  // le nuvole corrono
  { t:  7.0, id: "sereno",      verso: 12, durata: 2.8 },  // il cielo si chiude
  { t: 11.0, id: "avanzamento", verso: 78, durata: 1.6 },  // il fronte cammina
  { t: 17.5, id: "sensibilita", verso: 92, durata: 2.2 },  // basta poca nuvola
  { t: 21.0, id: "ampiezza",    verso: 86, durata: 2.4 },  // nuvole più larghe
  { t: 24.5, str: 0 },                                     // spengo l'Onda
  { t: 25.3, str: 2 },                                     // spengo il Legno
  { t: 26.5, id: "registro",    verso: -7, durata: 2.0 },  // tutto scende
  { t: 29.5, id: "riverbero",   verso: 88, durata: 2.2 },  // l'ambiente si apre
  { t: 32.5, str: 0 },                                     // torna l'Onda
  { t: 33.2, str: 2 },                                     // torna il Legno
  { t: 34.0, id: "sereno",      verso: 28, durata: 3.0 },  // il cielo si riapre
  { t: 34.0, id: "vento",       verso: 30, durata: 3.0 },
  { t: 36.5, id: "colore",      verso: 62, durata: 2.6 },  // e il suono si vela
];

const addolcisci = (x) => x * x * (3 - 2 * x);

/* I valori di tutti i cursori al fotogramma f, e quali strumenti sono accesi.
   Si ricostruisce da capo a ogni fotogramma: nessuno stato che si trascina,
   e lo stesso f dà sempre lo stesso risultato. */
function valori(f, fps = FPS) {
  const t = f / fps;
  const v = Object.assign({}, PARTENZA);
  const strumenti = [true, true, true, true];
  for (const g of GESTI) {
    if (g.str !== undefined) {
      if (t >= g.t) strumenti[g.str] = !strumenti[g.str];
      continue;
    }
    if (t <= g.t) continue;
    const q = g.durata > 0 ? Math.min(1, (t - g.t) / g.durata) : 1;
    v[g.id] = Math.round(v[g.id] + (g.verso - v[g.id]) * addolcisci(q));
  }
  return { valori: v, strumenti };
}

module.exports = { FPS, DURATA, SEME, VISTA, FUORI, PARTENZA, GESTI, valori };

if (require.main === module) {
  const arg = process.argv[2];
  if (arg === "--misure") console.log(FUORI.w + " " + FUORI.h);
  else if (arg === "--vista") console.log(VISTA.w + " " + VISTA.h);
  else if (arg === "--durata") console.log(DURATA);
  else if (arg === "--fps") console.log(FPS);
  else if (arg === "--seme") console.log(SEME);
  else {
    // un riassunto leggibile: il copione, secondo per secondo
    for (const g of GESTI) {
      console.log(g.str !== undefined
        ? g.t.toFixed(1) + " s  strumento " + g.str + " (clic)"
        : g.t.toFixed(1) + " s  " + g.id + " → " + g.verso + "  in " + g.durata + " s");
    }
  }
}
