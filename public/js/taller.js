// Taller: pintar con las tierras sobre el papel, deshacer, descargar y compartir.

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
      // La firma va con la letra de las notas, la que esté elegida en el panel de ajustes
      x.font = `italic 300 ${fs}px ${getComputedStyle(document.documentElement).getPropertyValue('--fina').trim()}`;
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
