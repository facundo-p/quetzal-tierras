# Notas para trabajar en este proyecto

- Idioma: todo en castellano rioplatense (textos, comentarios del código, nombres de clases y variables).
- Los textos de la artista se corrigen **solo en ortografía**: no se reescriben ni se cambia su voz.
- No usar imágenes de stock de Canva.
- El mapa muestra el continente y Malvinas, sin Antártida. Su estética es dibujada a mano.
- No renumerar `data-ed` / `data-ed-img` / `data-tierra`: el modo edición guarda cambios con esos ids.

## Verificación

El panel Browser no ejecuta `requestAnimationFrame` ni `IntersectionObserver` mientras está oculto. Para capturas fiables conviene usar Chrome headless por CDP con un script de Node:

- `Emulation.setDeviceMetricsOverride` para simular un celular
- `Input.dispatchMouseEvent` para pintar
- `Page.addScriptToEvaluateOnNewDocument` para simular `window.claude` (`db`, `assets`, `downloads`)

## Artifact privado

URL: https://claude.ai/code/artifact/c319f9a4-1052-4ee3-849e-732d568775aa

Para actualizarlo:

1. Copiar `index.html` al scratchpad, sin doctype, html, head, body, meta ni ícono.
2. Poner `<title>Nuestro territorio es arte</title>` y `document.documentElement.lang = "es"`.
3. Publicar con esa `url`, `root` en esta carpeta y `files` con `styles.css` y `script.js`.
4. Declarar las capabilities completas: `db` (regla: read `interact`, write `admin`), `assets` y `downloads`.

Las ediciones hechas en la página viven en el doc de db `ediciones/sitio`, con esta forma:

```
{
  textos,
  fotos: { f##: { archivo } },
  tamanos,
  tierras: { c##: { zona, color, provincia, nombre, archivo?, confirmada } }
}
```

Las fotos subidas se bajan con `read_asset`.
