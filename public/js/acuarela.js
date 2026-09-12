// Motor de acuarela: revela una pincelada como lavado, borde y pigmento asentado en el papel.
// Lo usan las cintas, el sendero, los textos destacados y el taller.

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
