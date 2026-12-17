#!/usr/bin/env bash
set -euo pipefail
rm -rf dist
mkdir -p dist/public dist/legal
cp index.html style.css script.js legal.html firebase-config.js manus-routes.json dist/
cp public/frage-des-lebens-icon.png public/manus-routes.json dist/public/
cp legal/LAUNCH-CHECKLIST.md dist/legal/
