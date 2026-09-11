---
name: publicar
description: Abre el PR de staging a main con las versiones que main todavía no tiene. Solo lo invoca Facu.
argument-hint: "[dry-run]"
disable-model-invocation: true
---

# /publicar — de staging a main

**No mergea.** Facu mergea a mano, con merge commit (no squash), para que `main` y `staging` no diverjan.

## 1. Terreno

```bash
git fetch origin --tags
git checkout staging && git status --porcelain   # vacío
git status -sb | head -1                         # sincronizado con origin
git log origin/main..origin/staging --oneline    # no vacío
```

Si falla algo, parar y decirlo. No arreglarlo por cuenta propia.

## 2. Qué se publica

```bash
git tag --merged origin/staging --no-merged origin/main 'v*' --sort=v:refname
```

- La versión a publicar es la última de esa lista.
- El cuerpo del PR lleva las entradas de `CHANGELOG.md` de todas esas versiones.

Con `dry-run`, mostrar esto y terminar.

## 3. Marcar lo publicado

- En `public/novedades.json` va `ultimaPublicada: "X.Y.Z"`. Así el panel de staging deja de mostrar esas novedades como "en pruebas".
- Commit en `staging`: `chore(publicar): vX.Y.Z`, que es la única excepción del hook. Después, push.

## 4. PR

```bash
gh pr create --base main --head staging --title "Publicar vX.Y.Z" --body "<entradas del changelog>"
```

Pasarle el link a Facu y **parar**.

`main` todavía no se sirve en ningún lado. Cuando tenga hosting, sumar acá la verificación del deploy.
