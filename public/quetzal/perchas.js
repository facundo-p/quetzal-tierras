// Dónde apoya las patas el quetzal sobre una ramita: el borde de arriba de la rama, a una fracción fx de su ancho.
// La ramita está girada: el borde sale de su dibujo, no de la caja.
const contornosDePercha = new WeakMap();
function muestrasDeCamino(camino, n = 240) {
  if (!contornosDePercha.has(camino)) {
    const L = camino.getTotalLength();
    contornosDePercha.set(camino, Array.from({ length: n }, (_, i) => { const p = camino.getPointAtLength((L * i) / n); return [p.x, p.y]; }));
  }
  return contornosDePercha.get(camino);
}
// El punto más alto del contorno cerca de fx (de 0 a 1 en el ancho de la caja)
function techo(pts, fx, x0, ancho) {
  let mejor = null;
  pts.forEach(([x, y]) => { if (Math.abs((x - x0) / ancho - fx) < .025 && (mejor === null || y < mejor)) mejor = y; });
  return mejor;
}
function puntoDePercha(el, fx) {
  const r = el.getBoundingClientRect(), camino = el.querySelector('path'), m = camino?.getScreenCTM();
  if (!r.width || !m) return null;
  const pts = muestrasDeCamino(camino).map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
  const y = techo(pts, fx, r.left, r.width);
  return y === null ? null : [r.left + r.width * fx, y];
}
