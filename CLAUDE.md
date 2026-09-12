# Quetzal · Nuestro territorio es arte

@lessons.md

Portfolio web de **Quetzal · Dafne Ferreyra**, que pinta con tierras y pigmentos recolectados en provincias argentinas. Es un encargo de un cliente de Facu (dev freelance): hablale como a un par técnico. El sitio es estático (HTML + CSS + JS), sin dependencias ni build, y vive en `public/`.

## Esencia

- Cinco palabras de la artista definen el sitio: **esencia, ancestralidad, creación, naturaleza, arte**. Son los cinco estratos de la página, como un testigo de suelo. Toda idea nueva se mide contra ellas.
- Lema de la marca: "Del color a la esencia".
- El sitio es una obra, no una plantilla: materia, textura y mano.

## Lineamientos artísticos

- **Hecho a mano:** papel rasgado, trazo irregular, acuarela, mapa dibujado. Si algo puede tener borde orgánico, no lleva un rectángulo limpio.
- **Materia real:** fotos y texturas de la artista (`public/img/texturas/`). Nunca stock (tampoco el de Canva) ni imágenes generadas.
- **Paleta de tierra:** los tokens de `styles.css`. Un color nuevo sale de una foto o de un pigmento real.
- **Tipografías de su Canva:**
  - Migra para títulos. Hasta tener licencia web, la reemplazan Gloock y Playfair itálica.
  - Fahkwang y Poppins.
- **Carga visual medida:** la textura suma rusticidad sin tapar la lectura.
- **Texto dosificado:** el scroll da un pantallazo rápido; lo largo está disponible, pero plegado.
- **Anti-look-IA:** prohibidos el reborde lateral de acento en tarjetas, el emoji como ícono, el combo crema + serif + terracota y los gradientes violetas.
- **Voz:**
  - Los textos de la artista se corrigen solo en ortografía; su voz no se toca.
  - Copy nuevo: breve, cálido, rioplatense y con vos.
- **Mapa:** continente y Malvinas, sin Antártida. El Sol de Mayo es fiel al histórico.
- **Ideas en prueba:** si hay que elegir, se ofrecen 2 o 3 variantes intercambiables en la página, como las texturas y los pinceles. Una vez decidido, se quitan la variante descartada y su selector.

## Flujo de trabajo

- **Ramas:**
  - `main`: versión estable. Todavía no se sirve.
  - `staging`: pruebas, en https://quetzal-staging.vercel.app.
  - `tanda/AAAA-MM-DD`: rama de trabajo.
- **Tanda:** con el primer pedido de cambio, si estoy en `staging`, abro `tanda/<fecha>` y trabajo ahí.
  - Los pedidos chicos y los cambios a mano de Facu se acumulan en la misma tanda.
  - Commits chicos, en castellano, con conventional commits (`feat:`, `fix:`, `style:`, `docs:`, `chore:`).
  - Facu revisa la tanda en su preview de Vercel, que pide su login.
- **Entregar:** `/entregar` corre solo cuando Facu dice que la tanda está lista, nunca por iniciativa propia. Arma issue y versión, y mergea el PR a `staging`.
- **Publicar:** el PR de `staging` a `main` se abre **solo** con `/publicar`, que invoca Facu.
  - Nunca commitear, mergear ni pushear a `main`.
  - `.claude/hooks/guarda-ramas.sh` lo hace cumplir y también bloquea los commits directos en `staging`.
- **Plan:** los cambios chicos van directo. Features, cambios de diseño o de estructura llevan plan breve y OK de Facu.
- Lo ambiguo se pregunta; lo que es de gusto se resuelve con variantes.

## Versiones

- Cada tanda entregada es una versión:
  - SemVer `0.N.0` en `VERSION`, con tag `vX.Y.Z` en `staging`.
  - Una tanda que solo trae arreglos sube el patch.
  - `1.0.0` es el lanzamiento público y se hace solo si Facu lo pide.
- `CHANGELOG.md` es privado, para Facu: técnico y breve. Queda fuera de `public/`.
- `public/novedades.json` es para la artista: en su lenguaje, con "cómo probarlo", y solo cambios que ella puede ver. Se muestra únicamente en staging; el panel todavía no está construido.

## Código

- **Una sola fuente de verdad:** nada duplicado; un helper repetido se extrae la segunda vez.
- **Sin constantes mágicas:**
  - Colores, medidas y fuentes van como custom properties en `:root`.
  - Los valores de dominio repetidos en JS van en una constante con nombre.
- **Nombres:** clases, ids, variables y funciones en castellano. Las clases van en kebab-case, con BEM liviano.
- **Comentarios:** dicen el porqué, no el qué, con las menos palabras posibles. Sin referencias a planes, memorias ni a este archivo.
- **Estado:** va en atributos (`data-*`, ARIA) que lee el CSS. JS solo escribe estilos para datos o geometría (color de un pigmento, posiciones, recortes).
- **Funciones cortas:** más de ~20 líneas, se parten. Lógica separada de presentación.
- **Sin librerías:**
  - Accesible: foco visible, `prefers-reduced-motion`, `alt` en las fotos y contraste AA.
  - Mobile-first: todo usable con el dedo a 390 px.
- **Ids fijos:** no renumerar `data-ed`, `data-ed-img` ni `data-tierra`; las ediciones guardadas dependen de ellos.

## Verificación: "listo" es "visto"

- `node herramientas/capturas.mjs [url]` saca capturas de escritorio (1280) y celular (390) en `capturas/`. Hay que mirarlas: ningún test ve un borde roto.
- La consola tiene que quedar sin errores y el celular sin scroll horizontal. El script avisa de las dos cosas.
- Un refactor que no debe cambiar lo que se ve se prueba con `node herramientas/huellas.mjs [ref]`: compara al píxel las acuarelas de la versión de `ref` (por defecto `staging`; html, css y js) con la de `public/`. Contra una ref con otros cambios de contenido, también los marca: para un refactor, usar el commit anterior.
- Para verificar se usa Chrome headless por CDP, no el panel Browser.

## Artifact privado (modo edición)

https://claude.ai/code/artifact/c319f9a4-1052-4ee3-849e-732d568775aa

- **Republicar:**
  1. Copiar `public/index.html` al scratchpad sin doctype, html, head, body, meta ni ícono.
  2. Poner `<title>Nuestro territorio es arte</title>` y `document.documentElement.lang = "es"`.
  3. Publicar con esa `url`, `root: public` y `files` `styles.css` + los `js/*.js` con su ruta (`js/base.js`, …). La primera vez después de partir el script, sumar `"script.js": null` para quitarlo.
  4. Declarar las capabilities `db` (read `interact`, write `admin`), `assets` y `downloads`.
- **Ediciones:** se guardan en el doc de db `ediciones/sitio`, con esta forma:

  ```
  { textos, fotos: {f##: {archivo}}, tamanos, tierras: {c##: {...}} }
  ```

  Para pasarlas al código: `read_db` + `read_asset`.

## Punteros

- `lessons.md`: trampas ya pagadas. Anotar ahí después de cada corrección de Facu.
- `README.md`: estructura, datos de cada tierra y pendientes.
