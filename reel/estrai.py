#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Estrae da index.html il motore che serve al reel, e ne scrive `motore.js`.

Perché così e non a mano: il carosello ha una copia del campo-nuvole incollata
dentro `genera.html`, e quella copia va riallineata ogni volta che si tocca
l'app. Qui il codice è troppo (l'archivio, i quattro strumenti, lo scheduler) e
una copia a mano divergerebbe in fretta. `motore.js` è quindi GENERATO: si
rifà con `python3 estrai.py` ogni volta che l'app cambia, e `gira.sh` lo rifà
da sé prima di ogni ripresa.

Si estraggono le sole dichiarazioni di primo livello che servono al suono.
Restano fuori Cielo, Pannello, Soglia, i dizionari e tutto ciò che tocca il
DOM: il reel non ha né finestra né comandi, e il Cielo se lo costruisce da sé
(`audio.html`), perché qui le fasi non vengono da `requestAnimationFrame` ma
dal tempo assoluto del video.
"""
import io, re, sys, os

QUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(QUI, "..", "index.html")

# in quest'ordine: le dipendenze prima di chi le usa
PEZZI = [
    ("const PARAMS = {",            "};"),
    ("function fattoreGriglia()",   None),   # una riga sola
    ("function hash2(",             "}"),
    ("function smooth(",            None),
    ("function valueNoise(",        "}"),
    ("function fbm(",               "}"),
    ("function smoothstep(",        "}"),
    ("const CampoNuvole = {",       "};"),
    ("const FRASI = [",             "];"),
    ("const AUDIO = {",             "};"),
    ("const STRUMENTI = [",         "];"),
    ("const ORDINE_SPESSORE",       None),
    ("const Suono = {",             "};"),
]

def main():
    testo = io.open(APP, encoding="utf-8").read()
    righe = testo.split("\n")

    fuori = []
    for inizio, fine in PEZZI:
        trovati = [i for i, r in enumerate(righe) if r.startswith(inizio)]
        if len(trovati) != 1:
            sys.exit("«%s»: trovato %d volte in index.html, non una. "
                     "L'app è cambiata: aggiorna estrai.py." % (inizio, len(trovati)))
        i = trovati[0]
        if fine is None:
            fuori.append(righe[i])
            continue
        j = i + 1
        while j < len(righe) and righe[j] != fine:
            j += 1
        if j >= len(righe):
            sys.exit("«%s»: non ne trovo la fine (cercavo «%s» a inizio riga)."
                     % (inizio, fine))
        fuori.append("\n".join(righe[i:j + 1]))

    intestazione = (
        "/* GENERATO DA estrai.py — NON SI MODIFICA A MANO.\n"
        "   Sorgente: ../index.html. Si rifà con `python3 estrai.py`.\n"
        "   Contiene: il campo-nuvole, l'archivio delle 53 frasi, i quattro\n"
        "   strumenti e lo scheduler. `Suono` si aspetta di trovare un `Cielo`\n"
        "   con phaseX, phaseY, tempo, cols e rows: glielo dà audio.html. */\n"
        '"use strict";\n'
    )
    fuori_txt = intestazione + "\n\n".join(fuori) + "\n"
    io.open(os.path.join(QUI, "motore.js"), "w", encoding="utf-8").write(fuori_txt)
    print("motore.js — %d righe, %d pezzi" % (fuori_txt.count("\n"), len(PEZZI)))

main()
