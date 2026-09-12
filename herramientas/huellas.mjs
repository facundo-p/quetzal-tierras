// Huellas de píxeles de las acuarelas: comprueba que un cambio en el código no cambia lo que se ve.
// Uso: node herramientas/huellas.mjs [ref]   (la ref de git contra la que se compara; por defecto, staging)
// Con el sitio levantado en 8020, pinta con la versión de <ref> (html, css y js) y con la de public/, y compara al píxel
// las cintas, el sendero, los textos destacados, las muestras de pinceles y pinceladas en el papel del taller.
// Deja los PNG en huellas/antes y huellas/despues. Sale con código 1 si algo cambió.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PANTALLAS, SITIO, abrirChrome, esperar } from './chrome.mjs';

const PUERTO = 9352;
const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const SALIDA = join(RAIZ, 'huellas');
const DENSIDADES = [1, 2]; // la de la pantalla cambia el desenfoque y el tamaño de los lienzos
const REPINTADO = 300; // ms hasta que se repintan las muestras
const PASO = 30; // ms entre movimientos del puntero: más rápido, Chrome los junta y la pincelada cambia
const PUNTOS = 36; // movimientos por pincelada
const SEMILLA_MUESTRAS = 7, SEMILLA_TRAZOS = 100;
const PASTILLAS_MUESTRAS = [0, 3];
const PINCELES = ['aguada', 'humedo', 'seco'];
// Textos destacados: se llama a zonaPintada directo, porque en la página se repintan según cuándo cargan las fuentes
const ZONAS = [[620, 96, '#D9825B', 30, 2, 1], [480, 150, '#9DAA7C', 31, 3, 1.6], [900, 48, '#A8643F', 32, 1, 1]];
// Pinceladas en el papel: [pincel, pastilla, grosor, recorrido en fracciones del lienzo]. Se cruzan: veladuras.
const TRAZOS = [
  ['aguada', 0, '1', (t) => [.08 + .84 * t, .16 + .07 * Math.sin(t * 6.28)]],
  ['humedo', 2, '1.8', (t) => [.08 + .84 * t, .36 + .08 * Math.sin(t * 6.28 + 1)]],
  ['seco', 4, '1', (t) => [.08 + .84 * t, .56 + .06 * Math.sin(t * 6.28 + 2)]],
  ['aguada', 5, '.55', (t) => [.45 + .1 * Math.sin(t * 9), .06 + .88 * t]],
  ['humedo', 1, '.55', (t) => [.15 + .7 * t, .85 - .6 * t]],
  ['seco', 3, '1.8', (t) => [.2 + .6 * t, .78 + .1 * Math.sin(t * 5)]],
];

// Antes que los scripts de la página: Math.random con semilla (el taller lo usa en cada pincelada) y la huella de un lienzo
const INYECTADO = `(() => {
  let s = 1;
  Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.__semilla = (n) => { s = n; };
  const b64 = (u) => { let t = ''; for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t); };
  window.__huella = async (c) => {
    if (!c?.width || !c.height) return { huella: 'vacio', tinta: 0 };
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let tinta = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) tinta++;
    const huella = [...new Uint8Array(await crypto.subtle.digest('SHA-256', d))].slice(0, 10).map((b) => b.toString(16).padStart(2, '0')).join('');
    const png = await new Promise((ok) => c.toBlob(async (b) => ok(b64(new Uint8Array(await b.arrayBuffer()))), 'image/png'));
    return { huella: huella + ' ' + c.width + 'x' + c.height, tinta, png };
  };
})();`;

const [ref = 'staging'] = process.argv.slice(2);
const resultados = { antes: {}, despues: {} };
let chrome, actual; // actual: { lado, densidad } que se está midiendo

// Cada lado es una versión completa del sitio: html, css y js de <ref> (antes) o de public/ (despues).
// Las imágenes salen del sitio levantado.
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const archivos = new Map();
function archivoDe(lado, ruta) {
  const clave = `${lado}:${ruta}`;
  if (!archivos.has(clave)) {
    try {
      archivos.set(clave, lado === 'antes'
        ? execFileSync('git', ['show', `${ref}:public/${ruta}`], { cwd: RAIZ, stdio: ['ignore', 'pipe', 'ignore'] })
        : readFileSync(join(RAIZ, 'public', ruta)));
    } catch { archivos.set(clave, null); }
  }
  return archivos.get(clave);
}
function servir({ requestId, request }) {
  const { pathname } = new URL(request.url);
  const ruta = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
  const tipo = TIPOS[extname(ruta)];
  if (!tipo) return chrome.cdp('Fetch.continueRequest', { requestId });
  const cuerpo = archivoDe(actual.lado, ruta);
  if (!cuerpo) return chrome.cdp('Fetch.fulfillRequest', { requestId, responseCode: 404, responseHeaders: [], body: '' });
  const encabezados = [{ name: 'Content-Type', value: tipo }, { name: 'Cache-Control', value: 'no-store' }];
  chrome.cdp('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: encabezados, body: cuerpo.toString('base64') });
}

async function guardar(clave, lienzo) {
  const { huella, tinta, png } = await chrome.evaluar(`__huella(${lienzo})`);
  const nombre = `${actual.densidad}x-${clave}`;
  if (png) writeFileSync(join(SALIDA, actual.lado, `${nombre}.png`), Buffer.from(png, 'base64'));
  resultados[actual.lado][nombre] = { huella, tinta };
}
const tocar = (selector, i = 0) => chrome.evaluar(`(() => { const t = document.querySelectorAll(${JSON.stringify(selector)}); t[${i} % t.length].click(); })()`);

async function sitio() {
  await guardar('cintas', `document.querySelector('.cintas')`);
  for (const [i, z] of ZONAS.entries()) await guardar(`zona-${i}`, `zonaPintada(...${JSON.stringify(z)})`);
  await chrome.evaluar(`scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })`);
  await esperar(700);
  await guardar('sendero', `document.querySelector('.sendero__pincelada')`);
}

async function muestras() {
  const n = await chrome.evaluar(`document.querySelectorAll('.muestra-pincel__trazo').length`);
  for (const pastilla of PASTILLAS_MUESTRAS) {
    await tocar('.caja .pastilla', pastilla);
    await esperar(REPINTADO);
    for (const pincel of PINCELES) {
      await chrome.evaluar(`__semilla(${SEMILLA_MUESTRAS})`);
      await tocar(`[data-pincel="${pincel}"]`);
      await esperar(REPINTADO);
      for (let i = 0; i < n; i++) await guardar(`muestra-c${pastilla}-${pincel}-${i}`, `document.querySelectorAll('.muestra-pincel__trazo')[${i}]`);
    }
  }
}

async function arrastrar(punto) {
  const puntero = (type, t, extra) => chrome.cdp('Input.dispatchMouseEvent', { type, ...punto(t), button: 'left', ...extra });
  await puntero('mousePressed', 0, { buttons: 1, clickCount: 1 });
  for (let i = 1; i <= PUNTOS; i++) {
    await esperar(PASO);
    await puntero('mouseMoved', i / PUNTOS, { buttons: 1 });
  }
  await esperar(PASO);
  await puntero('mouseReleased', 1, { buttons: 0, clickCount: 1 });
}

async function pintarTrazo([pincel, pastilla, grosor, recorrido], k) {
  await tocar('.caja .pastilla', pastilla);
  await tocar(`[data-pincel="${pincel}"]`);
  await tocar(`[data-grosor="${grosor}"]`);
  await esperar(REPINTADO); // las muestras se repintan (y gastan azar) antes de sembrar
  const [x0, y0, w, h] = await chrome.evaluar(`(() => { const r = document.querySelector('.papel__lienzo').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()`);
  await chrome.evaluar(`__semilla(${SEMILLA_TRAZOS + k})`);
  await arrastrar((t) => { const [u, v] = recorrido(t); return { x: x0 + u * w, y: y0 + v * h }; });
  await esperar(REPINTADO);
  await guardar(`papel-${k + 1}-${pincel}`, `document.querySelector('.papel__lienzo')`);
}

async function medir(lado) {
  mkdirSync(join(SALIDA, lado), { recursive: true });
  for (const densidad of DENSIDADES) {
    actual = { lado, densidad };
    await chrome.cargar(SITIO, PANTALLAS.escritorio, densidad);
    await sitio();
    await chrome.evaluar(`document.querySelector('.papel__lienzo').scrollIntoView({ block: 'center', behavior: 'instant' })`);
    await esperar(REPINTADO);
    await muestras();
    for (const [k, trazo] of TRAZOS.entries()) await pintarTrazo(trazo, k);
  }
}

function informar() {
  const { antes, despues } = resultados;
  const claves = [...new Set([...Object.keys(antes), ...Object.keys(despues)])];
  const distintas = claves.filter((k) => antes[k]?.huella !== despues[k]?.huella);
  const vacias = claves.filter((k) => !antes[k]?.tinta);
  console.log(`${claves.length} huellas contra ${ref}: ${claves.length - distintas.length} iguales, ${distintas.length} distintas. PNG en ${SALIDA}`);
  distintas.forEach((k) => console.log(`  ≠ ${k}`));
  if (vacias.length) console.log(`⚠ Sin pintura en ${ref} (¿cambió un selector?): ${vacias.join(', ')}`);
  if (chrome.errores.length) console.log(`⚠ Errores de consola:\n  ${[...new Set(chrome.errores)].join('\n  ')}`);
  return distintas.length + vacias.length + chrome.errores.length;
}

try { await fetch(SITIO); } catch {
  console.log(`⚠ No responde ${SITIO}: levantá el sitio con python3 -m http.server 8020 --bind 127.0.0.1 --directory public`);
  process.exit(1);
}
rmSync(SALIDA, { recursive: true, force: true });
chrome = await abrirChrome(PUERTO, (m) => { if (m.method === 'Fetch.requestPaused') servir(m.params); });
try {
  await chrome.cdp('Fetch.enable', { patterns: [{ urlPattern: `${SITIO}*`, requestStage: 'Request' }] });
  await chrome.cdp('Page.addScriptToEvaluateOnNewDocument', { source: INYECTADO });
  for (const lado of ['antes', 'despues']) await medir(lado);
} finally {
  await chrome.cerrar();
}
process.exitCode = informar() ? 1 : 0;
