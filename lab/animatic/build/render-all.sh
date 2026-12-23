#!/bin/bash
# Renders every deliverable in sequence (one ffmpeg at a time; 2-core box).
set -e
cd "$(dirname "$0")/.."
python3 -I build/animatic.py c-major 9x16
python3 -I build/animatic.py c-minor 16x9
python3 -I build/animatic.py c-major 16x9 --res master
