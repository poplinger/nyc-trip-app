#!/usr/bin/env bash
# Copies only the public app files into _site for GitHub Pages.
set -euo pipefail
rm -rf _site && mkdir -p _site
for p in index.html manifest.json sw.js src vendor data icons map spike; do
  [ -e "$p" ] && cp -r "$p" _site/
done
touch _site/.nojekyll
echo "site files:"; find _site -type f | wc -l
