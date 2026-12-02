#!/bin/bash
# Narration mastering: phone takes in, clean broadcast-style voice out.
#   tools/narration-master.sh <dir of takes (01.webm ... 12.webm)> <out dir>
# Per take: trim the silence before and after (a short breath of room kept), take out rumble, a light hiss and hum clean-up,
# a voice EQ (less boom and mud, more presence and air), soft de-essing, gentle compression, then two-pass loudness to
# -16 LUFS with peaks under -1.5 dBTP so every line sits at the same level. Out: mono 48 kHz MP3 (160k) plus a WAV master.
set -e
IN="$1"; OUT="$2"; mkdir -p "$OUT"
CLEAN="highpass=f=75:poles=2,afftdn=nr=10:nf=-42:tn=1,\
equalizer=f=120:t=q:w=1.0:g=-1.5,equalizer=f=280:t=q:w=1.2:g=-3,equalizer=f=550:t=q:w=1.5:g=-1,\
equalizer=f=3200:t=q:w=1.3:g=2.5,highshelf=f=9000:g=2,deesser=i=0.35:m=0.5:f=0.5,\
acompressor=threshold=-21dB:ratio=3:attack=6:release=140:makeup=3dB:knee=4"
TRIM="silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.25,areverse,silenceremove=start_periods=1:start_threshold=-42dB:start_silence=0.35,areverse"
for f in "$IN"/*.webm "$IN"/*.m4a "$IN"/*.wav; do [ -f "$f" ] || continue
  n=$(basename "$f"); n="${n%.*}"
  pre="$OUT/$n.pre.wav"
  ffmpeg -v error -y -i "$f" -ac 1 -ar 48000 -af "$TRIM,$CLEAN" "$pre"
  # loudness, pass 1: measure
  m=$(ffmpeg -hide_banner -i "$pre" -af loudnorm=I=-16:TP=-1.5:LRA=7:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
  g() { echo "$m" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
  LN="loudnorm=I=-16:TP=-1.5:LRA=7:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true"
  # pass 2: apply, then a short fade at each end so nothing clicks
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$pre")
  ffmpeg -v error -y -i "$pre" -af "$LN,afade=t=in:d=0.04,afade=t=out:st=$(python3 -c "print(max(0,$d-0.12))"):d=0.12,alimiter=limit=0.84:level=false" -ar 48000 "$OUT/$n.wav"
  ffmpeg -v error -y -i "$OUT/$n.wav" -c:a libmp3lame -b:a 160k "$OUT/$n.mp3"
  rm -f "$pre"; echo "$n: $(printf %.1f "$d") s"
done
