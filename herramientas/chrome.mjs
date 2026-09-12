// Chrome headless por CDP, compartido por las herramientas de verificación.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const CARGA = 3500; // ms hasta que la página termina de pintar
export const SITIO = 'http://127.0.0.1:8020/';
export const PANTALLAS = {
  escritorio: { width: 1280, height: 900, mobile: false },
  celular: { width: 390, height: 844, mobile: true },
};
export const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function urlDeDepuracion(puerto) {
  for (let i = 0; i < 60; i++) {
    try {
      const [pagina] = (await (await fetch(`http://127.0.0.1:${puerto}/json`)).json()).filter((p) => p.type === 'page');
      if (pagina) return pagina.webSocketDebuggerUrl;
    } catch { /* Chrome todavía no abrió el puerto */ }
    await esperar(250);
  }
  throw new Error('Chrome no respondió');
}

function errorDe(m) {
  if (m.method === 'Runtime.exceptionThrown') return m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text;
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') return m.params.args.map((a) => a.value ?? a.description).join(' ');
}

// cdp(método, params) espera la respuesta; los eventos van a alEvento
function canal(ws, alEvento) {
  let secuencia = 0;
  const pendientes = new Map();
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pendientes.has(m.id)) { pendientes.get(m.id)(m); pendientes.delete(m.id); }
    else if (m.method) alEvento(m);
  });
  return (method, params = {}) => new Promise((ok) => { const id = ++secuencia; pendientes.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
}

// Abre Chrome con un perfil descartable. Junta los errores de consola de la página en `errores`.
export async function abrirChrome(puerto, alEvento = () => {}) {
  const perfil = mkdtempSync(join(tmpdir(), 'chrome-'));
  const proceso = spawn(CHROME, ['--headless=new', '--hide-scrollbars', '--no-first-run', `--user-data-dir=${perfil}`, `--remote-debugging-port=${puerto}`, 'about:blank'], { stdio: 'ignore' });
  const ws = new WebSocket(await urlDeDepuracion(puerto));
  await new Promise((ok) => ws.addEventListener('open', ok));
  const errores = [];
  const cdp = canal(ws, (m) => { const error = errorDe(m); if (error) errores.push(error); alEvento(m); });
  await cdp('Runtime.enable');
  await cdp('Page.enable');
  const evaluar = async (expr) => {
    const { result } = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (result?.exceptionDetails) throw new Error(`${expr.slice(0, 80)}… → ${result.exceptionDetails.exception?.description}`);
    return result?.result?.value;
  };
  // Emula la pantalla, abre la url y espera a que la página termine de pintar, con sus fuentes
  const cargar = async (url, pantalla, densidad = 1) => {
    await cdp('Emulation.setDeviceMetricsOverride', { ...pantalla, deviceScaleFactor: densidad });
    await cdp('Page.navigate', { url });
    await esperar(CARGA);
    await evaluar('document.fonts.ready.then(() => 1)');
  };
  const cerrar = async () => { ws.close(); proceso.kill(); await esperar(500); rmSync(perfil, { recursive: true, force: true }); };
  return { cdp, evaluar, cargar, errores, cerrar };
}
