#!/usr/bin/env bash
# Builds the offline Manhattan map file from the Protomaps daily planet build (runs in GitHub Actions).
set -euo pipefail
mkdir -p map tools
gh release download -R protomaps/go-pmtiles -p '*Linux_x86_64.tar.gz' -D tools
tar -xzf tools/*.tar.gz -C tools
BBOX="-74.03,40.68,-73.90,40.83"   # Manhattan, from the Battery to Washington Heights
for i in $(seq 0 7); do
  D=$(date -u -d "-$i day" +%Y%m%d)
  URL="https://build.protomaps.com/${D}.pmtiles"
  if curl -sfI "$URL" >/dev/null; then
    ./tools/pmtiles extract "$URL" map/manhattan.pmtiles --bbox="$BBOX" --maxzoom=15
    ls -la map/manhattan.pmtiles
    exit 0
  fi
done
echo "No Protomaps build found in the last 8 days" >&2; exit 1
