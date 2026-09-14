// El resto de las secciones: testigo, memoria, frasco, visor de obras, textos plegables, ajustes de prueba,
// revoques, cintas de la portada, sendero, textos destacados y WhatsApp.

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

/* ---------- Panel de ajustes de prueba: texturas, borde de las pestañas, cantidad de texto y letras ---------- */
{
  const raiz = document.documentElement;
  const panel = document.querySelector('.ajustes__panel'), abrir = document.querySelector('.ajustes__abrir');
  // Opciones que lee el CSS en <html data-…>. El valor inicial lo pone el script del principio del <body>.
  const botonesOpcion = [...document.querySelectorAll('[data-opcion]')];
  // Las letras en prueba se piden recién al abrir el panel (cada botón se ve con su letra) o si ya había una
  // elegida: la carga normal de la página no cambia.
  const letrasPedidas = new Set();
  const pedirLetra = (boton) => {
    const familia = boton?.dataset.fuente;
    if (!familia || letrasPedidas.has(familia)) return;
    letrasPedidas.add(familia);
    const href = `https://fonts.googleapis.com/css2?family=${familia}&display=swap`;
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href }));
  };
  abrir?.addEventListener('click', () => {
    const mostrar = panel.hidden;
    panel.hidden = !mostrar;
    abrir.setAttribute('aria-expanded', String(mostrar));
    if (mostrar) botonesOpcion.forEach(pedirLetra);
  });
  const ponerOpcion = (clave, valor) => {
    raiz.dataset[clave] = valor;
    const grupo = botonesOpcion.filter((b) => b.dataset.opcion === clave);
    marcarElegido(grupo, (b) => b.dataset.valor === valor);
    pedirLetra(grupo.find((b) => b.dataset.valor === valor));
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
