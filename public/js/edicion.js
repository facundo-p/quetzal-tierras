// Modo edición (solo en el artifact de claude.ai, para quien puede editar el link).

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
  const SECCIONES_EDITABLES = ['textos', 'fotos', 'tamanos', 'tierras'];
  // Cambios a partir de lo guardado: una copia de cada sección, para editarla sin tocar lo guardado
  const copiaDeCambios = (guardado = {}) => Object.fromEntries(SECCIONES_EDITABLES.map((k) => [k, { ...(guardado[k] || {}) }]));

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
  const TIPOS_DE_FOTO = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  // Achica la foto y la sube al almacén de archivos del sitio; devuelve { url, id }
  const subirFoto = async (archivos, archivo) => {
    const listo = await achicarArchivo(archivo);
    return archivos.upload(listo, { type: TIPOS_DE_FOTO.includes(listo.type) ? listo.type : 'image/jpeg' });
  };
  const MENSAJES_DE_SUBIDA = {
    too_large: 'La foto pesa demasiado. Probá con una más liviana.',
    unsupported_type: 'Ese formato no se puede usar. Subí una foto JPG, PNG o WebP.',
    rate_limited: 'Demasiados intentos seguidos. Esperá un momento y probá de nuevo.',
    quota_or_state: 'No queda espacio para más fotos en esta página.',
    upstream_auth: 'Se cerró la sesión. Recargá la página e ingresá de nuevo.',
  };
  const errorDeSubida = (e) => MENSAJES_DE_SUBIDA[e?.code] || 'No se pudo subir la foto. Probá de nuevo.';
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

  // Lo guardado se aplica para todos al abrir la página
  const leerGuardado = async (ref) => {
    let guardado = {};
    try {
      const snap = await ref.get();
      if (snap.exists) { guardado = structuredClone(snap.data() || {}); aplicar(guardado); }
    } catch { /* sin ediciones guardadas: queda la versión original */ }
    return guardado;
  };

  // Lo que comparten la barra, los textos, las fotos y el editor de tierras. Sin botón ni barra, no hay modo edición.
  const sesionDeEdicion = (ref, archivos, guardado) => {
    const q = (sel) => document.querySelector(sel);
    const abrir = q('.editar__abrir'), barra = q('.editar__barra'), estado = q('.editar__estado');
    const [bGuardar, bDescartar, bListo] = ['guardar', 'descartar', 'salir'].map((a) => q(`[data-editar="${a}"]`));
    if (!abrir || !barra) return null;
    abrir.hidden = false;
    const ed = { ref, archivos, guardado, cambios: copiaDeCambios(), editando: false, sucio: false, abrir, barra, bGuardar, bDescartar, bListo };
    ed.decir = (msg) => { estado.textContent = msg; };
    ed.marcar = (valor) => {
      ed.sucio = valor;
      bGuardar.disabled = !ed.sucio; bDescartar.disabled = !ed.sucio; bListo.disabled = ed.sucio;
      if (ed.sucio) ed.decir('Hay cambios sin guardar.');
    };
    return ed;
  };

  const guardar = async (ed) => {
    const { cambios } = ed;
    const datos = {
      textos: Object.fromEntries(Object.entries(cambios.textos).map(([k, v]) => [k, limpiarHtml(v)])),
      fotos: cambios.fotos, tamanos: cambios.tamanos, tierras: cambios.tierras, actualizado: new Date().toISOString(),
    };
    ed.bGuardar.disabled = true; ed.decir('Guardando…');
    try {
      await ed.ref.set(datos);
      ed.guardado = structuredClone(datos);
      ed.marcar(false); ed.decir('Cambios guardados. Ya los ve cualquiera que abra el link.');
    } catch (e) {
      ed.bGuardar.disabled = false;
      ed.decir(e?.code === 'invalid_argument' ? 'Tu acceso a este link no permite guardar cambios.' : 'No se pudo guardar. Probá de nuevo en un momento.');
    }
  };

  const descartar = (ed) => {
    aplicar(ed.guardado);
    textos().forEach((el) => { if (!(ed.guardado.textos || {})[el.dataset.ed] && el.dataset.htmlOriginal) el.innerHTML = el.dataset.htmlOriginal; });
    ed.cambios = copiaDeCambios(ed.guardado);
    ed.marcar(false); ed.decir('Se descartaron los cambios.');
  };

  // Barra de edición: entrar, guardar, descartar y salir (con cambios sin guardar no se sale)
  const barraDeEdicion = (ed) => {
    const raiz = document.documentElement;
    const entrar = () => {
      ed.editando = true;
      ed.cambios = copiaDeCambios(ed.guardado);
      raiz.classList.add('editando');
      textos().forEach((el) => { el.contentEditable = 'true'; });
      ed.abrir.hidden = true; ed.barra.hidden = false;
      ed.decir(''); ed.marcar(false);
    };
    const salir = () => {
      ed.editando = false;
      raiz.classList.remove('editando');
      textos().forEach((el) => el.removeAttribute('contenteditable'));
      ed.cerrarHerramientas();
      ed.barra.hidden = true; ed.abrir.hidden = false;
    };
    ed.abrir.addEventListener('click', entrar);
    ed.bListo.addEventListener('click', () => { if (!ed.sucio) salir(); });
    ed.bDescartar.addEventListener('click', () => descartar(ed));
    ed.bGuardar.addEventListener('click', () => guardar(ed));
    addEventListener('beforeunload', (e) => { if (ed.sucio) e.preventDefault(); });
  };

  // Textos: se escribe directo sobre la página
  const textosEditables = (ed) => {
    textos().forEach((el) => { el.dataset.htmlOriginal = el.innerHTML; });
    document.addEventListener('input', (e) => {
      const el = e.target.closest?.('[data-ed]');
      if (!ed.editando || !el) return;
      ed.cambios.textos[el.dataset.ed] = el.innerHTML;
      ed.marcar(true);
    });
  };

  /* Editor de una tierra: foto, zona del círculo, nombre, provincia y color */
  const camposDelEditor = (editor) => {
    const q = (sel) => editor.querySelector(sel);
    return {
      foto: q('.editor-tierra__foto'), img: q('.editor-tierra__foto img'), zona: q('.editor-tierra__zona'), tam: q('.editor-tierra__tamano'),
      nombre: q('.editor-tierra__nombre'), prov: q('.editor-tierra__provincia'), muestra: q('.editor-tierra__muestra'),
      hex: q('.editor-tierra__hex'), estado: q('.editor-tierra__estado'), archivo: q('.editor-tierra__archivo'),
    };
  };
  const provinciasDelMapa = () => [...new Set([...document.querySelectorAll('.mapa__relleno [data-provincia]')].map((el) => el.dataset.provincia))].sort((a, b) => a.localeCompare(b, 'es'));

  // El círculo se guarda como el recuadro que lo contiene, en fracciones del ancho y el alto de la foto.
  // t.b es el borrador de la tierra que se edita.
  const circuloDelEditor = (ui, t) => {
    const medidas = () => ({ W: ui.img.naturalWidth || 1, H: ui.img.naturalHeight || 1 });
    const semiejes = () => { const { W, H } = medidas(); const d = (t.b.pct / 100) * Math.min(W, H); return [d / 2 / W, d / 2 / H]; };
    const acotar = () => { const [hx, hy] = semiejes(); t.b.cx = clamp(t.b.cx, hx, 1 - hx); t.b.cy = clamp(t.b.cy, hy, 1 - hy); };
    const dibujar = () => {
      acotar();
      const [hx, hy] = semiejes();
      Object.assign(ui.zona.style, { left: `${(t.b.cx - hx) * 100}%`, top: `${(t.b.cy - hy) * 100}%`, width: `${hx * 200}%`, height: `${hy * 200}%` });
      ui.tam.value = String(Math.round(t.b.pct));
    };
    const desdeZona = (zona) => {
      const [x0, y0, x1, y1] = zona.split(/\s+/).map(Number), { W, H } = medidas();
      const d = Math.max((x1 - x0) * W, (y1 - y0) * H);
      t.b.cx = (x0 + x1) / 2; t.b.cy = (y0 + y1) / 2; t.b.pct = clamp((d / Math.min(W, H)) * 100, 4, 70);
    };
    const aZona = () => { acotar(); const [hx, hy] = semiejes(); return [t.b.cx - hx, t.b.cy - hy, t.b.cx + hx, t.b.cy + hy].map((v) => clamp(v, 0, 1).toFixed(3)).join(' '); };
    return { medidas, semiejes, dibujar, desdeZona, aZona };
  };

  // Mover el círculo: arrastrándolo, tocando otra parte de la foto, con las flechas (+ y - cambian el tamaño) o con el control
  const moverCirculo = (ui, t, dibujar) => {
    let arrastre = null;
    ui.foto.addEventListener('pointerdown', (e) => {
      if (!t.b) return;
      e.preventDefault(); ui.foto.setPointerCapture(e.pointerId);
      const r = ui.img.getBoundingClientRect();
      if (e.target !== ui.zona) { t.b.cx = (e.clientX - r.left) / r.width; t.b.cy = (e.clientY - r.top) / r.height; dibujar(); }
      arrastre = { x: e.clientX, y: e.clientY, cx: t.b.cx, cy: t.b.cy, r };
    });
    ui.foto.addEventListener('pointermove', (e) => {
      if (!arrastre) return;
      t.b.cx = arrastre.cx + (e.clientX - arrastre.x) / arrastre.r.width;
      t.b.cy = arrastre.cy + (e.clientY - arrastre.y) / arrastre.r.height;
      dibujar();
    });
    alSoltar(ui.foto, () => { arrastre = null; });
    ui.tam.addEventListener('input', () => { t.b.pct = Number(ui.tam.value); dibujar(); });
    ui.zona.addEventListener('keydown', (e) => {
      const paso = e.shiftKey ? .05 : .01;
      const mov = { ArrowLeft: [-paso, 0], ArrowRight: [paso, 0], ArrowUp: [0, -paso], ArrowDown: [0, paso] }[e.key];
      if (mov) { e.preventDefault(); t.b.cx += mov[0]; t.b.cy += mov[1]; dibujar(); }
      if (e.key === '+' || e.key === '=') { t.b.pct = clamp(t.b.pct + 2, 4, 70); dibujar(); }
      if (e.key === '-') { t.b.pct = clamp(t.b.pct - 2, 4, 70); dibujar(); }
    });
  };

  // La mediana de los píxeles dentro del círculo (no se deja engañar por un brillo o una sombra), como #RRGGBB
  const medianaDelCirculo = (px, ancho, alto, cx, cy, rad) => {
    const R = [], G = [], B = [];
    for (let yy = Math.max(0, Math.floor(cy - rad)); yy < Math.min(alto, cy + rad); yy++) {
      for (let xx = Math.max(0, Math.floor(cx - rad)); xx < Math.min(ancho, cx + rad); xx++) {
        if ((xx - cx) ** 2 + (yy - cy) ** 2 > rad * rad) continue;
        const i = (yy * ancho + xx) * 4; R.push(px[i]); G.push(px[i + 1]); B.push(px[i + 2]);
      }
    }
    if (!R.length) return null;
    const mediana = (v) => v.sort((m, n) => m - n)[v.length >> 1];
    return '#' + [R, G, B].map((v) => mediana(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  };

  // El color del círculo, leído de la foto achicada (480 px de lado como mucho)
  const tomarColor = ({ ui, t, circulo, decir, pintarColor }) => {
    if (!ui.img.naturalWidth) return;
    const { W, H } = circulo.medidas(), k = Math.min(1, 480 / Math.max(W, H)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k));
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(ui.img, 0, 0, c.width, c.height);
    let px;
    try { px = x.getImageData(0, 0, c.width, c.height).data; } catch { decir('No se puede leer el color de esta foto.'); return; }
    const [hx] = circulo.semiejes();
    const color = medianaDelCirculo(px, c.width, c.height, t.b.cx * c.width, t.b.cy * c.height, hx * c.width * .92);
    if (!color) return;
    t.b.color = color;
    pintarColor(); decir('Color tomado del círculo.');
  };

  // Abre el editor con la tierra de la pastilla p
  const abrirEditor = ({ ed, editor, ui, t, circulo, decir, pintarColor }, p) => {
    t.actual = p;
    t.b = { foto: p.dataset.foto, archivo: (ed.cambios.tierras[p.dataset.tierra] || {}).archivo, color: colorDe(p), cx: .5, cy: .5, pct: 20 };
    ui.nombre.value = nombreDe(p);
    if (![...ui.prov.options].some((o) => o.value === p.dataset.provincia)) ui.prov.add(new Option(p.dataset.provincia, p.dataset.provincia), 0);
    ui.prov.value = p.dataset.provincia;
    pintarColor(); decir('');
    const listo = () => { circulo.desdeZona(p.dataset.zona); circulo.dibujar(); };
    ui.img.onload = listo;
    ui.img.src = p.dataset.foto;
    if (ui.img.complete && ui.img.naturalWidth) listo();
    editor.showModal();
  };

  // Botones del editor: cancelar, tomar el color, cambiar la foto, volver a la original o aplicar
  const accionesDelEditor = (x) => {
    const { ed, editor, ui, t, circulo } = x;
    const avisarCambio = (msg) => { document.dispatchEvent(new Event('tierras-cambiaron')); ed.marcar(true); editor.close(); ed.decir(msg); };
    const acciones = {
      cancelar: () => editor.close(),
      color: x.tomarColor,
      foto: () => ui.archivo.click(),
      restablecer: () => {
        delete ed.cambios.tierras[t.actual.dataset.tierra];
        ponerTierra(t.actual, JSON.parse(t.actual.dataset.original));
        avisarCambio('La tierra volvió a su versión original. Guardá para que quede.');
      },
      aplicar: () => {
        const entrada = { zona: circulo.aZona(), color: t.b.color, provincia: ui.prov.value, nombre: ui.nombre.value.trim().slice(0, 40) || nombreDe(t.actual), confirmada: true };
        if (t.b.archivo) entrada.archivo = t.b.archivo;
        ed.cambios.tierras[t.actual.dataset.tierra] = entrada;
        ponerTierra(t.actual, { ...entrada, foto: t.b.foto });
        avisarCambio('Tierra actualizada. Guardá para que quede.');
      },
    };
    editor.addEventListener('click', (e) => {
      const accion = e.target.closest('[data-tierra-accion]')?.dataset.tierraAccion;
      if (accion && t.actual && Object.hasOwn(acciones, accion)) acciones[accion]();
    });
  };

  // Foto nueva para la tierra: se sube, el círculo vuelve al centro y se toma el color
  const fotoNuevaDelEditor = ({ ed, ui, t, circulo, decir, tomarColor: tomar }) => {
    ui.archivo.addEventListener('change', async () => {
      const archivo = ui.archivo.files?.[0];
      ui.archivo.value = '';
      if (!archivo || !t.b) return;
      decir('Subiendo la foto…');
      try {
        const res = await subirFoto(ed.archivos, archivo);
        Object.assign(t.b, { foto: res.url, archivo: res.id, cx: .5, cy: .5, pct: 30 });
        ui.img.onload = () => { circulo.dibujar(); tomar(); decir('Foto nueva. Ubicá el círculo y tocá “Aplicar”.'); };
        ui.img.src = res.url;
      } catch (err) {
        decir(errorDeSubida(err));
      }
    });
  };

  // Arma el editor (si la página lo tiene) y devuelve cómo abrirlo para una pastilla
  const editorDeTierra = (ed) => {
    const editor = document.querySelector('.editor-tierra');
    if (!editor?.showModal) return null;
    const ui = camposDelEditor(editor);
    ui.prov.replaceChildren(...provinciasDelMapa().map((n) => new Option(n, n)));
    const t = { actual: null, b: null }; // la pastilla que se edita y su borrador
    const x = { ed, editor, ui, t, circulo: circuloDelEditor(ui, t), decir: (m) => { ui.estado.textContent = m; } };
    x.pintarColor = () => { ui.muestra.style.setProperty('--c', t.b.color); ui.hex.textContent = t.b.color.toUpperCase(); };
    x.tomarColor = () => tomarColor(x);
    moverCirculo(ui, t, x.circulo.dibujar);
    cerrable(editor);
    accionesDelEditor(x);
    fotoNuevaDelEditor(x);
    return (p) => abrirEditor(x, p);
  };

  /* Fotos: tocarlas abre sus opciones (cambiar, achicar, agrandar, volver a la original) */
  const cambiarFoto = async (ed, img, archivo) => {
    ed.decir('Subiendo la foto…');
    try {
      const res = await subirFoto(ed.archivos, archivo);
      img.src = res.url;
      ed.cambios.fotos[img.dataset.edImg] = { archivo: res.id };
      ed.marcar(true); ed.decir('Foto cambiada. Guardá para que quede.');
    } catch (e) {
      ed.decir(errorDeSubida(e));
    }
  };

  // El tamaño se guarda como zoom del bloque de la foto
  const opcionDeFoto = (ed, h, accion) => {
    const img = h.elegida;
    if (!accion || !img) return;
    const escalar = (valor) => {
      const v = Math.round(clamp(valor, .4, 2.5) * 100) / 100;
      bloqueDe(img).style.zoom = v === 1 ? '' : String(v);
      if (v === 1) delete ed.cambios.tamanos[img.dataset.edImg]; else ed.cambios.tamanos[img.dataset.edImg] = v;
      ed.marcar(true); requestAnimationFrame(h.ubicar);
    };
    const escala = Number(ed.cambios.tamanos[img.dataset.edImg]) || 1;
    if (accion === 'cambiar') h.selector.click();
    if (accion === 'achicar') escalar(escala - .1);
    if (accion === 'agrandar') escalar(escala + .1);
    if (accion === 'original') { delete ed.cambios.fotos[img.dataset.edImg]; img.src = img.dataset.srcOriginal; escalar(1); }
    if (accion === 'cerrar') h.cerrar();
  };

  // Las opciones flotan sobre la foto elegida
  const herramientasDeFoto = (ed) => {
    const h = { herramientas: document.querySelector('.editar__foto'), selector: document.querySelector('.editar__archivo'), elegida: null };
    h.ubicar = () => {
      if (!h.elegida) return;
      const r = h.elegida.getBoundingClientRect(), { herramientas } = h;
      herramientas.style.top = `${Math.max(8, r.top + scrollY + 10)}px`;
      herramientas.style.left = `${Math.max(8, Math.min(r.left + scrollX + 10, scrollX + innerWidth - herramientas.offsetWidth - 8))}px`;
    };
    h.elegir = (img) => {
      h.elegida?.classList.remove('editar__elegida');
      h.elegida = img; img.classList.add('editar__elegida');
      h.herramientas.hidden = false; h.ubicar();
    };
    h.cerrar = () => { h.herramientas.hidden = true; h.elegida?.classList.remove('editar__elegida'); h.elegida = null; };
    addEventListener('resize', h.ubicar);
    h.selector.addEventListener('change', () => {
      const archivo = h.selector.files?.[0], img = h.elegida;
      h.selector.value = '';
      if (archivo && img) cambiarFoto(ed, img, archivo);
    });
    h.herramientas.addEventListener('click', (e) => opcionDeFoto(ed, h, e.target.closest('[data-foto]')?.dataset.foto));
    return h;
  };

  // Mientras se edita, tocar una tierra abre su editor y tocar una foto, sus opciones: ni visores ni enlaces
  const clicsEnEdicion = (ed, abrirEditorDe, fotos) => {
    document.addEventListener('click', (e) => {
      if (!ed.editando) return;
      if (e.target.closest('.editar, .editor-tierra')) return;
      const tierra = e.target.closest('.pin, .caja .pastilla');
      if (tierra) {
        e.preventDefault(); e.stopPropagation();
        const p = tierra.classList.contains('pin') ? document.querySelector(`.caja .pastilla[data-tierra="${tierra.dataset.tierra}"]`) : tierra;
        if (p) abrirEditorDe?.(p);
        return;
      }
      const img = e.target.closest('img[data-ed-img]');
      if (img) { e.preventDefault(); e.stopPropagation(); fotos.elegir(img); return; }
      if (e.target.closest('a, .cuadro, .pin, summary')) { e.preventDefault(); e.stopPropagation(); }
      fotos.cerrar();
    }, true);
  };

  const iniciar = async () => {
    const db = await window.claude?.use?.('db');
    if (!db) return;
    const ref = db.doc('ediciones/sitio');
    const guardado = await leerGuardado(ref);
    // El almacén de archivos solo se entrega a quien puede editar: sin él, no hay botón
    const archivos = await window.claude.use('assets');
    if (!archivos) return;
    const ed = sesionDeEdicion(ref, archivos, guardado);
    if (!ed) return;
    barraDeEdicion(ed);
    textosEditables(ed);
    const abrirEditorDe = editorDeTierra(ed);
    const fotos = herramientasDeFoto(ed);
    ed.cerrarHerramientas = fotos.cerrar;
    clicsEnEdicion(ed, abrirEditorDe, fotos);
  };
  iniciar();
}
