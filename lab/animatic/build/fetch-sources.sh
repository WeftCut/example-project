#!/bin/bash
# Fetches every source the animatic uses into ./src and ./music (not committed).
# Wikimedia rate-limits: one request at a time, a descriptive User-Agent, pauses between files.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p src music
here=build
UA="WeftCutAnimatic/0.1 (https://github.com/WeftCut/example-project)"
pause() { sleep 8; }

cd src
python3 -I ../$here/commons_fetch.py commons-aurora-spruce "File:Aurora_Borealis_over_Spruce_Woods,_Manitoba.webm"; pause
python3 -I ../$here/commons_fetch.py commons-braided-river "File:Braided River in Tibet Redraws Its Channels (SVS15034).webm"; pause
python3 -I ../$here/commons_fetch.py commons-lava-drone "File:Wulkan_Volcano_Iceland_Islandia_Geldingadalir_Geldingadalur_Fagradalsfjall_Eruption_2021_Drone.webm"; pause
python3 -I ../$here/commons_fetch.py commons-vøringsfossen "File:Diving_Vøringsfossen_waterfall_by_drone.webm"; pause
python3 -I ../$here/commons_fetch.py commons-cicada "File:Cicada_Brood_X_timelapse_4_2021.hd3840.webm"; pause
python3 -I ../$here/commons_fetch.py commons-alma-milkyway "File:Following the Milky Way over ALMA.webm"; pause
# The Kente documentary is 1 GB / 36 min: take only the two loom passages by HTTP range seek.
META_ONLY=1 python3 -I ../$here/commons_fetch.py commons-kente "File:The Art of Ewe Kente.webm"; pause
K="https://upload.wikimedia.org/wikipedia/commons/b/bc/The_Art_of_Ewe_Kente.webm"
ffmpeg -v error -y -user_agent "$UA" -ss 1426 -t 10 -i "$K" -an -c copy kente-warp-1426.webm; pause
ffmpeg -v error -y -user_agent "$UA" -ss 2040 -t 16 -i "$K" -an -c copy kente-loom-2040.webm; pause
# ESO (CC BY 4.0) and NASA SVS (public domain) host their own files.
curl -sSfL -A "$UA" -o eso-eso2214a.m4v https://cdn.eso.org/videos/hd_and_apple/eso2214a.m4v
curl -sSfL -A "$UA" -o eso-paranal-gasparri-tl-15.m4v https://cdn.eso.org/videos/hd_and_apple/paranal-gasparri-tl-15.m4v
curl -sSfL -A "$UA" -o nasa-iss-aurora-2025.webm \
  "https://assets.science.nasa.gov/content/dam/science/cds/svs/a030000/a031300/a031375/ISS_20251112_071350-20251112_073549_1080p30.webm"
cd ../music
curl -sSfL -A "$UA" -o bwv846.ogg "https://upload.wikimedia.org/wikipedia/commons/b/b6/Kimiko_Ishizaka_-_Bach_-_Well-Tempered_Clavier%2C_Book_1_-_01_Prelude_No._1_in_C_major%2C_BWV_846.ogg"; pause
curl -sSfL -A "$UA" -o bwv847.ogg "https://upload.wikimedia.org/wikipedia/commons/4/4d/Kimiko_Ishizaka_-_Bach_-_Well-Tempered_Clavier%2C_Book_1_-_03_Prelude_No._2_in_C_minor%2C_BWV_847.ogg"
echo "sources ready; also put a thin serif .ttf at fonts/cg-300.ttf (Cormorant Garamond Light, SIL OFL)"
