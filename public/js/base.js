// Utilidades compartidas. Los scripts del sitio son clásicos: comparten el ámbito global y se cargan en el orden de index.html.

const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// Pseudoaleatorio con semilla: el frasco, las pinceladas y los bordes de papel se ven igual en cada visita.
function semilla(s) {
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

// Corre fn al bajar la página (una vez por cuadro) y al cambiar el tamaño de la ventana
function alScrollear(fn) {
  let pendiente = false;
  addEventListener('scroll', () => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => { pendiente = false; fn(); });
  }, { passive: true });
  addEventListener('resize', fn);
  fn();
}

const SVG_NS = 'http://www.w3.org/2000/svg';

// aria-pressed de un grupo de botones: queda presionado el que cumple esElegido
const marcarElegido = (botones, esElegido) => botones.forEach((b) => b.setAttribute('aria-pressed', String(esElegido(b))));

// Un diálogo se cierra con su botón (si tiene) o tocando el fondo
function cerrable(dialogo, botonCerrar) {
  if (botonCerrar) dialogo.querySelector(botonCerrar)?.addEventListener('click', () => dialogo.close());
  dialogo.addEventListener('click', (e) => { if (e.target === dialogo) dialogo.close(); });
}

// El puntero se levanta, se cancela o pierde la captura
const alSoltar = (el, fn) => ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => el.addEventListener(t, fn));

// Borde irregular: el recorte recorre los cuatro lados (`largo` puntos arriba y abajo, `alto` a los costados)
// y cada punto entra hasta `amp` % hacia adentro
function bordeIrregular(el, s, amp, largo, alto) {
  const azar = semilla(s), j = () => azar() * amp, pts = [];
  const lado = (n, fn) => { for (let i = 0; i < n; i++) pts.push(fn(i / n)); };
  lado(largo, (t) => `${(t * 100).toFixed(2)}% ${j().toFixed(2)}%`);
  lado(alto, (t) => `${(100 - j()).toFixed(2)}% ${(t * 100).toFixed(2)}%`);
  lado(largo, (t) => `${(100 - t * 100).toFixed(2)}% ${(100 - j()).toFixed(2)}%`);
  lado(alto, (t) => `${j().toFixed(2)}% ${(100 - t * 100).toFixed(2)}%`);
  el.style.clipPath = `polygon(${pts.join(', ')})`;
}
// Papel de acuarela: borde fino
function bordeDePapel(el, s) { bordeIrregular(el, s, .9, 28, 22); }
// Paneles de revoque y muestras de pincel: borde más roto
function bordeRoto(el, s, amp = 1.8) { bordeIrregular(el, s, amp, 34, 18); }
