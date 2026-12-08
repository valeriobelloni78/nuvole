"use strict";
/* Un lettore di PNG minimo: serve solo a riprendere lo sfondo che Chrome ha
   disegnato (il testo, il contorno della finestra) e a ridarlo in BGRA, che è
   il formato in cui lavorano fotogrammi.js e AVFoundation. Legge quel che
   Chrome scrive e nient'altro: 8 bit per canale, RGB o RGBA, non interlacciato. */
const fs = require("fs");
const zlib = require("zlib");

function leggi(percorso) { return daBuffer(fs.readFileSync(percorso)); }

function daBuffer(f) {
  if (f.readUInt32BE(0) !== 0x89504e47) throw new Error("non è un PNG");

  let o = 8, larg = 0, alt = 0, bit = 0, tipo = 0;
  const pezzi = [];
  while (o < f.length) {
    const n = f.readUInt32BE(o);
    const nome = f.toString("ascii", o + 4, o + 8);
    const dati = f.subarray(o + 8, o + 8 + n);
    if (nome === "IHDR") {
      larg = dati.readUInt32BE(0); alt = dati.readUInt32BE(4);
      bit = dati[8]; tipo = dati[9];
      if (dati[12] !== 0) throw new Error("PNG interlacciato: non lo leggo");
    } else if (nome === "IDAT") pezzi.push(dati);
    else if (nome === "IEND") break;
    o += 12 + n;
  }
  if (bit !== 8 || (tipo !== 2 && tipo !== 6)) {
    throw new Error("PNG non previsto (bit " + bit + ", tipo " + tipo + ")");
  }

  const bpp = tipo === 6 ? 4 : 3;
  const riga = larg * bpp;
  const crudo = zlib.inflateSync(Buffer.concat(pezzi));
  const fuori = Buffer.allocUnsafe(larg * alt * 4);

  // ogni riga porta davanti il proprio filtro, e si disfa guardando il pixel
  // a sinistra (a), quello sopra (b) e quello in alto a sinistra (c)
  let prec = Buffer.alloc(riga);
  let p = 0;
  for (let y = 0; y < alt; y++) {
    const filtro = crudo[p++];
    const cur = Buffer.allocUnsafe(riga);
    crudo.copy(cur, 0, p, p + riga);
    p += riga;
    for (let i = 0; i < riga; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prec[i];
      const c = i >= bpp ? prec[i - bpp] : 0;
      let v = cur[i];
      if (filtro === 1) v += a;
      else if (filtro === 2) v += b;
      else if (filtro === 3) v += (a + b) >> 1;
      else if (filtro === 4) {
        const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
      }
      cur[i] = v & 255;
    }
    for (let x = 0; x < larg; x++) {
      const s = x * bpp, d = (y * larg + x) * 4;
      fuori[d] = cur[s + 2]; fuori[d + 1] = cur[s + 1]; fuori[d + 2] = cur[s]; fuori[d + 3] = 255;
    }
    prec = cur;
  }
  return { larg, alt, dati: fuori };
}

module.exports = { leggi, daBuffer };
