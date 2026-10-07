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
| `public/` | El sitio: `index.html`, `styles.css`, `script.js`, `img/` y `novedades.json`. Es lo único que publica Vercel. |
| `public/img/texturas/` | Texturas de obras de la artista |
| `public/config.js` | Interruptores de los adornos: en `false`, no se descargan |
| `public/quetzal/` | El quetzal de papel: dibujo (`dibujo.js`), títere (`rig.js`), perchas (`perchas.js`) y vuelo (`vuelo.js`) |
| `CHANGELOG.md` | Cambios de cada versión (privado) |
| `herramientas/capturas.mjs` | Capturas de escritorio y celular para revisar |
| `herramientas/variantes.mjs` | Fotos en WebP a varios anchos (con su `srcset`) y texturas chicas. Necesita `cwebp`: `brew install webp` |
| `originales/` | Descargas originales, sin versionar |

### Partes interactivas

- **Cintas de la portada:** con un clic, las acuarelas siguen al puntero como un trazo de pincel; otro clic (o Escape) las devuelve a su lugar. En el celular siguen al dedo mientras se mantiene apretado y vuelven al soltar.
- **Quetzal:** un quetzal de papel pintado con sus pigmentos. Al cargar no está.
  - Al soltar las cintas de la portada llega volando por el costado más cercano, las toma de cola y persigue al puntero. Al soltarlas se va a una ramita.
  - Es un agregado discreto: sin carteles ni títulos que lo anuncien, para que el protagonista sea la obra.
  - Te acompaña de ramita en ramita: vuela a la más cerca de lo que estás mirando, aunque quede apenas fuera de la pantalla, y si bajás cambia de rumbo en el aire.
  - Si se lo toca, se va volando por el costado. Tocar una ramita lo llama ahí.
  - Hay una ramita en cada unión entre estratos. Las perchas son las ramitas con `data-percha="fx"`: apoya las patas en el borde de arriba de la rama, a `fx` de su ancho.
  - Se apaga con `quetzal: false` en `public/config.js`: así ni se descargan sus archivos.
- **Mapa de tierras:** cada color de la paleta tiene un punto en su provincia. Al tocarlo se ven la foto y la mancha de acuarela del pigmento.
- **Taller "Pintá con estas tierras":** una cajita de acuarelas y un papel para pintar con el dedo o el mouse. Tiene 3 pinceles y 3 grosores, que se eligen con muestras de papel pintadas por el mismo motor del taller, y además deshacer, limpiar, descarga en PNG y compartir. Los botones usan el mismo canto rodado que los de Contacto (`.boton-canto`).
- **Sendero de Naturaleza:** una pincelada de acuarela que se pinta mientras se baja la página, y cada foto aparece cuando el trazo llega a ella. El recorrido sale de la huella punteada (`.sendero__huella`), que queda como respaldo sin JS.
- **Frasco de Esencia:** la escena queda fija una pantalla mientras el scroll lo decanta (`--recorrido-frasco`). Al lado está la invitación al taller por WhatsApp.
- **Testigo (pestañas de las secciones):** la pestaña actual crece, toma el color y la textura de la sección y se funde con ella; las demás se atenúan.
- **Textos sobre acuarela:** `data-acuarela="<pigmento>"` en un texto pinta detrás una zona de pinceladas, que se revela al aparecer. El pigmento es una clave de `PIGMENTOS_VIVOS` (`rocaRoja`, `ocre`, `cerroRosado`…). En secciones oscuras se suma `data-acuarela-cargada`: más pigmento y texto oscuro. Hoy lo tienen nueve textos, de Naturaleza a Contacto (uno en el manifiesto).
- **Kit de experiencia:** en "Pintá con estas tierras", una invitación a consultar por WhatsApp por los kits, con la foto de un kit de ejemplo.
- **WhatsApp:** los enlaces con `data-whatsapp="mensaje"` usan el número de la constante `WHATSAPP` en `script.js`.
- **Mapa en el celular:** tocar un punto abre la misma cartilla que en escritorio se ve al costado del mapa.
- **Ajustes de prueba:** un panel temporal para elegir cuánta textura se ve, si el borde de las pestañas es desgarrado o redondeado, si los textos aparecen resumidos o completos y cómo siguen las cintas al puntero (abanico, pincel chato o en fila).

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
- Elegir el nivel de textura, el borde de las pestañas, si los textos van resumidos y la variante de las cintas; después quitar "Ajustes de prueba"
- Dominio final: reemplazar `quetzal-staging.vercel.app` en las etiquetas para compartir y los datos estructurados de `index.html`, en `robots.txt` y en `sitemap.xml` (`grep -rn quetzal-staging public/`)
- Licencia web de Migra
- Panel de novedades para la artista, visible solo en staging
- Formulario para capturar contactos, si se hace
