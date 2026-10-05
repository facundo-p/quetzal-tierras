// Dónde apoya las patas el quetzal sobre un elemento: el borde de arriba de lo que se ve,
// a una fracción fx de su ancho. Las fotos recortadas en piedra, las ramitas y los papeles girados
// tienen su borde de arriba en otro lugar que la caja.
const contornosDePercha = new WeakMap();
function muestrasDeCamino(camino, n = 240) {
  if (!contornosDePercha.has(camino)) {
    const L = camino.getTotalLength();
    contornosDePercha.set(camino, Array.from({ length: n }, (_, i) => { const p = camino.getPointAtLength((L * i) / n); return [p.x, p.y]; }));
  }
  return contornosDePercha.get(camino);
}
// El punto más alto del contorno cerca de fx (en las unidades del contorno, de 0 a 1 en x)
function techo(pts, fx, x0, ancho) {
  let mejor = null;
  pts.forEach(([x, y]) => { if (Math.abs((x - x0) / ancho - fx) < .025 && (mejor === null || y < mejor)) mejor = y; });
  return mejor;
}
function puntoDePercha(el, fx) {
  const r = el.getBoundingClientRect();
  if (!r.width) return null;
  const img = el.matches('img') ? el : el.querySelector(':scope > img');
  const recorte = img && (img.style.clipPath || getComputedStyle(img).clipPath).match(/#([\w-]+)/)?.[1];
  if (recorte) {
    const ri = img.getBoundingClientRect(), y = techo(muestrasDeCamino(document.querySelector(`#${recorte} path`)), fx, 0, 1);
    if (y !== null) return [ri.left + ri.width * fx, ri.top + ri.height * y];
  }
  if (el instanceof SVGSVGElement) {
    const camino = el.querySelector('path'), m = camino?.getScreenCTM();
    if (m) {
      const pts = muestrasDeCamino(camino).map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]);
      const y = techo(pts, fx, r.left, r.width);
      if (y !== null) return [r.left + r.width * fx, y];
    }
  }
  // Papel girado: el borde de arriba es la recta entre sus esquinas de arriba
  const t = getComputedStyle(el).transform;
  if (t && t !== 'none') {
    const M = new DOMMatrix(t), w = el.offsetWidth, h = el.offsetHeight, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const esquina = (x, y) => { const p = M.transformPoint(new DOMPoint(x, y)); return [cx + p.x - M.e, cy + p.y - M.f]; };
    return mezclar(esquina(-w / 2, -h / 2), esquina(w / 2, -h / 2), fx);
  }
  return [r.left + r.width * fx, r.top];
}
