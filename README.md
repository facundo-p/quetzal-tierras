# Quetzal · Nuestro territorio es arte

Portfolio web de **Quetzal · Dafne Ferreyra**, artista que pinta con tierras y pigmentos naturales recolectados en distintas provincias de Argentina.

La página recorre cinco estratos, como un testigo de suelo: **naturaleza, ancestralidad, esencia, creación y arte**. Son las palabras que la artista eligió para definir su obra.

## Verla en tu compu

Es un sitio estático (HTML, CSS y JS, sin dependencias ni compilación):

```bash
python3 -m http.server 8020
```

Después abrí http://localhost:8020.

## Ramas y links

| Rama | Para qué | Dónde se ve |
|---|---|---|
| `staging` | Trabajo del día a día: ideas y cambios para probar | https://quetzal-staging.vercel.app (se actualiza solo con cada push) |
| `main` | Versión estable, lo que va a ver el público | Todavía no se sirve |

El link de staging no tiene contraseña. No está indexado en buscadores, así que solo lo ve quien lo recibe. Cuando algo de `staging` quede aprobado, se pasa a `main`.

## Qué hay

| Archivo | Contenido |
|---|---|
| `index.html` | Toda la página |
| `styles.css` | Estilos, texturas y bordes de papel rasgado |
| `script.js` | Mapa de tierras, taller de acuarelas, métodos para mostrar/ocultar texto y modo edición |
| `img/` | Fotos optimizadas; `img/texturas/` tiene las texturas de obras de la artista |

### Partes interactivas

- **Mapa de tierras**: cada color de la paleta tiene un punto en su provincia. Tocarlo muestra la foto y la mancha de acuarela del pigmento.
- **Taller "Pintá con estas tierras"**: una cajita de acuarelas y un papel para pintar con el dedo o el mouse. Tiene 3 grosores, deshacer, descarga en PNG y compartir (en celulares).
- **Ajustes de prueba**: un panel temporal para elegir cuánta textura se ve y si los textos aparecen resumidos o completos.

### Datos de cada tierra

Cada color es un `<button class="pastilla">` dentro de `.caja`. El mapa y el taller se arman a partir de estos atributos:

- `data-tierra`: id fijo (`c01`…`c10`)
- `style="--c:#…"`: color del pigmento
- `data-foto`: foto de donde sale el color
- `data-zona`: zona de la foto que se ve en el círculo, en fracciones (`x0 y0 x1 y1`)
- `data-provincia`: provincia del punto en el mapa. También acepta `data-lat` y `data-lon` para un punto exacto.
- `data-confirmada`: si la tierra lo tiene, no muestra el aviso de "ubicación de prueba"

## Versión privada con modo edición

Hay una copia publicada como artifact privado en claude.ai. Ahí aparece el botón **Editar la página**, que permite cambiar textos, fotos, tamaños y tierras sin tocar código.

Esos cambios se guardan en la base de datos del artifact, en el documento `ediciones/sitio`, y no en este repo. Para traerlos al código hay que pedírselo a Claude.

Los textos y fotos editables llevan `data-ed="t###"` y `data-ed-img="f##"`. Esos ids no se renumeran, porque las ediciones guardadas los usan.

## Pendiente

- Provincia real de cada tierra (hoy son de prueba)
- Logo en limpio (el actual es una recreación provisional)
- Datos de contacto (Instagram, correo, WhatsApp) y fotos de las obras terminadas
- Elegir los métodos de mostrar/ocultar texto, el nivel de textura y el modo de pincel; después quitar el panel de ajustes
- Licencia web de Migra, la tipografía de títulos (hoy la reemplaza Gloock)
- Formulario para capturar contactos, si se hace
