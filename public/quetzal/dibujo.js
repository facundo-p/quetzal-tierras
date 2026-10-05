// Quetzal de papel pintado con sus tierras: piezas sueltas, como un títere recortado.
// Unidades: el cuerpo, del pico a la rabadilla, mide 100. x hacia adelante, y hacia abajo.

const TINTAS_QUETZAL = {
  verde: '#9DAA7C', // arcilla verde (San Juan)
  verdeHondo: '#7E8C5A', // pigmento del mortero
  sombra: '#5A5E47', // --verde
  rojo: '#D9825B', // roca roja (Jujuy)
  rojoHondo: '#8B472E', // --arcilla
  pico: '#E0B25A', // ocre
  oscuro: '#271A13', // humus
  gris: '#A6A5A9', // limo gris (Neuquén)
  papel: '#EEE8DE', // --hueso
};

// Curva suave que pasa por los puntos (Catmull-Rom). Un punto repetido es una esquina.
function curva(pts, cerrada = true, paso = 1) {
  const n = pts.length, out = [];
  const P = (i) => (cerrada ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  for (let i = 0; i < (cerrada ? n : n - 1); i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const k = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / paso));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((e) => .5 * (2 * p1[e] + (p2[e] - p0[e]) * t + (2 * p0[e] - 5 * p1[e] + 4 * p2[e] - p3[e]) * t2 + (3 * p1[e] - p0[e] - 3 * p2[e] + p3[e]) * t3)));
    }
  }
  if (!cerrada) out.push(pts[n - 1]);
  return out;
}
const sentido = (pol) => Math.sign(pol.reduce((a, [x, y], i) => { const [x2, y2] = pol[(i + 1) % pol.length]; return a + x * y2 - x2 * y; }, 0)) || 1;
// El contorno corrido hacia afuera m unidades
function engrosar(pol, m) {
  const n = pol.length, s = sentido(pol);
  return pol.map((p, i) => {
    const a = pol[(i - 1 + n) % n], b = pol[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] + (s * m * (b[1] - a[1])) / l, p[1] - (s * m * (b[0] - a[0])) / l];
  });
}
// Corte de tijera: tramos rectos cada `paso`, apenas torcidos
function cortar(pol, paso, azar, torcido = .35) {
  const out = [], j = () => (azar() - .5) * 2 * torcido;
  let falta = 0;
  pol.forEach((p, i) => {
    const q = pol[(i + 1) % pol.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    let d = falta;
    for (; d < l; d += paso) out.push([p[0] + ((q[0] - p[0]) * d) / l + j(), p[1] + ((q[1] - p[1]) * d) / l + j()]);
    falta = d - l;
  });
  return out;
}
const girar = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
const mover = (pol, [dx, dy]) => pol.map(([x, y]) => [x + dx, y + dy]);
const elipse = ([cx, cy], rx, ry, n = 28, giro = 0) => Array.from({ length: n }, (_, i) => {
  const [x, y] = girar([rx * Math.cos((i / n) * 6.2832), ry * Math.sin((i / n) * 6.2832)], giro);
  return [cx + x, cy + y];
});
// Mecha curva y en punta: de la base a la punta pasando cerca de c
function mecha(a, c, b, w, n = 18) {
  const eje = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]];
  });
  return silueta(eje, (i) => w * Math.sin(Math.PI * Math.min(1, .12 + (i / n) * .88)) ** .7 * (1 - (i / n) ** 3 * .6));
}

// Lienzo de una pieza, con un pincel de acuarela como el del sitio (lavado, borde cargado y grumos)
function pieza([x0, y0, x1, y1], R) {
  const W = Math.ceil((x1 - x0) * R), H = Math.ceil((y1 - y0) * R);
  const lienzo = lienzoNuevo(W, H), ctx = lienzo.getContext('2d');
  const [m, l, b] = [0, 1, 2].map(() => lienzoNuevo(W, H));
  const cm = m.getContext('2d'), cl = l.getContext('2d'), cb = b.getContext('2d');
  const enU = (c) => c.setTransform(R, 0, 0, R, -x0 * R, -y0 * R);
  const patron = cl.createPattern(texturaGrumos(), 'repeat');
  patron.setTransform(new DOMMatrix().scale(R / 2.2));
  const llenar = (c, contornos) => contornos.forEach((p) => { trazar(c, p); c.fill(); });
  const teñir = (c, color, a) => { c.globalCompositeOperation = 'source-in'; c.fillStyle = rgba(color, a); c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; };
  const mascara = (contornos, recorte) => {
    cm.setTransform(1, 0, 0, 1, 0, 0); cm.clearRect(0, 0, W, H); enU(cm);
    cm.fillStyle = '#000'; llenar(cm, contornos);
    if (recorte) { cm.globalCompositeOperation = 'destination-in'; llenar(cm, recorte); cm.globalCompositeOperation = 'source-over'; }
  };
  const volcar = (modo) => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = modo; ctx.drawImage(l, 0, 0); ctx.restore(); };
  enU(ctx);
  return {
    lienzo, origen: [x0, y0], R, ancho: x1 - x0, alto: y1 - y0,
    papel(contornos, color = TINTAS_QUETZAL.papel) { ctx.fillStyle = color; llenar(ctx, contornos); },
    lavado(contornos, color, { alfa = .55, borde = .4, suave = .7, anillo = 2, grano = .22, recorte } = {}) {
      mascara(contornos, recorte);
      cl.clearRect(0, 0, W, H);
      cl.filter = `blur(${suave * R}px)`; cl.drawImage(m, 0, 0); cl.filter = 'none';
      teñir(cl, color, alfa);
      if (borde) {
        cb.globalCompositeOperation = 'source-over'; cb.clearRect(0, 0, W, H); cb.drawImage(m, 0, 0);
        cb.globalCompositeOperation = 'destination-out'; cb.filter = `blur(${anillo * R}px)`; cb.drawImage(m, 0, 0); cb.filter = 'none';
        teñir(cb, color, borde);
        cl.drawImage(b, 0, 0);
      }
      if (grano) { cl.globalCompositeOperation = 'destination-out'; cl.globalAlpha = grano; cl.fillStyle = patron; cl.fillRect(0, 0, W, H); cl.globalAlpha = 1; cl.globalCompositeOperation = 'source-over'; }
      volcar('multiply');
    },
    // Saca pigmento con un trapo húmedo: brillo de la pluma
    levantar(contornos, fuerza = .4, suave = 2.5) {
      mascara(contornos);
      cl.clearRect(0, 0, W, H);
      cl.filter = `blur(${suave * R}px)`; cl.drawImage(m, 0, 0); cl.filter = 'none';
      teñir(cl, TINTAS_QUETZAL.papel, fuerza);
      volcar('source-atop');
    },
    trazo(eje, ancho, color, opciones) { this.lavado([silueta(eje, ancho)], color, { suave: .35, anillo: .8, ...opciones }); },
  };
}

/* ---------- Formas ---------- */
const TORSO = curva([[20, -15], [28, -9], [32.5, 0], [30.5, 9], [21.5, 17], [8, 21], [-6, 19.5], [-18, 13], [-28, 6], [-35, .5], [-35, .5], [-29, -6], [-16, -14], [0, -18.5], [12, -18], [17.5, -16.5]]);
const BAJO_PECHO = [[45, 6], [31, 6.5], [21, 9], [9, 10.5], [-3, 10.5], [-15, 8.5], [-25, 5], [-34, 2], [-45, 2], [-45, 30], [45, 30]];
const SOBRE_PECHO = BAJO_PECHO.slice(0, 9).concat([[-45, -40], [45, -40]]).map(([x, y]) => [x, y + (y > -30 ? 1.8 : 0)]);
const ESQUELETO = { cuello: [18, -13], hombro: [8, -13], rabadilla: [-31, -2.5], patas: [8, 19.5] };

// La cresta es un casco de plumas cortas: alta sobre el ojo y adelantada sobre el pico como una visera
const CRESTA = [[12.6, -3.2], [16.8, -6.4], [17.8, -9.6], [16.2, -13.2], [12, -17.6], [5, -20.6], [-2, -20.4], [-8, -18], [-12.4, -12.6], [-13.6, -6]];
function contornoCabeza(azar) {
  const cresta = curva(CRESTA, false, .5), n = cresta.length, mechones = 7;
  const borde = cresta.map((p, i) => {
    const a = cresta[Math.max(0, i - 1)], b = cresta[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = i / (n - 1), alto = Math.sin(Math.PI * Math.min(1, t * 1.1)) ** .5;
    const r = (.95 * Math.abs(Math.sin(mechones * Math.PI * t)) ** .5 + (azar() - .5) * .2) * alto;
    return [p[0] + ((b[1] - a[1]) / l) * r, p[1] - ((b[0] - a[0]) / l) * r];
  });
  return borde.concat(curva([[-12.8, 0], [-11.6, 6], [-5, 11.5], [4.5, 12.5], [10.5, 8], [12.8, 2.5]], false, 1));
}
const PICO = curva([[12, -3.8], [17, -2.2], [21.8, 2.4], [21.8, 2.4], [16.6, 4.2], [12, 4.6]]);
const OJO = { centro: [4.6, -.8], radio: 3 };

const ALA_PLEGADA = curva([[16, -15], [6, -18.5], [-8, -17], [-22, -11.5], [-34, -5.5], [-42, -1.5], [-42, -1.5], [-32, 1.5], [-20, 2.5], [-8, 2], [4, 0], [12, -5.5]]);
const PRIMARIAS = curva([[-16, -8], [-32, -5], [-47, .6], [-47, .6], [-33, 3.6], [-18, 2]]);
// Las coberteras largas del quetzal cuelgan sobre el ala como un fleco: dos hileras de mechas curvas
const FLECO = [
  [[12, -9], [6, -1], [-1, 4.5], 4.6], [[6, -11], [-1, -2], [-9, 4], 4.8], [[-1, -11.5], [-8, -3], [-17, 3], 4.6],
  [[-8, -10.5], [-16, -3.5], [-25, 1.5], 4.2], [[-16, -9], [-24, -3.5], [-33, 0], 3.6],
  [[10, -13], [3, -8], [-6, -4], 4.4], [[2, -14.5], [-6, -9], [-15, -5.5], 4.4], [[-7, -14], [-15, -9], [-24, -6], 4],
];
const PUNTAS_REMERAS = [[-15, -67.5], [-19.5, -63], [-23.5, -56], [-26.5, -48], [-29, -39], [-30.5, -30], [-30.5, -21], [-28.5, -12.5], [-23.5, -4.5], [-15.5, 1.5]];
// Borde de fuga festoneado: cada remera termina en punta redonda
const festonear = (puntas) => puntas.flatMap((p, i) => {
  const q = puntas[i + 1];
  return q ? [p, [(p[0] + q[0]) / 2 + 1.6, (p[1] + q[1]) / 2 + 1.2]] : [p];
});
const ALA_ABIERTA = curva([[5, 2], [12, -14], [10.5, -30], [4.5, -45], [-3.5, -58], [-10, -66], ...festonear(PUNTAS_REMERAS)], true, .8);
const REMERAS = PUNTAS_REMERAS.map((punta) => ({ punta }));
const COBERTERAS_ALA = curva([[5, 2], [12, -14], [10.5, -30], [5, -42], [-1, -47], [-5, -41], [-8, -34], [-11, -27], [-13.5, -19], [-14.5, -11], [-12, -3.5], [-5, 2.5]]);

const COLA_CORTA = curva([[-30, -3.4], [-46, -3.2], [-52, .4], [-52, .4], [-46, 4.2], [-30, 3.8]]);
const PATAS = [curva([[5, 17], [10, 18.5], [13.5, 22], [11.5, 23.5], [7.5, 21.5], [3, 21]]), curva([[0, 18], [4, 19.5], [7, 23.5], [5, 24.5], [1, 22.5], [-2, 21.5]])];

const PLUMA = { largo: 200, ancho: 4.3 };
const anchoPluma = (t) => PLUMA.ancho * (t < .05 ? .8 + 4 * t : t < .6 ? 1 : 1 - .93 * ((t - .6) / .4) ** 1.5);

/* ---------- Pintura de cada pieza ---------- */
const MARGEN_PAPEL = 1.1; // borde de papel que deja la tijera
const TQ = TINTAS_QUETZAL;
const papelDe = (pol, azar, margen = MARGEN_PAPEL) => cortar(engrosar(pol, margen), 3, azar);

function pintarTorso(R, azar) {
  const p = pieza([-48, -28, 42, 31], R);
  p.papel([papelDe(TORSO, azar)]);
  p.lavado([TORSO], TQ.rojo, { alfa: .85, recorte: [BAJO_PECHO] });
  p.lavado([elipse([4, 16], 26, 7)], TQ.rojo, { alfa: .45, borde: .15, suave: 2.5, recorte: [TORSO] });
  p.lavado([elipse([-8, 17], 22, 5)], TQ.rojoHondo, { alfa: .45, borde: 0, suave: 3, recorte: [TORSO] });
  p.levantar([elipse([22, 8], 5, 3.5, 20, -.8)], .3, 2);
  p.lavado([TORSO], TQ.verde, { alfa: .9, recorte: [SOBRE_PECHO] });
  p.lavado([TORSO], TQ.verdeHondo, { alfa: .65, borde: .2, suave: 1.5, recorte: [mover(SOBRE_PECHO, [0, -3.5])] });
  p.lavado([elipse([-6, -15], 28, 6, 28, .08)], TQ.sombra, { alfa: .5, borde: .2, suave: 2.5, recorte: [TORSO] });
  p.levantar([elipse([24, -6], 5, 4, 20, -.6)], .32, 2.2);
  return p;
}

function pintarCabeza(R, azar) {
  const p = pieza([-21, -28, 27, 18], R), cabeza = contornoCabeza(azar);
  p.papel([papelDe(cabeza, azar), papelDe(PICO, azar, 1.1)]);
  p.lavado([PICO], TQ.pico, { alfa: .9, borde: .5 });
  p.trazo(curva([[12.5, 1], [17, 1.6], [21.4, 2.4]], false, .5), () => .3, TQ.rojoHondo, { alfa: .6, grano: 0 });
  p.lavado([cabeza], TQ.verde, { alfa: .92 });
  p.lavado([cabeza], TQ.verdeHondo, { alfa: .3, borde: 0, suave: 1.2 });
  p.lavado([cabeza], TQ.verdeHondo, { alfa: .5, borde: .2, recorte: [elipse([-1, -12], 20, 12)] });
  p.lavado([elipse([4, -16], 13, 6, 28, .35)], TQ.sombra, { alfa: .5, borde: .25, suave: 2, recorte: [cabeza] });
  for (let i = 0; i < 10; i++) {
    const a = -.45 - i * .24, r0 = 9.5, r1 = 17.5;
    p.trazo([[1.5 + r0 * Math.cos(a), -4.5 + r0 * Math.sin(a)], [1.5 + r1 * Math.cos(a + .22), -4.5 + r1 * Math.sin(a + .22)]], (k) => .45 - k * .22, TQ.sombra, { alfa: .22, grano: 0, recorte: [cabeza] });
  }
  p.levantar([elipse([7, 6], 4.5, 3, 18, .3)], .28, 1.8);
  p.lavado([elipse(OJO.centro, OJO.radio + 1.5, OJO.radio + 1.3)], TQ.sombra, { alfa: .3, borde: .3, suave: .8 });
  p.lavado([elipse(OJO.centro, OJO.radio, OJO.radio)], TQ.oscuro, { alfa: .95, borde: .5, suave: .35, anillo: .9, grano: .06 });
  p.lavado([elipse(OJO.centro, OJO.radio * .8, OJO.radio * .8)], TQ.oscuro, { alfa: .6, borde: 0, suave: .4, grano: 0 });
  p.papel([elipse([OJO.centro[0] + .95, OJO.centro[1] - 1.05], .72, .72, 12)], 'rgba(238,232,222,.85)');
  return p;
}

function pintarAlaPlegada(R, azar) {
  const p = pieza([-52, -24, 24, 14], R);
  p.papel([papelDe(ALA_PLEGADA, azar), papelDe(PRIMARIAS, azar, 1.2)]);
  p.lavado([PRIMARIAS], TQ.oscuro, { alfa: .7, borde: .35 });
  p.lavado([ALA_PLEGADA], TQ.verdeHondo, { alfa: .9 });
  p.lavado([ALA_PLEGADA], TQ.sombra, { alfa: .3, borde: 0, suave: 1.5 });
  p.lavado([elipse([-6, -12], 24, 5)], TQ.sombra, { alfa: .55, borde: 0, suave: 2.5, recorte: [ALA_PLEGADA] });
  FLECO.slice().reverse().forEach(([a, c, b, w]) => {
    const h = mecha(a, c, b, w);
    p.papel([cortar(engrosar(h, .55), 2, azar, .15)]);
    p.lavado([h], TQ.verde, { alfa: .9, borde: .55, anillo: 1.1 });
    p.lavado([h], TQ.verdeHondo, { alfa: .4, borde: 0, suave: .9, recorte: [mover(h, [1.2, -1.4])] });
  });
  return p;
}

const PUNTA_ALA = [[-40, -75], [16, -75], [16, -52], [0, -46], [-12, -36], [-20, -24], [-25, -12], [-32, -2], [-40, 4]];
function pintarAlaAbierta(R, azar, tono = TQ.verdeHondo) {
  const p = pieza([-36, -74, 17, 9], R);
  p.papel([papelDe(ALA_ABIERTA, azar)]);
  p.lavado([ALA_ABIERTA], tono, { alfa: .88, borde: .45 });
  p.lavado([ALA_ABIERTA], TQ.oscuro, { alfa: .5, borde: .3, suave: 2.2, recorte: [PUNTA_ALA] });
  p.lavado([curva([[5, -2], [8, -16], [5, -34], [-1, -40], [-5, -24], [-4, -8]])], TQ.verde, { alfa: .5, borde: 0, suave: 2.2 });
  REMERAS.forEach(({ punta }, i) => {
    const [x, y] = punta, a = Math.atan2(y + 22, x + 2);
    if (i) p.trazo(curva([[x - Math.cos(a) * 13 + 1.5, y - Math.sin(a) * 13 + 1], [x - Math.cos(a) * 1.5 + 1.6, y - Math.sin(a) * 1.5 + 1.2]], false, .6), (k) => .28 - k * .1, TQ.oscuro, { alfa: .45, grano: 0, recorte: [ALA_ABIERTA] });
    if (i % 2) p.lavado([elipse([x * .55, y * .55 - 3], 5, 2.2, 14, a + 1.57)], TQ.sombra, { alfa: .3, borde: .3, suave: .8, recorte: [ALA_ABIERTA] });
  });
  return p;
}

function pintarColaCorta(R, azar) {
  const p = pieza([-56, -9, -26, 10], R);
  p.papel([papelDe(COLA_CORTA, azar, 1.1)]);
  p.lavado([COLA_CORTA], TQ.oscuro, { alfa: .8, recorte: [[[-60, -9], [-25, -9], [-25, .2], [-60, .2]]] });
  for (let i = 0; i < 4; i++) p.trazo([[-34 - i * 3.8, .9], [-35.5 - i * 3.8, 4]], () => .6, TQ.oscuro, { alfa: .5, grano: 0 });
  return p;
}

function pintarPatas(R, azar) {
  const p = pieza([-5, 14, 18, 28], R);
  PATAS.forEach((pata) => { p.papel([papelDe(pata, azar, .9)]); p.lavado([pata], TQ.gris, { alfa: .9, borde: .5, anillo: 1 }); });
  return p;
}

// La pluma larga, derecha: al dibujarla se curva por tramos
function pintarPluma(R, azar) {
  const n = 120, eje = Array.from({ length: n + 1 }, (_, i) => [(i / n) * PLUMA.largo, 0]);
  const forma = silueta(eje, (i) => anchoPluma(i / n));
  const p = pieza([-3, -PLUMA.ancho - 3, PLUMA.largo + 3, PLUMA.ancho + 3], R);
  p.papel([cortar(engrosar(forma, 1.1), 3, azar, .25)]);
  p.lavado([forma], TQ.verde, { alfa: .9, borde: .5 });
  p.lavado([forma], TQ.verdeHondo, { alfa: .35, borde: 0, suave: 1 });
  p.lavado([silueta(eje.slice(0, 100), (i) => anchoPluma(i / n) * .45)], TQ.verdeHondo, { alfa: .45, borde: 0, suave: 1.2 });
  p.trazo(eje.slice(2, 104), (i) => .3 * (1 - i / 110), TQ.sombra, { alfa: .32, grano: 0 });
  return p;
}

// Párpado: el verde de la cara tapando el ojo, para pestañear
function pintarParpado(R) {
  const [cx, cy] = OJO.centro, r = OJO.radio + 1;
  const p = pieza([cx - r - 2, cy - r - 2, cx + r + 2, cy + r + 2], R), disco = elipse(OJO.centro, r, r * .95);
  p.papel([disco], TQ.verde); // sin borde claro: que no se vea el recorte
  p.lavado([disco], TQ.verde, { alfa: .95, borde: .35, anillo: .8 });
  p.lavado([disco], TQ.verdeHondo, { alfa: .35, borde: 0, suave: .6 });
  return p;
}

function pintarQuetzal(R, s = 31) {
  const azar = semilla(s);
  return {
    torso: pintarTorso(R, azar), cabeza: pintarCabeza(R, azar), alaPlegada: pintarAlaPlegada(R, azar),
    alaAbierta: pintarAlaAbierta(R, azar), alaLejana: pintarAlaAbierta(R, azar, TQ.sombra),
    colaCorta: pintarColaCorta(R, azar), patas: pintarPatas(R, azar), pluma: pintarPluma(R, azar), parpado: pintarParpado(R),
  };
}
