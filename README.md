# Quetzal · Nuestro territorio es arte

Portfolio web de **Quetzal · Dafne Ferreyra**, artista que pinta con tierras y pigmentos naturales recolectados en distintas provincias de Argentina.

La página recorre cinco estratos, como un testigo de suelo: **naturaleza, ancestralidad, esencia, creación y arte**. Son las palabras que la artista eligió para definir su obra.

## Verla en tu compu

Es un sitio estático, sin dependencias ni build:

```bash
python3 -m http.server 8020 --directory public
```

Después abrí http://localhost:8020.

## Ramas y links

| Rama | Para qué | Dónde se ve |
|---|---|---|
| `tanda/AAAA-MM-DD` | Trabajo en curso | Preview de Vercel (pide login) |
| `staging` | Pruebas con la artista | https://quetzal-staging.vercel.app |
| `main` | Versión estable | Todavía no se sirve |

El flujo completo (tandas, `/entregar`, `/publicar`, versiones) está en `CLAUDE.md`.

## Qué hay

| Ruta | Contenido |
|---|---|
| `public/` | El sitio: `index.html`, `styles.css`, `js/`, `img/` y `novedades.json`. Es lo único que publica Vercel. |
| `public/js/` | Scripts clásicos por tema (`base`, `acuarela`, `tierras`, `taller`, `secciones`, `edicion`). Comparten el ámbito global: cada uno usa lo de los anteriores, en el orden de `index.html`. |
| `public/img/texturas/` | Texturas de obras de la artista |
| `CHANGELOG.md` | Cambios de cada versión (privado) |
| `herramientas/capturas.mjs` | Capturas de escritorio y celular para revisar |
| `herramientas/huellas.mjs` | Compara al píxel las acuarelas contra otra rama (para refactors) |
| `herramientas/chrome.mjs` | Chrome headless por CDP, compartido por las dos anteriores |
| `originales/` | Descargas originales, sin versionar |

### Partes interactivas

- **Mapa de tierras:** cada color de la paleta tiene un punto en su provincia. Al tocarlo se ven la foto y la mancha de acuarela del pigmento.
- **Taller "Pintá con estas tierras":** una cajita de acuarelas y un papel para pintar con el dedo o el mouse. Tiene 3 pinceles y 3 grosores, que se eligen con muestras de papel pintadas por el mismo motor del taller, y además deshacer, limpiar, descarga en PNG y compartir. Los botones usan el mismo canto rodado que los de Contacto (`.boton-canto`).
- **Sendero de Naturaleza:** una pincelada de acuarela que se pinta mientras se baja la página, y cada foto aparece cuando el trazo llega a ella. El recorrido sale de la huella punteada (`.sendero__huella`), que queda como respaldo sin JS.
- **Frasco de Esencia:** la escena queda fija una pantalla mientras el scroll lo decanta (`--recorrido-frasco`). Al lado está la invitación al taller por WhatsApp.
- **Testigo (pestañas de las secciones):** la pestaña actual crece, toma el color y la textura de la sección y se funde con ella; las demás se atenúan.
- **Textos sobre acuarela:** `data-acuarela="<pigmento>"` en un texto pinta detrás una zona de pinceladas, que se revela al aparecer. El pigmento es una clave de `PIGMENTOS_VIVOS` (`rocaRoja`, `ocre`, `cerroRosado`…). En secciones oscuras se suma `data-acuarela-cargada`: más pigmento y texto oscuro. Hoy lo tienen nueve textos, de Naturaleza a Contacto (uno en el manifiesto).
- **Kit de experiencia:** en "Pintá con estas tierras", una invitación a consultar por WhatsApp por los kits, con la foto de un kit de ejemplo.
- **WhatsApp:** los enlaces con `data-whatsapp="mensaje"` usan el número de la constante `WHATSAPP` en `js/secciones.js`.
- **Mapa en el celular:** tocar un punto abre la misma cartilla que en escritorio se ve al costado del mapa.
- **Ajustes de prueba:** un panel temporal para elegir cuánta textura se ve, si el borde de las pestañas es desgarrado o redondeado, si los textos aparecen resumidos o completos y qué letra llevan los títulos, los subtítulos y notas, y los párrafos (las de su Canva cruzadas y dos nuevas por grupo, que se piden a Google Fonts solo al abrir el panel o si ya hay una elegida).

### Datos de cada tierra

Cada color es un `<button class="pastilla">` dentro de `.caja`. El mapa y el taller se arman a partir de estos atributos:

- `data-tierra`: id fijo (`c01`…`c10`)
- `style="--c:#…"`: color del pigmento
- `data-foto`: foto de donde sale el color
- `data-zona`: zona de la foto que se ve en el círculo, en fracciones (`x0 y0 x1 y1`)
- `data-provincia`: provincia del punto en el mapa (`data-lat`/`data-lon` lo ubican en un punto exacto)
- `data-confirmada`: sin esto, la tierra muestra el aviso de "ubicación de prueba"

## Pendiente

- Provincia real de cada tierra
- Logo en limpio (el actual es una recreación provisional)
- Datos de contacto (WhatsApp hoy es ficticio; Instagram y correo, sin enlace) y fotos de las obras terminadas
- Elegir el nivel de textura, el borde de las pestañas, si los textos van resumidos y las letras; después quitar "Ajustes de prueba" y devolver las letras elegidas a `:root`
- Licencia web de Migra
- Panel de novedades para la artista, visible solo en staging
- Formulario para capturar contactos, si se hace
