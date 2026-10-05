// Arma el títere: cada pieza en su lugar según la pose.
// pose: { x, y, s (px por unidad), mira (1 o -1), torso (ángulo), cabeza (ángulo extra), aleteo (fase), abierta (0 o 1),
//         apoyado (sobre la percha), plumas: [cadenas] }

const estampar = (ctx, pz) => ctx.drawImage(pz.lienzo, pz.origen[0], pz.origen[1], pz.ancho, pz.alto);
function ponerPieza(ctx, pz, [x, y], ang = 0, escalaY = 1) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(ang);
  if (escalaY !== 1) ctx.scale(1, escalaY);
  estampar(ctx, pz);
  ctx.restore();
}

// Puntos del esqueleto en la pose, en unidades, con el torso girado
function articulaciones(pose) {
  const a = pose.torso, en = (p) => girar(p, a);
  const k = clamp(-a / 1.05), cuello = en(ESQUELETO.cuello), [ox, oy] = girar([15 - 9 * k, 6.5 - 8 * k], a * .8);
  return { cuello, cabeza: [cuello[0] + ox, cuello[1] + oy], hombro: en(ESQUELETO.hombro), rabadilla: en(ESQUELETO.rabadilla), patas: en(ESQUELETO.patas) };
}
const aPantalla = (pose, [x, y]) => [pose.x + x * pose.s * pose.mira, pose.y + y * pose.s];
// La rabadilla en coordenadas de la pantalla: de ahí salen las plumas largas
const anclaPlumas = (pose) => aPantalla(pose, articulaciones(pose).rabadilla);
// La cabeza acompaña un poco al torso; en vuelo, estirada hacia adelante
const anguloCabeza = (pose) => pose.torso * .15 - (pose.abierta ? .12 : 0) + (pose.cabeza || 0);
// La punta del pico: es lo que llega primero a donde apunta
const PUNTA_PICO = [21.8, 2.4];
function puntaDelPico(pose) {
  const [cx, cy] = articulaciones(pose).cabeza, [x, y] = girar([PUNTA_PICO[0] * (pose.vuelta ?? 1), PUNTA_PICO[1]], anguloCabeza(pose));
  return aPantalla(pose, [cx + x, cy + y]);
}

// Ángulo del ala en la brazada: arriba 77°, abajo -47°; baja más rápido de lo que sube
const ALETEO = { medio: .26, amplitud: 1.08 };
const anguloAla = (fase) => ALETEO.medio + ALETEO.amplitud * Math.cos(fase + .35 * Math.sin(fase));

function dibujarAla(ctx, pz, hombro, torso, fase, lejana) {
  const alfa = anguloAla(fase + (lejana ? .25 : 0)), barrido = -.25 + .3 * Math.cos(fase - .6);
  ponerPieza(ctx, pz, lejana ? [hombro[0] - 3, hombro[1] - 1] : hombro, torso + barrido, Math.sin(alfa) * (lejana ? .82 : 1));
}

// La pluma pintada derecha se corta en tramos y cada uno sigue un eslabón de la cadena.
// Cada tramo se estira más allá de la juntura según lo que dobla: así el lado de afuera de la curva no se abre.
function dibujarPluma(ctx, pz, cadena, s, grosor = 1) {
  const n = cadena.length - 1, R = pz.R, base = -pz.origen[0] * R, largo = PLUMA.largo * R / n, alto = pz.alto * s * grosor;
  const rumbos = cadena.slice(1).map(([bx, by], i) => Math.atan2(by - cadena[i][1], bx - cadena[i][0]));
  for (let i = 0; i < n; i++) {
    const [ax, ay] = cadena[i], [bx, by] = cadena[i + 1], l = Math.hypot(bx - ax, by - ay);
    if (!l) continue;
    const dobla = i < n - 1 ? Math.abs(diferenciaAngular(rumbos[i + 1], rumbos[i])) : 0, extra = .6 + (alto / 2) * Math.tan(Math.min(dobla, 1));
    ctx.save();
    ctx.translate(ax, ay); ctx.rotate(rumbos[i]);
    ctx.drawImage(pz.lienzo, base + i * largo, 0, largo * (1 + extra / l), pz.lienzo.height, 0, -alto / 2, l + extra, alto);
    ctx.restore();
  }
}
// De a a b por el lado más corto, entre -π y π
const diferenciaAngular = (b, a) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// El párpado baja desde arriba del ojo
function dibujarParpado(ctx, pz, cierre) {
  const tope = OJO.centro[1] - OJO.radio - 1;
  ctx.save();
  ctx.translate(0, tope); ctx.scale(1, cierre); ctx.translate(0, -tope);
  estampar(ctx, pz);
  ctx.restore();
}
// La cabeza en su lugar; vuelta = -1 mira para atrás por encima del hombro
function dibujarCabeza(ctx, P, pose, [x, y]) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(anguloCabeza(pose));
  if ((pose.vuelta ?? 1) !== 1) ctx.scale(pose.vuelta, 1);
  estampar(ctx, P.cabeza);
  if (pose.parpado) dibujarParpado(ctx, P.parpado, pose.parpado);
  ctx.restore();
}

function dibujarQuetzal(ctx, P, pose) {
  const j = articulaciones(pose);
  pose.plumas?.forEach(({ cadena, grosor }) => dibujarPluma(ctx, P.pluma, cadena, pose.s, grosor));
  ctx.save();
  ctx.translate(pose.x, pose.y); ctx.scale(pose.s * pose.mira, pose.s);
  if (pose.abierta) dibujarAla(ctx, P.alaLejana, j.hombro, pose.torso, pose.aleteo, true);
  // Apoyado (posado, aunque abra las alas) se le ven las patas y la cola corta; en vuelo las esconde
  if (pose.apoyado ?? !pose.abierta) { ponerPieza(ctx, P.colaCorta, [0, 0], pose.torso); ponerPieza(ctx, P.patas, [0, 0], pose.torso); }
  ctx.save(); ctx.rotate(pose.torso); if (pose.abierta && !pose.apoyado) ctx.scale(1.08, .92);
  ponerPieza(ctx, P.torso, [0, 0]);
  ctx.restore();
  if (pose.abierta) dibujarAla(ctx, P.alaAbierta, j.hombro, pose.torso, pose.aleteo, false);
  else ponerPieza(ctx, P.alaPlegada, [0, 0], pose.torso);
  dibujarCabeza(ctx, P, pose, j.cabeza);
  ctx.restore();
}

// Con sombra, como un recorte apoyado sobre la página: se arma en una capa y se pega de una vez.
// La luz viene de arriba a la izquierda, como en las piedras y las ramitas.
function dibujarConSombra(ctx, capa, dpr, P, pose, sombra = { alfa: .3, desenfoque: 5, bajada: 2.5 }) {
  const c = capa.getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, capa.width, capa.height);
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingQuality = 'high';
  dibujarQuetzal(c, P, pose);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.shadowColor = rgba(TINTAS_QUETZAL.oscuro, sombra.alfa); ctx.shadowBlur = sombra.desenfoque * dpr;
  ctx.shadowOffsetX = sombra.bajada * .4 * dpr; ctx.shadowOffsetY = sombra.bajada * dpr;
  ctx.drawImage(capa, 0, 0);
  ctx.restore();
}
