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

/* ---------- Acuarela: la de las cintas, el sendero, los textos destacados y el taller ---------- */
// Pigmentos de sus tierras, un poco más vivos (como la acuarela recién puesta)
const PIGMENTOS_VIVOS = {
  rocaRoja: '#D9825B', ocre: '#E0B25A', arcillaVerde: '#9DAA7C', cerroRosado: '#C98E7E',
  verdeMortero: '#7E8C5A', tierraCuenco: '#B8A27A', tierraSeca: '#A8643F',
};
const lienzoNuevo = (w, h) => {
  const c = document.createElement('canvas');
  if (w) { c.width = w; c.height = h; }
  return c;
};
// Copia de un lienzo, del mismo tamaño
const copiaDe = (lienzo) => {
  const copia = lienzoNuevo();
  copia.width = lienzo.width; copia.height = lienzo.height;
  copia.getContext('2d').drawImage(lienzo, 0, 0);
  return copia;
};
// Tinta de un color: el color con opacidad a. La carga suma pigmento, sin pasar de opaco.
const tintaDe = (color, carga = 1) => (a) => rgba(color, Math.min(1, a * carga));
// Resolución de los lienzos: la pantalla, con tope (más píxeles no se notan en la acuarela y cuestan)
const DENSIDAD_MAX = 2;
const DENSIDAD_LIVIANA = 1.5; // lienzos grandes o que se redibujan seguido
const densidad = (tope) => Math.min(devicePixelRatio || 1, tope);
const trazar = (ctx, puntos) => {
  ctx.beginPath();
  puntos.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};

// Ruido de papel: ruido chico ampliado = grumos; sin ampliar = grano. `fino` le suma ruido sin ampliar.
function ruido(lado, escala, fino, s) {
  const az = semilla(s);
  const chico = lienzoNuevo(lado, lado);
  const cc = chico.getContext('2d'), datos = cc.createImageData(lado, lado);
  for (let i = 3; i < datos.data.length; i += 4) datos.data[i] = az() * 255;
  cc.putImageData(datos, 0, 0);
  const t = lienzoNuevo(lado * escala, lado * escala), ct = t.getContext('2d');
  ct.imageSmoothingEnabled = escala > 1;
  ct.imageSmoothingQuality = 'high';
  ct.drawImage(chico, 0, 0, t.width, t.height);
  if (fino) {
    const d = ct.getImageData(0, 0, t.width, t.height);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] * (1 - fino) + az() * 255 * fino;
    ct.putImageData(d, 0, 0);
  }
  return t;
}

// Contorno de una pincelada: el eje corrido a cada lado según el ancho en cada punto
function silueta(eje, ancho) {
  const izq = [], der = [];
  eje.forEach(([x, y], i) => {
    const [xa, ya] = eje[Math.max(0, i - 1)], [xb, yb] = eje[Math.min(eje.length - 1, i + 1)];
    const dl = Math.hypot(xb - xa, yb - ya) || 1, nx = -(yb - ya) / dl, ny = (xb - xa) / dl, w = ancho(i);
    izq.push([x + nx * w, y + ny * w]); der.push([x - nx * w, y - ny * w]);
  });
  return izq.concat(der.reverse());
}

// Receta de acuarela: cómo se revela una pincelada (medidas en px de pantalla).
// alfa: carga del lavado · suave: cuánto corre el agua · bordeAlfa: pigmento que se junta al secarse (0: sin borde)
// bordeBlur: ancho de ese borde · bordeSuave: cuánto corre el borde por fuera (si falta, lo mismo que el lavado)
// asiento: [textura, cuánto pigmento levanta] por cada escala del papel donde se asienta desparejo
const ACUARELA_DE_CONTORNOS = { alfa: .55, suave: 1.2, bordeAlfa: .4, bordeBlur: 3.5, bordeSuave: 0, asiento: [[ruido(40, 8, 0, 13), .22]] };

// Lienzos de trabajo: la máscara de la pincelada, el lavado (donde queda revelada) y el borde
const lienzosDeAcuarela = (w, h) => ({ mascara: lienzoNuevo(w, h), lavado: lienzoNuevo(w, h), borde: lienzoNuevo(w, h) });
const patrones = new WeakMap(); // un mosaico por textura: sirve en cualquier lienzo
const patronDe = (c, textura) => {
  if (!patrones.has(textura)) patrones.set(textura, c.createPattern(textura, 'repeat'));
  return patrones.get(textura);
};
const vaciarZona = (c, { x, y, w, h }) => { c.globalCompositeOperation = 'source-over'; c.clearRect(x, y, w, h); };
const teñir = (c, color, { x, y, w, h }) => { c.globalCompositeOperation = 'source-in'; c.fillStyle = color; c.fillRect(x, y, w, h); };
// Copia la zona de la máscara, corrida por el agua
const calcar = (c, { mascara, dpr, zona: { x, y, w, h } }, desenfoque) => {
  c.filter = desenfoque ? `blur(${desenfoque * dpr}px)` : 'none';
  c.drawImage(mascara, x, y, w, h, x, y, w, h);
  c.filter = 'none';
};
// 1. Lavado: la pincelada teñida, transparente
function lavar(p) {
  const c = p.lavado.getContext('2d');
  vaciarZona(c, p.zona);
  calcar(c, p, p.receta.suave);
  teñir(c, p.tinta(p.receta.alfa, c), p.zona);
}
// 2. Borde: el pigmento se junta donde el agua se seca
function juntarBorde(p) {
  const c = p.borde.getContext('2d'), cl = p.lavado.getContext('2d'), r = p.receta, { x, y, w, h } = p.zona;
  vaciarZona(c, p.zona);
  calcar(c, p, r.bordeSuave ?? r.suave);
  c.globalCompositeOperation = 'destination-out';
  calcar(c, p, r.bordeBlur);
  teñir(c, p.tinta(r.bordeAlfa, c), p.zona);
  cl.globalCompositeOperation = 'source-over';
  cl.drawImage(p.borde, x, y, w, h, x, y, w, h);
}
// 3. El pigmento se asienta desparejo: cada textura del papel levanta un poco
function asentar({ lavado, receta, zona: { x, y, w, h } }) {
  const c = lavado.getContext('2d');
  c.globalCompositeOperation = 'destination-out';
  for (const [textura, alfa] of receta.asiento) {
    c.globalAlpha = alfa;
    c.fillStyle = patronDe(c, textura);
    c.fillRect(x, y, w, h);
  }
  c.globalAlpha = 1;
  c.globalCompositeOperation = 'source-over';
}
// Revela como acuarela la pincelada de la máscara, en la zona (px del lienzo): queda en el lavado.
// tinta(a, ctx) da el color con opacidad a.
function revelarAcuarela(lienzos, receta, tinta, dpr, zona = { x: 0, y: 0, w: lienzos.lavado.width, h: lienzos.lavado.height }) {
  const p = { ...lienzos, receta, tinta, dpr, zona };
  lavar(p);
  if (receta.bordeAlfa) juntarBorde(p);
  asentar(p);
}
// Suma un lienzo encima como veladura: multiplica, como otra capa de acuarela transparente
function veladura(ctx, lienzo, zona) {
  ctx.globalCompositeOperation = 'multiply';
  if (zona) { const { x, y, w, h } = zona; ctx.drawImage(lienzo, x, y, w, h, x, y, w, h); }
  else ctx.drawImage(lienzo, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
}

// Pincel que pinta contornos como acuarela. Los contornos de una llamada se pintan juntos,
// de una pasada (no se oscurecen donde se tocan).
function pincel(PW, PH, dpr) {
  const lienzos = lienzosDeAcuarela(PW, PH), cm = lienzos.mascara.getContext('2d');
  cm.setTransform(dpr, 0, 0, dpr, 0, 0);
  return (contornos, tinta, destino) => {
    cm.clearRect(0, 0, PW, PH);
    cm.fillStyle = '#000';
    contornos.forEach((c) => { trazar(cm, c); cm.fill(); });
    revelarAcuarela(lienzos, ACUARELA_DE_CONTORNOS, tinta, dpr);
    veladura(destino, lienzos.lavado);
  };
}

/* ---------- Pastillas: los colores de las tierras ----------
   Viven en la cajita del taller y también ubican los puntos del mapa. */
const pastillas = [...document.querySelectorAll('.caja .pastilla')];
const colorDe = (p) => p.style.getPropertyValue('--c').trim();
const nombreDe = (p) => p.querySelector('.pastilla__nombre').textContent;
const zonaDe = (p) => p.dataset.zona.split(' ').map(Number);
const provinciaTexto = (p) => p.dataset.provincia + (p.hasAttribute('data-confirmada') ? '' : ' · ubicación de prueba');

// Marca con un círculo la zona de la foto de donde salió el color
function marcarZona(img, marca, [x0, y0, x1, y1]) {
  const aplicar = () => {
    const W = img.naturalWidth, H = img.naturalHeight;
    if (!W) return;
    const d = Math.max((x1 - x0) * W, (y1 - y0) * H);
    const cx = ((x0 + x1) / 2) * W, cy = ((y0 + y1) / 2) * H;
    Object.assign(marca.style, { left: `${((cx - d / 2) / W) * 100}%`, top: `${((cy - d / 2) / H) * 100}%`, width: `${(d / W) * 100}%`, height: `${(d / H) * 100}%` });
  };
  img.onload = aplicar;
  if (img.complete && img.naturalWidth) aplicar();
}

/* ---------- Testigo de suelo: estrato actual ---------- */
{
  const testigo = document.querySelector('.testigo');
  const links = [...testigo.querySelectorAll('a')];
  const byId = new Map(links.map((a) => [a.getAttribute('href').slice(1), a]));
  const secciones = [...byId.keys()].map((id) => document.getElementById(id)).filter(Boolean)
    .concat([...document.querySelectorAll('[data-estrato]')]);
  const linkDe = (el) => byId.get(el.dataset.estrato || el.id);
  const enVista = new Set();
  const observer = new IntersectionObserver((entries) => {
    for (const e of entries) e.isIntersecting ? enVista.add(e.target) : enVista.delete(e.target);
    links.forEach((a) => a.removeAttribute('aria-current'));
    const actual = [...enVista].pop(); // al volver a la portada ningún estrato queda marcado
    if (actual) linkDe(actual)?.setAttribute('aria-current', 'true');
    // La pestaña actual toma el color y la textura de la sección en pantalla (el taller no es como Creación)
    const estilo = actual && getComputedStyle(actual);
    for (const [prop, de] of [['--suelo-actual', '--suelo'], ['--tex-actual', '--tex']]) {
      if (estilo) testigo.style.setProperty(prop, estilo.getPropertyValue(de).trim());
      else testigo.style.removeProperty(prop);
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  secciones.forEach((s) => observer.observe(s));
}

/* ---------- Ancestralidad: la memoria recupera el color al mirarla ---------- */
{
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) entry.target.classList.toggle('revelada', entry.isIntersecting);
  }, { rootMargin: '-35% 0px -35% 0px' });
  document.querySelectorAll('.memoria').forEach((el) => observer.observe(el));
}

/* ---------- Esencia: el frasco decanta al bajar ---------- */
// Capas del sedimento: cuántas partículas, de qué radio, en qué franja se asientan, de qué colores y cuándo caen
const CAPAS_DEL_FRASCO = [
  { n: 42, r: [1.6, 2.9], y: [262, 300], colores: ['#8A6148', '#B99972', '#6F4E3A'], demora: 0, duracion: .5 },
  { n: 55, r: [.9, 1.5], y: [221, 256], colores: ['#C27958', '#A85E40'], demora: .25, duracion: .6 },
  { n: 16, r: [1.2, 2], y: [81, 90], colores: ['#472517'], demora: .15, duracion: .6 },
];
// Partículas del frasco: arrancan revueltas en el agua y caen a la franja de su capa
function crearParticulas(grupo, azar) {
  const entre = (a, b) => a + (b - a) * azar();
  const particulas = [];
  for (const t of CAPAS_DEL_FRASCO) {
    for (let i = 0; i < t.n; i++) {
      const el = document.createElementNS(SVG_NS, 'circle');
      const x0 = entre(42, 178);
      el.setAttribute('r', entre(...t.r).toFixed(2));
      el.setAttribute('fill', t.colores[Math.floor(azar() * t.colores.length)]);
      grupo.appendChild(el);
      particulas.push({ el, x0, y0: entre(95, 295), x1: clamp(x0 + entre(-14, 14), 42, 178), y1: entre(...t.y), demora: t.demora + entre(0, .15), duracion: t.duracion });
    }
  }
  return particulas;
}
{
  const frasco = document.querySelector('.frasco');
  const grupo = frasco?.querySelector('.particulas');
  if (frasco && grupo) {
    const particulas = crearParticulas(grupo, semilla(42));
    const capa = (sel) => frasco.querySelector(sel);
    const arena = capa('.capa--arena'), pigmento = capa('.capa--pigmento'), organica = capa('.capa--organica');
    const turbio = capa('.turbio');

    const dibujar = (p) => {
      for (const q of particulas) {
        const t = clamp((p - q.demora) / q.duracion);
        const e = 1 - (1 - t) ** 3;
        q.el.setAttribute('cx', (q.x0 + (q.x1 - q.x0) * e).toFixed(1));
        q.el.setAttribute('cy', (q.y0 + (q.y1 - q.y0) * e).toFixed(1));
      }
      arena.style.opacity = clamp((p - .45) / .4);
      pigmento.style.opacity = clamp((p - .6) / .35);
      organica.style.opacity = clamp((p - .7) / .3) * .85;
      turbio.style.opacity = .88 * (1 - clamp(p / .85));
    };

    // Avance del tramo en que la escena queda fija: 0 al fijarse, 1 al soltarse
    const escena = frasco.parentElement, pista = escena.parentElement;
    const avance = () => {
      const recorrido = pista.offsetHeight - escena.offsetHeight;
      return recorrido > 0 ? clamp((escena.getBoundingClientRect().top - pista.getBoundingClientRect().top) / recorrido) : 1;
    };
    if (reducido) dibujar(1);
    else alScrollear(() => dibujar(avance()));
  }
}

/* ---------- Gesso: pinceladas de pintura blanca detrás del mapa ---------- */
const GESSO = '#F9F6EF', GESSO_RGB = '249, 246, 239'; // el mismo blanco: opaco para el cuerpo, con alfa para las cerdas

// Una pasada de pincel de lado a lado: sus extremos y la altura de cada fibra (t va de un borde al otro)
function pasadaDeGesso(k, pasadas, W, H, ancho, azar) {
  const yc = ((k + .5) * H) / pasadas + (azar() - .5) * ancho * .12;
  const corrimiento = (k % 2 ? 1 : -1) * W * .01;
  const x0 = W * (.005 + azar() * .03) + corrimiento, x1 = W * (.965 + azar() * .03) + corrimiento;
  const fase = azar() * 6.28, amp = ancho * .07, inclinacion = (azar() - .5) * ancho * .15;
  const yEn = (x, t) => yc + (t - .5) * ancho + Math.sin((x / W) * 3.2 + fase) * amp + ((x - x0) / (x1 - x0) - .5) * inclinacion;
  return { x0, x1, yEn };
}

// Cuerpo de la pincelada: pintura cargada, opaca, con los extremos deshilachados
function cuerpoDeGesso(g, { x0, x1, yEn }, W, azar) {
  const xa = x0 + W * .03, xb = x1 - W * .03;
  g.fillStyle = GESSO;
  g.beginPath();
  for (let x = xa; x <= xb; x += 8) g.lineTo(x, yEn(x, .08));
  for (let t = .08; t <= .92; t += .04) { const x = xb - azar() * W * .04; g.lineTo(x, yEn(x, t)); }
  for (let x = xb; x >= xa; x -= 8) g.lineTo(x, yEn(x, .92));
  for (let t = .92; t >= .08; t -= .04) { const x = xa + azar() * W * .04; g.lineTo(x, yEn(x, t)); }
  g.closePath();
  g.fill();
}

// Cerdas: bordes secos y alguna veta de tono en el interior
function cerdasDeGesso(g, { x0, x1, yEn }, W, ancho, azar) {
  const cerdas = Math.round(ancho / 2.4);
  for (let j = 0; j < cerdas; j++) {
    const t = j / (cerdas - 1), borde = Math.abs(t - .5) * 2;
    const interior = borde < .6;
    if (interior && azar() > .22) continue;
    const alfa = interior ? .18 + azar() * .3 : (.45 + .55 * (1 - borde ** 3)) * (.6 + azar() * .4);
    const tono = interior ? (azar() > .5 ? '255, 253, 249' : '232, 226, 214') : GESSO_RGB;
    const xs = x0 + azar() * W * .07 * (.2 + borde), xe = x1 - azar() * W * .09 * (.2 + borde);
    g.strokeStyle = `rgba(${tono}, ${alfa.toFixed(3)})`;
    g.lineWidth = 1.2 + azar() * 2.2;
    g.setLineDash(borde > .82 ? [30 + azar() * 120, 2 + azar() * 10] : []);
    g.beginPath();
    for (let x = xs; x <= xe; x += 6) {
      const y = yEn(x, t) + (azar() - .5) * .8;
      if (x === xs) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
}

// El gesso cubre el lienzo con pasadas de pincel (siempre las mismas: la semilla es fija)
function pintarGesso(lienzo) {
  const r = lienzo.getBoundingClientRect();
  if (!r.width) return;
  const dpr = densidad(DENSIDAD_MAX);
  lienzo.width = Math.round(r.width * dpr);
  lienzo.height = Math.round(r.height * dpr);
  const g = lienzo.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.lineCap = 'round';
  const W = r.width, H = r.height, azar = semilla(7);
  const pasadas = Math.max(4, Math.round(H / (W * .42)));
  const ancho = (H / pasadas) * 1.45;
  // Base pareja en el centro: entre pasada y pasada no quedan huecos (los bordes los definen las pinceladas)
  g.fillStyle = GESSO;
  g.fillRect(W * .12, H * .06, W * .76, H * .88);
  for (let k = 0; k < pasadas; k++) {
    const pasada = pasadaDeGesso(k, pasadas, W, H, ancho, azar);
    cuerpoDeGesso(g, pasada, W, azar);
    cerdasDeGesso(g, pasada, W, ancho, azar);
  }
  g.setLineDash([]);
}

/* ---------- Creación: de dónde vienen estas tierras ----------
   Cada pastilla dice de qué provincia es su tierra (data-provincia) o su punto exacto (data-lat, data-lon).
   Sin data-confirmada, la muestra avisa que la ubicación es de prueba. */
{
  const mapa = document.querySelector('.mapa');
  const visor = document.querySelector('.visor-tierra');
  const muestra = document.querySelector('.muestra-tierra');
  if (mapa && visor && muestra && pastillas.length) {
    const svg = mapa.querySelector('.mapa__svg');
    const vb = svg.viewBox.baseVal;
    const capaPines = mapa.querySelector('.mapa__pines');
    const lavados = svg.querySelector('.mapa__lavados');
    const rotulo = document.querySelector('.mapa__provincia');
    const provincias = new Map([...svg.querySelectorAll('.mapa__relleno [data-provincia]')].map((el) => [el.dataset.provincia, el]));
    const nombres = new Map([...svg.querySelectorAll('.mapa__nombres [data-provincia]')].map((el) => [el.dataset.provincia, el]));

    // Acepta el nombre con o sin tildes ni mayúsculas: "rio negro" → "Río Negro"
    const clave = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const oficiales = new Map([...provincias.keys()].map((n) => [clave(n), n]));
    oficiales.set('caba', 'Ciudad de Buenos Aires').set('capital federal', 'Ciudad de Buenos Aires');
    // Misma proyección con la que se dibujó el mapa (data-* del svg)
    const { lon0, lat0, kx, ky } = Object.fromEntries(Object.entries(svg.dataset).map(([k, v]) => [k, Number(v)]));
    const proyectar = (lat, lon) => [(lon - lon0) * kx, (lat0 - lat) * ky];

    const mostrar = (nombre) => { rotulo.textContent = nombre || 'Argentina'; };

    // Encuadra en el círculo la zona de la foto de donde salió el color
    const encuadrar = (img, [x0, y0, x1, y1]) => {
      const aspecto = img.naturalHeight / img.naturalWidth;
      const lado = Math.max(x1 - x0, (y1 - y0) * aspecto);
      const w = 100 / lado, h = w * aspecto;
      Object.assign(img.style, { width: `${w}%`, height: `${h}%`, left: `${50 - ((x0 + x1) / 2) * w}%`, top: `${50 - ((y0 + y1) / 2) * h}%` });
    };

    const pines = [];
    const pinDe = new Map();
    const avisoPrueba = document.querySelector('.mapa__aviso');

    // Varios puntos en una provincia se reparten alrededor del centro sin taparse
    const ubicar = () => {
      const escala = svg.getBoundingClientRect().width / vb.width;
      if (!escala) return;
      for (const { pin, base, i, n } of pines) {
        let [x, y] = base;
        if (n > 1) {
          const u = pin.offsetWidth / escala;
          const r = n === 2 ? u * .56 : (u * .6) / Math.sin(Math.PI / n);
          const a = (i / n) * Math.PI * 2 + (n === 2 ? 0 : -Math.PI / 2);
          x += Math.cos(a) * r;
          y += Math.sin(a) * r;
        }
        pin.style.left = `${(x / vb.width) * 100}%`;
        pin.style.top = `${(y / vb.height) * 100}%`;
      }
    };

    // Una tierra con punto exacto (data-lat, data-lon) no se reparte con las demás de su provincia
    const tienePunto = (p) => p.dataset.lat && p.dataset.lon;
    // Provincias escritas a mano ("rio negro", "CABA") pasan a su nombre en el mapa
    const normalizarProvincias = () => {
      for (const p of pastillas) {
        const n = oficiales.get(clave(p.dataset.provincia));
        if (n) p.dataset.provincia = n;
      }
    };
    const agruparPorProvincia = () => {
      const grupos = new Map();
      for (const p of pastillas) {
        if (tienePunto(p)) continue;
        grupos.set(p.dataset.provincia, [...(grupos.get(p.dataset.provincia) || []), p]);
      }
      return grupos;
    };
    // Dónde va el punto de una tierra, en coordenadas del mapa (null si su provincia no está)
    const baseDe = (p, prov) => {
      if (tienePunto(p)) return proyectar(Number(p.dataset.lat), Number(p.dataset.lon));
      if (prov) return [Number(prov.dataset.cx), Number(prov.dataset.cy)];
      console.warn(`No encuentro la provincia "${p.dataset.provincia}" para el color ${nombreDe(p)}`);
      return null;
    };
    // La provincia se pinta con acuarela del pigmento. Cada mano (k) se corre un poco y cambia de filtro: los colores se mezclan
    const lavarProvincia = (prov, p, k) => {
      const capa = document.createElementNS(SVG_NS, 'use');
      capa.setAttribute('href', prov.getAttribute('href'));
      capa.setAttribute('filter', `url(#acuarela-${(k % 3) + 1})`);
      capa.setAttribute('transform', `translate(${k * 1.6} ${k * -1.2})`);
      capa.style.fill = colorDe(p);
      lavados.append(capa);
      nombres.get(p.dataset.provincia)?.classList.add('con-pin');
    };
    // El punto de una tierra: un botón con su foto encuadrada en la zona del color
    const crearPin = (p) => {
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'pin';
      pin.dataset.tierra = p.dataset.tierra || '';
      pin.style.setProperty('--c', colorDe(p));
      pin.setAttribute('aria-label', `${nombreDe(p)}, ${p.dataset.provincia}. Ver la foto`);
      const img = document.createElement('img');
      img.alt = '';
      img.addEventListener('load', () => encuadrar(img, zonaDe(p)));
      img.src = p.dataset.foto;
      pin.append(img);
      pin.addEventListener('click', () => abrir(p));
      pin.addEventListener('pointerenter', () => mostrar(p.dataset.provincia));
      pin.addEventListener('pointerleave', () => mostrar());
      return pin;
    };
    const vaciarPuntos = () => {
      capaPines.replaceChildren();
      lavados.replaceChildren();
      nombres.forEach((el) => el.classList.remove('con-pin'));
      pines.length = 0;
      pinDe.clear();
    };
    // Puntos del mapa y acuarela de cada provincia, a partir de las pastillas (se rehace si se editan las tierras)
    const dibujarPuntos = () => {
      vaciarPuntos();
      normalizarProvincias();
      const grupos = agruparPorProvincia();
      const manos = new Map(); // cuántas capas de acuarela lleva cada provincia
      for (const p of pastillas) {
        const prov = provincias.get(p.dataset.provincia);
        const base = baseDe(p, prov);
        if (!base) continue;
        if (prov) {
          const k = manos.get(prov) || 0;
          manos.set(prov, k + 1);
          lavarProvincia(prov, p, k);
        }
        const pin = crearPin(p);
        capaPines.append(pin);
        pinDe.set(p, pin);
        const grupo = grupos.get(p.dataset.provincia) || [p];
        pines.push({ pin, base, i: grupo.indexOf(p), n: grupo.length });
      }
      ubicar();
      // Cuando todas las tierras tienen su provincia confirmada, se va el aviso de prueba
      if (avisoPrueba) avisoPrueba.hidden = pastillas.every((p) => p.hasAttribute('data-confirmada'));
    };
    dibujarPuntos();
    new ResizeObserver(ubicar).observe(svg);

    // Nombre de la provincia bajo el cursor (o tocada, en pantallas táctiles)
    const provinciaEn = (e) => e.target.closest?.('[data-provincia]')?.dataset.provincia;
    svg.addEventListener('pointerover', (e) => { const n = provinciaEn(e); if (n) mostrar(n); });
    svg.addEventListener('click', (e) => { const n = provinciaEn(e); if (n) mostrar(n); });
    svg.addEventListener('pointerleave', () => mostrar());

    // Pinceladas de pintura blanca detrás del mapa
    const gesso = mapa.querySelector('.mapa__gesso');
    new ResizeObserver(() => pintarGesso(gesso)).observe(mapa);

    // La tierra elegida se ve en una cartilla de pigmento: al costado del mapa en escritorio, en un visor en el celular
    const escritorio = matchMedia('(min-width: 901px)');
    const llenarCartilla = (cartilla, p) => {
      cartilla.style.setProperty('--c', colorDe(p));
      cartilla.querySelector('.muestra-tierra__nombre').textContent = nombreDe(p);
      cartilla.querySelector('.muestra-tierra__hex').textContent = colorDe(p).toUpperCase();
      cartilla.querySelector('.muestra-tierra__provincia').textContent = provinciaTexto(p);
      const img = cartilla.querySelector('.muestra-tierra__foto img');
      img.alt = `Foto de la que salió el color ${nombreDe(p).toLowerCase()}`;
      if (img.getAttribute('src') !== p.dataset.foto) img.src = p.dataset.foto;
      marcarZona(img, cartilla.querySelector('.muestra-tierra__zona'), zonaDe(p));
    };
    let elegida = null;
    const mostrarMuestra = (p) => {
      elegida = p;
      pinDe.forEach((pin, q) => pin.classList.toggle('activo', q === p));
      provincias.forEach((el, n) => el.classList.toggle('elegida', n === p.dataset.provincia));
      const foto = muestra.querySelector('.muestra-tierra__foto'), img = foto.querySelector('img');
      const src = img.getAttribute('src');
      if (reducido || !src || src === p.dataset.foto) { llenarCartilla(muestra, p); return; }
      // La foto se cambia con un fundido corto
      foto.classList.add('cambiando');
      setTimeout(() => {
        llenarCartilla(muestra, p);
        const listo = () => foto.classList.remove('cambiando');
        if (img.complete) listo(); else img.addEventListener('load', listo, { once: true });
      }, 280);
    };
    muestra.hidden = false;
    bordeDePapel(muestra.querySelector('.muestra-tierra__papel'), 33);
    const iniciar = () => { if (escritorio.matches && !elegida) mostrarMuestra(pastillas[0]); };
    iniciar();
    escritorio.addEventListener('change', iniciar);

    const cartillaVisor = muestra.cloneNode(true);
    cartillaVisor.querySelector('.muestra-tierra__papel').removeAttribute('aria-live');
    visor.prepend(cartillaVisor);
    const abrirVisor = (p) => {
      llenarCartilla(cartillaVisor, p);
      visor.setAttribute('aria-label', nombreDe(p));
      visor.showModal();
    };
    cerrable(visor, '.visor-tierra__cerrar');

    const abrir = (p) => (escritorio.matches ? mostrarMuestra(p) : abrirVisor(p));

    // Si se editó una tierra (modo edición o cambios guardados), se rehacen los puntos y la muestra
    document.addEventListener('tierras-cambiaron', () => {
      dibujarPuntos();
      if (elegida && escritorio.matches) mostrarMuestra(elegida);
    });
  }
}

/* ---------- Taller: pintar con las tierras ----------
   Cada pincelada se arma entera en una máscara y se revela como acuarela, con la receta del pincel elegido.
   Las pinceladas se superponen como veladuras (multiplicar). */
{
  const lienzo = document.querySelector('.papel__lienzo');
  if (lienzo && pastillas.length) {
    bordeDePapel(lienzo.parentElement, 21);
    const ctx = lienzo.getContext('2d');
    const fija = lienzoNuevo(), trabajo = lienzosDeAcuarela(), { mascara, lavado, borde } = trabajo;
    const cFija = fija.getContext('2d'), cMasc = mascara.getContext('2d');
    const nombreColor = document.querySelector('.papel__color span');
    const botonesPincel = [...document.querySelectorAll('[data-pincel]')];

    // Texturas del papel, de escala grande, media y fina (se generan una vez)
    const texturas = { grumos: ruido(16, 24, 0, 3), textura: ruido(64, 6, .45, 5), grano: ruido(160, 1, 0, 9) };
    // forma: cómo toca el papel · irregular: cuánto varía el ancho · satelites: gotas que se abren al costado
    // El resto es la receta de acuarela del pincel (como ACUARELA_DE_CONTORNOS)
    const PINCELES = {
      aguada: { forma: 'redonda', irregular: .08, satelites: 0, alfa: .38, bordeAlfa: .42, bordeBlur: 2.5, suave: .8, asiento: [[texturas.grumos, .18], [texturas.textura, .22]] },
      humedo: { forma: 'mancha', irregular: .3, satelites: .15, alfa: .36, bordeAlfa: .32, bordeBlur: 9, suave: 3, asiento: [[texturas.grumos, .34], [texturas.textura, .12]] },
      seco: { forma: 'cerdas', irregular: 0, satelites: 0, alfa: .66, bordeAlfa: 0, bordeBlur: 0, suave: 0, asiento: [[texturas.textura, .15], [texturas.grano, .62]] },
    };
    let color = colorDe(pastillas[0]), pincel = PINCELES.aguada, factorGrosor = 1;
    let dpr = 1, ancho = 0, ultimo = null, pintando = false, caja = null, pendiente = false, cerdas = [], recorrido = 0, estela = null;
    // Las muestras de pinceles y grosores se repintan al cambiar el color, el pincel o el tamaño (una vez por cuadro)
    let muestrasPendientes = false, muestrasDiferidas = false;
    const pedirMuestras = () => {
      if (muestrasPendientes) return;
      muestrasPendientes = true;
      requestAnimationFrame(() => { muestrasPendientes = false; pintarMuestras(); });
    };

    const elegirColor = (p) => {
      color = colorDe(p);
      marcarElegido(pastillas, (q) => q === p);
      nombreColor.textContent = nombreDe(p);
      pedirMuestras();
    };
    pastillas.forEach((p) => p.addEventListener('click', () => elegirColor(p)));
    elegirColor(pastillas[0]);

    const elegirPincel = (b) => {
      pincel = PINCELES[b.dataset.pincel] || PINCELES.aguada;
      marcarElegido(botonesPincel, (q) => q === b);
      pedirMuestras();
    };
    botonesPincel.forEach((b) => b.addEventListener('click', () => elegirPincel(b)));
    if (botonesPincel.length) elegirPincel(botonesPincel.find((b) => b.getAttribute('aria-pressed') === 'true') || botonesPincel[0]);

    const vaciar = (c) => {
      const k = c.getContext('2d');
      k.save(); k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, c.width, c.height); k.restore();
    };

    // Al cambiar de tamaño, lo pintado se conserva
    const medir = () => {
      const r = lienzo.getBoundingClientRect();
      if (!r.width) return;
      const anterior = copiaDe(fija);
      dpr = densidad(DENSIDAD_LIVIANA);
      ancho = r.width;
      const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
      for (const c of [lienzo, fija, mascara, lavado, borde]) { c.width = W; c.height = H; }
      cFija.drawImage(anterior, 0, 0, W, H);
      ctx.drawImage(fija, 0, 0);
      cMasc.setTransform(dpr, 0, 0, dpr, 0, 0);
      pedirMuestras();
    };
    new ResizeObserver(medir).observe(lienzo);

    const grosor = () => Math.max(4, ancho * .026 * factorGrosor);
    const ampliar = (x, y, r) => {
      if (!caja) caja = { x0: x - r, y0: y - r, x1: x + r, y1: y + r };
      else {
        caja.x0 = Math.min(caja.x0, x - r); caja.y0 = Math.min(caja.y0, y - r);
        caja.x1 = Math.max(caja.x1, x + r); caja.y1 = Math.max(caja.y1, y + r);
      }
    };

    // Pincel seco: cada cerda deja su raya en la dirección del trazo. Si el pincel no se movió, no hay toque.
    const estamparCerdas = (x, y, r, dx, dy) => {
      const d = Math.hypot(dx, dy);
      if (d < .01) return false;
      const nx = -dy / d, ny = dx / d;
      cMasc.lineCap = 'round';
      for (const c of cerdas) {
        if (Math.random() < .06) continue; // la cerda se queda sin agua y saltea
        cMasc.globalAlpha = c.a;
        cMasc.lineWidth = c.w;
        cMasc.beginPath();
        cMasc.moveTo(x - dx + nx * c.o * r, y - dy + ny * c.o * r);
        cMasc.lineTo(x + nx * c.o * r, y + ny * c.o * r);
        cMasc.stroke();
      }
      cMasc.globalAlpha = 1;
      return true;
    };
    const circulo = (cx, cy, rr) => { cMasc.beginPath(); cMasc.arc(cx, cy, rr, 0, Math.PI * 2); cMasc.fill(); };
    // Pinceles de agua: un círculo apenas irregular y, a veces, gotas que se abren al costado
    const estamparGota = (x, y, r) => {
      const irr = pincel.irregular;
      circulo(x + (Math.random() - .5) * r * .06, y + (Math.random() - .5) * r * .06, r * (1 - irr / 2 + Math.random() * irr));
      if (Math.random() < pincel.satelites) { // el agua se abre hacia los costados
        const a = Math.random() * Math.PI * 2, dist = r * (.55 + Math.random() * .35); // cerca del trazo: se funde en el borde
        circulo(x + Math.cos(a) * dist, y + Math.sin(a) * dist, r * (.25 + Math.random() * .2));
      }
      if (pincel.forma === 'mancha' && Math.random() < .05) { // flor de agua
        const a = Math.random() * Math.PI * 2;
        circulo(x + Math.cos(a) * r * .9, y + Math.sin(a) * r * .9, r * (.35 + Math.random() * .45));
      }
    };
    // Suma a la máscara de la pincelada un toque del pincel (coordenadas en px de pantalla)
    const estampar = (x, y, r, dx, dy) => {
      cMasc.fillStyle = '#000';
      cMasc.strokeStyle = '#000';
      if (pincel.forma === 'cerdas') { if (!estamparCerdas(x, y, r, dx, dy)) return; }
      else estamparGota(x, y, r);
      ampliar(x, y, r * 2);
    };

    // Al levantar el pincel seco, cada cerda se despega en otro momento y se queda sin pintura:
    // la punta queda deshilachada en vez de cortada.
    const levantarCerdas = ({ x, y, ux, uy, r }) => {
      const nx = -uy, ny = ux, TRAMOS = 6;
      const junta = (t) => 1 - t * .35; // al despegarse, las cerdas se juntan
      cMasc.lineCap = 'butt';
      for (const c of cerdas) {
        const largo = r * (.3 + Math.random() * 1.7) * (1 - Math.abs(c.o) * .5); // las del centro llegan más lejos
        for (let i = 0; i < TRAMOS; i++) {
          const t0 = i / TRAMOS, t1 = (i + 1) / TRAMOS;
          cMasc.globalAlpha = c.a * (1 - t1);
          cMasc.lineWidth = c.w * (1 - t0 * .5);
          cMasc.beginPath();
          cMasc.moveTo(x + ux * largo * t0 + nx * c.o * r * junta(t0), y + uy * largo * t0 + ny * c.o * r * junta(t0));
          cMasc.lineTo(x + ux * largo * t1 + nx * c.o * r * junta(t1), y + uy * largo * t1 + ny * c.o * r * junta(t1));
          cMasc.stroke();
        }
      }
      cMasc.globalAlpha = 1;
      ampliar(x + ux * r * 2, y + uy * r * 2, r * 2);
    };

    // Zona del lienzo (en píxeles del lienzo) que toca la pincelada en curso, más lo que corre el agua
    const zonaDeLaPincelada = () => {
      const m = Math.ceil((pincel.bordeBlur + pincel.suave + 6) * dpr);
      const x = Math.max(0, Math.floor(caja.x0 * dpr) - m), y = Math.max(0, Math.floor(caja.y0 * dpr) - m);
      const w = Math.min(lienzo.width, Math.ceil(caja.x1 * dpr) + m) - x;
      const h = Math.min(lienzo.height, Math.ceil(caja.y1 * dpr) + m) - y;
      return { x, y, w, h };
    };
    // La pincelada en curso, revelada como acuarela en el lienzo del lavado
    const revelar = (zona) => revelarAcuarela(trabajo, pincel, tintaDe(color), dpr, zona);
    // En pantalla: lo ya pintado y encima la pincelada en curso, como veladura
    const mostrar = (zona) => {
      const { x, y, w, h } = zona;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(x, y, w, h);
      ctx.drawImage(fija, x, y, w, h, x, y, w, h);
      veladura(ctx, lavado, zona);
    };
    const render = () => {
      pendiente = false;
      if (!caja) return;
      const zona = zonaDeLaPincelada();
      if (zona.w <= 0 || zona.h <= 0) return;
      revelar(zona);
      mostrar(zona);
    };
    const pedir = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(render); } };

    // Al soltar, la pincelada se seca sobre el papel
    const fijar = () => {
      if (!caja) return;
      render();
      guardarEstado();
      veladura(cFija, lavado);
      caja = null;
    };

    const punto = (e) => {
      const r = lienzo.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    // Deja en blanco los lienzos de trabajo de la pincelada (no toca lo ya pintado)
    const vaciarTrabajo = () => { [mascara, lavado, borde].forEach(vaciar); caja = null; };
    // Una pincelada en tres pasos. base: radio del pincel en px de pantalla (el papel usa el grosor elegido)
    const empezarPincelada = (p, base = grosor()) => {
      vaciarTrabajo();
      recorrido = 0;
      estela = null;
      const n = 44;
      cerdas = Array.from({ length: n }, (_, i) => ({ o: -1 + (2 * (i + Math.random() * .8)) / n, w: 1.2 + Math.random() * 2.4, a: .45 + Math.random() * .55 }));
      ultimo = p;
      estampar(p.x, p.y, base * .35, 0, 0);
    };
    const avanzarPincelada = (q, base = grosor()) => {
      const dx = q.x - ultimo.x, dy = q.y - ultimo.y, d = Math.hypot(dx, dy);
      if (d < .5) return;
      recorrido += d;
      const entrada = clamp((recorrido + base * .6) / (base * 4), .35, 1); // la pincelada arranca finita y se abre
      const r = (pincel.forma === 'cerdas' ? base * .95 : clamp(base * 1.15 - d * .2, base * .6, base * 1.15)) * entrada;
      const paso = pincel.forma === 'cerdas' ? 2 : Math.max(1, r / 6);
      const n = Math.max(1, Math.ceil(d / paso));
      for (let i = 1; i <= n; i++) estampar(ultimo.x + (dx * i) / n, ultimo.y + (dy * i) / n, r, dx / n, dy / n);
      ultimo = q;
      estela = { x: q.x, y: q.y, ux: dx / d, uy: dy / d, r };
    };
    const terminarPincelada = () => {
      if (pincel.forma === 'cerdas' && estela) levantarCerdas(estela);
      ultimo = null;
    };

    lienzo.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      lienzo.setPointerCapture(e.pointerId);
      pintando = true;
      empezarPincelada(punto(e));
      pedir();
    });
    lienzo.addEventListener('pointermove', (e) => {
      if (!pintando) return;
      avanzarPincelada(punto(e));
      pedir();
    });
    const soltar = () => {
      if (!pintando) return;
      pintando = false;
      terminarPincelada();
      fijar();
      if (muestrasDiferidas) { muestrasDiferidas = false; pedirMuestras(); }
    };
    alSoltar(lienzo, soltar);

    // Deshacer: se guarda cómo estaba el papel antes de cada pincelada (y antes de limpiar)
    const historial = [];
    const botonDeshacer = document.querySelector('.papel__deshacer');
    // aria-disabled y no disabled: así el botón no pierde el foco al vaciarse el historial
    const actualizarDeshacer = () => botonDeshacer?.setAttribute('aria-disabled', String(historial.length === 0));
    function guardarEstado() {
      historial.push(copiaDe(fija));
      if (historial.length > 25) historial.shift();
      actualizarDeshacer();
    }
    const deshacer = () => {
      const copia = historial.pop();
      if (!copia) return;
      vaciar(fija);
      cFija.drawImage(copia, 0, 0, fija.width, fija.height);
      vaciar(lienzo);
      ctx.drawImage(fija, 0, 0);
      actualizarDeshacer();
    };
    botonDeshacer?.addEventListener('click', deshacer);
    // Cmd/Ctrl + Z mientras se está usando el papel
    let enElPapel = false;
    document.addEventListener('pointerdown', (e) => { enElPapel = !!e.target.closest('.taller'); });
    document.addEventListener('keydown', (e) => {
      if (enElPapel && (e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); deshacer(); }
    });
    document.querySelector('.papel__limpiar')?.addEventListener('click', () => {
      if (!hayPintura()) return;
      guardarEstado();
      vaciarTrabajo();
      [fija, lienzo].forEach(vaciar);
    });
    actualizarDeshacer();

    // Descargar o compartir la pintura: el papel, lo pintado y una firma
    const avisoPapel = document.querySelector('.papel__aviso');
    const avisar = (m) => { if (avisoPapel) avisoPapel.textContent = m; };
    const hayPintura = () => {
      const d = cFija.getImageData(0, 0, fija.width, fija.height).data;
      for (let i = 3; i < d.length; i += 16) if (d[i] > 8) return true;
      return false;
    };
    const componer = () => new Promise((ok) => {
      const W = fija.width, H = fija.height, c = lienzoNuevo();
      c.width = W; c.height = H;
      const x = c.getContext('2d');
      x.fillStyle = '#FBF8F1'; x.fillRect(0, 0, W, H);
      x.globalAlpha = .1; x.fillStyle = x.createPattern(texturas.textura, 'repeat'); x.fillRect(0, 0, W, H); x.globalAlpha = 1;
      veladura(x, fija);
      const fs = Math.max(12, Math.round(W * .018));
      x.font = `italic 300 ${fs}px Fahkwang, "Helvetica Neue", Arial, sans-serif`;
      x.fillStyle = 'rgba(39, 26, 19, .55)'; x.textAlign = 'right';
      x.fillText('Pintado en Quetzal – del color a la esencia', W - fs, H - fs);
      c.toBlob((blob) => ok(blob), 'image/png');
    });
    // Fecha local (con toISOString, a la noche saldría la de mañana)
    const nombreArchivo = () => `pintura-quetzal-${new Date().toLocaleDateString('sv-SE')}.png`;
    const DESCARGADA = '¡Listo! Tu pintura se descargó.';
    // En claude.ai la descarga pasa por la capacidad de descargas, que pide confirmación
    const guardarConClaude = async (descargas, blob) => {
      try {
        await descargas.save({ filename: nombreArchivo(), data: blob });
        avisar(DESCARGADA);
      } catch (e) {
        avisar(e?.code === 'declined' ? '' : e?.code === 'rate_limited' ? 'Ya hay una descarga esperando tu confirmación.' : 'No se pudo descargar desde esta vista.');
      }
    };
    // Fuera de claude.ai: descarga directa del navegador
    const descargaDirecta = (blob) => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = nombreArchivo();
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      avisar(DESCARGADA);
    };
    document.querySelector('.papel__descargar')?.addEventListener('click', async () => {
      if (!hayPintura()) { avisar('Pintá algo en el papel antes de descargarlo.'); return; }
      const blob = await componer();
      if (!blob) { avisar('No se pudo preparar la imagen. Probá de nuevo.'); return; }
      const descargas = await window.claude?.use?.('downloads');
      if (descargas) await guardarConClaude(descargas, blob);
      else descargaDirecta(blob);
    });
    // Compartir (celulares): la pintura va directo a WhatsApp, Instagram, etc.
    const bCompartir = document.querySelector('.papel__compartir');
    if (bCompartir && navigator.canShare) {
      try {
        if (navigator.canShare({ files: [new File([new Blob(['x'], { type: 'image/png' })], 'x.png', { type: 'image/png' })] })) bCompartir.hidden = false;
      } catch { /* sin compartir en este navegador */ }
      bCompartir.addEventListener('click', async () => {
        if (!hayPintura()) { avisar('Pintá algo en el papel antes de compartirlo.'); return; }
        const blob = await componer();
        try {
          await navigator.share({ files: [new File([blob], nombreArchivo(), { type: 'image/png' })], title: 'Mi pintura con tierras', text: 'La pinté con las acuarelas de tierra de Quetzal.' });
        } catch (e) {
          if (e?.name !== 'AbortError') avisar('No se pudo compartir desde esta vista. Probá con “Descargar”.');
        }
      });
    }

    // Grosor del pincel
    const botonesGrosor = [...document.querySelectorAll('[data-grosor]')];
    botonesGrosor.forEach((b) => b.addEventListener('click', () => {
      factorGrosor = Number(b.dataset.grosor) || 1;
      marcarElegido(botonesGrosor, (q) => q === b);
    }));

    // Muestras de pinceles y grosores: una pincelada de prueba con el motor del taller, en el color elegido.
    // Se pinta arriba a la izquierda de los lienzos de trabajo y se copia a la muestra.
    const GROSOR_MUESTRA = .14; // radio del pincel medio, en proporción al alto de la muestra
    const PASOS_MUESTRA = 24;
    const ARCO_MUESTRA = { x0: .1, largo: .8, y: .62, alto: .3 }; // la pincelada de prueba, en proporción a la muestra
    const SEMILLA_MUESTRAS = 70, BORDE_MUESTRAS = 4; // bordes rotos de las muestras, en % de su tamaño
    const botonesMuestra = [...document.querySelectorAll('.muestra-pincel')];
    botonesMuestra.forEach((b, i) => bordeRoto(b.querySelector('.muestra-pincel__trazo'), SEMILLA_MUESTRAS + i, BORDE_MUESTRAS));
    // Pincelada de prueba en arco para una muestra de w × h, revelada en el lavado
    const pinceladaDePrueba = (w, h, base) => {
      const { x0, largo, y, alto } = ARCO_MUESTRA;
      empezarPincelada({ x: w * x0, y: h * y }, base);
      for (let i = 1; i <= PASOS_MUESTRA; i++) {
        const t = i / PASOS_MUESTRA;
        avanzarPincelada({ x: w * (x0 + largo * t), y: h * (y - alto * Math.sin(t * Math.PI)) }, base);
      }
      terminarPincelada();
      revelar(zonaDeLaPincelada());
    };
    const pintarMuestra = (boton) => {
      const muestra = boton.querySelector('.muestra-pincel__trazo');
      const w = muestra.offsetWidth, h = muestra.offsetHeight; // sin la rotación ni la escala de la muestra
      if (!w || !h || w > ancho) return;
      const elegido = pincel;
      pincel = PINCELES[boton.dataset.pincel] || pincel; // las de grosor muestran el pincel elegido
      try {
        pinceladaDePrueba(w, h, h * GROSOR_MUESTRA * (Number(boton.dataset.grosor) || 1));
        muestra.width = Math.round(w * dpr); muestra.height = Math.round(h * dpr);
        muestra.getContext('2d').drawImage(lavado, 0, 0, muestra.width, muestra.height, 0, 0, muestra.width, muestra.height);
      } finally {
        vaciarTrabajo();
        pincel = elegido;
      }
    };
    const pintarMuestras = () => {
      if (pintando) { muestrasDiferidas = true; return; } // se repintan al soltar la pincelada
      if (ancho) botonesMuestra.forEach(pintarMuestra);
    };
  }
}

/* ---------- Arte: ampliar los cuadros ---------- */
{
  const visor = document.querySelector('.visor');
  if (visor?.showModal) {
    const img = visor.querySelector('img');
    const texto = visor.querySelector('.visor__texto');
    document.querySelectorAll('.cuadro').forEach((cuadro) => {
      cuadro.addEventListener('click', () => {
        const fuente = cuadro.querySelector('img');
        img.src = fuente.src; img.alt = fuente.alt;
        texto.textContent = fuente.alt;
        visor.showModal();
      });
    });
    cerrable(visor, '.visor__cerrar');
  }
}

/* ---------- Mostrar / ocultar textos ---------- */
const guardarPref = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const leerPref = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };

// 1. Seguir leyendo
const plegables = [...document.querySelectorAll('[data-plegable]')];
const plegar = (el, abrir) => {
  if (abrir === el.classList.contains('abierto')) return;
  const cont = el.querySelector('.plegable__contenido'), boton = el.querySelector('.plegable__boton');
  cont.style.maxHeight = `${cont.scrollHeight}px`;
  if (abrir) {
    const fin = () => { if (el.classList.contains('abierto')) cont.style.maxHeight = 'none'; };
    if (reducido) fin(); else cont.addEventListener('transitionend', fin, { once: true });
  } else {
    cont.getBoundingClientRect(); // fija la altura actual antes de plegar
    cont.style.maxHeight = '';
  }
  el.classList.toggle('abierto', abrir);
  boton.setAttribute('aria-expanded', String(abrir));
  boton.textContent = abrir ? 'Leer menos' : 'Seguir leyendo';
};
plegables.forEach((el) => el.querySelector('.plegable__boton').addEventListener('click', () => plegar(el, !el.classList.contains('abierto'))));
document.fonts?.ready.then(() => plegables.forEach((el) => {
  const cont = el.querySelector('.plegable__contenido');
  el.classList.toggle('corto', cont.scrollHeight <= cont.clientHeight + 8 && !el.classList.contains('abierto'));
}));

// 2. Desplegables: <details> nativos (no necesitan código)

// 3. Panel lateral
document.querySelectorAll('[data-abrir-cajon]').forEach((b) => {
  const cajon = document.getElementById(b.dataset.abrirCajon);
  if (!cajon?.showModal) return;
  b.addEventListener('click', () => cajon.showModal());
  cerrable(cajon, '.cajon__cerrar');
});

/* ---------- Panel de ajustes de prueba: texturas, borde de las pestañas y cantidad de texto ---------- */
{
  const raiz = document.documentElement;
  const panel = document.querySelector('.ajustes__panel'), abrir = document.querySelector('.ajustes__abrir');
  abrir?.addEventListener('click', () => {
    const mostrar = panel.hidden;
    panel.hidden = !mostrar;
    abrir.setAttribute('aria-expanded', String(mostrar));
  });
  // Opciones que lee el CSS en <html data-…>. El valor inicial lo pone el script del principio del <body>.
  const botonesOpcion = [...document.querySelectorAll('[data-opcion]')];
  const ponerOpcion = (clave, valor) => {
    raiz.dataset[clave] = valor;
    marcarElegido(botonesOpcion.filter((b) => b.dataset.opcion === clave), (b) => b.dataset.valor === valor);
    guardarPref(clave, valor);
  };
  botonesOpcion.forEach((b) => b.addEventListener('click', () => ponerOpcion(b.dataset.opcion, b.dataset.valor)));
  new Set(botonesOpcion.map((b) => b.dataset.opcion)).forEach((clave) => {
    ponerOpcion(clave, raiz.dataset[clave] ?? botonesOpcion.find((b) => b.dataset.opcion === clave).dataset.valor);
  });

  const botonesTxt = [...document.querySelectorAll('[data-textos]')];
  const ponerTextos = (modo) => {
    marcarElegido(botonesTxt, (b) => b.dataset.textos === modo);
    plegables.forEach((el) => plegar(el, modo === 'todo'));
    guardarPref('textos', modo);
  };
  botonesTxt.forEach((b) => b.addEventListener('click', () => ponerTextos(b.dataset.textos)));
  ponerTextos(leerPref('textos', 'resumen'));
}

/* ---------- Paneles de revoque: bordes rotos ---------- */
document.querySelectorAll('.revoque__placa').forEach((el, i) => bordeRoto(el, 50 + i));

/* ---------- Portada: cintas de acuarela con los pigmentos de las tierras ---------- */
// Cada cinta baja en diagonal desde arriba a la derecha y se afina en las puntas.
// Se abren en abanico: cada una arranca más abajo por el borde derecho y termina más a la derecha.
function cinta(k, W, H, azar) {
  const P = [
    [W * (1.04 + azar() * .05), H * (.03 + k * .055 + azar() * .02)],
    [W * (.84 - azar() * .1), H * (.02 + k * .03 + azar() * .08)],
    [W * (.7 + azar() * .1), H * (.3 + k * .03 + azar() * .1)],
    [W * (.3 + k * .075 + azar() * .04), H * (.38 + k * .02 + azar() * .05)],
  ];
  const punto = (t) => {
    const u = 1 - t;
    return [0, 1].map((e) => u ** 3 * P[0][e] + 3 * u * u * t * P[1][e] + 3 * u * t * t * P[2][e] + t ** 3 * P[3][e]);
  };
  const anchoMax = Math.min(W, H) * (.05 + azar() * .04), fase = azar() * 6.28, n = 110;
  const eje = Array.from({ length: n + 1 }, (_, i) => punto(i / n));
  return silueta(eje, (i) => anchoMax * Math.sin(Math.PI * i / n) ** .6 * (1 + .28 * Math.sin(i / n * 9 + fase)) + azar() * .6);
}
{
  const lienzo = document.querySelector('.cintas');
  if (lienzo) {
    const pintar = () => {
      const r = lienzo.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = densidad(DENSIDAD_MAX);
      lienzo.width = Math.round(r.width * dpr); lienzo.height = Math.round(r.height * dpr);
      const ctx = lienzo.getContext('2d'), pintarCinta = pincel(lienzo.width, lienzo.height, dpr), azar = semilla(8);
      Object.values(PIGMENTOS_VIVOS).forEach((color, k) => pintarCinta([cinta(k, r.width, r.height, azar)], tintaDe(color), ctx));
    };
    new ResizeObserver(pintar).observe(lienzo);
  }
}

/* ---------- Naturaleza: el sendero se pinta a medida que se baja ---------- */
// Los pigmentos cálidos van cambiando de arriba abajo, como las tierras del viaje.
// Más cargados que en las cintas: sobre el papel claro, el lavado solo se pierde.
const PIGMENTOS_SENDERO = ['rocaRoja', 'ocre', 'cerroRosado', 'tierraSeca'].map((n) => PIGMENTOS_VIVOS[n]);
const degradeDePigmentos = (a, ctx) => {
  const g = ctx.createLinearGradient(0, 0, 0, ctx.canvas.height);
  PIGMENTOS_SENDERO.forEach((c, i, todos) => g.addColorStop(i / (todos.length - 1), rgba(c, Math.min(1, a * 1.5))));
  return g;
};

// Eje, anchos y acuarela completa del sendero; después se muestra de a tramos
function trazoDelSendero(huella, W, H) {
  const dpr = densidad(DENSIDAD_LIVIANA), n = 480, azar = semilla(21);
  const total = huella.getTotalLength();
  // La huella está dibujada en un cuadrado de 100 × 100 que se estira al tamaño del sendero
  const eje = Array.from({ length: n + 1 }, (_, i) => {
    const q = huella.getPointAtLength(total * i / n);
    return [q.x * W / 100, q.y * H / 100];
  });
  const base = clamp(W * .017, 8, 19), fase = azar() * 6.28;
  const anchos = eje.map((_, i) => base * clamp(Math.min(i / n / .03, (1 - i / n) / .05)) ** .6 * (1 + .3 * Math.sin(i / n * 26 + fase)) + azar() * .5);
  let suma = 0;
  const largos = eje.map(([x, y], i) => (suma += i ? Math.hypot(x - eje[i - 1][0], y - eje[i - 1][1]) : 0));
  const completa = lienzoNuevo(Math.round(W * dpr), Math.round(H * dpr));
  pincel(completa.width, completa.height, dpr)([silueta(eje, (i) => anchos[i])], degradeDePigmentos, completa.getContext('2d'));
  return { eje, anchos, largos, completa, dpr };
}

// Punto del eje desde el que se ve cada foto: el más cercano a su centro, un poco antes
function umbralesDeFotos(cantos, eje, anticipo) {
  const distancia = (i, cx, cy) => Math.hypot(eje[i][0] - cx, eje[i][1] - cy);
  return cantos.map((c) => {
    const cx = c.offsetLeft + c.offsetWidth / 2, cy = c.offsetTop + c.offsetHeight / 2;
    let cerca = 0;
    for (let i = 1; i < eje.length; i++) if (distancia(i, cx, cy) < distancia(cerca, cx, cy)) cerca = i;
    return Math.max(0, cerca - anticipo);
  });
}

// Muestra la acuarela hasta el punto k, con la punta redonda del pincel
function mostrarTrazo(ctx, { eje, anchos, completa, dpr }, k) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, completa.width, completa.height);
  if (k < 1) return;
  const margen = (i) => anchos[i] * 1.3 + 3; // cubre el borde difuminado del lavado
  const [x, y] = eje[k];
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#000';
  trazar(ctx, silueta(eje.slice(0, k + 1), margen)); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, margen(k), 0, Math.PI * 2); ctx.fill();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-in'; ctx.drawImage(completa, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
}
{
  const sendero = document.querySelector('.sendero');
  const lienzo = sendero?.querySelector('.sendero__pincelada');
  const huella = sendero?.querySelector('.sendero__huella path');
  if (lienzo && huella) {
    const LINEA = .75; // el trazo avanza a medida que el sendero cruza esta altura de la pantalla
    const ANTICIPO = 25; // puntos del eje: la foto aparece un poco antes de que llegue la punta
    const cantos = [...sendero.querySelectorAll('.canto')];
    let trazo = null, umbrales = [], mostrado = -1;
    const avanzar = () => {
      if (!trazo) return;
      const r = sendero.getBoundingClientRect(), fin = trazo.largos.at(-1);
      const p = reducido ? 1 : clamp((innerHeight * LINEA - r.top) / r.height);
      const k = p ? trazo.largos.findIndex((l) => l >= p * fin) : -1;
      // Una foto también aparece si ya se ve entera, aunque el trazo todavía no haya llegado
      cantos.forEach((c, i) => c.toggleAttribute('data-visible', k >= umbrales[i] || r.top + c.offsetTop + c.offsetHeight <= innerHeight));
      if (k === mostrado) return;
      mostrado = k;
      mostrarTrazo(lienzo.getContext('2d'), trazo, k);
    };
    new ResizeObserver(() => {
      if (!sendero.clientWidth || !sendero.clientHeight) return;
      trazo = trazoDelSendero(huella, sendero.clientWidth, sendero.clientHeight);
      umbrales = umbralesDeFotos(cantos, trazo.eje, ANTICIPO);
      lienzo.width = trazo.completa.width; lienzo.height = trazo.completa.height;
      mostrado = -1; avanzar();
    }).observe(sendero);
    sendero.dataset.pincelada = '';
    alScrollear(avanzar);
  }
}

/* ---------- Textos destacados sobre una zona pintada con acuarela ----------
   El elemento lleva data-acuarela="<pigmento>" (una clave de PIGMENTOS_VIVOS) y, sobre fondos oscuros,
   data-acuarela-cargada. La pintura va de fondo,
   en ::before, así el texto sigue siendo editable y no se guarda el lienzo con él. */
// Una pincelada horizontal de lado a lado, con las puntas romas y desparejas
function pinceladaHorizontal(W, alto, y, azar) {
  const x0 = W * (.005 + azar() * .02), x1 = W * (.975 + azar() * .02), n = 60;
  const fase = azar() * 6.28, inclinacion = (azar() - .5) * alto * .12;
  const eje = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    return [x0 + (x1 - x0) * t, y + inclinacion * (t - .5) + Math.sin(t * 5 + fase) * alto * .04];
  });
  return silueta(eje, (i) => {
    const t = i / n;
    return alto * .72 * Math.min(1, t / .03, (1 - t) / .04) ** .5 * (1 + .1 * Math.sin(t * 13 + fase)) + azar();
  });
}
// Pinceladas encimadas (cada una ocupa 1,44 filas) que cubren la caja del texto, pintadas de una pasada.
// Arriba y abajo queda un margen de .3 filas para que las puntas no se corten.
function zonaPintada(W, H, color, s, filas, carga = 1) {
  const dpr = densidad(DENSIDAD_LIVIANA), lienzo = lienzoNuevo(Math.round(W * dpr), Math.round(H * dpr));
  const ctx = lienzo.getContext('2d'), pintar = pincel(lienzo.width, lienzo.height, dpr), azar = semilla(s);
  const alto = H / (filas + .6), margen = alto * .3;
  const pinceladas = Array.from({ length: filas }, (_, f) => pinceladaHorizontal(W, alto, margen + (f + .5) * alto, azar));
  pintar(pinceladas, tintaDe(color, carga), ctx);
  return lienzo;
}
{
  const ALTO_PINCELADA = 48; // px: una pincelada cada línea y media de texto, así ninguna línea queda en una punta
  const CARGA_FONDO_OSCURO = 1.6; // más pigmento sobre fondos oscuros, para que el texto oscuro se lea
  const SEMILLA_ZONAS = 30; // cada texto, su propia semilla: las pinceladas no se repiten
  const CAMBIO_MINIMO = .15; // se repinta si cambian las filas o el ancho más que esto: el lavado se estira bien
  const destacados = [...document.querySelectorAll('[data-acuarela]')];
  const pinturas = new WeakMap(); // elemento → { W, filas, url } de la pintura vigente
  const pintarZona = (el) => {
    const W = el.offsetWidth, H = el.offsetHeight;
    if (!W || !H) return;
    const filas = Math.max(1, Math.round(H / ALTO_PINCELADA)), antes = pinturas.get(el);
    if (antes && antes.filas === filas && Math.abs(W - antes.W) / antes.W < CAMBIO_MINIMO) return;
    const color = PIGMENTOS_VIVOS[el.dataset.acuarela];
    if (!color) console.warn(`data-acuarela: no hay un pigmento llamado "${el.dataset.acuarela}"`);
    const carga = el.hasAttribute('data-acuarela-cargada') ? CARGA_FONDO_OSCURO : 1;
    const lienzo = zonaPintada(W, H, color ?? PIGMENTOS_VIVOS.ocre, SEMILLA_ZONAS + destacados.indexOf(el), filas, carga);
    const pintura = { W, filas, url: antes?.url };
    pinturas.set(el, pintura);
    lienzo.toBlob((imagen) => {
      if (pinturas.get(el) !== pintura) return; // mientras tanto llegó una pintura más nueva
      pintura.url = URL.createObjectURL(imagen);
      el.style.setProperty('--acuarela', `url(${pintura.url})`);
      if (antes?.url) URL.revokeObjectURL(antes.url);
    });
  };
  // Se pinta de izquierda a derecha la primera vez que el texto entra en pantalla
  const alVerse = new IntersectionObserver((entradas) => entradas.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.toggleAttribute('data-pintada', true);
    alVerse.unobserve(e.target);
  }), { rootMargin: '0px 0px -15% 0px' });
  const alCambiar = new ResizeObserver((entradas) => entradas.forEach((e) => pintarZona(e.target)));
  destacados.forEach((el) => { alCambiar.observe(el); alVerse.observe(el); });
}

/* ---------- WhatsApp: un solo número para todos los botones ---------- */
const WHATSAPP = '5491100000000'; // TODO: número ficticio hasta tener el de Dafne
document.querySelectorAll('[data-whatsapp]').forEach((a) => {
  a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(a.dataset.whatsapp)}`;
});

/* ---------- Modo edición ----------
   Solo para quien puede editar este link. Los cambios (textos, fotos y tamaños) se guardan en la
   base de datos del sitio, en "ediciones/sitio", y se aplican para todos al abrir la página.
   Las fotos nuevas van al almacén de archivos del sitio. */
{
  const PERMITIDAS = new Set(['B', 'STRONG', 'I', 'EM', 'BR']);
  // Solo quedan negritas, cursivas y saltos de línea; el resto se reduce a texto
  const limpiarHtml = (html) => {
    const plantilla = document.createElement('template');
    plantilla.innerHTML = String(html);
    const recorrer = (nodo) => {
      [...nodo.childNodes].forEach((n) => {
        if (n.nodeType === 1) {
          recorrer(n);
          if (PERMITIDAS.has(n.tagName)) [...n.attributes].forEach((a) => n.removeAttribute(a.name));
          else n.replaceWith(...n.childNodes);
        } else if (n.nodeType !== 3) n.remove();
      });
    };
    recorrer(plantilla.content);
    return plantilla.innerHTML;
  };
  const idArchivo = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(id);
  const SECCIONES_EDITABLES = ['textos', 'fotos', 'tamanos', 'tierras'];
  // Cambios a partir de lo guardado: una copia de cada sección, para editarla sin tocar lo guardado
  const copiaDeCambios = (guardado = {}) => Object.fromEntries(SECCIONES_EDITABLES.map((k) => [k, { ...(guardado[k] || {}) }]));

  // Las fotos grandes se achican antes de subirlas (máximo 1800 px de lado)
  const achicarArchivo = async (archivo) => {
    try {
      const bmp = await createImageBitmap(archivo);
      const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
      if (k === 1 && archivo.size < 1.5e6) return archivo;
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return await new Promise((ok) => c.toBlob((b) => ok(b || archivo), 'image/jpeg', .86));
    } catch { return archivo; }
  };
  const TIPOS_DE_FOTO = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  // Achica la foto y la sube al almacén de archivos del sitio; devuelve { url, id }
  const subirFoto = async (archivos, archivo) => {
    const listo = await achicarArchivo(archivo);
    return archivos.upload(listo, { type: TIPOS_DE_FOTO.includes(listo.type) ? listo.type : 'image/jpeg' });
  };
  const MENSAJES_DE_SUBIDA = {
    too_large: 'La foto pesa demasiado. Probá con una más liviana.',
    unsupported_type: 'Ese formato no se puede usar. Subí una foto JPG, PNG o WebP.',
    rate_limited: 'Demasiados intentos seguidos. Esperá un momento y probá de nuevo.',
    quota_or_state: 'No queda espacio para más fotos en esta página.',
    upstream_auth: 'Se cerró la sesión. Recargá la página e ingresá de nuevo.',
  };
  const errorDeSubida = (e) => MENSAJES_DE_SUBIDA[e?.code] || 'No se pudo subir la foto. Probá de nuevo.';
  const textos = () => [...document.querySelectorAll('[data-ed]')];
  const fotos = () => [...document.querySelectorAll('img[data-ed-img]')];
  const bloqueDe = (img) => img.closest('figure, .cuadro') || img;
  fotos().forEach((img) => { img.dataset.srcOriginal = img.getAttribute('src'); });

  // Tierras: cada pastilla guarda su foto, la zona del círculo, el color, la provincia y el nombre
  const tierras = () => [...document.querySelectorAll('.caja .pastilla[data-tierra]')];
  const estadoTierra = (p) => ({ foto: p.dataset.foto, zona: p.dataset.zona, color: colorDe(p), provincia: p.dataset.provincia || '', nombre: nombreDe(p), confirmada: p.hasAttribute('data-confirmada') });
  tierras().forEach((p) => { p.dataset.original = JSON.stringify(estadoTierra(p)); });
  const ponerTierra = (p, e) => {
    if (e.foto) p.dataset.foto = e.foto;
    if (e.zona) p.dataset.zona = e.zona;
    if (e.color) p.style.setProperty('--c', e.color);
    if (e.provincia) p.dataset.provincia = e.provincia;
    if (e.nombre) p.querySelector('.pastilla__nombre').textContent = e.nombre;
    p.toggleAttribute('data-confirmada', !!e.confirmada);
  };
  const zonaValida = (z) => typeof z === 'string' && z.trim().split(/\s+/).length === 4 && z.trim().split(/\s+/).every((v) => Number.isFinite(Number(v)) && Number(v) >= 0 && Number(v) <= 1);
  const aplicarTierras = (t = {}) => {
    tierras().forEach((p) => {
      const v = JSON.parse(p.dataset.original), e = t[p.dataset.tierra];
      if (e && typeof e === 'object') {
        if (idArchivo(e.archivo)) v.foto = `/_blob/${e.archivo}`;
        if (zonaValida(e.zona)) v.zona = e.zona.trim();
        if (/^#[0-9a-f]{6}$/i.test(e.color || '')) v.color = e.color;
        if (typeof e.provincia === 'string' && e.provincia.length < 60) v.provincia = e.provincia;
        if (typeof e.nombre === 'string' && e.nombre.trim() && e.nombre.length <= 40) v.nombre = e.nombre.trim();
        v.confirmada = !!e.confirmada || v.confirmada;
      }
      ponerTierra(p, v);
    });
    document.dispatchEvent(new Event('tierras-cambiaron'));
  };

  const aplicar = (datos = {}) => {
    const t = datos.textos || {}, f = datos.fotos || {}, z = datos.tamanos || {};
    textos().forEach((el) => { if (typeof t[el.dataset.ed] === 'string') el.innerHTML = limpiarHtml(t[el.dataset.ed]); });
    fotos().forEach((img) => {
      const id = img.dataset.edImg, nueva = f[id];
      img.src = nueva && idArchivo(nueva.archivo) ? `/_blob/${nueva.archivo}` : img.dataset.srcOriginal;
      const escala = Number(z[id]);
      bloqueDe(img).style.zoom = escala && escala !== 1 ? String(clamp(escala, .4, 2.5)) : '';
    });
    aplicarTierras(datos.tierras || {});
  };

  // Lo guardado se aplica para todos al abrir la página
  const leerGuardado = async (ref) => {
    let guardado = {};
    try {
      const snap = await ref.get();
      if (snap.exists) { guardado = structuredClone(snap.data() || {}); aplicar(guardado); }
    } catch { /* sin ediciones guardadas: queda la versión original */ }
    return guardado;
  };

  // Lo que comparten la barra, los textos, las fotos y el editor de tierras. Sin botón ni barra, no hay modo edición.
  const sesionDeEdicion = (ref, archivos, guardado) => {
    const q = (sel) => document.querySelector(sel);
    const abrir = q('.editar__abrir'), barra = q('.editar__barra'), estado = q('.editar__estado');
    const [bGuardar, bDescartar, bListo] = ['guardar', 'descartar', 'salir'].map((a) => q(`[data-editar="${a}"]`));
    if (!abrir || !barra) return null;
    abrir.hidden = false;
    const ed = { ref, archivos, guardado, cambios: copiaDeCambios(), editando: false, sucio: false, abrir, barra, bGuardar, bDescartar, bListo };
    ed.decir = (msg) => { estado.textContent = msg; };
    ed.marcar = (valor) => {
      ed.sucio = valor;
      bGuardar.disabled = !ed.sucio; bDescartar.disabled = !ed.sucio; bListo.disabled = ed.sucio;
      if (ed.sucio) ed.decir('Hay cambios sin guardar.');
    };
    return ed;
  };

  const guardar = async (ed) => {
    const { cambios } = ed;
    const datos = {
      textos: Object.fromEntries(Object.entries(cambios.textos).map(([k, v]) => [k, limpiarHtml(v)])),
      fotos: cambios.fotos, tamanos: cambios.tamanos, tierras: cambios.tierras, actualizado: new Date().toISOString(),
    };
    ed.bGuardar.disabled = true; ed.decir('Guardando…');
    try {
      await ed.ref.set(datos);
      ed.guardado = structuredClone(datos);
      ed.marcar(false); ed.decir('Cambios guardados. Ya los ve cualquiera que abra el link.');
    } catch (e) {
      ed.bGuardar.disabled = false;
      ed.decir(e?.code === 'invalid_argument' ? 'Tu acceso a este link no permite guardar cambios.' : 'No se pudo guardar. Probá de nuevo en un momento.');
    }
  };

  const descartar = (ed) => {
    aplicar(ed.guardado);
    textos().forEach((el) => { if (!(ed.guardado.textos || {})[el.dataset.ed] && el.dataset.htmlOriginal) el.innerHTML = el.dataset.htmlOriginal; });
    ed.cambios = copiaDeCambios(ed.guardado);
    ed.marcar(false); ed.decir('Se descartaron los cambios.');
  };

  // Barra de edición: entrar, guardar, descartar y salir (con cambios sin guardar no se sale)
  const barraDeEdicion = (ed) => {
    const raiz = document.documentElement;
    const entrar = () => {
      ed.editando = true;
      ed.cambios = copiaDeCambios(ed.guardado);
      raiz.classList.add('editando');
      textos().forEach((el) => { el.contentEditable = 'true'; });
      ed.abrir.hidden = true; ed.barra.hidden = false;
      ed.decir(''); ed.marcar(false);
    };
    const salir = () => {
      ed.editando = false;
      raiz.classList.remove('editando');
      textos().forEach((el) => el.removeAttribute('contenteditable'));
      ed.cerrarHerramientas();
      ed.barra.hidden = true; ed.abrir.hidden = false;
    };
    ed.abrir.addEventListener('click', entrar);
    ed.bListo.addEventListener('click', () => { if (!ed.sucio) salir(); });
    ed.bDescartar.addEventListener('click', () => descartar(ed));
    ed.bGuardar.addEventListener('click', () => guardar(ed));
    addEventListener('beforeunload', (e) => { if (ed.sucio) e.preventDefault(); });
  };

  // Textos: se escribe directo sobre la página
  const textosEditables = (ed) => {
    textos().forEach((el) => { el.dataset.htmlOriginal = el.innerHTML; });
    document.addEventListener('input', (e) => {
      const el = e.target.closest?.('[data-ed]');
      if (!ed.editando || !el) return;
      ed.cambios.textos[el.dataset.ed] = el.innerHTML;
      ed.marcar(true);
    });
  };

  /* Editor de una tierra: foto, zona del círculo, nombre, provincia y color */
  const camposDelEditor = (editor) => {
    const q = (sel) => editor.querySelector(sel);
    return {
      foto: q('.editor-tierra__foto'), img: q('.editor-tierra__foto img'), zona: q('.editor-tierra__zona'), tam: q('.editor-tierra__tamano'),
      nombre: q('.editor-tierra__nombre'), prov: q('.editor-tierra__provincia'), muestra: q('.editor-tierra__muestra'),
      hex: q('.editor-tierra__hex'), estado: q('.editor-tierra__estado'), archivo: q('.editor-tierra__archivo'),
    };
  };
  const provinciasDelMapa = () => [...new Set([...document.querySelectorAll('.mapa__relleno [data-provincia]')].map((el) => el.dataset.provincia))].sort((a, b) => a.localeCompare(b, 'es'));

  // El círculo se guarda como el recuadro que lo contiene, en fracciones del ancho y el alto de la foto.
  // t.b es el borrador de la tierra que se edita.
  const circuloDelEditor = (ui, t) => {
    const medidas = () => ({ W: ui.img.naturalWidth || 1, H: ui.img.naturalHeight || 1 });
    const semiejes = () => { const { W, H } = medidas(); const d = (t.b.pct / 100) * Math.min(W, H); return [d / 2 / W, d / 2 / H]; };
    const acotar = () => { const [hx, hy] = semiejes(); t.b.cx = clamp(t.b.cx, hx, 1 - hx); t.b.cy = clamp(t.b.cy, hy, 1 - hy); };
    const dibujar = () => {
      acotar();
      const [hx, hy] = semiejes();
      Object.assign(ui.zona.style, { left: `${(t.b.cx - hx) * 100}%`, top: `${(t.b.cy - hy) * 100}%`, width: `${hx * 200}%`, height: `${hy * 200}%` });
      ui.tam.value = String(Math.round(t.b.pct));
    };
    const desdeZona = (zona) => {
      const [x0, y0, x1, y1] = zona.split(/\s+/).map(Number), { W, H } = medidas();
      const d = Math.max((x1 - x0) * W, (y1 - y0) * H);
      t.b.cx = (x0 + x1) / 2; t.b.cy = (y0 + y1) / 2; t.b.pct = clamp((d / Math.min(W, H)) * 100, 4, 70);
    };
    const aZona = () => { acotar(); const [hx, hy] = semiejes(); return [t.b.cx - hx, t.b.cy - hy, t.b.cx + hx, t.b.cy + hy].map((v) => clamp(v, 0, 1).toFixed(3)).join(' '); };
    return { medidas, semiejes, dibujar, desdeZona, aZona };
  };

  // Mover el círculo: arrastrándolo, tocando otra parte de la foto, con las flechas (+ y - cambian el tamaño) o con el control
  const moverCirculo = (ui, t, dibujar) => {
    let arrastre = null;
    ui.foto.addEventListener('pointerdown', (e) => {
      if (!t.b) return;
      e.preventDefault(); ui.foto.setPointerCapture(e.pointerId);
      const r = ui.img.getBoundingClientRect();
      if (e.target !== ui.zona) { t.b.cx = (e.clientX - r.left) / r.width; t.b.cy = (e.clientY - r.top) / r.height; dibujar(); }
      arrastre = { x: e.clientX, y: e.clientY, cx: t.b.cx, cy: t.b.cy, r };
    });
    ui.foto.addEventListener('pointermove', (e) => {
      if (!arrastre) return;
      t.b.cx = arrastre.cx + (e.clientX - arrastre.x) / arrastre.r.width;
      t.b.cy = arrastre.cy + (e.clientY - arrastre.y) / arrastre.r.height;
      dibujar();
    });
    alSoltar(ui.foto, () => { arrastre = null; });
    ui.tam.addEventListener('input', () => { t.b.pct = Number(ui.tam.value); dibujar(); });
    ui.zona.addEventListener('keydown', (e) => {
      const paso = e.shiftKey ? .05 : .01;
      const mov = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[e.key];
      if (mov) { e.preventDefault(); t.b.cx += mov[0]; t.b.cy += mov[1]; dibujar(); }
      if (e.key === '+' || e.key === '=') { t.b.pct = clamp(t.b.pct + 2, 4, 70); dibujar(); }
      if (e.key === '-') { t.b.pct = clamp(t.b.pct - 2, 4, 70); dibujar(); }
    });
  };

  // La mediana de los píxeles dentro del círculo (no se deja engañar por un brillo o una sombra), como #RRGGBB
  const medianaDelCirculo = (px, ancho, alto, cx, cy, rad) => {
    const R = [], G = [], B = [];
    for (let yy = Math.max(0, Math.floor(cy - rad)); yy < Math.min(alto, cy + rad); yy++) {
      for (let xx = Math.max(0, Math.floor(cx - rad)); xx < Math.min(ancho, cx + rad); xx++) {
        if ((xx - cx) ** 2 + (yy - cy) ** 2 > rad * rad) continue;
        const i = (yy * ancho + xx) * 4; R.push(px[i]); G.push(px[i + 1]); B.push(px[i + 2]);
      }
    }
    if (!R.length) return null;
    const mediana = (v) => v.sort((m, n) => m - n)[v.length >> 1];
    return '#' + [R, G, B].map((v) => mediana(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  };

  // El color del círculo, leído de la foto achicada (480 px de lado como mucho)
  const tomarColor = ({ ui, t, circulo, decir, pintarColor }) => {
    if (!ui.img.naturalWidth) return;
    const { W, H } = circulo.medidas(), k = Math.min(1, 480 / Math.max(W, H)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k));
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(ui.img, 0, 0, c.width, c.height);
    let px;
    try { px = x.getImageData(0, 0, c.width, c.height).data; } catch { decir('No se puede leer el color de esta foto.'); return; }
    const [hx] = circulo.semiejes();
    const color = medianaDelCirculo(px, c.width, c.height, t.b.cx * c.width, t.b.cy * c.height, hx * c.width * .92);
    if (!color) return;
    t.b.color = color;
    pintarColor(); decir('Color tomado del círculo.');
  };

  // Abre el editor con la tierra de la pastilla p
  const abrirEditor = ({ ed, editor, ui, t, circulo, decir, pintarColor }, p) => {
    t.actual = p;
    t.b = { foto: p.dataset.foto, archivo: (ed.cambios.tierras[p.dataset.tierra] || {}).archivo, color: colorDe(p), cx: .5, cy: .5, pct: 20 };
    ui.nombre.value = nombreDe(p);
    if (![...ui.prov.options].some((o) => o.value === p.dataset.provincia)) ui.prov.add(new Option(p.dataset.provincia, p.dataset.provincia), 0);
    ui.prov.value = p.dataset.provincia;
    pintarColor(); decir('');
    const listo = () => { circulo.desdeZona(p.dataset.zona); circulo.dibujar(); };
    ui.img.onload = listo;
    ui.img.src = p.dataset.foto;
    if (ui.img.complete && ui.img.naturalWidth) listo();
    editor.showModal();
  };

  // Botones del editor: cancelar, tomar el color, cambiar la foto, volver a la original o aplicar
  const accionesDelEditor = (x) => {
    const { ed, editor, ui, t, circulo } = x;
    const avisarCambio = (msg) => { document.dispatchEvent(new Event('tierras-cambiaron')); ed.marcar(true); editor.close(); ed.decir(msg); };
    const acciones = {
      cancelar: () => editor.close(),
      color: x.tomarColor,
      foto: () => ui.archivo.click(),
      restablecer: () => {
        delete ed.cambios.tierras[t.actual.dataset.tierra];
        ponerTierra(t.actual, JSON.parse(t.actual.dataset.original));
        avisarCambio('La tierra volvió a su versión original. Guardá para que quede.');
      },
      aplicar: () => {
        const entrada = { zona: circulo.aZona(), color: t.b.color, provincia: ui.prov.value, nombre: ui.nombre.value.trim().slice(0, 40) || nombreDe(t.actual), confirmada: true };
        if (t.b.archivo) entrada.archivo = t.b.archivo;
        ed.cambios.tierras[t.actual.dataset.tierra] = entrada;
        ponerTierra(t.actual, { ...entrada, foto: t.b.foto });
        avisarCambio('Tierra actualizada. Guardá para que quede.');
      },
    };
    editor.addEventListener('click', (e) => {
      const accion = e.target.closest('[data-tierra-accion]')?.dataset.tierraAccion;
      if (accion && t.actual && Object.hasOwn(acciones, accion)) acciones[accion]();
    });
  };

  // Foto nueva para la tierra: se sube, el círculo vuelve al centro y se toma el color
  const fotoNuevaDelEditor = ({ ed, ui, t, circulo, decir, tomarColor: tomar }) => {
    ui.archivo.addEventListener('change', async () => {
      const archivo = ui.archivo.files?.[0];
      ui.archivo.value = '';
      if (!archivo || !t.b) return;
      decir('Subiendo la foto…');
      try {
        const res = await subirFoto(ed.archivos, archivo);
        Object.assign(t.b, { foto: res.url, archivo: res.id, cx: .5, cy: .5, pct: 30 });
        ui.img.onload = () => { circulo.dibujar(); tomar(); decir('Foto nueva. Ubicá el círculo y tocá “Aplicar”.'); };
        ui.img.src = res.url;
      } catch (err) {
        decir(errorDeSubida(err));
      }
    });
  };

  // Arma el editor (si la página lo tiene) y devuelve cómo abrirlo para una pastilla
  const editorDeTierra = (ed) => {
    const editor = document.querySelector('.editor-tierra');
    if (!editor?.showModal) return null;
    const ui = camposDelEditor(editor);
    ui.prov.replaceChildren(...provinciasDelMapa().map((n) => new Option(n, n)));
    const t = { actual: null, b: null }; // la pastilla que se edita y su borrador
    const x = { ed, editor, ui, t, circulo: circuloDelEditor(ui, t), decir: (m) => { ui.estado.textContent = m; } };
    x.pintarColor = () => { ui.muestra.style.setProperty('--c', t.b.color); ui.hex.textContent = t.b.color.toUpperCase(); };
    x.tomarColor = () => tomarColor(x);
    moverCirculo(ui, t, x.circulo.dibujar);
    cerrable(editor);
    accionesDelEditor(x);
    fotoNuevaDelEditor(x);
    return (p) => abrirEditor(x, p);
  };

  /* Fotos: tocarlas abre sus opciones (cambiar, achicar, agrandar, volver a la original) */
  const cambiarFoto = async (ed, img, archivo) => {
    ed.decir('Subiendo la foto…');
    try {
      const res = await subirFoto(ed.archivos, archivo);
      img.src = res.url;
      ed.cambios.fotos[img.dataset.edImg] = { archivo: res.id };
      ed.marcar(true); ed.decir('Foto cambiada. Guardá para que quede.');
    } catch (e) {
      ed.decir(errorDeSubida(e));
    }
  };

  // El tamaño se guarda como zoom del bloque de la foto
  const opcionDeFoto = (ed, h, accion) => {
    const img = h.elegida;
    if (!accion || !img) return;
    const escalar = (valor) => {
      const v = Math.round(clamp(valor, .4, 2.5) * 100) / 100;
      bloqueDe(img).style.zoom = v === 1 ? '' : String(v);
      if (v === 1) delete ed.cambios.tamanos[img.dataset.edImg]; else ed.cambios.tamanos[img.dataset.edImg] = v;
      ed.marcar(true); requestAnimationFrame(h.ubicar);
    };
    const escala = Number(ed.cambios.tamanos[img.dataset.edImg]) || 1;
    if (accion === 'cambiar') h.selector.click();
    if (accion === 'achicar') escalar(escala - .1);
    if (accion === 'agrandar') escalar(escala + .1);
    if (accion === 'original') { delete ed.cambios.fotos[img.dataset.edImg]; img.src = img.dataset.srcOriginal; escalar(1); }
    if (accion === 'cerrar') h.cerrar();
  };

  // Las opciones flotan sobre la foto elegida
  const herramientasDeFoto = (ed) => {
    const h = { herramientas: document.querySelector('.editar__foto'), selector: document.querySelector('.editar__archivo'), elegida: null };
    h.ubicar = () => {
      if (!h.elegida) return;
      const r = h.elegida.getBoundingClientRect(), { herramientas } = h;
      herramientas.style.top = `${Math.max(8, r.top + scrollY + 10)}px`;
      herramientas.style.left = `${Math.max(8, Math.min(r.left + scrollX + 10, scrollX + innerWidth - herramientas.offsetWidth - 8))}px`;
    };
    h.elegir = (img) => {
      h.elegida?.classList.remove('editar__elegida');
      h.elegida = img; img.classList.add('editar__elegida');
      h.herramientas.hidden = false; h.ubicar();
    };
    h.cerrar = () => { h.herramientas.hidden = true; h.elegida?.classList.remove('editar__elegida'); h.elegida = null; };
    addEventListener('resize', h.ubicar);
    h.selector.addEventListener('change', () => {
      const archivo = h.selector.files?.[0], img = h.elegida;
      h.selector.value = '';
      if (archivo && img) cambiarFoto(ed, img, archivo);
    });
    h.herramientas.addEventListener('click', (e) => opcionDeFoto(ed, h, e.target.closest('[data-foto]')?.dataset.foto));
    return h;
  };

  // Mientras se edita, tocar una tierra abre su editor y tocar una foto, sus opciones: ni visores ni enlaces
  const clicsEnEdicion = (ed, abrirEditorDe, fotos) => {
    document.addEventListener('click', (e) => {
      if (!ed.editando) return;
      if (e.target.closest('.editar, .editor-tierra')) return;
      const tierra = e.target.closest('.pin, .caja .pastilla');
      if (tierra) {
        e.preventDefault(); e.stopPropagation();
        const p = tierra.classList.contains('pin') ? document.querySelector(`.caja .pastilla[data-tierra="${tierra.dataset.tierra}"]`) : tierra;
        if (p) abrirEditorDe?.(p);
        return;
      }
      const img = e.target.closest('img[data-ed-img]');
      if (img) { e.preventDefault(); e.stopPropagation(); fotos.elegir(img); return; }
      if (e.target.closest('a, .cuadro, .pin, summary')) { e.preventDefault(); e.stopPropagation(); }
      fotos.cerrar();
    }, true);
  };

  const iniciar = async () => {
    const db = await window.claude?.use?.('db');
    if (!db) return;
    const ref = db.doc('ediciones/sitio');
    const guardado = await leerGuardado(ref);
    // El almacén de archivos solo se entrega a quien puede editar: sin él, no hay botón
    const archivos = await window.claude.use('assets');
    if (!archivos) return;
    const ed = sesionDeEdicion(ref, archivos, guardado);
    if (!ed) return;
    barraDeEdicion(ed);
    textosEditables(ed);
    const abrirEditorDe = editorDeTierra(ed);
    const fotos = herramientasDeFoto(ed);
    ed.cerrarHerramientas = fotos.cerrar;
    clicsEnEdicion(ed, abrirEditorDe, fotos);
  };
  iniciar();
}
