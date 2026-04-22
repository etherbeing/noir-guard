#!/usr/bin/env bash

set -euo pipefail

strip_path_entry() {
  local original_path="${1:-}"
  local filtered_path=""
  local entry

  IFS=':' read -r -a path_parts <<< "$original_path"
  for entry in "${path_parts[@]}"; do
    if [[ -z "$entry" ]]; then
      continue
    fi
    if [[ "$entry" == /snap/* ]]; then
      continue
    fi
    if [[ -z "$filtered_path" ]]; then
      filtered_path="$entry"
    else
      filtered_path="${filtered_path}:$entry"
    fi
  done

  printf '%s' "$filtered_path"
}

clean_xdg_data_dirs() {
  local original="${1:-}"
  local filtered=""
  local entry

  IFS=':' read -r -a entries <<< "$original"
  for entry in "${entries[@]}"; do
    if [[ -z "$entry" ]]; then
      continue
    fi
    if [[ "$entry" == /snap/* ]] || [[ "$entry" == *"/snap/code/"* ]]; then
      continue
    fi
    if [[ -z "$filtered" ]]; then
      filtered="$entry"
    else
      filtered="${filtered}:$entry"
    fi
  done

  printf '%s' "$filtered"
}

unset GTK_PATH
unset GIO_EXTRA_MODULES
unset LD_LIBRARY_PATH
unset LIBRARY_PATH

while IFS='=' read -r key _; do
  if [[ "$key" == SNAP* ]]; then
    unset "$key"
  fi
done < <(env)

export PATH="$(strip_path_entry "${PATH:-}")"
export APPIMAGE_EXTRACT_AND_RUN=1

if [[ -n "${XDG_DATA_DIRS:-}" ]]; then
  export XDG_DATA_DIRS="$(clean_xdg_data_dirs "$XDG_DATA_DIRS")"
fi

exec "$@"
