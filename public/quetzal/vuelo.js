/* ---------- El quetzal: sale de las cintas de la portada y te acompaña de ramita en ramita ---------- */
// Vive en un lienzo chico que la página lleva consigo: posado, al bajar no hay que redibujarlo y no tiembla.
// Estados: oculto, volando (hacia una percha, o afuera si se va), posado y siguiendo (al puntero, con las cintas de cola).
// Al cargar no está. Lo traen las cintas o tocar una ramita; si lo tocás, se va.
// Las perchas son las ramitas con data-percha="fx".

const ESCALA_QUETZAL = { escritorio: .8, celular: .6 }; // px por unidad del dibujo
const AUMENTO_SIGUIENDO = 1.3; // cuando te sigue, se acerca
const ANGULO_TORSO = { posado: -1.05, cernido: -.8, subida: -.6, bajada: .5 };
const PIE_POSADO = girar(ESQUELETO.apoyo, ANGULO_TORSO.posado); // las patas, desde el centro del cuerpo
const ALTURA_OJOS = .42; // de la pantalla: va a la percha más cerca de esta altura, aunque quede fuera de la vista
const HISTERESIS = .15; // de la pantalla: cambia de percha solo si otra queda bastante más cerca
const REVISION = 200; // ms entre miradas a las perchas mientras se mueve la página
// Vuelo leve: acelera y dobla de a poco, así que si la percha cambia en el aire corrige el rumbo en una curva.
// En unidades del dibujo por segundo (la fuerza, por segundo²). `lejos`: cuántas veces más rápido va si está
// a más de tres pantallas de su percha y a más de dos de la vista: a la vista siempre vuela tranquilo.
const VUELO = { velocidad: 520, fuerza: 700, frenada: 300, minima: 100, despegue: 170, sobre: 70, lejos: 3 };
const VIRAJE = 50; // unidades/s hacia atrás para darse vuelta en el aire
const CERCA = 60; // unidades de la percha: se endereza, se cierne y mira hacia donde se va a quedar
const POSARSE = 3; // px de la percha: apoya las patas
const CRUCERO = 440; // unidades/s: desde ahí vuela derecho; más lento, se cierne
const ALETEO_HZ = { crucero: 4, cernido: 6.5 };
const RAFAGA = { aleteo: [500, 900], planeo: [350, 700] }; // ms: en crucero alterna aletazos y planeos
const FASE_PLANEO = .97; // de la brazada: planea con las alas abiertas, apenas levantadas
const VAIVEN = 2.5; // unidades que sube el cuerpo con cada aletazo
// ms, px/s, ms hasta tomar velocidad y px del puntero desde los que ya llegó (y toma las cintas de cola)
const PERSECUCION = { demora: 90, velocidad: 1700, arranque: 300, llego: 60 };
// Persiguiendo, se da vuelta si vuela hacia atrás a más de `velocidad` unidades/s, y no más seguido que cada `pausa` ms.
// Mirando dónde está el puntero no: al darse vuelta el pico salta al otro lado y volvía a girar enseguida (temblaba).
const VIRAJE_PERSIGUIENDO = { velocidad: 120, pausa: 350 };
const DEDO_ARRIBA = 70; // px: con el dedo vuela por encima, para que se lo vea
const GIRO = 75; // ms en ponerse de perfil al darse vuelta
const SALUDO = 650; // ms que aletea en su lugar si lo llamás a la ramita donde ya está
const ALTO_TOQUE = 10; // unidades sobre el centro del cuerpo: ahí va el botón, entre la cabeza y las patas
const SALIDA = { lado: 2, alto: .4 }; // al irse apunta a dos lienzos más allá del costado y a 40 % de pantalla más arriba
const PLUMAS_LARGAS = [ // largo en unidades; curva y deriva en radianes desde la vertical; corrida en unidades sobre la rabadilla
  { largo: 175, curva: .24, deriva: -.06, grosor: 1, corrida: 0 },
  { largo: 190, curva: -.19, deriva: .03, grosor: 1, corrida: 2 },
  { largo: 120, curva: .34, deriva: -.1, grosor: .85, corrida: -1 },
];
const ESLABONES = 24;
const CAIDA_PLUMAS = 4; // 1/s: lo rápido que vuelven a colgar
const ALCANCE = 245; // unidades desde el cuerpo hasta la punta de la pluma más larga, en cualquier pose
const MARGEN_SOMBRA = 14; // px
// Si no está, entra por el costado más cercano a donde va, tantos px más arriba
const LLEGADA = { alto: 160 };
const PARPADEO = { cada: [2200, 5500], dura: 160 };
const MIRADA = { cada: [1500, 4000], atras: .18, duraAtras: [900, 1600] };
const RESPIRO = 900; // ms del vaivén del cuerpo posado
// ms en acercarse a la postura, la altura de vuelo (su sombra) y el tamaño que tocan
const DEMORA = { postura: 120, persiguiendo: 80, altura: 150, escala: 250 };
const SOMBRA_QUETZAL = { posado: { alfa: .3, desenfoque: 5, bajada: 2.5 }, volando: { alfa: .2, desenfoque: 12, bajada: 10 } };

const entre = ([a, b]) => a + Math.random() * (b - a);
const acercar = (v, hacia, dt, demora) => v + (hacia - v) * (1 - Math.exp(-dt / demora));
const avanzarHacia = (v, hacia, paso) => (Math.abs(hacia - v) <= paso ? hacia : v + Math.sign(hacia - v) * paso);
// El mismo vector, con largo `tope` como mucho
const limitar = ([x, y], tope) => { const l = Math.hypot(x, y); return l > tope ? [(x * tope) / l, (y * tope) / l] : [x, y]; };
// Sube con la cabeza en alto y baja en picada
const inclinacion = (vx, vy) => clamp(Math.atan2(vy, Math.abs(vx)) * .6, ANGULO_TORSO.subida, ANGULO_TORSO.bajada);
const sombraEn = (h) => Object.fromEntries(Object.entries(SOMBRA_QUETZAL.posado).map(([k, v]) => [k, v + (SOMBRA_QUETZAL.volando[k] - v) * h]));

/* Perchas */
const pantallaCelular = matchMedia('(max-width: 760px)');
const escalaBase = () => ESCALA_QUETZAL[pantallaCelular.matches ? 'celular' : 'escritorio'];
const perchas = () => [...document.querySelectorAll('[data-percha]')];
// Dónde apoya las patas, en coordenadas de la página
function patasEn(el) {
  const p = el && puntoDePercha(el, parseFloat(el.dataset.percha));
  return p && [p[0] + scrollX, p[1] + scrollY];
}
// La percha más cerca de la altura de los ojos. La de ahora se queda si la otra no está bastante más cerca:
// así, entre dos parejas, no va y viene.
function perchaCercana(actual) {
  const ojos = scrollY + innerHeight * ALTURA_OJOS;
  const lista = perchas().map((el) => ({ el, lejos: Math.abs((patasEn(el)?.[1] ?? Infinity) - ojos) })).filter((p) => p.lejos < Infinity);
  if (!lista.length) return actual;
  const mejor = lista.reduce((a, b) => (b.lejos < a.lejos ? b : a)), deAhora = lista.find((p) => p.el === actual);
  return deAhora && deAhora.lejos - mejor.lejos < innerHeight * HISTERESIS ? actual : mejor.el;
}
// La ramita que tocaste manda hasta que bajes o subas
const destino = (q) => q.pedida ?? perchaCercana(q.vuelo?.el ?? q.percha);
const yendose = (q) => q.estado === 'volando' && !q.vuelo.el;
// Posado, el cuerpo queda sobre las patas; al darse vuelta gira sobre ellas
const centroPosado = (q, [px, py], mira = q.giro) => [px - PIE_POSADO[0] * q.s * mira, py - PIE_POSADO[1] * q.s];
// Posado mira hacia el medio de la página
const miraDesde = ([px]) => (px - scrollX < document.documentElement.clientWidth / 2 ? 1 : -1);

/* Estado y pose */
function nuevoQuetzal() {
  return {
    estado: 'oculto', pedida: null, x: 0, y: 0, vx: 0, vy: 0, vaiven: 0, s: escalaBase(), mira: -1, giro: -1, torso: ANGULO_TORSO.posado,
    cabeza: 0, cabezaHacia: 0, vuelta: 1, vueltaHacia: 1, aleteo: 0, abierta: 0, altura: 0, parpado: 0,
    planea: false, alasQuietas: false, rafagaHasta: 0, percha: null, vuelo: null, plumas: null, t: 0,
    proximaMirada: 0, proximoParpadeo: 0, parpadeoDesde: -Infinity, saludoDesde: -Infinity, objetivo: null, conDedo: false, desde: 0, llegando: false, viraje: -Infinity,
  };
}
// La pose del dibujo, con el origen en [ox, oy]
const poseDe = (q, [ox, oy] = [0, 0]) => ({
  x: q.x - ox, y: q.y + q.vaiven * q.s - oy, s: q.s, mira: q.giro, torso: q.torso, cabeza: q.cabeza,
  vuelta: q.vuelta, aleteo: q.aleteo, abierta: q.abierta, apoyado: q.estado === 'posado', parpado: q.parpado,
});

/* Plumas largas: cadenas de eslabones */
function anclaDePluma(q, p) {
  const [x, y] = anclaPlumas(poseDe(q));
  return [x + p.corrida * q.s * q.giro, y];
}
const plumasColgando = (q) => PLUMAS_LARGAS.map((p) => {
  const [x, y] = anclaDePluma(q, p), l = (p.largo * q.s) / ESLABONES;
  return Array.from({ length: ESLABONES + 1 }, (_, i) => [x, y + i * l]);
});
// Cada eslabón sigue al anterior sin inercia (no se bambolea) y de a poco vuelve a colgar, con algo de viento
function moverPluma(cadena, p, q, dt) {
  const l = (p.largo * q.s) / ESLABONES, k = 1 - Math.exp((-CAIDA_PLUMAS * dt) / 1000), lado = Math.sign(q.giro) || 1;
  cadena[0] = anclaDePluma(q, p);
  for (let i = 1; i <= ESLABONES; i++) {
    const u = i / ESLABONES, [ax, ay] = cadena[i - 1], [bx, by] = cadena[i], rumbo = Math.atan2(by - ay, bx - ax);
    const reposo = Math.PI / 2 - lado * (p.curva * Math.cos(u * 2.4) + p.deriva + .05 * u * Math.sin(q.t / 700 + p.largo));
    const a = rumbo + diferenciaAngular(reposo, rumbo) * k;
    cadena[i] = [ax + Math.cos(a) * l, ay + Math.sin(a) * l];
  }
}
// Recién llegado a una percha sin volar (movimiento reducido): las plumas ya cuelgan
function asentarPlumas(q) {
  q.plumas = plumasColgando(q);
  for (let i = 0; i < 4; i++) q.plumas.forEach((c, j) => moverPluma(c, PLUMAS_LARGAS[j], q, 1000));
}

/* Vuelo */
// Si ya volaba, solo cambia de percha y conserva el impulso; posado, primero salta para arriba.
// Sin percha (el null) vuela hacia `patas` para irse.
function volarA(q, el, patas = patasEn(el), mira = patas && miraDesde(patas)) {
  if (!patas) return;
  if (q.estado === 'posado') { const e = escalaBase(); [q.vx, q.vy] = [Math.sign(patas[0] - q.x) * VUELO.despegue * e * .5, -VUELO.despegue * e]; }
  Object.assign(q, { estado: 'volando', percha: null, abierta: 1, vuelo: { el, patas, mira } });
}
function volar(q, ahora, dt) {
  const v = q.vuelo;
  v.patas = patasEn(v.el) ?? v.patas;
  const centro = centroPosado(q, v.patas, v.mira), falta = Math.hypot(centro[0] - q.x, centro[1] - q.y);
  if (falta < POSARSE) { posar(q, v.el); return; }
  dirigir(q, centro, falta, dt);
  posturaEnVuelo(q, falta, ahora, dt);
}
// Busca la velocidad que lo lleva a la percha y se acerca a ella con fuerza medida: frena al llegar y dobla en curva.
// Apunta un poco por encima de la percha mientras está lejos, así llega desde arriba.
function dirigir(q, [cx, cy], falta, dt) {
  const e = escalaBase(), seg = dt / 1000, frenada = VUELO.frenada * e;
  const mx = cx - q.x, my = cy - VUELO.sobre * e * clamp(falta / frenada) - q.y, d = Math.hypot(mx, my) || 1;
  const fuera = Math.max(0, scrollY - q.y, q.y - scrollY - innerHeight);
  const prisa = 1 + (VUELO.lejos - 1) * clamp(Math.min(fuera, falta - innerHeight) / (2 * innerHeight));
  const tope = e * Math.max(VUELO.minima, VUELO.velocidad * prisa * clamp(falta / frenada));
  const [ax, ay] = limitar([(mx / d) * tope - q.vx, (my / d) * tope - q.vy], VUELO.fuerza * e * seg);
  q.vx += ax; q.vy += ay;
  q.x += q.vx * seg; q.y += q.vy * seg;
}
// Vuela inclinado según el rumbo; cerca de la percha se endereza, se cierne y se da vuelta hacia donde se va a quedar
function posturaEnVuelo(q, falta, ahora, dt) {
  const e = escalaBase(), rapidez = Math.hypot(q.vx, q.vy), crucero = clamp(rapidez / (CRUCERO * e)), cerca = clamp(1 - falta / (CERCA * e));
  if (cerca > 0) q.mira = q.vuelo.mira;
  else if (q.vx * q.mira < -VIRAJE * e) q.mira = -q.mira;
  const enVuelo = ANGULO_TORSO.cernido + (inclinacion(q.vx, q.vy) - ANGULO_TORSO.cernido) * crucero;
  q.torso = acercar(q.torso, enVuelo + (ANGULO_TORSO.posado - enVuelo) * cerca, dt, DEMORA.postura);
  q.altura = acercar(q.altura, 1 - cerca, dt, DEMORA.altura);
  q.s = acercar(q.s, e, dt, DEMORA.escala);
  aletear(q, ahora, dt, crucero, crucero > .8 && !cerca && q.vy > -rapidez * .4);
}
// La brazada es más rápida cuanto más lento va (se cierne). En crucero alterna aletazos y planeos: se ve liviano.
function aletear(q, ahora, dt, crucero, puedePlanear) {
  if (!puedePlanear) Object.assign(q, { planea: false, alasQuietas: false, rafagaHasta: ahora + entre(RAFAGA.aleteo) });
  else if (ahora > q.rafagaHasta) Object.assign(q, { planea: !q.planea, alasQuietas: false, rafagaHasta: ahora + entre(q.planea ? RAFAGA.aleteo : RAFAGA.planeo) });
  const paso = (VUELTA * (ALETEO_HZ.cernido + (ALETEO_HZ.crucero - ALETEO_HZ.cernido) * crucero) * dt) / 1000;
  const hastaPlaneo = (((FASE_PLANEO - q.aleteo) % VUELTA) + VUELTA) % VUELTA;
  if (q.planea && !q.alasQuietas && hastaPlaneo <= paso) { q.aleteo += hastaPlaneo; q.alasQuietas = true; }
  else if (!q.alasQuietas) q.aleteo += paso;
  q.vaiven = -VAIVEN * Math.sin(q.aleteo);
}
function posar(q, el) {
  Object.assign(q, { estado: 'posado', percha: el, vuelo: null, vx: 0, vy: 0, abierta: 0, altura: 0, vaiven: 0, torso: ANGULO_TORSO.posado, planea: false, alasQuietas: false });
}

/* Posado */
function estarPosado(q, ahora, dt) {
  const patas = patasEn(q.percha);
  if (patas) [q.x, q.y] = centroPosado(q, patas);
  q.torso = ANGULO_TORSO.posado + .012 * Math.sin(ahora / RESPIRO);
  q.s = acercar(q.s, escalaBase(), dt, DEMORA.escala);
  saludar(q, ahora, dt);
  mirarAlrededor(q, ahora);
}
// Si lo llamás a la ramita donde ya está, abre las alas y aletea en su lugar: te escuchó
function saludar(q, ahora, dt) {
  const t = (ahora - q.saludoDesde) / SALUDO;
  q.abierta = t >= 0 && t < 1 ? 1 : 0;
  if (q.abierta) aletear(q, ahora, dt, .5, false);
  else q.vaiven = 0;
}
// Posado mira para todos lados; a veces, para atrás por encima del hombro
function mirarAlrededor(q, ahora) {
  if (ahora > q.proximaMirada) {
    const atras = Math.random() < MIRADA.atras;
    q.cabezaHacia = atras ? .1 : -.2 + Math.random() * .32;
    q.vueltaHacia = atras ? -1 : 1;
    q.proximaMirada = ahora + entre(atras ? MIRADA.duraAtras : MIRADA.cada);
  }
}
function parpadear(q, ahora) {
  if (ahora > q.proximoParpadeo) { q.parpadeoDesde = ahora; q.proximoParpadeo = ahora + entre(PARPADEO.cada); }
  const t = (ahora - q.parpadeoDesde) / PARPADEO.dura;
  q.parpado = t >= 0 && t < 1 ? Math.sin(Math.PI * t) : 0;
}

/* Con las cintas: te sigue con la punta del pico hacia el puntero (con el dedo, un poco más arriba) */
function seguirPuntero(q, ahora, dt) {
  const [cx, cy] = q.objetivo(), pico = puntaDelPico(poseDe(q)), meta = [cx + scrollX, cy + scrollY - (q.conDedo ? DEDO_ARRIBA : 0)];
  const dx = meta[0] - pico[0], dy = meta[1] - pico[1], falta = Math.hypot(dx, dy) || 1, e = escalaBase();
  const tope = ((PERSECUCION.velocidad * dt) / 1000) * clamp((ahora - q.desde) / PERSECUCION.arranque, .15, 1);
  const paso = pasoHacia(falta, dt, PERSECUCION.demora, tope);
  if (falta < PERSECUCION.llego) q.llegando = false;
  q.x += (dx * paso) / falta; q.y += (dy * paso) / falta;
  [q.vx, q.vy] = [(dx * paso * 1000) / (falta * dt), (dy * paso * 1000) / (falta * dt)]; // para seguir viaje sin frenar en seco
  const crucero = clamp((paso * 1000) / dt / (CRUCERO * e));
  aletear(q, ahora, dt, crucero, false);
  if (q.vx * q.mira < -VIRAJE_PERSIGUIENDO.velocidad * e && ahora - q.viraje > VIRAJE_PERSIGUIENDO.pausa) { q.mira = -q.mira; q.viraje = ahora; }
  q.torso = acercar(q.torso, ANGULO_TORSO.cernido + (inclinacion(dx, dy) - ANGULO_TORSO.cernido) * crucero, dt, DEMORA.persiguiendo);
  q.s = acercar(q.s, e * AUMENTO_SIGUIENDO, dt, DEMORA.escala);
  q.altura = acercar(q.altura, 1, dt, DEMORA.altura);
}

// Lo que hace en cualquier estado: darse vuelta, la cabeza, pestañear y las plumas
function comunes(q, ahora, dt) {
  if (q.estado !== 'posado' || q.abierta) { q.cabezaHacia = 0; q.vueltaHacia = 1; }
  q.cabeza = acercar(q.cabeza, q.cabezaHacia, dt, DEMORA.postura);
  q.vuelta = avanzarHacia(q.vuelta, q.vueltaHacia, dt / GIRO);
  q.giro = avanzarHacia(q.giro, q.mira, dt / GIRO);
  parpadear(q, ahora);
  q.plumas ??= plumasColgando(q);
  q.plumas.forEach((c, i) => moverPluma(c, PLUMAS_LARGAS[i], q, dt));
}
// Un paso por cuadro: las cintas y el quetzal lo piden con el mismo `ahora`, y avanza una sola vez
function avanzarQuetzal(q, ahora) {
  if (ahora <= q.t) return;
  const dt = q.t ? Math.min(ahora - q.t, DT_MAX) : 16;
  q.t = ahora;
  if (q.estado === 'volando') volar(q, ahora, dt);
  else if (q.estado === 'siguiendo') seguirPuntero(q, ahora, dt);
  else if (q.estado === 'posado') estarPosado(q, ahora, dt);
  if (q.estado !== 'oculto') comunes(q, ahora, dt);
}

/* Dibujo */
// Se lo ve en un lienzo y se lo toca en un botón redondo sobre su cuerpo
function crearVista() {
  const lienzo = lienzoNuevo(), capa = lienzoNuevo();
  lienzo.className = 'quetzal';
  lienzo.setAttribute('aria-hidden', 'true');
  document.body.append(lienzo);
  const vista = { lienzo, capa, ctx: lienzo.getContext('2d'), boton: crearBoton() };
  medirVista(vista);
  return vista;
}
// El tamaño del lienzo y la resolución de las piezas dependen del diseño (escritorio o celular).
// Nunca más ancho que la página: en el celular, lo que queda afuera tampoco se vería.
function medirVista(vista) {
  vista.medioBoton = parseFloat(getComputedStyle(vista.boton).width) / 2;
  const escala = escalaBase(), dpr = densidad(DENSIDAD_MAX), radio = Math.ceil(ALCANCE * escala * AUMENTO_SIGUIENDO + MARGEN_SOMBRA);
  const ancho = Math.min(radio * 2, document.documentElement.clientWidth), alto = radio * 2;
  if (vista.ancho === ancho && vista.alto === alto && vista.dpr === dpr) return;
  if (vista.radio !== radio || vista.dpr !== dpr) vista.P = null;
  Object.assign(vista, { radio, ancho, alto, dpr, resolucion: escala * AUMENTO_SIGUIENDO * dpr });
  [vista.lienzo, vista.capa].forEach((c) => { c.width = Math.ceil(ancho * dpr); c.height = Math.ceil(alto * dpr); });
  Object.assign(vista.lienzo.style, { width: `${ancho}px`, height: `${alto}px` });
}
// El lienzo va donde está el pájaro sin salirse de la página: no agrega scroll de costado.
// Las piezas se pintan la primera vez que se lo ve, para no competir con la carga de la portada.
function dibujarQuetzalEn(vista, q) {
  vista.P ??= pintarQuetzal(vista.resolucion);
  const { lienzo, ctx, capa, dpr, P, ancho, alto } = vista;
  const pagina = [document.documentElement.clientWidth, document.body.getBoundingClientRect().bottom + scrollY];
  const ox = Math.round(clamp(q.x - ancho / 2, 0, Math.max(0, pagina[0] - ancho))), oy = Math.round(clamp(q.y - alto / 2, 0, Math.max(0, pagina[1] - alto)));
  lienzo.style.transform = `translate(${ox}px, ${oy}px)`;
  const pose = poseDe(q, [ox, oy]);
  pose.plumas = q.plumas.map((c, i) => ({ cadena: c.map(([x, y]) => [x - ox, y - oy]), grosor: PLUMAS_LARGAS[i].grosor }));
  ctx.clearRect(0, 0, lienzo.width, lienzo.height);
  dibujarConSombra(ctx, capa, dpr, P, pose, sombraEn(q.altura));
}
// Va después de la portada, de donde sale, en el orden del teclado
function crearBoton() {
  const boton = document.createElement('button'), portada = document.querySelector('.portada');
  Object.assign(boton, { type: 'button', className: 'quetzal__boton', hidden: true });
  boton.setAttribute('aria-label', 'Despedir al quetzal');
  if (portada) portada.after(boton); else document.body.append(boton);
  return boton;
}
// Viaja con el pájaro sin salirse de la página, que si no gana scroll de costado. No está hasta que llega,
// mientras asoma por un costado, mientras se va ni mientras te sigue: ahí el clic es de las cintas.
function moverBoton({ boton, medioBoton: m }, q) {
  const x = clamp(q.x, m, document.documentElement.clientWidth - m);
  const oculto = q.estado === 'oculto' || q.estado === 'siguiendo' || yendose(q) || Math.abs(x - q.x) > m;
  if (boton.hidden !== oculto) boton.hidden = oculto;
  boton.style.transform = `translate(${Math.round(x)}px, ${Math.round(q.y - ALTO_TOQUE * q.s)}px) translate(-50%, -50%)`;
}

// Las ramitas se pueden tocar para llamarlo: el CSS las prende con data-quetzal
function prenderRamitas(llamar) {
  document.documentElement.dataset.quetzal = '';
  perchas().forEach((el) => {
    el.addEventListener('click', () => llamar(el));
  });
}

{
  if (document.querySelector('[data-percha]')) {
    const q = nuevoQuetzal(), vista = crearVista(), { boton } = vista;
    let pedido = 0, salteo = false, espera = 0, revisado = 0;
    const ancho = () => document.documentElement.clientWidth;
    const visible = () => q.estado !== 'oculto' && q.y + vista.radio > scrollY && q.y - vista.radio < scrollY + innerHeight
      && q.x + vista.radio > scrollX && q.x - vista.radio < scrollX + ancho();
    const enPantalla = () => {
      const x = q.x - scrollX, y = q.y - scrollY;
      return q.estado !== 'oculto' && x > 0 && x < ancho() && y > 0 && y < innerHeight;
    };
    // Sin movimiento no hay cuadros que lo pinten al llegar a la vista: se lo dibuja siempre
    const dibujar = () => { moverBoton(vista, q); if (visible() || reducido) dibujarQuetzalEn(vista, q); };
    const ocultar = () => {
      Object.assign(q, { estado: 'oculto', vuelo: null, percha: null, pedida: null });
      vista.ctx.clearRect(0, 0, vista.lienzo.width, vista.lienzo.height);
      moverBoton(vista, q);
    };
    const cuadro = (ahora) => {
      pedido = 0;
      // En el aire sigue mirando: si bajaste, otra ramita le puede quedar más cerca
      if (q.estado === 'volando' && ahora - revisado > REVISION) { revisado = ahora; revisar(); }
      avanzarQuetzal(q, ahora);
      if (yendose(q) && !visible()) { ocultar(); return; }
      const posado = q.estado === 'posado';
      // Posado y quieto se mueve poco: alcanza con un cuadro de cada dos
      if (!posado || q.abierta || (salteo = !salteo)) dibujar();
      if (q.estado === 'volando' || q.estado === 'siguiendo' || (posado && visible())) pedirCuadro();
    };
    const pedirCuadro = () => { if (!reducido) pedido ||= requestAnimationFrame(cuadro); };

    // Con movimiento reducido no vuela: aparece en la percha nueva
    const irA = (el) => {
      if (!patasEn(el)) return;
      if (!reducido) { volarA(q, el); pedirCuadro(); return; }
      q.mira = q.giro = miraDesde(patasEn(el));
      posar(q, el);
      avanzarQuetzal(q, performance.now());
      asentarPlumas(q);
      dibujar();
    };
    const revisar = () => {
      if (q.estado === 'oculto' || q.estado === 'siguiendo' || yendose(q)) return;
      const el = destino(q);
      if (el !== (q.vuelo?.el ?? q.percha)) irA(el);
    };

    // Si lo tocás, se va por el costado más cercano
    boton.addEventListener('click', () => {
      if (reducido) { ocultar(); return; }
      const lado = q.x - scrollX < ancho() / 2 ? -1 : 1;
      const afuera = [scrollX + (lado < 0 ? 0 : ancho()) + lado * SALIDA.lado * vista.radio, q.y - innerHeight * SALIDA.alto];
      q.pedida = null;
      volarA(q, null, afuera, lado);
      pedirCuadro();
    });
    boton.addEventListener('pointerenter', () => { q.proximoParpadeo = 0; pedirCuadro(); });

    // Si no está, entra volando por el costado más cercano a donde va ([x, y] en la página) y un poco más arriba
    const entrar = ([px, py]) => {
      const e = escalaBase(), lado = px - scrollX < ancho() / 2 ? -1 : 1;
      const x = scrollX + (lado < 0 ? 0 : ancho()) + lado * vista.radio;
      Object.assign(q, { x, y: py - LLEGADA.alto, vx: -lado * VUELO.velocidad * e, vy: 0, s: e, mira: -lado, giro: -lado, plumas: null });
    };
    // Tocar una ramita lo llama ahí; mientras te sigue con las cintas o editás la página, no
    prenderRamitas((el) => {
      if (q.estado === 'siguiendo' || document.documentElement.classList.contains('editando') || !patasEn(el)) return;
      q.pedida = el;
      if (q.percha === el && !reducido) { q.saludoDesde = performance.now(); pedirCuadro(); return; }
      if (q.estado === 'oculto') entrar(patasEn(el));
      irA(el);
    });

    // Mira las perchas mientras bajás y una vez más cuando parás
    addEventListener('scroll', () => {
      if (q.estado === 'posado' && visible()) pedirCuadro();
      if (q.estado === 'oculto') return;
      q.pedida = null;
      const ahora = performance.now();
      if (ahora - revisado > REVISION) { revisado = ahora; revisar(); }
      clearTimeout(espera);
      espera = setTimeout(revisar, REVISION);
    }, { passive: true });
    // Al pasar de escritorio a celular las ramitas se mueven
    addEventListener('resize', () => {
      medirVista(vista);
      if (q.estado === 'oculto' || q.estado === 'siguiendo') return;
      revisar();
      avanzarQuetzal(q, performance.now());
      dibujar();
    });
    // Sin cuadros, posado no acompaña a su ramita si la página cambia de alto: un texto que se abre, una foto que carga
    if (reducido) new ResizeObserver(() => { if (q.estado === 'posado') { avanzarQuetzal(q, performance.now()); dibujar(); } }).observe(document.body);

    // Lo que usan las cintas de la portada: con el quetzal, ellas son su cola
    window.quetzalPortada = {
      // Persigue al puntero; objetivo() dice dónde está, en la pantalla. Si no estaba a la vista, llega volando por un costado.
      despegar(objetivo, conDedo) {
        if (reducido) return false;
        q.llegando = !enPantalla();
        if (q.llegando) { const [x, y] = objetivo(); entrar([x + scrollX, y + scrollY]); }
        Object.assign(q, { estado: 'siguiendo', objetivo, conDedo, desde: performance.now(), abierta: 1, percha: null, vuelo: null, pedida: null });
        moverBoton(vista, q);
        pedirCuadro();
        return true;
      },
      // Al soltarlo se va a la ramita más cercana
      volver() {
        if (q.estado === 'siguiendo') irA(destino(q));
      },
      // Su rabadilla en la pantalla, de donde salen las cintas; con `ahora`, primero avanza ese cuadro.
      // Mientras llega no tiene: las cintas siguen solas al puntero.
      ancla(ahora) {
        if (q.estado !== 'siguiendo') return null;
        if (ahora) avanzarQuetzal(q, ahora);
        if (q.llegando) return null;
        const [x, y] = anclaPlumas(poseDe(q));
        return [x - scrollX, y - scrollY];
      },
    };
  }
}
