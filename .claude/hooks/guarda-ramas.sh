#!/bin/bash
# guarda-ramas: hace cumplir el flujo de ramas de CLAUDE.md.
#   - main: solo por el PR de /publicar, que mergea Facu a mano.
#   - staging: solo por el PR de /entregar. Excepciones: el commit 'chore(publicar)'
#     y cerrar un merge ya empezado.
# Si no puede leer el comando, deja pasar: la regla también vive en CLAUDE.md.

cmd=$(node -e '
let d = "";
process.stdin.on("data", c => d += c).on("end", () => {
  try { process.stdout.write(String(JSON.parse(d).tool_input?.command ?? "")); } catch {}
});' 2>/dev/null)

[ -z "$cmd" ] && exit 0
case "$cmd" in *git*|*gh*) ;; *) exit 0 ;; esac

# El verbo tiene que ser el subcomando de git: un texto que nombra "git" y
# "commit" (el cuerpo de un issue, por ejemplo) no es un comando. Si el texto
# dice literalmente "git commit", bloquea igual: usar --body-file.
OPCIONES='([[:space:]]+(-[cC][[:space:]]+[^[:space:]]+|--no-pager|--paginate|-p|--git-dir=[^[:space:]]+|--work-tree=[^[:space:]]+))*[[:space:]]+'
subcomando_es() { printf '%s' "$cmd" | grep -qE "\bgit\b${OPCIONES}($1)\b"; }
bloquear() { echo "BLOQUEADO por guarda-ramas: $1" >&2; exit 2; }

rama=$(git symbolic-ref --short HEAD 2>/dev/null)

if [ "$rama" = main ] && subcomando_es 'commit|merge|rebase|cherry-pick|am|revert'; then
  bloquear "estás en 'main'. A main solo se llega con /publicar (PR que mergea Facu)."
fi

if [ "$rama" = staging ]; then
  git_dir=$(git rev-parse --git-dir 2>/dev/null)
  merge_en_curso=false
  [ -n "$git_dir" ] && [ -f "$git_dir/MERGE_HEAD" ] && merge_en_curso=true
  if subcomando_es 'commit' && [ "$merge_en_curso" = false ] && ! printf '%s' "$cmd" | grep -qF 'chore(publicar)'; then
    bloquear "'staging' no recibe commits directos. Trabajá en una tanda (git checkout -b tanda/AAAA-MM-DD) y entregala con /entregar."
  fi
  if subcomando_es 'merge|rebase|cherry-pick' && [ "$merge_en_curso" = false ]; then
    bloquear "a 'staging' se entra por PR (/entregar), no con merges locales."
  fi
fi

if printf '%s' "$cmd" | grep -qE "\bgit\b${OPCIONES}push\b[^|;&]*\bmain\b"; then
  bloquear "push a 'main' no permitido."
fi

if printf '%s' "$cmd" | grep -qE "\bgit\b${OPCIONES}(branch[[:space:]]+(-D|-d|--delete)|push\b[^|;&]*--delete)\b[^|;&]*\b(main|staging)\b"; then
  bloquear "no se borran 'main' ni 'staging'."
fi

# El PR a main lo mergea Facu: se consulta la base del PR que se quiere mergear.
if printf '%s' "$cmd" | grep -qE '\bgh[[:space:]]+pr[[:space:]]+merge\b'; then
  n=$(printf '%s' "$cmd" | grep -oE '\bgh[[:space:]]+pr[[:space:]]+merge[[:space:]]+[0-9]+' | grep -oE '[0-9]+$')
  base=$(gh pr view $n --json baseRefName -q .baseRefName 2>/dev/null)
  [ "$base" = main ] && bloquear "el PR a 'main' lo mergea Facu a mano."
fi

exit 0
