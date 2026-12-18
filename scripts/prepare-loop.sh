#!/usr/bin/env bash
# Gera um loop curto e mudo a partir de um vídeo, mais o quadro de abertura.
#
# Uso: scripts/prepare-loop.sh <entrada> <saida-sem-extensao> [inicio] [duracao]
#   inicio  segundo em que o trecho começa (padrão 0)
#   duracao segundos de duração (padrão 4)
#
# Gera <saida>.webm (VP9), <saida>.mp4 (H.264) e <saida>-poster.jpg.
# Os vídeos vão para public/loops/; o poster NÃO: ele vai para src/assets/img/tecnicas/ com um
# registro `kind: loop` em src/content/images/ (o script imprime lembrete no final).
# Sem áudio (-an) e sem metadados (-map_metadata -1).
set -euo pipefail

if [ "$#" -lt 2 ] || [ "$#" -gt 4 ]; then
  echo "Uso: $0 <entrada> <saida-sem-extensao> [inicio] [duracao]" >&2
  exit 1
fi

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "Erro: o ffmpeg não está instalado. No Mac: brew install ffmpeg" >&2
  exit 1
fi

IN="$1"
OUT="$2"
START="${3:-0}"
DUR="${4:-4}"
HERE="$(cd "$(dirname "$0")" && pwd)"

[ -f "$IN" ] || { echo "Erro: arquivo não encontrado: $IN" >&2; exit 1; }

# largura 960, altura par (exigência do H.264)
SCALE="scale=960:-2"
COMMON=(-hide_banner -loglevel error -y -ss "$START" -t "$DUR" -i "$IN" -an -map_metadata -1 -vf "$SCALE")

ffmpeg "${COMMON[@]}" -c:v libvpx-vp9 -crf 38 -b:v 0 "$OUT.webm"
ffmpeg "${COMMON[@]}" -c:v libx264 -crf 28 -pix_fmt yuv420p -movflags +faststart "$OUT.mp4"

# primeiro quadro do trecho, passado pelo prepare-photo (sem metadados, JPEG 82)
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
ffmpeg -hide_banner -loglevel error -y -ss "$START" -i "$IN" -vf "$SCALE" -frames:v 1 "$TMP/frame.png"
node "$HERE/prepare-photo.mjs" "$TMP/frame.png" "$OUT-poster.jpg"

ls -l "$OUT.webm" "$OUT.mp4" "$OUT-poster.jpg" | awk '{print $5 " bytes  " $9}'
echo "Próximo passo: mova $OUT.webm e $OUT.mp4 para public/loops/ e $OUT-poster.jpg para src/assets/img/tecnicas/ (registro kind: loop em src/content/images/). O poster não fica em public/loops/." >&2
