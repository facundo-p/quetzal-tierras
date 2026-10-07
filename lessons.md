# Lecciones

Son trampas que ya costaron tiempo en este proyecto. Hay que mantenerlo corto: si una deja de aplicar, se borra.

## Verificación

- **El panel Browser oculto no ejecuta rAF ni IntersectionObserver**, y sus capturas quedan viejas. Usar `herramientas/capturas.mjs`.
- **Chrome headless:**
  - Con `#ancla` en la URL da capturas en blanco: scrollear por JS.
  - Simular un celular exige `Emulation.setDeviceMetricsOverride`, porque la ventana tiene ancho mínimo.
  - Con emulación de celular, si algo desborda, `innerWidth` crece con la página: el desborde se mide contra el ancho emulado.
  - `captureBeyondViewport` agranda la ventana: cambian las `svh` y los canvas que miden su caja se rehacen a mitad del gesto. Capturar solo el viewport.

## CSS

- **`loading="lazy"` dentro de un contenedor con `clip-path` no carga nunca:** el recorte va en la misma `<img>`. En la figura, además, cortaba el contorno del foco.
- **Dos IntersectionObserver no avisan en un orden fijo:** tras un salto, el testigo copiaba `--tex` antes de que la sección se marcara como cerca. Si uno lee lo que marca el otro, que también pueda marcarlo él.
- **Un grid con hijos que no se achican desborda el celular:** usar `minmax(0,1fr)` y `min-width: 0`. El carrusel llegó a 663 px.
- **Una textura en mosaico espejado deja un "rombo" visible:** hay que desplazarla y fundir los bordes.
- **Lo absoluto que asoma por un costado agrega scroll horizontal, aunque esté transformado:** el lienzo del quetzal va limitado a `clientWidth` y su botón, encerrado en la página. Cuando el pájaro llegaba de afuera, el botón sumaba 242 px.
- **Con `prefers-reduced-motion` no corre ningún cuadro:** lo que se dibuja en `requestAnimationFrame` también se tiene que dibujar cuando cambia. Si no, el quetzal no aparecía al cargar la página ya bajada.

## Animación

- **Darse vuelta según dónde queda el objetivo respecto de algo que se espeja al girar oscila:** el quetzal miraba si el puntero estaba detrás del pico; al girar, el pico saltaba al otro lado y volvía a girar cada cuadro. Decidir por la dirección en que se mueve, con una pausa entre vueltas.

## Git, GitHub y Vercel

- **Nunca `git add -A`:** agregar por ruta y revisar `git diff --cached --name-only`.
- **`Closes #N` solo cierra el issue si el PR entra a la rama por defecto (`main`).** En los PR a `staging` hay que cerrarlo a mano (`gh issue close N`). Además va en inglés, repetido por cada issue: `Cierra #N` no funciona.
- **La CLI de Vercel se cuelga si le falta el login:** correrla con `< /dev/null` y un límite de tiempo, `perl -e 'alarm 30; exec @ARGV' vercel …`.
- **Las previews de Vercel piden login:** la artista solo puede ver staging, que es la producción del proyecto.
- **Para revisar una preview protegida:** `vercel curl /ruta --deployment <url> -- -s -o /dev/null -w '%{http_code}'`. La primera vez crea en el proyecto un secreto de bypass para automatización. El endpoint `/files` de la API da 404 en sitios estáticos.
- **Para medir una preview protegida en Chrome headless:** `Fetch.enable` con el patrón `https://<host-de-la-preview>/*` y el header `x-vercel-protection-bypass` en `Fetch.continueRequest`. Así el secreto no viaja a las fuentes ni a terceros.
- **En Vercel todo baja por una sola conexión HTTP/2:** con 4G lento, las texturas le roban ancho de banda a la foto de la portada y el LCP sale peor que en local. Lo que no se ve al entrar va diferido.
- **Vercel sirve todo lo que hay en la carpeta de salida:** por eso el sitio va en `public/` y lo privado (changelog, docs) queda afuera.

## Edición por script

- **El ancla de un reemplazo tiene que ser única:** `s.index('const medir = () => {')` encontró el de otro bloque y duplicó medio `script.js`. Antes de reemplazar, `assert s.count(ancla) == 1`; después, `node --check`.
