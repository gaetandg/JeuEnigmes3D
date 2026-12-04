#!/usr/bin/env bash
# Prépare les morceaux de Lueur : silences coupés, volume égalisé (doux), fondus, MP3 128 kb/s.
# Usage : scripts/musique.sh dossier/des/fichiers   (titre.wav, jardin.mp3, …)
set -euo pipefail
src="${1:?dossier des fichiers}"
out="$(dirname "$0")/../public/music"
mkdir -p "$out"
places="titre jardin atelier cloitre phare ciel racines bulle observatoire echos givre atlas fin"
lines=()
for place in $places; do
  f=$(find "$src" -maxdepth 1 -type f -iname "$place.*" | head -n 1)
  [ -n "$f" ] || continue
  tmp=$(mktemp --suffix=.wav)
  # silences coupés au début et à la fin
  ffmpeg -hide_banner -loglevel error -y -i "$f" \
    -af "silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.3,areverse,silenceremove=start_periods=1:start_threshold=-55dB:start_silence=0.8,areverse" \
    -ar 44100 -ac 2 "$tmp"
  dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$tmp")
  fade=$(awk -v d="$dur" 'BEGIN { s = d - 4; if (s < 0) s = 0; print s }')
  # volume égalisé (−20 LUFS), fondu d'entrée court, de sortie long
  ffmpeg -hide_banner -loglevel error -y -i "$tmp" \
    -af "loudnorm=I=-20:TP=-2:LRA=11,afade=t=in:d=1.5,afade=t=out:st=$fade:d=4" \
    -ar 44100 -ac 2 -codec:a libmp3lame -b:a 128k "$out/$place.mp3"
  rm -f "$tmp"
  size=$(du -h "$out/$place.mp3" | cut -f1)
  printf '%-13s %5.0f s  %s\n' "$place" "$dur" "$size"
  lines+=("  $place: '$place.mp3',")
done
echo
echo "À mettre dans MUSIC_FILES (src/game/music.ts) :"
printf '%s\n' "${lines[@]}"
