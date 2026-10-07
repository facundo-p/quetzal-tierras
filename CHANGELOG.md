# Changelog

Es privado: no se publica en el sitio. Cada tanda que se entrega a staging es una versión.

## [0.5.0] — 2026-10-07

Menos aire, carga más liviana, vista previa al compartir, cintas que siguen al puntero y un quetzal que acompaña el recorrido.

### Agregado
- Cintas de la portada que siguen al puntero como un trazo de pincel: clic para soltarlas y otro clic, Esc o salir de la portada para devolverlas. En el celular, mantener apretado. El panel de prueba ofrece tres variantes (abanico, pincel chato, en fila).
- Quetzal de papel (`public/quetzal/`, se apaga con `CONFIG.quetzal` en `config.js`). Nace de las cintas, que son su cola. Al soltarlas va a la ramita (`data-percha`) más cercana a la vista y acompaña el scroll. Tocarlo lo despide; tocar una ramita lo llama. Se pide después de la carga (16 KB con gzip).
- Cinco ramitas nuevas, una en cada unión entre estratos.
- Open Graph con imagen de 1200×630, tarjeta de X, JSON-LD (Dafne, sitio, taller), `robots.txt` y `sitemap.xml`. Las URL absolutas son las de staging hasta tener dominio.
- `herramientas/variantes.mjs`: genera WebP a 320/640/960/1280 y escribe el `srcset` de cada foto.

### Cambiado
- Ritmo vertical con tokens (`--aire-seccion`, `--aire-bloque`, `--aire-titulo`) y menos aire. En pantallas anchas, palabra y texto comparten fila. Ninguna foto tapa textos.
- Fotos en WebP con `srcset`/`sizes`; los fragmentos de Ancestralidad y los pines van diferidos.
- Texturas por sección al acercarse (`data-cerca`) y en tamaño chico en pestañas, pastillas y piedras. En staging con 4G lento, el LCP bajó de 18,9 s a 5,3 s.
- Sacramento se pide solo con las letras del logo.
- Un solo pincel de acuarela (`capasDeAcuarela`, `acuarelar`) para las cintas, el sendero y el quetzal.

### Corregido
- El nombre de cada provincia baja hasta debajo de sus pines: en Mendoza, los pines lo tapaban.
- En el celular, la veta de la sección siguiente ya no tapa el último botón de cada sección.

## [0.4.2] — 2026-09-11

Textos editados por Facu en el modo edición del artifact.

### Cambiado
- Textos acortados o sin punto final: la instrucción del papel (`t058`), la invitación al taller (`t130`), la del kit (`t132`, que ahora nombra el cuaderno) y la frase de Contacto (`t122`).

### Quitado
- El aviso "Ubicaciones de prueba" del mapa (`t043`). `script.js` ya contemplaba que faltara.

## [0.4.1] — 2026-09-11

Las muestras de Esencia vuelven a ir en dos columnas.

### Corregido
- Esencia, desde 1180 px: con flex, las muestras se apilaban en una sola columna a ciertos anchos. Ahora son un grid fijo de dos columnas, con la derecha más baja para desfasar los círculos.

## [0.4.0] — 2026-09-11

Taller rediseñado (muestras de pincel y grosor, botones en cantos), fotos nuevas y retoques de celular.

### Agregado
- Muestras de pincel y grosor (`.muestra-pincel`): cada una lleva una pincelada de prueba pintada por el motor del taller, en el color elegido (`pintarMuestra`).
- `.boton-canto`: componente compartido de ícono en canto rodado, para Contacto y las acciones del papel. Íconos nuevos de deshacer, limpiar, descargar y compartir.
- Foto `img/pala-tierra-ocre.jpg`, a partir de `originales/o42.png`.

### Cambiado
- El motor del taller se parte en pasos: `empezarPincelada`, `avanzarPincelada`, `terminarPincelada`, `zonaDeLaPincelada`, `lavar`, `juntarBorde`, `asentar`, `revelar` y `mostrar`. Sirve de base para #5.
- Fotos:
  - La cabecera del taller pasa a `frascos-bitacora.jpg`.
  - Ancestralidad pasa a `mano-arcilla.jpg`.
  - Creación tiene 4 fotos: pala, mesa, pintura azul y cajita. Van en 2 × 2 hasta 900 px, y la apaisada usa `.pegada--apaisada`.
- La firma de las pinturas descargadas dice "Pintado en Quetzal – del color a la esencia".
- Celular: el aviso vacío del papel ya no deja hueco y las imágenes sueltas van centradas.

### Quitado
- La cinta de papel de las fotos pegadas. Queda en el papel del taller y en la cartilla del mapa.
- Las explicaciones de cada pincel y los botones de texto de pincel y grosor.

### Corregido
- `--edicion` se referenciaba a sí mismo desde la v0.3.0: los contornos del modo edición no tenían color.
- `[hidden]` gana siempre: "Compartir" ya no aparece en navegadores sin Web Share.
- Muestras de pincel:
  - se pintan al tamaño real, sin la escala ni la rotación;
  - si se cambia de color en medio de una pincelada, se repintan al soltarla.
- Deshacer usa `aria-disabled` y no pierde el foco. Limpiar un papel vacío ya no activa Deshacer.
- El archivo descargado lleva la fecha local.
- El nombre de los pinceles no elegidos tiene contraste AA.

## [0.3.0] — 2026-09-11

Textos destacados sobre acuarela, invitación al kit de experiencia y retoques de la tanda.

### Agregado
- `data-acuarela="<pigmento>"`: zona de pinceladas detrás de un texto, pintada de una pasada y revelada al entrar en pantalla. Con `data-acuarela-cargada` lleva más pigmento y texto oscuro, para las secciones oscuras. Hay 9 textos con acuarela, incluida la frase final del manifiesto.
- Invitación a consultar por los kits de experiencia en "Pintá con estas tierras", con foto (`img/kit-experiencia.jpg`). La invitación del taller y la del kit comparten `.invitacion`.
- Nivel de textura "Suave" (`1.5`). El fondo de cada nivel queda en una sola propiedad, `--fondo-textura`.
- Naturaleza: cada foto del sendero aparece cuando el trazo llega a ella (`umbralesDeFotos`).
- Pincel seco: al soltar, las cerdas se despegan a distinta distancia y se desvanecen (`levantarCerdas`).

### Cambiado
- Foto recortada de la portada al doble (`--ancho`), reubicada para no pisar el título ni la banda.
- La textura de las pestañas va en `::after` y sigue a `--fondo-textura`: la actual se funde en cualquier nivel.
- `pincel()` recibe varios contornos y los pinta juntos.
- `PIGMENTOS_VIVOS` pasa a tener nombres.
- Contacto usa el retrato de Ancestralidad y la frase va más grande.
- Esencia: desde 1180 px, las muestras van a la derecha del texto.

### Corregido
- En Contacto y en la banda de la cita ninguna pestaña quedaba activa y el borde se veía claro. Ahora cuentan como Arte (`data-estrato`).
- `/entregar` cierra el issue a mano: `Closes` solo actúa en PR a `main`.

## [0.2.0] — 2026-09-11

Textos centrados en su búsqueda personal (el proceso técnico queda para el taller) y reglas de trabajo del proyecto.

### Agregado
- Invitación al taller en Esencia, con botón a WhatsApp. El número vive en `WHATSAPP` (`script.js`) y hoy es ficticio.
- Pincelada de acuarela en el sendero de Naturaleza que se pinta con el scroll. El pincel de las cintas se extrajo a `pincel()` para compartirlo.
- Frasco con escena fija: el scroll lo decanta durante `--recorrido-frasco`.
- Testigo: la pestaña actual toma el color y la textura de la sección y se funde con ella; las demás se atenúan. Borde desgarrado o redondeado en "Ajustes de prueba".
- Reglas de trabajo: `CLAUDE.md`, `lessons.md`, skills `/entregar` y `/publicar`, hook `guarda-ramas`, `herramientas/capturas.mjs`, `VERSION` y `novedades.json`.

### Cambiado
- El sitio vive en `public/`: Vercel ya no sirve la documentación ni este changelog.
- Mapa en el celular: tocar un punto abre la misma cartilla que en escritorio.
- Pestañas en Poppins 500, más legibles.
- Contacto con íconos de Instagram, correo y WhatsApp.
- Arte y Contacto con fondo `--humus-seco`, más claro y apagado.

### Quitado
- Explicación del proceso: pruebas de suelo, levigado, filtrado, aglutinantes, receta de acuarelas y tabla de diagnóstico.
- Carrusel, pestañas de pasos, fichas que giran, botones de aglutinantes y etiquetas del frasco.

## [0.1.0] — 2026-09-11

Primera versión, armada a partir de los dos Canva de la artista.

### Agregado
- Página en cinco estratos: naturaleza, ancestralidad, esencia, creación y arte.
- Mapa de tierras por provincia (continente y Malvinas), con Sol de Mayo y logo. Muestra una tarjeta lateral en escritorio y un visor en celular.
- Taller de acuarelas:
  - 10 tierras, 3 pinceles y 3 grosores
  - deshacer
  - descarga en PNG y compartir
- Siete métodos para mostrar y ocultar texto, y cuatro niveles de textura, en "Ajustes de prueba".
- Bordes de papel rasgado, cintas de acuarela, paneles de revoque, banda de cita, ramitas y piedras.
- Versión privada en claude.ai con modo edición: textos, fotos, tamaños y tierras.
- Link de staging en Vercel, sin indexar.
