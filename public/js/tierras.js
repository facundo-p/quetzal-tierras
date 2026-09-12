// Las tierras: sus pastillas de color (en la cajita del taller) y el mapa de dónde vienen, sobre gesso.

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
