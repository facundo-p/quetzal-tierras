// Capturas de escritorio y celular con Chrome headless, para mirar antes de entregar.
// Uso: node herramientas/capturas.mjs [url] [selector…]
// Avisa si hay errores de consola o scroll horizontal en celular (sale con código 1).
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirChrome, esperar } from './chrome.mjs';

const PUERTO = 9351;
const PANTALLAS = {
  escritorio: { width: 1280, height: 900, mobile: false },
  celular: { width: 390, height: 844, mobile: true },
};
const SECCIONES = ['.portada', '#naturaleza', '#ancestralidad', '#esencia', '#creacion', '.origen-tierras', '#taller', '#arte', '#contacto'];
const SALIDA = fileURLToPath(new URL('../capturas/', import.meta.url));

const [url = 'http://localhost:8020', ...elegidas] = process.argv.slice(2);
const secciones = elegidas.length ? elegidas : SECCIONES;
const { cdp, evaluar, errores, cerrar } = await abrirChrome(PUERTO);

async function capturar(pantalla, i, selector) {
  const esta = await evaluar(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - 40, behavior: 'instant' });
    return !!el;
  })()`);
  if (!esta) return console.log(`  ${selector}: no está en la página`);
  await esperar(900);
  const { result } = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
  const nombre = `${pantalla}-${String(i + 1).padStart(2, '0')}-${selector.replace(/[^\w-]/g, '')}.jpg`;
  writeFileSync(join(SALIDA, nombre), Buffer.from(result.data, 'base64'));
}

let desborde = null;
try {
  rmSync(SALIDA, { recursive: true, force: true });
  mkdirSync(SALIDA, { recursive: true });
  await cdp('Runtime.enable');
  await cdp('Page.enable');
  for (const [pantalla, medidas] of Object.entries(PANTALLAS)) {
    await cdp('Emulation.setDeviceMetricsOverride', { ...medidas, deviceScaleFactor: 1 });
    await cdp('Page.navigate', { url });
    await esperar(3500);
    await evaluar('document.fonts.ready.then(() => 1)');
    if (medidas.mobile) {
      // Se compara con el ancho emulado: si algo desborda, innerWidth crece con la página
      const contenido = await evaluar('document.documentElement.scrollWidth');
      if (contenido > medidas.width) desborde = `${contenido}px en una pantalla de ${medidas.width}px`;
    }
    for (const [i, selector] of secciones.entries()) await capturar(pantalla, i, selector);
  }
} finally {
  await cerrar();
}

if (!readdirSync(SALIDA).length) {
  console.log(`⚠ No se sacó ninguna captura: ¿está levantado el sitio en ${url}?`);
  process.exit(1);
}
console.log(`Capturas en ${SALIDA}`);
if (desborde) console.log(`⚠ Scroll horizontal en celular: ${desborde}`);
if (errores.length) console.log(`⚠ Errores de consola:\n  ${[...new Set(errores)].join('\n  ')}`);
process.exitCode = desborde || errores.length ? 1 : 0;
