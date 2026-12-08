#!/usr/bin/env bash
# Copies only the public app files into _site for GitHub Pages and stamps the build into sw.js.
set -euo pipefail
node scripts/precache.mjs
rm -rf _site && mkdir -p _site
for p in index.html manifest.json sw.js precache.json src vendor data icons map spike; do
  [ -e "$p" ] && cp -r "$p" _site/
done
BUILD="${GITHUB_SHA:-$(git rev-parse --short HEAD 2>/dev/null || date +%s)}"
sed -i "s/__BUILD__/${BUILD:0:12}/" _site/sw.js
rm -f _site/vendor/SHA256SUMS
touch _site/.nojekyll
echo "site files:"; find _site -type f | wc -l
