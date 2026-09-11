# Changelog

Es privado: no se publica en el sitio. Cada tanda que se entrega a staging es una versión.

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
