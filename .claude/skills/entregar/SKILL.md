---
name: entregar
description: Cierra la tanda de trabajo y la entrega a staging. Hace code review, capturas, versión, changelog, novedades para la artista, issue y PR mergeado. Usar SOLO cuando Facu dice explícitamente que la tanda está lista ("entregá", "cerrá la tanda", "listo, a staging").
argument-hint: "[versión]"
---

# /entregar — de la tanda a staging

El "listo" de Facu es la aprobación, así que este skill **mergea**. Ante cualquier falla, parar y decir qué pasó.

## 1. Terreno

```bash
git fetch origin
git branch --show-current          # tiene que ser tanda/*
git status --porcelain
git log origin/staging..HEAD --oneline
```

- Si no es una rama `tanda/*` o no tiene commits propios: parar.
- Si hay cambios sin commitear (cambios a mano de Facu): mostrarlos y preguntar si entran. Agregar por ruta.
- Si `origin/staging` avanzó: `git rebase origin/staging`. Si hay conflictos, parar y mostrarlos.

## 2. Revisión

- **Code review** del diff `origin/staging...HEAD`, con el skill `code-review` o con un subagente. Buscar:
  - bugs
  - código duplicado
  - constantes mágicas
  - funciones o archivos largos
  - comentarios que sobran o que narran el qué

  Lo confirmado se corrige en commits nuevos.
- **Capturas:** levantar el sitio (`python3 -m http.server 8020 --directory public`) y correr `node herramientas/capturas.mjs`.
  - Mirar lo que cambió, en escritorio y en celular.
  - Mandarle a Facu las capturas relevantes.
  - Si el script avisa errores o scroll horizontal, se corrige antes de seguir.

## 3. Versión

Se parte de `VERSION`:

- **Minor** si hay algo nuevo o visible (`feat:`, diseño).
- **Patch** si solo hay arreglos.
- El argumento, si viene, gana.

Decir por qué, citando el commit que lo define.

## 4. Textos

- **`CHANGELOG.md`:** agregar arriba `## [X.Y.Z] — AAAA-MM-DD`, con las secciones Agregado, Cambiado, Corregido y Quitado.
  - Qué cambió, no qué commits hubo.
  - Breve.
- **`public/novedades.json`:** agregar `{ version, fecha, novedades: [{ titulo, comoProbar }] }` al principio de `versiones`.
  - Solo lo que la artista puede ver, en su lenguaje y sin nada técnico.
  - `comoProbar` dice dónde ir y qué hacer.
  - Si la tanda cambia o quita algo de una versión todavía no publicada (posterior a `ultimaPublicada`), se reescribe ese ítem en vez de sumar uno nuevo.
  - Si no hay nada visible, no se agrega versión.
- Escribir `VERSION`.
- Commit: `chore(version): vX.Y.Z`.

## 5. Issue, PR y merge

```bash
gh issue create --title "Tanda vX.Y.Z: <resumen>" --body "<qué se pidió, qué se hizo, decisiones tomadas>"
git push -u origin HEAD
gh pr create --base staging --title "vX.Y.Z: <resumen>" --body "<entrada del changelog>

Closes #N"
gh pr merge <PR> --squash --delete-branch
gh issue close N --comment "Entregado en vX.Y.Z (#<PR>)."
```

- `Closes` solo cierra el issue cuando el PR llega a `main`, la rama por defecto. En `staging` se cierra a mano, y el `Closes` queda como referencia.
- `gh pr merge` va con el número del PR: sin él, el hook no puede ver a qué rama apunta y lo bloquea.
- Se hace squash para que cada versión quede como un solo commit en `staging`.

## 6. Cierre

```bash
git checkout staging && git pull --ff-only
git tag vX.Y.Z && git push origin vX.Y.Z
```

- Esperar a que el deploy de Vercel quede `READY` (`vercel api "/v6/deployments?projectId=…&limit=1"`, con `< /dev/null` y límite de tiempo). Después verificar que https://quetzal-staging.vercel.app responda 200.
- Reportar:
  - versión
  - link del PR
  - link de staging
  - las novedades, listas para mandarle a la artista
