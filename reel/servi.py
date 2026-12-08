#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Un server minimo, vivo il tempo di una ripresa.

Serve a due cose: dare le pagine su http://127.0.0.1 invece che su file://
(un `file://` non può né caricare motore.js né rimandare indietro nulla), e
raccogliere il WAV che la pagina gli spedisce quando ha finito di rendere.
Ascolta solo su 127.0.0.1, accetta POST solo verso /salva, e scrive solo nella
propria cartella: non è un server da lasciare acceso, è un imbuto.
"""
import os, sys, re
from http.server import SimpleHTTPRequestHandler, HTTPServer

QUI = os.path.dirname(os.path.abspath(__file__))
PORTA = int(sys.argv[1]) if len(sys.argv) > 1 else 8731

class Imbuto(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        rel = path.split("?", 1)[0].lstrip("/")
        return os.path.join(QUI, os.path.basename(rel) if rel else "audio.html")

    def do_POST(self):
        if not self.path.startswith("/salva"):
            self.send_error(404); return
        m = re.search(r"nome=([A-Za-z0-9._-]+)$", self.path)
        if not m:
            self.send_error(400, "nome mancante o non ammesso"); return
        corpo = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        with open(os.path.join(QUI, m.group(1)), "wb") as f:
            f.write(corpo)
        sys.stderr.write("salvato %s (%d byte)\n" % (m.group(1), len(corpo)))
        self.send_response(204); self.end_headers()

    def log_message(self, *a):
        pass

HTTPServer(("127.0.0.1", PORTA), Imbuto).serve_forever()
