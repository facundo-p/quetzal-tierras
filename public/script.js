const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// De a a b por el lado más corto, entre -π y π
const diferenciaAngular = (b, a) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// Cuánto se acerca a algo que está a `falta` en este cuadro: con demora exponencial y sin pasar de `tope`
const pasoHacia = (falta, dt, demora, tope) => Math.min(falta * (1 - Math.exp(-dt / demora)), tope);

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

// Borde irregular de papel de acuarela
function bordeDePapel(el, s) {
  const azar = semilla(s), j = () => azar() * .9, pts = [];
  for (let i = 0; i < 28; i++) pts.push(`${((i / 28) * 100).toFixed(2)}% ${j().toFixed(2)}%`);
  for (let i = 0; i < 22; i++) pts.push(`${(100 - j()).toFixed(2)}% ${((i / 22) * 100).toFixed(2)}%`);
  for (let i = 0; i < 28; i++) pts.push(`${(100 - (i / 28) * 100).toFixed(2)}% ${(100 - j()).toFixed(2)}%`);
  for (let i = 0; i < 22; i++) pts.push(`${j().toFixed(2)}% ${(100 - (i / 22) * 100).toFixed(2)}%`);
  el.style.clipPath = `polygon(${pts.join(', ')})`;
}

/* ---------- Acuarela: el pincel de las cintas de la portada y del sendero ---------- */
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
// Grumos de las cintas y del sendero (se generan una vez)
let grumos = null;
const texturaGrumos = () => (grumos ??= ruido(40, 8, 0, 13));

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

// Las capas de un pincel de acuarela: la máscara con la forma, el lavado y el borde, y el grano del papel.
// escalaGrumos achica el grano: un lienzo de menos resolución se ve igual.
function capasDeAcuarela(W, H, escalaGrumos = 1) {
  const [mascara, lavado, borde] = [0, 1, 2].map(() => lienzoNuevo(W, H));
  const cl = lavado.getContext('2d'), patron = cl.createPattern(texturaGrumos(), 'repeat');
  if (escalaGrumos !== 1) patron.setTransform(new DOMMatrix().scale(escalaGrumos));
  return { mascara, cm: mascara.getContext('2d'), lavado, cl, cb: borde.getContext('2d'), patron };
}
// Tiñe como acuarela lo que tiene la máscara y lo deja en el lavado: transparente, con el borde más cargado
// (el pigmento se junta al secarse) y grumos del papel. tinta(a, ctx) da el color con opacidad a; los desenfoques van en px.
function acuarelar({ mascara, cl, cb, patron }, tinta, { alfa = .55, borde = .4, suave, anillo, grano = .22 }) {
  const W = mascara.width, H = mascara.height;
  const teñir = (c, a) => { c.globalCompositeOperation = 'source-in'; c.fillStyle = tinta(a, c); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; };
  cl.globalCompositeOperation = 'source-over'; cl.clearRect(0, 0, W, H);
  cl.filter = `blur(${suave}px)`; cl.drawImage(mascara, 0, 0); cl.filter = 'none';
  teñir(cl, alfa);
  if (borde) {
    cb.globalCompositeOperation = 'source-over'; cb.clearRect(0, 0, W, H); cb.drawImage(mascara, 0, 0);
    cb.globalCompositeOperation = 'destination-out'; cb.filter = `blur(${anillo}px)`; cb.drawImage(mascara, 0, 0); cb.filter = 'none';
    teñir(cb, borde);
    cl.drawImage(cb.canvas, 0, 0);
  }
  if (grano) {
    cl.globalCompositeOperation = 'destination-out'; cl.globalAlpha = grano; cl.fillStyle = patron; cl.fillRect(0, 0, W, H);
    cl.globalAlpha = 1; cl.globalCompositeOperation = 'source-over';
  }
}
// Pincel que pinta contornos como acuarela. Los contornos de una llamada se pintan juntos, de una pasada
// (no se oscurecen donde se tocan).
function pincel(PW, PH, dpr, escalaGrumos = 1) {
  const capas = capasDeAcuarela(PW, PH, escalaGrumos), { cm } = capas;
  cm.setTransform(dpr, 0, 0, dpr, 0, 0);
  return (contornos, tinta, destino) => {
    cm.clearRect(0, 0, PW, PH);
    cm.fillStyle = '#000';
    contornos.forEach((c) => { trazar(cm, c); cm.fill(); });
    acuarelar(capas, tinta, { suave: 1.2 * dpr, anillo: 3.5 * dpr });
    destino.globalCompositeOperation = 'multiply'; destino.drawImage(capas.lavado, 0, 0); destino.globalCompositeOperation = 'source-over';
  };
}

/* ---------- Pastillas: los colores de las tierras ----------
   Viven en la cajita del taller y también ubican los puntos del mapa. */
const pastillas = [...document.querySelectorAll('.caja .pastilla')];
const colorDe = (p) => p.style.getPropertyValue('--c').trim();
const nombreDe = (p) => p.querySelector('.pastilla__nombre').textContent;
const zonaDe = (p) => p.dataset.zona.split(' ').map(Number);
// Los pines y la cartilla usan la variante liviana que arma herramientas/variantes.mjs; una foto cambiada va tal cual
const ANCHO_FOTO_CHICA = 640;
const fotoChica = (src) => src.replace(/^img\/([^/]+)\.jpg$/, `img/variantes/$1-${ANCHO_FOTO_CHICA}.webp`);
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

/* ---------- Texturas: cada sección las pide al acercarse a la pantalla ---------- */
// Hasta que carga la página, solo las secciones en pantalla: la portada va primero
{
  const ANTICIPO_TEXTURAS = '100%'; // una pantalla antes de llegar
  const secciones = [...document.querySelectorAll('.estrato')];
  let cargada = false;
  const enPantalla = (r) => r.bottom > 0 && r.top < innerHeight;
  const observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting || !(cargada || enPantalla(e.boundingClientRect))) continue;
      e.target.dataset.cerca = '';
      observer.unobserve(e.target);
    }
  }, { rootMargin: `${ANTICIPO_TEXTURAS} 0px` });
  secciones.forEach((s) => observer.observe(s));
  const alCargar = () => {
    cargada = true;
    document.documentElement.dataset.cargada = '';
    // Las que ya estaban cerca esperaban la carga: observarlas de nuevo vuelve a avisar
    secciones.filter((s) => !s.hasAttribute('data-cerca')).forEach((s) => { observer.unobserve(s); observer.observe(s); });
  };
  if (document.readyState === 'complete') alCargar();
  else addEventListener('load', alCargar, { once: true });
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
    // La pestaña actual toma el color y la textura de la sección en pantalla (el taller no es como Creación).
    // Estando en pantalla ya está cerca: se marca acá, porque el orden entre observadores no está garantizado.
    if (actual) actual.dataset.cerca = '';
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
{
  const frasco = document.querySelector('.frasco');
  const grupo = frasco?.querySelector('.particulas');
  if (frasco && grupo) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const azar = semilla(42);
    const entre = (a, b) => a + (b - a) * azar();
    const tipos = [
      { n: 42, r: [1.6, 2.9], y: [262, 300], colores: ['#8A6148', '#B99972', '#6F4E3A'], demora: 0, duracion: .5 },
      { n: 55, r: [.9, 1.5], y: [221, 256], colores: ['#C27958', '#A85E40'], demora: .25, duracion: .6 },
      { n: 16, r: [1.2, 2], y: [81, 90], colores: ['#472517'], demora: .15, duracion: .6 },
    ];
    const particulas = [];
    for (const t of tipos) {
      for (let i = 0; i < t.n; i++) {
        const el = document.createElementNS(svgNS, 'circle');
        const x0 = entre(42, 178);
        el.setAttribute('r', entre(...t.r).toFixed(2));
        el.setAttribute('fill', t.colores[Math.floor(azar() * t.colores.length)]);
        grupo.appendChild(el);
        particulas.push({ el, x0, y0: entre(95, 295), x1: clamp(x0 + entre(-14, 14), 42, 178), y1: entre(...t.y), demora: t.demora + entre(0, .15), duracion: t.duracion });
      }
    }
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

/* ---------- Creación: de dónde vienen estas tierras ----------
   Cada pastilla dice de qué provincia es su tierra (data-provincia) o su punto exacto (data-lat, data-lon).
   Sin data-confirmada, la muestra avisa que la ubicación es de prueba. */
{
  const mapa = document.querySelector('.mapa');
  const visor = document.querySelector('.visor-tierra');
  const muestra = document.querySelector('.muestra-tierra');
  if (mapa && visor && muestra && pastillas.length) {
    const svgNS = 'http://www.w3.org/2000/svg';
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

    // Varios puntos en una provincia se reparten alrededor del centro sin taparse; el nombre baja hasta debajo del último
    const DESPEGUE_NOMBRE = 12; // entre el pin más bajo y el nombre de la provincia, en unidades del mapa
    const ubicar = () => {
      const escala = svg.getBoundingClientRect().width / vb.width;
      if (!escala) return;
      const bajos = new Map();
      for (const { pin, base, i, n, nombre } of pines) {
        let [x, y] = base;
        const u = pin.offsetWidth / escala;
        if (n > 1) {
          const r = n === 2 ? u * .56 : (u * .6) / Math.sin(Math.PI / n);
          const a = (i / n) * Math.PI * 2 + (n === 2 ? 0 : -Math.PI / 2);
          x += Math.cos(a) * r;
          y += Math.sin(a) * r;
        }
        pin.style.left = `${(x / vb.width) * 100}%`;
        pin.style.top = `${(y / vb.height) * 100}%`;
        if (nombre) bajos.set(nombre, Math.max(bajos.get(nombre) ?? 0, y - base[1] + u / 2));
      }
      bajos.forEach((bajo, el) => { el.style.transform = `translateY(${bajo + DESPEGUE_NOMBRE}px)`; });
    };

    // Puntos del mapa y acuarela de cada provincia, a partir de las pastillas (se rehace si se editan las tierras)
    const dibujarPuntos = () => {
      capaPines.replaceChildren();
      lavados.replaceChildren();
      nombres.forEach((el) => el.style.removeProperty('transform'));
      pines.length = 0;
      pinDe.clear();
      for (const p of pastillas) {
        const n = oficiales.get(clave(p.dataset.provincia));
        if (n) p.dataset.provincia = n;
      }
      const grupos = new Map();
      for (const p of pastillas) {
        if (p.dataset.lat && p.dataset.lon) continue;
        grupos.set(p.dataset.provincia, [...(grupos.get(p.dataset.provincia) || []), p]);
      }
      const manos = new Map(); // cuántas capas de acuarela lleva cada provincia
      for (const p of pastillas) {
        const prov = provincias.get(p.dataset.provincia);
        let base;
        if (p.dataset.lat && p.dataset.lon) base = proyectar(Number(p.dataset.lat), Number(p.dataset.lon));
        else if (prov) base = [Number(prov.dataset.cx), Number(prov.dataset.cy)];
        else {
          console.warn(`No encuentro la provincia "${p.dataset.provincia}" para el color ${nombreDe(p)}`);
          continue;
        }
        // La provincia se pinta con acuarela de ese pigmento; varios colores se superponen y mezclan
        if (prov) {
          const k = manos.get(prov) || 0;
          manos.set(prov, k + 1);
          const capa = document.createElementNS(svgNS, 'use');
          capa.setAttribute('href', prov.getAttribute('href'));
          capa.setAttribute('filter', `url(#acuarela-${(k % 3) + 1})`);
          capa.setAttribute('transform', `translate(${k * 1.6} ${k * -1.2})`);
          capa.style.fill = colorDe(p);
          lavados.append(capa);
        }
        const pin = document.createElement('button');
        pin.type = 'button';
        pin.className = 'pin';
        pin.dataset.tierra = p.dataset.tierra || '';
        pin.style.setProperty('--c', colorDe(p));
        pin.setAttribute('aria-label', `${nombreDe(p)}, ${p.dataset.provincia}. Ver la foto`);
        const img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        img.addEventListener('load', () => encuadrar(img, zonaDe(p)));
        img.src = fotoChica(p.dataset.foto);
        pin.append(img);
        pin.addEventListener('click', () => abrir(p));
        pin.addEventListener('pointerenter', () => mostrar(p.dataset.provincia));
        pin.addEventListener('pointerleave', () => mostrar());
        capaPines.append(pin);
        pinDe.set(p, pin);
        const grupo = grupos.get(p.dataset.provincia) || [p];
        // Si el pin va en el centro de la provincia, su nombre se corre abajo
        const nombre = prov && !(p.dataset.lat && p.dataset.lon) ? nombres.get(p.dataset.provincia) : null;
        pines.push({ pin, base, i: grupo.indexOf(p), n: grupo.length, nombre });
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
    const pintarGesso = () => {
      const r = gesso.getBoundingClientRect();
      if (!r.width) return;
      const dpr = densidad(DENSIDAD_MAX);
      gesso.width = Math.round(r.width * dpr);
      gesso.height = Math.round(r.height * dpr);
      const g = gesso.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.lineCap = 'round';
      const W = r.width, H = r.height, azar = semilla(7);
      const pasadas = Math.max(4, Math.round(H / (W * .42)));
      const ancho = (H / pasadas) * 1.45;
      // Base pareja en el centro: entre pasada y pasada no quedan huecos (los bordes los definen las pinceladas)
      g.fillStyle = '#F9F6EF';
      g.fillRect(W * .12, H * .06, W * .76, H * .88);
      for (let k = 0; k < pasadas; k++) {
        const yc = ((k + .5) * H) / pasadas + (azar() - .5) * ancho * .12;
        const corrimiento = (k % 2 ? 1 : -1) * W * .01;
        const x0 = W * (.005 + azar() * .03) + corrimiento, x1 = W * (.965 + azar() * .03) + corrimiento;
        const fase = azar() * 6.28, amp = ancho * .07, inclinacion = (azar() - .5) * ancho * .15;
        const yEn = (x, t) => yc + (t - .5) * ancho + Math.sin((x / W) * 3.2 + fase) * amp + ((x - x0) / (x1 - x0) - .5) * inclinacion;

        // Cuerpo de la pincelada: pintura cargada, opaca, con los extremos deshilachados
        const xa = x0 + W * .03, xb = x1 - W * .03;
        g.fillStyle = '#F9F6EF';
        g.beginPath();
        for (let x = xa; x <= xb; x += 8) g.lineTo(x, yEn(x, .08));
        for (let t = .08; t <= .92; t += .04) { const x = xb - azar() * W * .04; g.lineTo(x, yEn(x, t)); }
        for (let x = xb; x >= xa; x -= 8) g.lineTo(x, yEn(x, .92));
        for (let t = .92; t >= .08; t -= .04) { const x = xa + azar() * W * .04; g.lineTo(x, yEn(x, t)); }
        g.closePath();
        g.fill();

        // Cerdas: bordes secos y alguna veta de tono en el interior
        const cerdas = Math.round(ancho / 2.4);
        for (let j = 0; j < cerdas; j++) {
          const t = j / (cerdas - 1), borde = Math.abs(t - .5) * 2;
          const interior = borde < .6;
          if (interior && azar() > .22) continue;
          const alfa = interior ? .18 + azar() * .3 : (.45 + .55 * (1 - borde ** 3)) * (.6 + azar() * .4);
          const tono = interior ? (azar() > .5 ? '255, 253, 249' : '232, 226, 214') : '249, 246, 239';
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
      g.setLineDash([]);
    };
    new ResizeObserver(pintarGesso).observe(mapa);

    // La tierra elegida se ve en una cartilla de pigmento: al costado del mapa en escritorio, en un visor en el celular
    const escritorio = matchMedia('(min-width: 901px)');
    const llenarCartilla = (cartilla, p) => {
      cartilla.style.setProperty('--c', colorDe(p));
      cartilla.querySelector('.muestra-tierra__nombre').textContent = nombreDe(p);
      cartilla.querySelector('.muestra-tierra__hex').textContent = colorDe(p).toUpperCase();
      cartilla.querySelector('.muestra-tierra__provincia').textContent = provinciaTexto(p);
      const img = cartilla.querySelector('.muestra-tierra__foto img');
      img.alt = `Foto de la que salió el color ${nombreDe(p).toLowerCase()}`;
      const foto = fotoChica(p.dataset.foto);
      if (img.getAttribute('src') !== foto) img.src = foto;
      marcarZona(img, cartilla.querySelector('.muestra-tierra__zona'), zonaDe(p));
    };
    let elegida = null;
    const mostrarMuestra = (p) => {
      elegida = p;
      pinDe.forEach((pin, q) => pin.classList.toggle('activo', q === p));
      provincias.forEach((el, n) => el.classList.toggle('elegida', n === p.dataset.provincia));
      const foto = muestra.querySelector('.muestra-tierra__foto'), img = foto.querySelector('img');
      const src = img.getAttribute('src');
      if (reducido || !src || src === fotoChica(p.dataset.foto)) { llenarCartilla(muestra, p); return; }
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
    visor.querySelector('.visor-tierra__cerrar').addEventListener('click', () => visor.close());
    visor.addEventListener('click', (e) => { if (e.target === visor) visor.close(); });

    const abrir = (p) => (escritorio.matches ? mostrarMuestra(p) : abrirVisor(p));

    // Si se editó una tierra (modo edición o cambios guardados), se rehacen los puntos y la muestra
    document.addEventListener('tierras-cambiaron', () => {
      dibujarPuntos();
      if (elegida && escritorio.matches) mostrarMuestra(elegida);
    });
  }
}

/* ---------- Taller: pintar con las tierras ----------
   Cada pincelada se arma entera en una máscara y se "revela" como acuarela:
   lavado transparente + borde donde se junta el pigmento + cómo se asienta en el papel.
   Las pinceladas se superponen como veladuras (multiplicar). */
{
  const lienzo = document.querySelector('.papel__lienzo');
  if (lienzo && pastillas.length) {
    bordeDePapel(lienzo.parentElement, 21);
    const ctx = lienzo.getContext('2d');
    const fija = lienzoNuevo(), mascara = lienzoNuevo(), lavado = lienzoNuevo(), borde = lienzoNuevo();
    const cFija = fija.getContext('2d'), cMasc = mascara.getContext('2d'), cLav = lavado.getContext('2d'), cBorde = borde.getContext('2d');
    const nombreColor = document.querySelector('.papel__color span');
    const botonesPincel = [...document.querySelectorAll('[data-pincel]')];

    // forma: cómo toca el papel · irregular: cuánto varía el ancho · satelites: gotas que se abren al costado
    // alfa: carga de pigmento · borde*: pigmento que se junta al secarse · suave: cuánto corre el agua
    // grumos / textura / grano: cómo se asienta el pigmento en el papel (escala grande, media y fina)
    const PINCELES = {
      aguada: { forma: 'redonda', irregular: .08, satelites: 0, alfa: .38, bordeAlfa: .42, bordeBlur: 2.5, suave: .8, grumos: .18, textura: .22, grano: 0 },
      humedo: { forma: 'mancha', irregular: .3, satelites: .15, alfa: .36, bordeAlfa: .32, bordeBlur: 9, suave: 3, grumos: .34, textura: .12, grano: 0 },
      seco: { forma: 'cerdas', irregular: 0, satelites: 0, alfa: .66, bordeAlfa: 0, bordeBlur: 0, suave: 0, grumos: 0, textura: .15, grano: .62 },
    };
    let color = colorDe(pastillas[0]), pincel = PINCELES.aguada, factorGrosor = 1;
    let dpr = 1, ancho = 0, ultimo = null, pintando = false, caja = null, pendiente = false, cerdas = [], recorrido = 0, estela = null;
    const patrones = {};
    // Las muestras de pinceles y grosores se repintan al cambiar el color, el pincel o el tamaño (una vez por cuadro)
    let muestrasPendientes = false, muestrasDiferidas = false;
    const pedirMuestras = () => {
      if (muestrasPendientes) return;
      muestrasPendientes = true;
      requestAnimationFrame(() => { muestrasPendientes = false; pintarMuestras(); });
    };

    const elegirColor = (p) => {
      color = colorDe(p);
      pastillas.forEach((q) => q.setAttribute('aria-pressed', String(q === p)));
      nombreColor.textContent = nombreDe(p);
      pedirMuestras();
    };
    pastillas.forEach((p) => p.addEventListener('click', () => elegirColor(p)));
    elegirColor(pastillas[0]);

    const elegirPincel = (b) => {
      pincel = PINCELES[b.dataset.pincel] || PINCELES.aguada;
      botonesPincel.forEach((q) => q.setAttribute('aria-pressed', String(q === b)));
      pedirMuestras();
    };
    botonesPincel.forEach((b) => b.addEventListener('click', () => elegirPincel(b)));
    if (botonesPincel.length) elegirPincel(botonesPincel.find((b) => b.getAttribute('aria-pressed') === 'true') || botonesPincel[0]);

    // Texturas del papel (se generan una vez)
    const texturas = { grumos: ruido(16, 24, 0, 3), textura: ruido(64, 6, .45, 5), grano: ruido(160, 1, 0, 9) };

    const vaciar = (c) => {
      const k = c.getContext('2d');
      k.save(); k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, c.width, c.height); k.restore();
    };

    // Al cambiar de tamaño, lo pintado se conserva
    const medir = () => {
      const r = lienzo.getBoundingClientRect();
      if (!r.width) return;
      const anterior = lienzoNuevo();
      anterior.width = fija.width; anterior.height = fija.height;
      if (ancho) anterior.getContext('2d').drawImage(fija, 0, 0);
      dpr = densidad(DENSIDAD_LIVIANA);
      ancho = r.width;
      const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
      for (const c of [lienzo, fija, mascara, lavado, borde]) { c.width = W; c.height = H; }
      cFija.drawImage(anterior, 0, 0, W, H);
      ctx.drawImage(fija, 0, 0);
      cMasc.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (const k in texturas) patrones[k] = cLav.createPattern(texturas[k], 'repeat');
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

    // Suma a la máscara de la pincelada un toque del pincel (coordenadas en px de pantalla)
    const estampar = (x, y, r, dx, dy) => {
      cMasc.fillStyle = '#000';
      cMasc.strokeStyle = '#000';
      if (pincel.forma === 'cerdas') {
        const d = Math.hypot(dx, dy);
        if (d < .01) return;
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
      } else {
        const irr = pincel.irregular;
        const circulo = (cx, cy, rr) => { cMasc.beginPath(); cMasc.arc(cx, cy, rr, 0, Math.PI * 2); cMasc.fill(); };
        circulo(x + (Math.random() - .5) * r * .06, y + (Math.random() - .5) * r * .06, r * (1 - irr / 2 + Math.random() * irr));
        if (Math.random() < pincel.satelites) { // el agua se abre hacia los costados
          const a = Math.random() * Math.PI * 2, dist = r * (.55 + Math.random() * .35); // cerca del trazo: se funde en el borde
          circulo(x + Math.cos(a) * dist, y + Math.sin(a) * dist, r * (.25 + Math.random() * .2));
        }
        if (pincel.forma === 'mancha' && Math.random() < .05) { // flor de agua
          const a = Math.random() * Math.PI * 2;
          circulo(x + Math.cos(a) * r * .9, y + Math.sin(a) * r * .9, r * (.35 + Math.random() * .45));
        }
      }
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
    // 1. Lavado: la pincelada teñida con el pigmento (en modo húmedo, con el borde corrido)
    const lavar = ({ x, y, w, h }) => {
      cLav.globalCompositeOperation = 'source-over';
      cLav.clearRect(x, y, w, h);
      cLav.filter = pincel.suave ? `blur(${pincel.suave * dpr}px)` : 'none';
      cLav.drawImage(mascara, x, y, w, h, x, y, w, h);
      cLav.filter = 'none';
      cLav.globalCompositeOperation = 'source-in';
      cLav.fillStyle = rgba(color, pincel.alfa);
      cLav.fillRect(x, y, w, h);
    };
    // 2. Borde: el pigmento se junta donde el agua se seca
    const juntarBorde = ({ x, y, w, h }) => {
      if (!pincel.bordeAlfa) return;
      cBorde.globalCompositeOperation = 'source-over';
      cBorde.clearRect(x, y, w, h);
      cBorde.filter = pincel.suave ? `blur(${pincel.suave * dpr}px)` : 'none';
      cBorde.drawImage(mascara, x, y, w, h, x, y, w, h);
      cBorde.globalCompositeOperation = 'destination-out';
      cBorde.filter = `blur(${pincel.bordeBlur * dpr}px)`;
      cBorde.drawImage(mascara, x, y, w, h, x, y, w, h);
      cBorde.filter = 'none';
      cBorde.globalCompositeOperation = 'source-in';
      cBorde.fillStyle = rgba(color, pincel.bordeAlfa);
      cBorde.fillRect(x, y, w, h);
      cLav.globalCompositeOperation = 'source-over';
      cLav.drawImage(borde, x, y, w, h, x, y, w, h);
    };
    // 3. El pigmento se asienta desparejo: grumos, textura y grano del papel
    const asentar = ({ x, y, w, h }) => {
      cLav.globalCompositeOperation = 'destination-out';
      for (const k of ['grumos', 'textura', 'grano']) {
        if (!pincel[k]) continue;
        cLav.globalAlpha = pincel[k];
        cLav.fillStyle = patrones[k];
        cLav.fillRect(x, y, w, h);
      }
      cLav.globalAlpha = 1;
      cLav.globalCompositeOperation = 'source-over';
    };
    // La pincelada en curso, revelada como acuarela en el lienzo del lavado
    const revelar = (zona) => { lavar(zona); juntarBorde(zona); asentar(zona); };
    // 4. En pantalla: lo ya pintado y encima la pincelada en curso, como veladura
    const mostrar = ({ x, y, w, h }) => {
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(x, y, w, h);
      ctx.drawImage(fija, x, y, w, h, x, y, w, h);
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(lavado, x, y, w, h, x, y, w, h);
      ctx.globalCompositeOperation = 'source-over';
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
      cFija.globalCompositeOperation = 'multiply';
      cFija.drawImage(lavado, 0, 0);
      cFija.globalCompositeOperation = 'source-over';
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
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => lienzo.addEventListener(t, soltar));

    // Deshacer: se guarda cómo estaba el papel antes de cada pincelada (y antes de limpiar)
    const historial = [];
    const botonDeshacer = document.querySelector('.papel__deshacer');
    // aria-disabled y no disabled: así el botón no pierde el foco al vaciarse el historial
    const actualizarDeshacer = () => botonDeshacer?.setAttribute('aria-disabled', String(historial.length === 0));
    function guardarEstado() {
      const copia = lienzoNuevo();
      copia.width = fija.width; copia.height = fija.height;
      copia.getContext('2d').drawImage(fija, 0, 0);
      historial.push(copia);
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
      x.globalCompositeOperation = 'multiply'; x.drawImage(fija, 0, 0); x.globalCompositeOperation = 'source-over';
      const fs = Math.max(12, Math.round(W * .018));
      x.font = `italic 300 ${fs}px Fahkwang, "Helvetica Neue", Arial, sans-serif`;
      x.fillStyle = 'rgba(39, 26, 19, .55)'; x.textAlign = 'right';
      x.fillText('Pintado en Quetzal – del color a la esencia', W - fs, H - fs);
      c.toBlob((blob) => ok(blob), 'image/png');
    });
    // Fecha local (con toISOString, a la noche saldría la de mañana)
    const nombreArchivo = () => `pintura-quetzal-${new Date().toLocaleDateString('sv-SE')}.png`;
    document.querySelector('.papel__descargar')?.addEventListener('click', async () => {
      if (!hayPintura()) { avisar('Pintá algo en el papel antes de descargarlo.'); return; }
      const blob = await componer();
      if (!blob) { avisar('No se pudo preparar la imagen. Probá de nuevo.'); return; }
      const descargas = await window.claude?.use?.('downloads');
      if (descargas) {
        try {
          await descargas.save({ filename: nombreArchivo(), data: blob });
          avisar('¡Listo! Tu pintura se descargó.');
        } catch (e) {
          avisar(e?.code === 'declined' ? '' : e?.code === 'rate_limited' ? 'Ya hay una descarga esperando tu confirmación.' : 'No se pudo descargar desde esta vista.');
        }
        return;
      }
      // Fuera de claude.ai: descarga directa del navegador
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = nombreArchivo();
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      avisar('¡Listo! Tu pintura se descargó.');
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
      botonesGrosor.forEach((q) => q.setAttribute('aria-pressed', String(q === b)));
    }));

    // Muestras de pinceles y grosores: una pincelada de prueba con el motor del taller, en el color elegido.
    // Se pinta arriba a la izquierda de los lienzos de trabajo y se copia a la muestra.
    const GROSOR_MUESTRA = .14; // radio del pincel medio, en proporción al alto de la muestra
    const PASOS_MUESTRA = 24;
    const ARCO_MUESTRA = { x0: .1, largo: .8, y: .62, alto: .3 }; // la pincelada de prueba, en proporción a la muestra
    const SEMILLA_MUESTRAS = 70, BORDE_MUESTRAS = 4; // bordes rotos de las muestras, en % de su tamaño
    const botonesMuestra = [...document.querySelectorAll('.muestra-pincel')];
    botonesMuestra.forEach((b, i) => bordeRoto(b.querySelector('.muestra-pincel__trazo'), SEMILLA_MUESTRAS + i, BORDE_MUESTRAS));
    const pintarMuestra = (boton) => {
      const muestra = boton.querySelector('.muestra-pincel__trazo');
      const w = muestra.offsetWidth, h = muestra.offsetHeight; // sin la rotación ni la escala de la muestra
      if (!w || !h || w > ancho) return;
      const elegido = pincel;
      pincel = PINCELES[boton.dataset.pincel] || pincel; // las de grosor muestran el pincel elegido
      try {
        const base = h * GROSOR_MUESTRA * (Number(boton.dataset.grosor) || 1), { x0, largo, y, alto } = ARCO_MUESTRA;
        empezarPincelada({ x: w * x0, y: h * y }, base);
        for (let i = 1; i <= PASOS_MUESTRA; i++) {
          const t = i / PASOS_MUESTRA;
          avanzarPincelada({ x: w * (x0 + largo * t), y: h * (y - alto * Math.sin(t * Math.PI)) }, base);
        }
        terminarPincelada();
        revelar(zonaDeLaPincelada());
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
        img.srcset = fuente.srcset; img.src = fuente.src; img.alt = fuente.alt;
        texto.textContent = fuente.alt;
        visor.showModal();
      });
    });
    visor.querySelector('.visor__cerrar').addEventListener('click', () => visor.close());
    visor.addEventListener('click', (e) => { if (e.target === visor) visor.close(); });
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
  cajon.querySelector('.cajon__cerrar')?.addEventListener('click', () => cajon.close());
  cajon.addEventListener('click', (e) => { if (e.target === cajon) cajon.close(); });
});

/* ---------- Panel de ajustes de prueba: texturas, borde de las pestañas, cintas y cantidad de texto ---------- */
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
    botonesOpcion.forEach((b) => { if (b.dataset.opcion === clave) b.setAttribute('aria-pressed', String(b.dataset.valor === valor)); });
    guardarPref(clave, valor);
  };
  botonesOpcion.forEach((b) => b.addEventListener('click', () => ponerOpcion(b.dataset.opcion, b.dataset.valor)));
  new Set(botonesOpcion.map((b) => b.dataset.opcion)).forEach((clave) => {
    ponerOpcion(clave, raiz.dataset[clave] ?? botonesOpcion.find((b) => b.dataset.opcion === clave).dataset.valor);
  });

  const botonesTxt = [...document.querySelectorAll('[data-textos]')];
  const ponerTextos = (modo) => {
    botonesTxt.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.textos === modo)));
    plegables.forEach((el) => plegar(el, modo === 'todo'));
    guardarPref('textos', modo);
  };
  botonesTxt.forEach((b) => b.addEventListener('click', () => ponerTextos(b.dataset.textos)));
  ponerTextos(leerPref('textos', 'resumen'));
}

/* ---------- Paneles de revoque: bordes rotos ---------- */
function bordeRoto(el, s, amp = 1.8) {
  const azar = semilla(s), j = () => azar() * amp, pts = [];
  const lado = (n, fn) => { for (let i = 0; i < n; i++) pts.push(fn(i / n)); };
  lado(34, (t) => `${(t * 100).toFixed(2)}% ${j().toFixed(2)}%`);
  lado(18, (t) => `${(100 - j()).toFixed(2)}% ${(t * 100).toFixed(2)}%`);
  lado(34, (t) => `${(100 - t * 100).toFixed(2)}% ${(100 - j()).toFixed(2)}%`);
  lado(18, (t) => `${j().toFixed(2)}% ${(100 - t * 100).toFixed(2)}%`);
  el.style.clipPath = `polygon(${pts.join(', ')})`;
}
document.querySelectorAll('.revoque__placa').forEach((el, i) => bordeRoto(el, 50 + i));

/* ---------- Portada: cintas de acuarela con los pigmentos de las tierras ---------- */
// Cada cinta baja en diagonal desde arriba a la derecha y se afina en las puntas.
// Se abren en abanico: cada una arranca más abajo por el borde derecho y termina más a la derecha.
// Devuelve su eje (de la cola a la punta) y el ancho en cada punto.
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
  const grano = eje.map(() => azar() * .6);
  return { eje, ancho: (i) => anchoMax * Math.sin(Math.PI * i / n) ** .6 * (1 + .28 * Math.sin(i / n * 9 + fase)) + grano[i] };
}

// Caminos: largo acumulado, el punto a cierta distancia del principio y el último tramo de cierto largo
function largos(pts) {
  const ac = [0];
  for (let i = 1; i < pts.length; i++) ac.push(ac[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return ac;
}
const mezclar = ([ax, ay], [bx, by], t) => [ax + (bx - ax) * t, ay + (by - ay) * t];
function puntoA(pts, ac, d) {
  let lo = 1, hi = pts.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (ac[m] < d) lo = m + 1; else hi = m; }
  return mezclar(pts[lo - 1], pts[lo], clamp((d - ac[lo - 1]) / (ac[lo] - ac[lo - 1] || 1)));
}
function ultimoTramo(pts, largo) {
  for (let i = pts.length - 1, d = 0; i > 0; i--) {
    const tramo = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (d + tramo >= largo) return [mezclar(pts[i], pts[i - 1], (largo - d) / (tramo || 1)), ...pts.slice(i)];
    d += tramo;
  }
  return pts;
}

// Sueltas, las cintas van detrás del puntero por el camino que hizo, más finas para que se vea cada pigmento.
// Cómo se acomodan es la variante "Cintas" del panel de ajustes: el corrimiento a un costado del camino
// (en separaciones, según el lugar de la cinta y u, de 0 en la punta a 1 en la cola), el largo y el ancho.
const MODOS_CINTAS = {
  abanico: { lado: (lugar, u) => lugar * u * 1.6, largo: .6, ancho: .35, enFila: false }, // juntas en la punta, abiertas en la cola
  chato: { lado: (lugar) => lugar, largo: .6, ancho: .3, enFila: false }, // una al lado de la otra, como un pincel chato cargado
  fila: { lado: () => 0, largo: .3, ancho: .5, enFila: true }, // una detrás de la otra, como el sendero
};
const SEPARACION_CINTAS = .03; // entre cintas sueltas, por el lado menor de la portada
const SOLAPE_FILA = .35; // en fila, cada cinta arranca sobre este tramo de la anterior
// Con el quetzal, las cintas son su cola: más finas, más juntas y un poco más cortas
const COLA = { sola: { largo: 1, ancho: 1, abre: 1 }, quetzal: { largo: .85, ancho: .55, abre: .5 } };
const DEMORA_PUNTA = 45; // ms en que la punta recorre casi dos tercios de lo que le falta: llega sin pasarse, no rebota
const VELOCIDAD_PUNTA = 2.5; // px/ms como máximo
const TANGENTE = 16; // px a cada lado para la dirección del camino: más, y el costado gira más suave en las curvas
const QUIETA = .2; // px por cuadro: con menos, la punta ya llegó
const PASO_RASTRO = 2; // px entre puntos del camino
const DURACION_SALIDA = 700, ESCALON_SALIDA = 45; // ms; se van sumando de a una
const DURACION_VUELTA = 900, ESCALON_VUELTA = 70; // ms; cada una vuelve un poco después de la anterior
const DT_MAX = 50; // ms: al volver de otra pestaña no salta
const MARGEN_PUNTA = 12; // px: la punta no se sale del papel
const ESPERA_TOQUE = 350; // ms con el dedo quieto hasta que se sueltan
const TOLERANCIA_TOQUE = 10; // px: si el dedo se mueve más antes de eso, es para bajar la página
const TOQUE_RECIENTE = 700; // ms: el clic que el celular manda después de un toque no cuenta
const suave = (t) => (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const CAIDA_COLA = 1.2; // 1/s: con el quetzal, lo rápido que el camino vuelve a colgar
const PRENDER_COLA = 250; // ms: cuando el quetzal llega, la punta del camino pasa a su rabadilla de a poco

// La punta del camino se acerca al puntero; el camino guarda solo lo que las cintas necesitan
function avanzarCamino(s, dt) {
  const [x, y] = s.cabeza, [ox, oy] = s.puntero, falta = Math.hypot(ox - x, oy - y);
  const paso = pasoHacia(falta, dt, DEMORA_PUNTA, VELOCIDAD_PUNTA * dt);
  if (falta) s.cabeza = [x + ((ox - x) * paso) / falta, y + ((oy - y) * paso) / falta];
  sumarAlRastro(s);
  return paso;
}
function sumarAlRastro(s) {
  const r = s.rastro, n = r.length;
  if (Math.hypot(s.cabeza[0] - r[n - 2][0], s.cabeza[1] - r[n - 2][1]) < PASO_RASTRO) r[n - 1] = s.cabeza;
  else r.push(s.cabeza);
  s.rastro = ultimoTramo(r, s.largoCamino);
}
// Con el quetzal, la punta del camino es su rabadilla: las cintas son su cola y de a poco cuelgan, como plumas
function llevarCamino(s, dt, rabadilla) {
  s.cabeza = rabadilla;
  sumarAlRastro(s);
  const r = s.rastro, k = 1 - Math.exp((-CAIDA_COLA * dt) / 1000);
  const tramos = r.slice(0, -1).map((p, i) => [p[0] - r[i + 1][0], p[1] - r[i + 1][1]]);
  for (let i = r.length - 2; i >= 0; i--) {
    const [dx, dy] = tramos[i], l = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const b = a + diferenciaAngular(Math.PI / 2, a) * k;
    r[i] = [r[i + 1][0] + Math.cos(b) * l, r[i + 1][1] + Math.sin(b) * l];
  }
}
// Eje de una cinta suelta: su tramo del camino, corrido a un costado
function ejeSobreCamino(c, s, pts, ac) {
  const total = ac.at(-1), n = c.reposo.eje.length - 1;
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = 1 - i / n, d = total - c.atras - c.largoSuelta * u;
    const p = puntoA(pts, ac, d), a = puntoA(pts, ac, d - TANGENTE), b = puntoA(pts, ac, d + TANGENTE);
    const dl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, lado = s.modo.lado(c.lugar, u) * s.separacion * s.cola.abre;
    return [p[0] - ((b[1] - a[1]) / dl) * lado, p[1] + ((b[0] - a[0]) / dl) * lado];
  });
}
// Al soltarse, el camino de partida es el de la cinta del medio, llevado hasta el puntero (y estirado si no alcanza)
function caminoDePartida(s, [fx, fy] = s.puntero) {
  const eje = s.cintas[s.cintas.length >> 1].reposo.eje, [px, py] = eje.at(-1);
  const pts = eje.map(([x, y]) => [x + fx - px, y + fy - py]);
  const falta = s.largoCamino - largos(pts).at(-1), [a, b] = pts, l = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
  if (falta > 0) pts.unshift([a[0] + ((a[0] - b[0]) / l) * falta, a[1] + ((a[1] - b[1]) / l) * falta]);
  return pts;
}

{
  const lienzo = document.querySelector('.cintas');
  if (lienzo) {
    const portada = lienzo.closest('.portada'), raiz = document.documentElement;
    const s = { cintas: [], puntero: [0, 0], separacion: 0, estado: 'reposo', modo: MODOS_CINTAS.abanico };
    let W = 0, H = 0, dpr = 1, ctx = null, pinceles = null, pedido = 0, antes = 0;

    // Quietas se pintan a la resolución de la pantalla; en movimiento, a 1x y ampliadas: la acuarela es blanda, no se nota
    const pintarCon = (p, destino) => s.cintas.forEach((c) => p([silueta(c.eje, (i) => c.reposo.ancho(i) * c.factor)], (a) => rgba(c.color, a), destino));
    const pintarSeco = () => { ctx.clearRect(0, 0, lienzo.width, lienzo.height); pintarCon(pinceles.seco, ctx); };
    const pintarVivo = () => {
      const b = pinceles.borrador;
      b.clearRect(0, 0, b.canvas.width, b.canvas.height);
      pintarCon(pinceles.vivo, b);
      ctx.clearRect(0, 0, lienzo.width, lienzo.height);
      ctx.drawImage(b.canvas, 0, 0, lienzo.width, lienzo.height);
    };
    const crearPinceles = () => {
      const b = lienzoNuevo(Math.round(W), Math.round(H));
      return { seco: pincel(lienzo.width, lienzo.height, dpr), vivo: pincel(b.width, b.height, 1, 1 / dpr), borrador: b.getContext('2d') };
    };
    const medir = () => {
      const r = lienzo.getBoundingClientRect();
      if (!r.width || !r.height) return;
      ({ width: W, height: H } = r);
      dpr = densidad(DENSIDAD_MAX);
      const azar = semilla(8);
      lienzo.width = Math.round(W * dpr); lienzo.height = Math.round(H * dpr);
      ctx = lienzo.getContext('2d'); pinceles = null;
      cancelAnimationFrame(pedido); pedido = 0; s.estado = 'reposo'; delete portada.dataset.siguiendo;
      if (s.conQuetzal) { window.quetzalPortada?.volver(); s.conQuetzal = false; }
      s.separacion = Math.min(W, H) * SEPARACION_CINTAS;
      const colores = Object.values(PIGMENTOS_VIVOS);
      s.cintas = colores.map((color, k) => {
        const reposo = cinta(k, W, H, azar);
        return { color, reposo, eje: reposo.eje, factor: 1, lugar: k - (colores.length - 1) / 2, largoReposo: largos(reposo.eje).at(-1) };
      });
      pintarCon(pincel(lienzo.width, lienzo.height, dpr), ctx);
    };
    new ResizeObserver(medir).observe(lienzo);

    // Cada cinta pasa de donde estaba a su lugar en el camino (al soltarse) o a su lugar de siempre (al volver)
    const transicion = (ahora, duracion, escalon, destino, factor) => {
      let falta = false;
      s.cintas.forEach((c, k) => {
        const t = clamp((ahora - s.desde - k * escalon) / duracion), e = suave(t), hacia = destino(c);
        c.eje = t < 1 ? c.salida.map((p, i) => mezclar(p, hacia[i], e)) : hacia;
        c.factor = t < 1 ? c.factorDesde + (factor - c.factorDesde) * e : factor;
        falta ||= t < 1;
      });
      return falta;
    };
    // Del lienzo a la pantalla y al revés: el quetzal vuela en la pantalla
    const delLienzo = ([x, y]) => { const r = lienzo.getBoundingClientRect(); return [x + r.left, y + r.top]; };
    const aLienzo = ([x, y]) => { const r = lienzo.getBoundingClientRect(); return [x - r.left, y - r.top]; };
    const seguir = (dt, ahora) => {
      // Con el quetzal, él lleva la punta; siempre aletea, así que la cola nunca queda quieta
      const rabadilla = s.conQuetzal && window.quetzalPortada?.ancla(ahora);
      if (rabadilla) {
        s.prendida ??= ahora;
        llevarCamino(s, dt, mezclar(s.cabeza, aLienzo(rabadilla), clamp((ahora - s.prendida) / PRENDER_COLA)));
      }
      const movida = rabadilla ? Infinity : avanzarCamino(s, dt), ac = largos(s.rastro);
      const llegando = transicion(ahora, DURACION_SALIDA, ESCALON_SALIDA, (c) => ejeSobreCamino(c, s, s.rastro, ac), s.modo.ancho * s.cola.ancho);
      // Mientras el quetzal viene, las cintas lo esperan aunque el puntero esté quieto
      return llegando || s.conQuetzal || movida > QUIETA;
    };
    const volverPaso = (ahora) => {
      const falta = transicion(ahora, DURACION_VUELTA, ESCALON_VUELTA, (c) => c.reposo.eje, 1);
      if (!falta) s.estado = 'reposo';
      return falta;
    };
    const cuadro = (ahora) => {
      pedido = 0;
      const dt = antes ? Math.min(ahora - antes, DT_MAX) : 16;
      antes = ahora;
      const sigue = s.estado === 'siguiendo' ? seguir(dt, ahora) : s.estado === 'volviendo' && volverPaso(ahora);
      if (sigue) { pintarVivo(); pedirCuadro(); } else { antes = 0; pintarSeco(); }
    };
    const pedirCuadro = () => { pedido ||= requestAnimationFrame(cuadro); };

    const soltarCintas = (conDedo = false) => {
      pinceles ??= crearPinceles();
      s.modo = MODOS_CINTAS[raiz.dataset.cintas] ?? MODOS_CINTAS.abanico;
      s.conQuetzal = window.quetzalPortada?.despegar(() => delLienzo(s.puntero), conDedo) ?? false;
      s.cola = s.conQuetzal ? COLA.quetzal : COLA.sola;
      let atras = 0;
      s.cintas.forEach((c) => {
        c.salida = c.eje; c.factorDesde = c.factor;
        c.largoSuelta = c.largoReposo * s.modo.largo * s.cola.largo;
        c.atras = s.modo.enFila ? atras : 0;
        atras += c.largoSuelta * (1 - SOLAPE_FILA);
      });
      s.largoCamino = Math.max(...s.cintas.map((c) => c.atras + c.largoSuelta)) + TANGENTE;
      const rabadilla = s.conQuetzal && window.quetzalPortada.ancla();
      s.prendida = rabadilla ? -Infinity : null;
      s.rastro = caminoDePartida(s, rabadilla ? aLienzo(rabadilla) : s.puntero); s.cabeza = s.rastro.at(-1);
      s.desde = performance.now(); s.estado = 'siguiendo'; portada.dataset.siguiendo = ''; pedirCuadro();
    };
    const volver = () => {
      if (s.conQuetzal) window.quetzalPortada?.volver();
      s.conQuetzal = false;
      s.cintas.forEach((c) => { c.salida = c.eje; c.factorDesde = c.factor; });
      s.desde = performance.now(); s.estado = 'volviendo'; delete portada.dataset.siguiendo; pedirCuadro();
    };
    const apuntar = (x, y) => {
      const r = lienzo.getBoundingClientRect();
      s.puntero = [clamp(x - r.left, MARGEN_PUNTA, r.width - MARGEN_PUNTA), clamp(y - r.top, MARGEN_PUNTA, r.height - MARGEN_PUNTA)];
    };

    // Escritorio: un clic en la portada las suelta y te siguen; otro clic (o Esc) las devuelve
    const conMouse = (sePueden, recienTocada) => {
      portada.addEventListener('click', (e) => {
        if (!sePueden() || recienTocada() || e.target.closest('a, button') || !getSelection().isCollapsed) return;
        if (s.estado === 'siguiendo') { volver(); return; }
        apuntar(e.clientX, e.clientY); soltarCintas();
      });
      portada.addEventListener('pointermove', (e) => {
        if (s.estado !== 'siguiendo' || e.pointerType === 'touch') return;
        apuntar(e.clientX, e.clientY); pedirCuadro();
      });
      addEventListener('keydown', (e) => { if (e.key === 'Escape' && s.estado === 'siguiendo') volver(); });
    };
    // Celular: con el dedo quieto un momento se sueltan, deslizando te siguen y al levantarlo vuelven
    const conDedo = (sePueden, alTocar) => {
      const texto = lienzo.parentElement;
      let espera = 0, inicio = null;
      texto.addEventListener('touchstart', (e) => {
        alTocar();
        if (e.touches.length !== 1 || !sePueden()) return;
        inicio = [e.touches[0].clientX, e.touches[0].clientY];
        espera = setTimeout(() => { espera = 0; apuntar(...inicio); soltarCintas(true); }, ESPERA_TOQUE);
      }, { passive: true });
      texto.addEventListener('touchmove', (e) => {
        const { clientX: x, clientY: y } = e.touches[0];
        if (espera && Math.hypot(x - inicio[0], y - inicio[1]) > TOLERANCIA_TOQUE) { clearTimeout(espera); espera = 0; }
        if (s.estado !== 'siguiendo') return;
        e.preventDefault(); apuntar(x, y); pedirCuadro();
      }, { passive: false });
      const levantar = () => { alTocar(); clearTimeout(espera); espera = 0; if (s.estado === 'siguiendo') volver(); };
      texto.addEventListener('touchend', levantar);
      texto.addEventListener('touchcancel', levantar);
      texto.addEventListener('contextmenu', (e) => { if (s.estado === 'siguiendo') e.preventDefault(); });
    };

    if (!reducido) {
      // Se pueden soltar cuando terminan de pintarse al cargar, y no mientras se edita la página
      let pintadas = false, ultimoToque = 0;
      Promise.allSettled(lienzo.getAnimations().map((a) => a.finished)).then(() => { pintadas = true; });
      const sePueden = () => pintadas && !raiz.classList.contains('editando');
      conMouse(sePueden, () => performance.now() - ultimoToque < TOQUE_RECIENTE);
      conDedo(sePueden, () => { ultimoToque = performance.now(); });
      // Si la portada sale de la pantalla, vuelven solas
      new IntersectionObserver(([e]) => { if (!e.isIntersecting && s.estado === 'siguiendo') volver(); }).observe(portada);
    }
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
  pintar(pinceladas, (a) => rgba(color, Math.min(1, a * carga)), ctx);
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

  const iniciar = async () => {
    const db = await window.claude?.use?.('db');
    if (!db) return;
    // Acá se ven las fotos originales: las variantes no siguen a una foto cambiada ni a un tamaño nuevo
    fotos().forEach((img) => img.removeAttribute('srcset'));
    const ref = db.doc('ediciones/sitio');
    let guardado = {};
    try {
      const snap = await ref.get();
      if (snap.exists) { guardado = structuredClone(snap.data() || {}); aplicar(guardado); }
    } catch { /* sin ediciones guardadas: queda la versión original */ }

    // El almacén de archivos solo se entrega a quien puede editar: sin él, no hay botón
    const archivos = await window.claude.use('assets');
    if (!archivos) return;
    const raiz = document.documentElement;
    const abrir = document.querySelector('.editar__abrir');
    const barra = document.querySelector('.editar__barra');
    const estado = document.querySelector('.editar__estado');
    const herramientas = document.querySelector('.editar__foto');
    const selector = document.querySelector('.editar__archivo');
    const [bGuardar, bDescartar, bListo] = ['guardar', 'descartar', 'salir'].map((a) => document.querySelector(`[data-editar="${a}"]`));
    if (!abrir || !barra) return;
    abrir.hidden = false;

    let editando = false, sucio = false, elegida = null;
    let cambios = { textos: {}, fotos: {}, tamanos: {}, tierras: {} };
    const decir = (msg) => { estado.textContent = msg; };
    const marcar = (valor) => {
      sucio = valor;
      bGuardar.disabled = !sucio; bDescartar.disabled = !sucio; bListo.disabled = sucio;
      if (sucio) decir('Hay cambios sin guardar.');
    };
    const cerrarHerramientas = () => { herramientas.hidden = true; elegida?.classList.remove('editar__elegida'); elegida = null; };
    const entrar = () => {
      editando = true;
      cambios = { textos: { ...(guardado.textos || {}) }, fotos: { ...(guardado.fotos || {}) }, tamanos: { ...(guardado.tamanos || {}) }, tierras: { ...(guardado.tierras || {}) } };
      raiz.classList.add('editando');
      textos().forEach((el) => { el.contentEditable = 'true'; });
      abrir.hidden = true; barra.hidden = false;
      decir(''); marcar(false);
    };
    const salir = () => {
      editando = false;
      raiz.classList.remove('editando');
      textos().forEach((el) => el.removeAttribute('contenteditable'));
      cerrarHerramientas();
      barra.hidden = true; abrir.hidden = false;
    };
    abrir.addEventListener('click', entrar);
    bListo.addEventListener('click', () => { if (!sucio) salir(); });
    bDescartar.addEventListener('click', () => {
      aplicar(guardado);
      textos().forEach((el) => { if (!(guardado.textos || {})[el.dataset.ed] && el.dataset.htmlOriginal) el.innerHTML = el.dataset.htmlOriginal; });
      cambios = { textos: { ...(guardado.textos || {}) }, fotos: { ...(guardado.fotos || {}) }, tamanos: { ...(guardado.tamanos || {}) }, tierras: { ...(guardado.tierras || {}) } };
      marcar(false); decir('Se descartaron los cambios.');
    });
    bGuardar.addEventListener('click', async () => {
      const datos = {
        textos: Object.fromEntries(Object.entries(cambios.textos).map(([k, v]) => [k, limpiarHtml(v)])),
        fotos: cambios.fotos, tamanos: cambios.tamanos, tierras: cambios.tierras, actualizado: new Date().toISOString(),
      };
      bGuardar.disabled = true; decir('Guardando…');
      try {
        await ref.set(datos);
        guardado = structuredClone(datos);
        marcar(false); decir('Cambios guardados. Ya los ve cualquiera que abra el link.');
      } catch (e) {
        bGuardar.disabled = false;
        decir(e?.code === 'invalid_argument' ? 'Tu acceso a este link no permite guardar cambios.' : 'No se pudo guardar. Probá de nuevo en un momento.');
      }
    });
    addEventListener('beforeunload', (e) => { if (sucio) e.preventDefault(); });

    // Textos: se escribe directo sobre la página
    textos().forEach((el) => { el.dataset.htmlOriginal = el.innerHTML; });
    document.addEventListener('input', (e) => {
      const el = e.target.closest?.('[data-ed]');
      if (!editando || !el) return;
      cambios.textos[el.dataset.ed] = el.innerHTML;
      marcar(true);
    });

    /* Editor de una tierra: foto, zona del círculo, nombre, provincia y color */
    let abrirEditor = null;
    const editor = document.querySelector('.editor-tierra');
    if (editor?.showModal) {
      const q = (sel) => editor.querySelector(sel);
      const eFoto = q('.editor-tierra__foto'), eImg = q('.editor-tierra__foto img'), eZona = q('.editor-tierra__zona');
      const eTam = q('.editor-tierra__tamano'), eNombre = q('.editor-tierra__nombre'), eProv = q('.editor-tierra__provincia');
      const eMuestra = q('.editor-tierra__muestra'), eHex = q('.editor-tierra__hex'), eEstado = q('.editor-tierra__estado'), eArchivo = q('.editor-tierra__archivo');
      const provinciasMapa = [...new Set([...document.querySelectorAll('.mapa__relleno [data-provincia]')].map((el) => el.dataset.provincia))].sort((a, b) => a.localeCompare(b, 'es'));
      eProv.replaceChildren(...provinciasMapa.map((n) => new Option(n, n)));
      let actual = null, b = null; // b: borrador de la tierra que se está editando
      const decirEd = (m) => { eEstado.textContent = m; };
      const medidas = () => ({ W: eImg.naturalWidth || 1, H: eImg.naturalHeight || 1 });
      // El círculo se guarda como el recuadro que lo contiene, en fracciones del ancho y el alto de la foto
      const semiejes = () => { const { W, H } = medidas(); const d = (b.pct / 100) * Math.min(W, H); return [d / 2 / W, d / 2 / H]; };
      const acotar = () => { const [hx, hy] = semiejes(); b.cx = clamp(b.cx, hx, 1 - hx); b.cy = clamp(b.cy, hy, 1 - hy); };
      const dibujar = () => {
        acotar();
        const [hx, hy] = semiejes();
        Object.assign(eZona.style, { left: `${(b.cx - hx) * 100}%`, top: `${(b.cy - hy) * 100}%`, width: `${hx * 200}%`, height: `${hy * 200}%` });
        eTam.value = String(Math.round(b.pct));
      };
      const desdeZona = (zona) => {
        const [x0, y0, x1, y1] = zona.split(/\s+/).map(Number), { W, H } = medidas();
        const d = Math.max((x1 - x0) * W, (y1 - y0) * H);
        b.cx = (x0 + x1) / 2; b.cy = (y0 + y1) / 2; b.pct = clamp((d / Math.min(W, H)) * 100, 4, 70);
      };
      const aZona = () => { acotar(); const [hx, hy] = semiejes(); return [b.cx - hx, b.cy - hy, b.cx + hx, b.cy + hy].map((v) => clamp(v, 0, 1).toFixed(3)).join(' '); };
      const pintarColor = () => { eMuestra.style.setProperty('--c', b.color); eHex.textContent = b.color.toUpperCase(); };
      // El color es la mediana de los píxeles dentro del círculo (no se deja engañar por un brillo o una sombra)
      const tomarColor = () => {
        if (!eImg.naturalWidth) return;
        const { W, H } = medidas(), k = Math.min(1, 480 / Math.max(W, H)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k));
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(eImg, 0, 0, c.width, c.height);
        let px;
        try { px = x.getImageData(0, 0, c.width, c.height).data; } catch { decirEd('No se puede leer el color de esta foto.'); return; }
        const [hx] = semiejes(), cx = b.cx * c.width, cy = b.cy * c.height, rad = hx * c.width * .92;
        const R = [], G = [], A = [];
        for (let yy = Math.max(0, Math.floor(cy - rad)); yy < Math.min(c.height, cy + rad); yy++) {
          for (let xx = Math.max(0, Math.floor(cx - rad)); xx < Math.min(c.width, cx + rad); xx++) {
            if ((xx - cx) ** 2 + (yy - cy) ** 2 > rad * rad) continue;
            const i = (yy * c.width + xx) * 4; R.push(px[i]); G.push(px[i + 1]); A.push(px[i + 2]);
          }
        }
        if (!R.length) return;
        const mediana = (v) => v.sort((m, n) => m - n)[v.length >> 1];
        b.color = '#' + [R, G, A].map((v) => mediana(v).toString(16).padStart(2, '0')).join('').toUpperCase();
        pintarColor(); decirEd('Color tomado del círculo.');
      };
      // Mover el círculo: arrastrándolo, tocando otra parte de la foto o con las flechas
      let arrastre = null;
      eFoto.addEventListener('pointerdown', (e) => {
        if (!b) return;
        e.preventDefault(); eFoto.setPointerCapture(e.pointerId);
        const r = eImg.getBoundingClientRect();
        if (e.target !== eZona) { b.cx = (e.clientX - r.left) / r.width; b.cy = (e.clientY - r.top) / r.height; dibujar(); }
        arrastre = { x: e.clientX, y: e.clientY, cx: b.cx, cy: b.cy, r };
      });
      eFoto.addEventListener('pointermove', (e) => {
        if (!arrastre) return;
        b.cx = arrastre.cx + (e.clientX - arrastre.x) / arrastre.r.width;
        b.cy = arrastre.cy + (e.clientY - arrastre.y) / arrastre.r.height;
        dibujar();
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => eFoto.addEventListener(t, () => { arrastre = null; }));
      eTam.addEventListener('input', () => { b.pct = Number(eTam.value); dibujar(); });
      eZona.addEventListener('keydown', (e) => {
        const paso = e.shiftKey ? .05 : .01;
        const mov = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[e.key];
        if (mov) { e.preventDefault(); b.cx += mov[0]; b.cy += mov[1]; dibujar(); }
        if (e.key === '+' || e.key === '=') { b.pct = clamp(b.pct + 2, 4, 70); dibujar(); }
        if (e.key === '-') { b.pct = clamp(b.pct - 2, 4, 70); dibujar(); }
      });
      abrirEditor = (p) => {
        actual = p;
        b = { foto: p.dataset.foto, archivo: (cambios.tierras[p.dataset.tierra] || {}).archivo, color: colorDe(p), cx: .5, cy: .5, pct: 20 };
        eNombre.value = nombreDe(p);
        if (![...eProv.options].some((o) => o.value === p.dataset.provincia)) eProv.add(new Option(p.dataset.provincia, p.dataset.provincia), 0);
        eProv.value = p.dataset.provincia;
        pintarColor(); decirEd('');
        const listo = () => { desdeZona(p.dataset.zona); dibujar(); };
        eImg.onload = listo;
        eImg.src = p.dataset.foto;
        if (eImg.complete && eImg.naturalWidth) listo();
        editor.showModal();
      };
      editor.addEventListener('click', (e) => {
        if (e.target === editor) { editor.close(); return; }
        const accion = e.target.closest('[data-tierra-accion]')?.dataset.tierraAccion;
        if (!accion || !actual) return;
        if (accion === 'cancelar') editor.close();
        if (accion === 'color') tomarColor();
        if (accion === 'foto') eArchivo.click();
        if (accion === 'restablecer') {
          delete cambios.tierras[actual.dataset.tierra];
          ponerTierra(actual, JSON.parse(actual.dataset.original));
          document.dispatchEvent(new Event('tierras-cambiaron'));
          marcar(true); editor.close(); decir('La tierra volvió a su versión original. Guardá para que quede.');
        }
        if (accion === 'aplicar') {
          const entrada = { zona: aZona(), color: b.color, provincia: eProv.value, nombre: eNombre.value.trim().slice(0, 40) || nombreDe(actual), confirmada: true };
          if (b.archivo) entrada.archivo = b.archivo;
          cambios.tierras[actual.dataset.tierra] = entrada;
          ponerTierra(actual, { ...entrada, foto: b.foto });
          document.dispatchEvent(new Event('tierras-cambiaron'));
          marcar(true); editor.close(); decir('Tierra actualizada. Guardá para que quede.');
        }
      });
      eArchivo.addEventListener('change', async () => {
        const archivo = eArchivo.files?.[0];
        eArchivo.value = '';
        if (!archivo || !b) return;
        decirEd('Subiendo la foto…');
        try {
          const listo = await achicarArchivo(archivo);
          const tipo = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(listo.type) ? listo.type : 'image/jpeg';
          const res = await archivos.upload(listo, { type: tipo });
          b.foto = res.url; b.archivo = res.id; b.cx = .5; b.cy = .5; b.pct = 30;
          eImg.onload = () => { dibujar(); tomarColor(); decirEd('Foto nueva. Ubicá el círculo y tocá “Aplicar”.'); };
          eImg.src = res.url;
        } catch (err) {
          decirEd(MENSAJES[err?.code] || 'No se pudo subir la foto. Probá de nuevo.');
        }
      });
    }

    // Fotos: tocarlas abre las opciones (y no el visor ni los enlaces)
    const ubicar = () => {
      if (!elegida) return;
      const r = elegida.getBoundingClientRect();
      herramientas.style.top = `${Math.max(8, r.top + scrollY + 10)}px`;
      herramientas.style.left = `${Math.max(8, Math.min(r.left + scrollX + 10, scrollX + innerWidth - herramientas.offsetWidth - 8))}px`;
    };
    document.addEventListener('click', (e) => {
      if (!editando) return;
      if (e.target.closest('.editar, .editor-tierra')) return;
      // Tocar un punto del mapa o una pastilla abre el editor de esa tierra
      const tierra = e.target.closest('.pin, .caja .pastilla');
      if (tierra) {
        e.preventDefault(); e.stopPropagation();
        const p = tierra.classList.contains('pin') ? document.querySelector(`.caja .pastilla[data-tierra="${tierra.dataset.tierra}"]`) : tierra;
        if (p) abrirEditor?.(p);
        return;
      }
      const img = e.target.closest('img[data-ed-img]');
      if (img) {
        e.preventDefault(); e.stopPropagation();
        elegida?.classList.remove('editar__elegida');
        elegida = img; img.classList.add('editar__elegida');
        herramientas.hidden = false; ubicar();
        return;
      }
      if (e.target.closest('a, .cuadro, .pin, summary')) { e.preventDefault(); e.stopPropagation(); }
      cerrarHerramientas();
    }, true);
    addEventListener('resize', ubicar);

    const escalaDe = (img) => Number(cambios.tamanos[img.dataset.edImg]) || 1;
    const escalar = (img, valor) => {
      const v = Math.round(clamp(valor, .4, 2.5) * 100) / 100;
      bloqueDe(img).style.zoom = v === 1 ? '' : String(v);
      if (v === 1) delete cambios.tamanos[img.dataset.edImg]; else cambios.tamanos[img.dataset.edImg] = v;
      marcar(true); requestAnimationFrame(ubicar);
    };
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
    const MENSAJES = {
      too_large: 'La foto pesa demasiado. Probá con una más liviana.',
      unsupported_type: 'Ese formato no se puede usar. Subí una foto JPG, PNG o WebP.',
      rate_limited: 'Demasiados intentos seguidos. Esperá un momento y probá de nuevo.',
      quota_or_state: 'No queda espacio para más fotos en esta página.',
      upstream_auth: 'Se cerró la sesión. Recargá la página e ingresá de nuevo.',
    };
    selector.addEventListener('change', async () => {
      const archivo = selector.files?.[0], img = elegida;
      selector.value = '';
      if (!archivo || !img) return;
      decir('Subiendo la foto…');
      try {
        const listo = await achicarArchivo(archivo);
        const tipo = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(listo.type) ? listo.type : 'image/jpeg';
        const res = await archivos.upload(listo, { type: tipo });
        img.src = res.url;
        cambios.fotos[img.dataset.edImg] = { archivo: res.id };
        marcar(true); decir('Foto cambiada. Guardá para que quede.');
      } catch (e) {
        decir(MENSAJES[e?.code] || 'No se pudo subir la foto. Probá de nuevo.');
      }
    });
    herramientas.addEventListener('click', (e) => {
      const accion = e.target.closest('[data-foto]')?.dataset.foto;
      if (!accion || !elegida) return;
      if (accion === 'cambiar') selector.click();
      if (accion === 'achicar') escalar(elegida, escalaDe(elegida) - .1);
      if (accion === 'agrandar') escalar(elegida, escalaDe(elegida) + .1);
      if (accion === 'original') {
        delete cambios.fotos[elegida.dataset.edImg];
        elegida.src = elegida.dataset.srcOriginal;
        escalar(elegida, 1);
      }
      if (accion === 'cerrar') cerrarHerramientas();
    });
  };
  iniciar();
}

/* ---------- Adornos que se prenden y apagan en config.js ---------- */
// Se piden con la página ya cargada y con prioridad baja: no le sacan ancho de banda a la portada
const ADORNOS = { quetzal: ['perchas', 'dibujo', 'rig', 'vuelo'].map((nombre) => `quetzal/${nombre}.js`) };
{
  const prendidos = typeof CONFIG === 'undefined' ? [] : Object.keys(ADORNOS).filter((adorno) => CONFIG[adorno]);
  const cargar = () => prendidos.flatMap((adorno) => ADORNOS[adorno]).forEach((src) => {
    document.head.append(Object.assign(document.createElement('script'), { src, async: false, fetchPriority: 'low' }));
  });
  if (document.readyState === 'complete') cargar(); else addEventListener('load', cargar, { once: true });
}
