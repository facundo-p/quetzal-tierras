// Versiones livianas de las fotos (WebP) y de las texturas (JPEG chico).
// Uso: node herramientas/variantes.mjs   (necesita cwebp: brew install webp)
// - Cada foto de index.html (src y data-foto) sale en img/variantes/<nombre>-<ancho>.webp, a cada ANCHO
//   hasta cubrir el original, sin agrandarla; después escribe su srcset en index.html.
// - Cada textura que no es mosaico sale también chica (-320.jpg), para las pestañas, las pastillas y las piedras.
//   Las texturas quedan en JPEG: su grano fino pesa más en WebP.
// Solo rehace lo que falta o quedó más viejo que el original.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLICO = fileURLToPath(new URL('../public/', import.meta.url));
const HTML = join(PUBLICO, 'index.html');
const VARIANTES = 'img/variantes';
const TEXTURAS = 'img/texturas';
const ANCHOS = [320, 640, 960, 1280];
const ANCHO_PINES = 640; // script.js la pide para los pines del mapa: tiene que estar siempre
const CALIDAD_FOTO = 72;
const CALIDAD_TEXTURA_CHICA = 40; // escala de sips; va mezclada en soft-light, no se nota
const ANCHO_TEXTURA_CHICA = 320;

const medidas = (archivo) => {
  const salida = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', archivo], { encoding: 'utf8' });
  return { ancho: Number(salida.match(/pixelWidth: (\d+)/)[1]), alto: Number(salida.match(/pixelHeight: (\d+)/)[1]) };
};
const alDia = (fuente, destino) => existsSync(destino) && statSync(destino).mtimeMs >= statSync(fuente).mtimeMs;
let hechas = 0;
function webp(fuente, destino, ancho, calidad) {
  if (alDia(fuente, destino)) return;
  execFileSync('cwebp', ['-quiet', '-q', String(calidad), '-m', '6', '-metadata', 'none', ...(ancho ? ['-resize', String(ancho), '0'] : []), fuente, '-o', destino]);
  hechas++;
}

// Anchos de una foto: los de ANCHOS menores que el original, más uno que lo cubre (al tamaño del original)
function cubetas(anchoOriginal) {
  const menores = ANCHOS.filter((a) => a < anchoOriginal);
  const cubre = ANCHOS.find((a) => a >= Math.max(anchoOriginal, ANCHO_PINES));
  return [...menores.map((a) => ({ cubeta: a, ancho: a })), ...(cubre ? [{ cubeta: cubre, ancho: anchoOriginal }] : [])];
}

function variantesDeFoto(ruta) {
  const fuente = join(PUBLICO, ruta), nombre = basename(ruta, '.jpg');
  return cubetas(medidas(fuente).ancho).map(({ cubeta, ancho }) => {
    const destino = `${VARIANTES}/${nombre}-${cubeta}.webp`;
    webp(fuente, join(PUBLICO, destino), ancho, CALIDAD_FOTO);
    return `${destino} ${ancho}w`;
  });
}

function fotosDelSitio(html) {
  return [...new Set([...html.matchAll(/(?:src|data-foto)="(img\/[^/"]+\.jpg)"/g)].map((m) => m[1]))];
}

// Pone (o actualiza) el srcset de cada <img> que usa la foto
function escribirSrcset(html, ruta, srcset) {
  return html.replace(new RegExp(`<img\\b[^>]*\\bsrc="${ruta.replace(/[.]/g, '\\.')}"[^>]*>`, 'g'), (img) => {
    const nuevo = `srcset="${srcset}"`;
    return /\bsrcset="[^"]*"/.test(img) ? img.replace(/\bsrcset="[^"]*"/, nuevo) : img.replace(`src="${ruta}"`, `src="${ruta}" ${nuevo}`);
  });
}

function texturasChicas() {
  const originales = readdirSync(join(PUBLICO, TEXTURAS)).filter((a) => /^[a-z-]+\.jpg$/.test(a) && !a.includes('-mosaico'));
  for (const archivo of originales) {
    const fuente = join(PUBLICO, TEXTURAS, archivo), destino = join(PUBLICO, TEXTURAS, `${basename(archivo, '.jpg')}-${ANCHO_TEXTURA_CHICA}.jpg`);
    if (alDia(fuente, destino)) continue;
    execFileSync('sips', ['--resampleWidth', String(ANCHO_TEXTURA_CHICA), '-s', 'formatOptions', String(CALIDAD_TEXTURA_CHICA), fuente, '--out', destino], { stdio: 'ignore' });
    hechas++;
  }
}

mkdirSync(join(PUBLICO, VARIANTES), { recursive: true });
let html = readFileSync(HTML, 'utf8');
const original = html;
for (const ruta of fotosDelSitio(html)) html = escribirSrcset(html, ruta, variantesDeFoto(ruta).join(', '));
texturasChicas();
if (html !== original) writeFileSync(HTML, html);
const sinSizes = [...html.matchAll(/<img\b[^>]*\bsrcset="[^"]*"[^>]*>/g)].map((m) => m[0]).filter((img) => !/\bsizes="/.test(img));
console.log(`${hechas} archivos nuevos o rehechos. index.html ${html !== original ? 'actualizado' : 'sin cambios'}.`);
if (sinSizes.length) console.log(`Ojo: ${sinSizes.length} fotos con srcset y sin sizes (el navegador supone 100vw):\n  ${sinSizes.map((i) => i.match(/src="([^"]+)"/)[1]).join('\n  ')}`);
