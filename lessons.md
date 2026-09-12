# Lecciones

Son trampas que ya costaron tiempo en este proyecto. Hay que mantenerlo corto: si una deja de aplicar, se borra.

## Verificación

- **El panel Browser oculto no ejecuta rAF ni IntersectionObserver**, y sus capturas quedan viejas. Usar `herramientas/capturas.mjs`.
- **Chrome headless:**
  - Con `#ancla` en la URL da capturas en blanco: scrollear por JS.
  - Simular un celular exige `Emulation.setDeviceMetricsOverride`, porque la ventana tiene ancho mínimo.
  - Con emulación de celular, si algo desborda, `innerWidth` crece con la página: el desborde se mide contra el ancho emulado.
- **Comparar acuarelas al píxel a mano falla:** los textos destacados salen distintos según cuándo cargan las fuentes (`pintarZona` conserva la primera pintura) y el taller usa `Math.random`. `herramientas/huellas.mjs` ya resuelve las dos cosas.
- **El gesso del mapa cambia de huella entre cargas:** Chrome lo pinta por GPU o por CPU según el momento, y suavizan distinto. Para compararlo al píxel, forzar `willReadFrequently` en los dos lados.

## CSS

- **`loading="lazy"` dentro de un contenedor con `clip-path` no carga nunca.**
- **Un grid con hijos que no se achican desborda el celular:** usar `minmax(0,1fr)` y `min-width: 0`. El carrusel llegó a 663 px.
- **Una textura en mosaico espejado deja un "rombo" visible:** hay que desplazarla y fundir los bordes.

## Git, GitHub y Vercel

- **Nunca `git add -A`:** agregar por ruta y revisar `git diff --cached --name-only`.
- **`Closes #N` solo cierra el issue si el PR entra a la rama por defecto (`main`).** En los PR a `staging` hay que cerrarlo a mano (`gh issue close N`). Además va en inglés, repetido por cada issue: `Cierra #N` no funciona.
- **La CLI de Vercel se cuelga si le falta el login:** correrla con `< /dev/null` y un límite de tiempo, `perl -e 'alarm 30; exec @ARGV' vercel …`.
- **Las previews de Vercel piden login:** la artista solo puede ver staging, que es la producción del proyecto.
- **Para revisar una preview protegida:** `vercel curl /ruta --deployment <url> -- -s -o /dev/null -w '%{http_code}'`. La primera vez crea en el proyecto un secreto de bypass para automatización. El endpoint `/files` de la API da 404 en sitios estáticos.
- **Vercel sirve todo lo que hay en la carpeta de salida:** por eso el sitio va en `public/` y lo privado (changelog, docs) queda afuera.
