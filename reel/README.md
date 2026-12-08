# I video di Nuvole

Tre formati. I primi due disegnano il cielo; il terzo riprende l'app intera
mentre lavora.

**Il reel** — verticale 1080×1920, a pieno campo: le nuvole che passano e la
musica che quelle stesse nuvole stanno chiamando.

```
./gira.sh              # cielo 341, un minuto
./gira.sh 103 45       # un altro cielo, 45 secondi
```

**Il post** — 4:5 per il feed, 1080×1350: in alto la finestra con il suo
contorno bianco e le nuvole che vi scorrono dentro, sotto il righello delle
bande — quello dell'app, che si accende al passaggio della nuvola e dice quale
frase sta leggendo ciascuna voce — e in basso il testo.

```
./posta.sh             # cielo 80, 30 secondi
./posta.sh 127 20      # un altro cielo, 20 secondi
./posta.sh 80 30 muto  # senza suono
```

**Il dimostrativo** — 4:5 anche lui, 1080×1350: non un'immagine di Nuvole, ma
Nuvole. L'app tutta intera — la testata, la finestra, il righello, il quadrante,
i diciassette comandi, la firma — e una mano che gira le manopole mentre il
cielo passa.

```
./mostra.sh              # cielo 21, 40 secondi
./mostra.sh 80 30        # un altro cielo, 30 secondi
./mostra.sh 21 40 muto   # senza suono
```

Escono `nuvole-<cielo>.mp4`, `post-<cielo>.mp4` e `mostra-<cielo>.mp4`. Servono
Chrome, Node e Xcode (per `swiftc`); non serve ffmpeg, e non si installa nulla.

---

## Non è una registrazione dello schermo

È la differenza che conta, ed è la ragione di tutto il resto. Registrare l'app
mentre gira vorrebbe dire affidare il risultato a quanto è carico il computer
in quel momento: fotogrammi persi, il suono che scivola rispetto all'immagine,
e due riprese dello stesso cielo mai uguali.

Qui il minuto si **calcola**. Il suono è reso da un `OfflineAudioContext`, che
fa i sessanta secondi in pochi istanti e senza una sola perdita; i fotogrammi
sono disegnati uno a uno e passati al montatore da un tubo. Nessuno dei due
corre contro l'orologio vero.

**E il motore non è una copia.** `estrai.py` prende da `index.html` le sole
dichiarazioni che servono — il campo-nuvole, l'archivio delle 53 frasi, i
quattro strumenti, lo scheduler — e ne scrive `motore.js`, che `gira.sh` rifà
a ogni ripresa. Quello che si sente nel video è l'app, non un'imitazione
dell'app. (Il carosello, che è più vecchio, ha invece una copia del campo
incollata dentro `genera.html`: quella va riallineata a mano.)

## Come immagine e suono restano insieme

Lo scheduler legge l'ora da `ctx.currentTime` e il cielo da
`Cielo.phaseX/phaseY/tempo`. Nell'app la prima scorre da sé e le seconde le
accumula `requestAnimationFrame`. Qui le une e le altre vengono dallo stesso
orologio finto, a passi di 25 ms — l'intervallo vero dello scheduler.

E poiché la deriva è un'accumulazione lineare, la fase all'istante *t* si può
scrivere in chiuso: `fase0 + vento · k · t`. La stessa formula sta in
`audio.html` e in `fotogrammi.js`, che perciò non devono accordarsi su nulla:
al secondo 37 guardano, puntino per puntino, lo stesso cielo.

## Lo stato di partenza

PARAMS e AUDIO portano i valori scritti nel codice, ma all'avvio è il pannello
a imporre i propri. `statoDiPartenza()` in `audio.html` — e le righe gemelle in
testa a `fotogrammi.js` — ripetono quelle formule con il valore iniziale di
ogni comando, così il reel è l'app **come la si trova entrando**. Se si cambia
un valore di partenza in `index.html`, va cambiato in tutt'e due.

## Le poche libertà prese

Sono tre, e sono tutte di formato, non di sostanza.

- **La grana è 16 px invece di 9**, come nelle tavole del carosello: un
  fotogramma da 1080 px, dentro un telefono, è già rimpicciolito, e alla grana
  dell'app i puntini vi si impastano in una nebbia.
- **Il guadagno.** Nuvole suona piano — picco intorno ai −13 dBFS, che su un
  impianto va benissimo e in un feed diventa un sussurro. Il file porta il
  picco a −1 dBFS: è un guadagno e basta, non una compressione, quindi la
  dinamica fra cielo rado e cielo chiuso resta quella che era.
- **Le dissolvenze.** L'immagine entra in 0,6 s e il suono in 1,5 (la
  dissolvenza di `Suono.avvia`, che non si tocca); tutt'e due escono in 2 s. In
  entrata la fretta è di chi guarda, che decide in mezzo secondo; in uscita la
  calma è del reel, che gira in tondo e deve poter ricominciare senza strappo.

## Il caso ha un seme

Il motore sorteggia di continuo — quale frase prende una voce, quale strumento,
quante volte ripete, e perfino il rumore bianco del Soffio. `Math.random` è
perciò sostituito da un generatore con seme, e il seme è quello del cielo: lo
stesso numero dà sempre lo stesso minuto, e un video si può rifare identico
dopo un ritocco.

## Scegliere il cielo

Il numero è quello di `?cielo=` nell'app: il cielo del video si rivede aprendo
`index.html?cielo=341`.

Non tutti vanno bene, e il criterio non è solo come appaiono. Gli strumenti li
sceglie lo spessore della nuvola sulla banda, quindi **un cielo troppo rado non
fa mai sentire il Soffio**, che è il timbro della nuvola piena. Il 487 — quello
del carosello — su un minuto in piedi dava Vetro e Legno e nient'altro: 203
note, zero Soffio. Simulando 400 cieli come li leggerebbe `Suono` (copertura di
ogni banda istante per istante, e in quale dei quattro tratti dell'asse cade lo
spessore) ne restano tredici che frequentano tutti e quattro i timbri senza
essere un muro bianco. Scelto il **341**: 209 note — Legno 127 · Soffio 34 ·
Onda 25 · Vetro 23 — con le voci accese il 68% del tempo, e un arco in cui il
cielo si apre verso il ventesimo secondo e si richiude dopo il trentesimo.

## Il post, e in che cosa differisce

Il motore è lo stesso; cambia la messa in pagina, e cambia una cosa che non si
vede ma si sente.

- **Lo strato fermo.** Testo e contorno della finestra li disegna Chrome una
  volta sola, in un PNG; `fotogrammi.js` ci ricade sopra a ogni fotogramma e
  mette i puntini **solo dentro il rettangolo** della finestra, senza
  scavalcarne il contorno. Il PNG lo rilegge `png.js`, un lettore minimo che
  capisce quel che Chrome scrive e nient'altro.
- **Una misura sola.** La geometria sta in `posta.js` e in nessun altro posto:
  la pagina dello sfondo la genera lui (`--sfondo`) e il rettangolo dei puntini
  lo dice lui (`--rettangolo`). CSS e argomento escono dagli stessi numeri e
  non possono sfasarsi di un pixel.
- **Il righello è lo stesso dell'app**, ingrandito di 16/9 — la stessa misura
  con cui è ingrandita la grana dei puntini, perché il fotogramma finisce
  dentro un telefono: corpo 18 px invece di 10, padding 11 invece di 6, la
  barra della banda accesa 3 invece di 2. I filetti restano da 1 px, come il
  contorno del vetro. Anche le due transizioni del CSS sono rifatte: il colore
  da 0.55 a 1 in 0,25 s, la barra che cresce da sinistra in 0,4 s.
- **Le targhette le disegna Chrome, non Node.** Comporre «03 L» a mano
  vorrebbe dire rasterizzare un carattere, e qui non c'è da rasterizzare
  niente: Chrome disegna una volta sola *tutte* le targhette che compaiono nel
  video — di solito una ventina — in un atlante, e `fotogrammi.js` ritaglia
  quella che serve. La copertura di ogni pixel si ricava confrontandolo col
  celeste su cui l'atlante è stato reso, e si ridipinge con l'opacità che la
  banda ha in quell'istante. L'ordine delle targhette nell'atlante è una
  funzione sola (`posta.js`, `chiavi()`), chiamata da tutt'e due i lati: la
  riga *n* dell'immagine è sempre la targhetta *n*.
- **Le iniziali degli strumenti si leggono da `index.html`**, dal dizionario
  italiano (`sig.onda`, `sig.vetro`…). Se uno strumento cambia nome, il
  righello del post lo segue da sé.
- **La finestra ha la proporzione dell'app**, 0.62. Senza righello era venuta
  più alta (0.70) perché fra il vetro e il testo restava una fascia vuota di
  due dita; il righello quella fascia la riempie, e la proporzione vera può
  tornare.
- **Le bande del suono sono quelle della finestra**, non del fotogramma: ad
  `audio.html` si passa la misura del vetro (938×656), così il cielo che si
  sente è esattamente quello che si vede dentro il contorno. In questo il post
  è più fedele all'app del reel, dove la finestra è tutto lo schermo. Ed è
  anche ciò che rende onesto il righello: la simulazione che scrive il WAV è la
  stessa che, fotogramma per fotogramma, scrive `bande.json`. La targhetta che
  si legge è davvero la frase che si sta sentendo — con l'anticipo di un quarto
  di secondo dello scheduler, che è lo stesso che ha il pannello dell'app.
- Il cielo **80** è scelto come gli altri, simulando: 99 note in 30 secondi —
  Soffio 31 · Legno 29 · Vetro 28 · Onda 11 — con le voci accese il 64% del
  tempo. Ma qui conta anche il disegno: serve una nuvola **distinta**, con
  cielo aperto accanto, perché il testo dice che una nuvola entra in una banda,
  e un muro bianco non lo mostrerebbe. Il 233, più equilibrato nei timbri,
  copriva quasi tutto il vetro ed è stato scartato per questo.

## Il dimostrativo: l'app ripresa, non ridisegnata

Gli altri due video disegnano i puntini a mano, in Node, perché il soggetto è
il cielo e basta. Qui il soggetto è **lo strumento**, e ridisegnare un pannello
di diciassette comandi sarebbe stato due volte sbagliato: una fatica enorme, e
una copia che invecchia al primo ritocco dell'interfaccia. A disegnare è quindi
`index.html` — l'app, quella vera — aperta in un Chrome senza schermo e
fotografata un fotogramma per volta. Gli archi, le targhe, le dissolvenze del
righello: sono i suoi.

**Tre orologi si tolgono di mano al browser**, altrimenti il video dipenderebbe
da quanto è carico il computer:

- il cielo — `Cielo.loop` si ferma, e le tre fasi di deriva gliele si posano
  addosso a ogni fotogramma, calcolate una volta sola;
- le animazioni e le transizioni del CSS — si mettono **tutte in pausa** e si
  fanno avanzare di 1/fps per fotogramma (`document.getAnimations()`), così il
  respiro del punto accanto al marchio e l'accendersi delle bande sono scanditi
  dal video e non dal tempo vero;
- il motore audio — in pagina non suona affatto: `Suono.avvia` e compagni sono
  sostituiti da gusci vuoti. Il suono lo rende `audio.html` come sempre, fuori
  tempo reale, e allo scheduler si sostituisce fotogramma per fotogramma lo
  stato che quella simulazione ha registrato. **Righello e quadrante dicono
  perciò esattamente quel che si sente**, e non c'è modo che discordino:
  verificato al fotogramma 795, dove `stato.json` dice «fronte 3, ultima banda
  03 V» e l'immagine ripresa dal file montato legge `03/53` e `03 V`.

**Il copione è l'unica partitura.** Sta in `copione.js`: un elenco di gesti
(`{ t: 7, id: "sereno", verso: 12, durata: 2.8 }`), addolciti in partenza e in
arrivo perché un cursore che scatta non somiglia a una mano. I valori sono
quelli dell'`input`, non quelli di PARAMS: **a tradurli è il pannello**, e
nessuna sua formula è ricopiata da nessuna parte. Di qui i tre passaggi:

1. `mostra.js --comandi` apre l'app, esegue il copione sui comandi veri e
   scrive `copione.json` — per ogni fotogramma i valori che il pannello ha
   prodotto, quante colonne e righe ha il campo, e le tre fasi di deriva;
2. `audio.html?copione=copione.json` rende il suono seguendo quella tabella, e
   scrive `stato.json`: che cosa legge ogni voce, con quale strumento, e dov'è
   il fronte;
3. `mostra.js --fotogrammi` riesegue lo stesso copione e fotografa.

### Tre cose che non erano ovvie

- **L'inquadratura la decide l'app.** La pagina si impagina a **1404 px** di
  larghezza e si rasterizza a 1080/1404 — cioè si rende *direttamente* alla
  risoluzione del post, senza ricampionare nulla. 1404 è la misura più stretta
  in cui l'app sta tutta dentro un rettangolo 4:5 con la finestra alla sua
  larghezza piena (980 px): la stanza è alta 1508 px e il `body` le aggiunge
  12vh, quindi serve un'altezza di almeno 1508/0.88 ≈ 1714 px, e 4:5 di 1714 fa
  1371. Più stretto e la firma esce dal quadro; più largo e lo strumento
  diventa un francobollo in mezzo al cielo.
- **Le Voci restano fuori dal copione**, e per una ragione che vale la pena
  sapere: `Suono.impostaVoci` ricostruisce le bande da capo, quindi le voci in
  corso si congedano tutte insieme e l'insieme riparte dal silenzio. Trascinando
  il comando da sei a dieci lo si fa quattro volte di fila, e in mezzo al video
  si apre un buco — scelta di Valerio, dicembre 2026, e aveva ragione: in pagina
  quello strappo si accetta perché è un gesto che si decide di fare, in un video
  sembra un difetto.
- **La Grana resta fuori dal copione**, e non per gusto. Il campo è funzione di
  `(col - dx)`, dove `col` è l'indice di colonna: a parità di fase accumulata,
  cambiare `PARAMS.passo` cambia l'indice che compete a ogni pixel, e il cielo
  **salta altrove di colpo** (misurato: con le stesse fasi, la stessa riga di
  pixel dà `0.33 0.73 0.85 0.50 0.14 …` a passo 9 e `0.74 0.51 0.32 0.44 0.53 …`
  a passo 6). `fattoreGriglia()` tiene ferme la *dimensione* delle nuvole e la
  loro velocità, non la loro posizione. In pagina è un gesto che si fa una volta
  e si guarda; in quaranta secondi di video sarebbe uno stacco, e sembrerebbe un
  difetto della compressione.
- **In un contesto offline non si scrive `.value`.** Tutto il giro di
  simulazione avviene *prima* che il contesto renda: un `.value` posato sul
  guadagno del riverbero o sul taglio del filtro varrebbe per tutti i quaranta
  secondi, e si sentirebbe l'ambiente già aperto mentre la manopola è ancora
  ferma. Riverbero, Colore e Volume si programmano quindi nel tempo
  (`setValueAtTime` all'ora corrente), come ogni inviluppo. Vale per i soli nodi
  **condivisi**: quelli di una nota nascono e muoiono con lei, e lì `.value` è
  giusto. Per la stessa ragione la dissolvenza d'uscita si programma a giro
  finito — se la si mettesse prima, il primo `Suono.volume` del copione la
  cancellerebbe, perché `cancelScheduledValues` non distingue fra una rampa e
  l'altra.

### Il cielo

Scelto misurando, come gli altri, ma con `scegli.js`, che è un attrezzo più
economico. Non crea un solo nodo audio: ripercorre il copione e legge le bande
**come le leggerebbe `Suono`** — copertura, isteresi di `entra`/`esce`, e in
quale dei quattro tratti dell'asse cadrebbe lo spessore al risveglio. Non è il
suono, è il presagio del suono, e un seme costa un secondo invece di venti.

Il criterio non è uno solo. Oltre a voci accese quanto basta, nessun istante
muto e i quattro timbri tutti frequentati, `scegli.js` conta a parte **i due
estremi**: i primi tre secondi e gli ultimi sei. Contano più del mezzo — il
primo secondo decide se si guarda, gli ultimi sono il giunto del giro — e non
guardarli è costato una ripresa. Il **21** apre benissimo (due nuvole già in
campo) ma sulla chiusa ha il 7%: a sei voci, cioè con bande larghe il doppio,
negli ultimi quattro secondi e mezzo il righello resta vuoto. Non è la soglia:
verificato portando *Cielo sereno* da 28 a 24 e a 20 senza che cambiasse una
nota. È il cielo che in quei secondi, lì, non ha nuvole.

Scelto il **17**: 155 note — Vetro 65 · Legno 36 · Onda 30 · Soffio 24 — voci
accese 2.89 su 6, nessun silenzio più lungo del battito che separa due letture,
e nuvole in campo anche al quarantesimo secondo. Resta in cartella anche il
**21**, che ha il cielo d'apertura più bello e paga sulla chiusa: la scelta fra
i due è di chi guarda.
## I pezzi

| file | che cosa fa |
|---|---|
| `gira.sh` | il reel: i tre passi, in fila |
| `posta.sh` | il post: come sopra, più lo strato fermo |
| `posta.js` | le misure del post, lo strato fermo e l'atlante delle targhette |
| `png.js` | rilegge lo sfondo che Chrome ha disegnato |
| `estrai.py` | prende il motore da `index.html` e scrive `motore.js` |
| `audio.html` | rende il suono, e con esso il righello (`bande.json`) |
| `servi.py` | server minimo: serve le pagine e raccoglie il WAV |
| `fotogrammi.js` | disegna i fotogrammi e li manda nel tubo |
| `monta.swift` | fotogrammi + WAV → .mp4, con AVFoundation (senza WAV, muto) |
| `mostra.sh` | il dimostrativo: i tre passaggi, in fila |
| `copione.js` | la coreografia dei comandi, e le misure dell'inquadratura |
| `mostra.js` | pilota l'app in Chrome: legge i comandi, e poi fotografa |
| `cdp.js` | un client CDP minimo, senza dipendenze |
| `scegli.js` | quale cielo: legge le bande come le leggerebbe `Suono` |
| `guarda.js` | da BGRA grezzo a PNG, per guardare un fotogramma |
| `sbircia.swift` | ritira i fotogrammi fuori dall'mp4 già montato |

Tutto ciò che gli script rifanno da sé — `motore.js`, `monta`, il WAV, lo
sfondo, gli mp4 — sta in `.gitignore`: nel repository restano solo le sorgenti
qui sopra.

Due trappole, trovate provando, perché non si ritrovino:

- **AVAssetWriter intreccia le tracce mentre scrive.** Riempire prima tutto il
  video e poi tutto il suono lo pianta: smette di accettare fotogrammi
  aspettando l'audio, e il processo resta fermo senza dire niente (misurato:
  zero byte scritti, due processi vivi e immobili). Si lascia che sia lui a
  chiedere i dati, `requestMediaDataWhenReady`, ciascuna traccia sulla sua coda.
- **Una matrice di puntini è tutta dettaglio fine.** Con un bitrate avaro
  l'H.264 la impasta e le nuvole diventano una nebbia sporca: il bitrate di
  riferimento è 16 Mbit/s, e l'encoder scende da sé dove il cielo è piatto (il
  minuto esce intorno ai 5).
