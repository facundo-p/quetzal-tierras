# Lecciones

Son trampas que ya costaron tiempo en este proyecto. Hay que mantenerlo corto: si una deja de aplicar, se borra.

## Verificación

- **El panel Browser oculto no ejecuta rAF ni IntersectionObserver**, y sus capturas quedan viejas. Usar `herramientas/capturas.mjs`.
- **Chrome headless:**
  - Con `#ancla` en la URL da capturas en blanco: scrollear por JS.
  - Simular un celular exige `Emulation.setDeviceMetricsOverride`, porque la ventana tiene ancho mínimo.

## CSS

- **`loading="lazy"` dentro de un contenedor con `clip-path` no carga nunca.**
- **Un grid con hijos que no se achican desborda el celular:** usar `minmax(0,1fr)` y `min-width: 0`. El carrusel llegó a 663 px.
- **Una textura en mosaico espejado deja un "rombo" visible:** hay que desplazarla y fundir los bordes.

## Git, GitHub y Vercel

- **Nunca `git add -A`:** agregar por ruta y revisar `git diff --cached --name-only`.
- **`Cierra #N` no cierra el issue.** GitHub solo entiende `Closes #N` en inglés, y repetido por cada issue.
- **La CLI de Vercel se cuelga si le falta el login:** correrla con `< /dev/null` y un límite de tiempo, `perl -e 'alarm 30; exec @ARGV' vercel …`.
- **Las previews de Vercel piden login:** la artista solo puede ver staging, que es la producción del proyecto.
- **Para revisar una preview protegida:** `vercel curl /ruta --deployment <url> -- -s -o /dev/null -w '%{http_code}'`. La primera vez crea en el proyecto un secreto de bypass para automatización. El endpoint `/files` de la API da 404 en sitios estáticos.
- **Vercel sirve todo lo que hay en la carpeta de salida:** por eso el sitio va en `public/` y lo privado (changelog, docs) queda afuera.
