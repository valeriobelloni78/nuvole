# Carosello Instagram 3 — Nuvole

Sei tavole 1080×1350 (4:5). Le immagini sono `nuvole3-1.png` … `nuvole3-6.png`,
da caricare **in quest'ordine**: si alternano, e si apre con una nuvola.

| tavola | contenuto | cielo |
|---|---|---|
| 1 | la finestra | `?cielo=552` |
| 2 | Baudelaire | |
| 3 | la finestra | `?cielo=216` |
| 4 | Maraini | |
| 5 | la finestra | `?cielo=60` |
| 6 | Bashō | |

La copertina è una finestra e non una citazione: è l'immagine che ferma chi
scorre, e le parole arrivano quando lo sguardo si è già fermato.

---

## Una cosa da controllare prima di pubblicare

**Il «là-bas» di Baudelaire.** Nel testo che mi hai dato compare una volta
sola. Nell'originale — *L'Étranger*, il primo dei poemetti dello *Spleen de
Paris* — è ripetuto:

> J'aime les nuages… les nuages qui passent… là-bas… là-bas… les merveilleux
> nuages !

La ripetizione è il cuore della frase: è lei a far guardare lontano due volte.
**Non l'ho rimessa**, perché una citazione si compone come la si riceve e non
come si crede che debba essere. Se la vuoi, è una parola in `genera.html` e poi
`./scatta.sh`: la tavola si ricompone da sé, e il corpo da 44 px tiene anche
una riga in più.

---

## I tre cieli

Scelti misurando, con `scegli.js`, e non a occhio. Una tavola ferma non
perdona come un video: resta sotto gli occhi finché chi guarda non scorre.
Due criteri, gli stessi con cui fu scelto il 487 del primo carosello —
copertura fra il 24 e il 40 per cento, e nuvola presente in **tutti e nove** i
settori della tavola, perché un cielo tutto da una parte non si legge come una
scelta ma come un errore. Su 600 semi ne restano 28; fra quelli ho preso i tre
che si somigliano di meno:

- **552** — una fascia che scende da sinistra, il centro aperto, un banco in
  basso: il cielo di un pomeriggio che si sta schiarendo;
- **216** — una massa a destra e una nuvola tonda, isolata, al centro: quella
  che in *Nuvole* entrerebbe in una banda da sola;
- **60** — nuvole sparse su tre quarti della tavola, senza un centro.

Il seme è lo stesso di `?cielo=` nell'app: `index.html?cielo=216` rimette sotto
gli occhi la stessa nuvola, viva.

---

## La composizione

Il corpo cresce dove le parole sono poche — 44 px Baudelaire, 35 Maraini, 46
Bashō — perché una tavola corta con il corpo di una lunga sembra una pagina
lasciata a metà. Le righe sono **bilanciate** (`text-wrap: balance`) e non
riempite una per una.

Il **nome di chi ha scritto** è invece sempre lo stesso corpo, 25 px, su tutt'e
tre le tavole, e più in ombra della citazione. Il corpo del testo cambia, la
firma no: così scorrendo si riconosce come un elemento del carosello e non come
un pezzo del testo che si gonfia e si sgonfia.

Due punti non si spezzano mai, e c'è voluto dirlo al browser: **là-bas**, che
andava a capo sul trattino proprio nel momento in cui la frase guarda lontano,
e **Le cime**, che lasciava l'articolo solo in fondo alla riga.

Il **haiku** di Bashō va a capo dove andava a capo nel testo che mi hai dato:
tre righe, non una frase con le barre.

---

## I ritocchi fatti al testo

Pochi, e tutti tipografici:

- i **puntini di sospensione** di Baudelaire sono il segno unico (…), non tre
  punti battuti a macchina, e l'apostrofo di «J’aime» è quello tipografico;
- davanti al punto esclamativo francese c'è lo **spazio fine unificatore**
  (` `), come vuole la composizione francese: `nuages !` e non `nuages!`;
- i tre nomi sono per **esteso e nella stessa forma** — Charles Baudelaire,
  Fosco Maraini, Matsuo Bashō. Tu avevi scritto «C.Baudelaire»: con due nomi
  interi accanto, un'iniziale puntata sulla prima tavola sarebbe sembrata una
  svista. Se la preferisci, è una riga in `genera.html`.

Il resto è parola per parola come l'hai scritto — «Tappeto» con la maiuscola e
«nuvoli» al maschile, che sono di Maraini e non refusi.

---

## Rifare le immagini

```
./scatta.sh
```

Serve Google Chrome. Lo script rifà prima `../reel/motore.js`: **il campo-nuvole
di queste tavole non è una copia**. Il primo carosello se la porta dentro — una
copia di PARAMS e CampoNuvole, da riallineare a mano ogni volta che si tocca
l'app — qui invece il campo viene da `index.html` a ogni scatto, estratto da
`estrai.py`. Se domani le nuvole cambiano, queste tavole cambiano con loro.

Per provare un altro cielo senza toccare il file:
`genera.html?n=1&seme=123`. Per cercarne uno: `node scegli.js`.
