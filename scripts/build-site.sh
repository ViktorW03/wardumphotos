#!/bin/bash
# Assemble site/ - what gets published at wardumphotos.is:
#   /          the landing page   (landing/)
#   /photos/   the photo gallery  (dist/)
# Run with `npm run site`, which rebuilds dist/ first.
set -euo pipefail
cd "$(dirname "$0")/.."

SITE="site"
rm -rf "$SITE"
mkdir -p "$SITE"

cp -R landing/. "$SITE/"
cp -R dist "$SITE/photos"
rm -f "$SITE/photos/_headers"
find "$SITE" -name .DS_Store -delete

# The gallery's own address and preview picture move with it.
sed -e 's#https://wardumphotos.is/images/#https://wardumphotos.is/photos/images/#' \
    -e 's#content="https://wardumphotos.is/"#content="https://wardumphotos.is/photos/"#' \
    dist/index.html > "$SITE/photos/index.html"

cat > "$SITE/_headers" <<'HEADERS'
/
  Cache-Control: public, max-age=0, must-revalidate
  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/assets/*
  Cache-Control: public, max-age=86400
/photos/
  Cache-Control: public, max-age=0, must-revalidate
/photos/images/*
  Cache-Control: public, max-age=31536000, immutable
/photos/js/*
  Cache-Control: public, max-age=3600
HEADERS

echo "site/ is ready: $(du -sh "$SITE" | cut -f1)"
