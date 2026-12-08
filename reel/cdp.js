// Un client CDP minimo: niente dipendenze, solo il WebSocket di Node 22.
const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const CHROME = process.env.CHROME ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

function attendi(ms) { return new Promise(r => setTimeout(r, ms)); }

async function apriChrome(extra = []) {
  const profilo = fs.mkdtempSync(path.join(os.tmpdir(), "nuvole-"));
  const proc = spawn(CHROME, [
    "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
    "--no-first-run", "--no-default-browser-check", "--disable-extensions",
    "--autoplay-policy=no-user-gesture-required",
    "--remote-debugging-port=0", "--user-data-dir=" + profilo,
    "--lang=it-IT",
    ...extra, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe"] });
  const file = path.join(profilo, "DevToolsActivePort");
  let porta = null;
  for (let i = 0; i < 200 && porta === null; i++) {
    await attendi(50);
    try {
      const righe = fs.readFileSync(file, "utf8").split("\n");
      if (righe[0]) porta = +righe[0];
    } catch (e) {}
  }
  if (porta === null) throw new Error("Chrome non ha aperto la porta di debug");
  return { proc, porta, profilo };
}

class Sessione {
  constructor(ws) { this.ws = ws; this.n = 0; this.attese = new Map(); this.ascolti = new Map(); }

  static async apri(url) {
    const ws = new WebSocket(url);
    await new Promise((ris, no) => { ws.onopen = ris; ws.onerror = (e) => no(new Error("ws: " + e.message)); });
    const s = new Sessione(ws);
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id !== undefined && s.attese.has(m.id)) {
        const { ris, no } = s.attese.get(m.id);
        s.attese.delete(m.id);
        m.error ? no(new Error(m.error.message)) : ris(m.result);
      } else if (m.method && s.ascolti.has(m.method)) {
        s.ascolti.get(m.method).forEach(f => f(m.params));
      }
    };
    return s;
  }

  su(metodo, f) {
    if (!this.ascolti.has(metodo)) this.ascolti.set(metodo, []);
    this.ascolti.get(metodo).push(f);
  }

  invia(metodo, params = {}) {
    const id = ++this.n;
    return new Promise((ris, no) => {
      this.attese.set(id, { ris, no });
      this.ws.send(JSON.stringify({ id, method: metodo, params, sessionId: this.sessionId }));
    });
  }

  async valuta(espressione) {
    const r = await this.invia("Runtime.evaluate", {
      expression: espressione, returnByValue: true, awaitPromise: true,
    });
    if (r.exceptionDetails) {
      throw new Error("in pagina: " + (r.exceptionDetails.exception
        ? r.exceptionDetails.exception.description : r.exceptionDetails.text));
    }
    return r.result.value;
  }

  chiudi() { try { this.ws.close(); } catch (e) {} }
}

// Apre Chrome e si attacca a una scheda.
async function pagina(extra = []) {
  const { proc, porta, profilo } = await apriChrome(extra);
  const lista = await (await fetch(`http://127.0.0.1:${porta}/json/list`)).json();
  const bersaglio = lista.find(t => t.type === "page");
  const s = await Sessione.apri(bersaglio.webSocketDebuggerUrl);
  s.fine = () => {
    s.chiudi();
    try { proc.kill(); } catch (e) {}
    try { fs.rmSync(profilo, { recursive: true, force: true }); } catch (e) {}
  };
  return s;
}

module.exports = { pagina, attendi };
