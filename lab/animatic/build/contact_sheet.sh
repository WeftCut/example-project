#!/bin/bash
# sheet.sh in.mp4 out.jpg [cols=4] [rows=3]  -> evenly spaced frames tiled
in="$1"; out="$2"; c=${3:-4}; r=${4:-3}; n=$((c*r))
d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$in")
fps=$(python3 -c "print($n/$d)")
ffmpeg -v error -y -i "$in" -vf "fps=$fps,scale=400:-2,drawtext=text='%{pts\:hms}':x=5:y=5:fontcolor=yellow:fontsize=18,tile=${c}x${r}" -frames:v 1 -update 1 "$out"
