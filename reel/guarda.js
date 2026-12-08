"use strict";
/* ------------------------------------------------------------------
   Guardare un fotogramma.

   `monta` mangia BGRA grezzo, che nessun programma apre: questo lo rivolta in
   PNG, per poterlo vedere. Serve a controllare una ripresa senza aspettare il
   montaggio, ed è lo strumento con cui si verificano le targhette del
   righello e le posizioni dei comandi.

     node mostra.js --fotogrammi --da 390 --prova 1 > f.raw
     node guarda.js f.raw 1080 1350 f.png
------------------------------------------------------------------- */
const fs = require("fs");
const zlib = require("zlib");

function crc(b) {
  let c = ~0;
  for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xEDB88320 & -(c & 1)); }
  return ~c >>> 0;
}
function pezzo(nome, dati) {
  const l = Buffer.alloc(4); l.writeUInt32BE(dati.length);
  const t = Buffer.concat([Buffer.from(nome), dati]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(t));
  return Buffer.concat([l, t, c]);
}

/* Da BGRA a PNG a colori veri, senza filtri: il file è grande e non importa,
   lo si apre e lo si butta. */
function png(bgra, w, h) {
  const righe = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    const r = y * (1 + w * 3);
    righe[r] = 0;
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 4, d = r + 1 + x * 3;
      righe[d] = bgra[s + 2]; righe[d + 1] = bgra[s + 1]; righe[d + 2] = bgra[s];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pezzo("IHDR", ihdr), pezzo("IDAT", zlib.deflateSync(righe)),
    pezzo("IEND", Buffer.alloc(0)),
  ]);
}

if (require.main === module) {
  const [dentro, w, h, fuori] = process.argv.slice(2);
  if (!dentro) { console.error("node guarda.js <raw> [larg] [alt] [png]"); process.exit(1); }
  const W = +(w || 1080), H = +(h || 1350);
  const d = fs.readFileSync(dentro);
  const n = Math.floor(d.length / (W * H * 4));
  for (let i = 0; i < n; i++) {
    const nome = (fuori || dentro.replace(/\.raw$/, "")) .replace(/\.png$/, "") +
                 (n > 1 ? "-" + String(i).padStart(4, "0") : "") + ".png";
    fs.writeFileSync(nome, png(d.subarray(i * W * H * 4, (i + 1) * W * H * 4), W, H));
    console.log(nome);
  }
}

module.exports = { png };
