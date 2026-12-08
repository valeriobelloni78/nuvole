# Carosello Instagram 2 — Nuvole

Tre tavole 1080×1350 (4:5). Le immagini sono `nuvole2-1.png` … `nuvole2-3.png`,
da caricare **in quest'ordine**.

Solo testo bianco sul cielo, come le tavole 2-4 del primo carosello: niente
marchio, niente numerazione, niente piede. Per questo `genera.html` qui **non
contiene una copia del campo-nuvole** — il primo carosello è costretto a
portarsela dietro per la tavola della finestra, e va riallineata ogni volta che
si tocca l'app; questo no.

---

## Come il testo è diviso

| tavola | contenuto |
|---|---|
| 1 | «La loro indulgenza sorniona… per gli altipiani del cielo,» |
| 2 | «gli animi sensibili… più quieti stati d'animo.» |
| 3 | prova *Nuvole*, link in bio |

Il periodo è uno solo, e si spezza dove si spezza la sintassi: dopo «del
cielo,». La prima tavola chiude così una proposizione intera, e la virgola in
fondo dice da sé che il discorso continua — senza bisogno di puntini di
sospensione, che su una tavola sola suonano come un effetto.

Il corpo cresce dove le parole sono poche: 46 px sulla prima, 36 sulla seconda,
52 sull'ultima. Una tavola corta con il corpo di una lunga sembra una pagina
lasciata a metà.

Le righe sono **bilanciate** (`text-wrap: balance`), non riempite una per una.
Senza, la prima tavola finiva con «cielo,» da solo in fondo, e una riga orfana
in mezzo a un cielo vuoto si vede più di quanto si veda il testo.

---

## Didascalia del post

> La loro indulgenza sorniona aiuta i pensieri a volare via per gli altipiani
> del cielo, gli animi sensibili, al loro arrivo, si sentono sollevati dalle
> terrene valli e si lasciano trasportare dal loro distratto abbraccio verso
> paesaggi placidi e più quieti stati d'animo.

---

## Il ritocco fatto al testo

Uno solo: l'apostrofo tipografico **’** al posto di quello dritto, in
«stati d’animo». Tutto il resto è parola per parola come l'hai scritto, e
«prova Nuvole, link in bio» è rimasto in minuscolo com'era, con *Nuvole* in
corsivo e l'andata a capo dopo la virgola.

---

## Rifare le immagini

```
./scatta.sh
```

Serve Google Chrome. Il testo sta nell'array `TAVOLE` dentro `genera.html`:
una tavola per riga, con il suo corpo e la sua interlinea.
