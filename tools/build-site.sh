#!/usr/bin/env bash
# Složí web pro GitHub Pages: tools/build-site.sh <složka> [tag produkční verze]
# <složka>/ je hra z daného tagu, <složka>/test/ je hra z aktuálního commitu.
set -euo pipefail
cd "$(dirname "$0")/.."
out=$1 tag=${2:-}

# Vytáhne z daného commitu soubory hry a k odkazům na skripty přidá verzi, aby prohlížeč nemíchal staré a nové.
game() {
  local ref=$1 dir=$2 rev
  rev=$(git rev-parse --short "$ref^{commit}")
  mkdir -p "$dir"
  git archive "$ref" | tar -x -C "$dir" --exclude=tools --exclude=firebase --exclude=.github --exclude=.gitignore --exclude=README.md --exclude='package*.json'
  sed -i.bak -E "s/(<script src=\"[^\"?]+\.js)\"/\1?v=$rev\"/" "$dir/index.html"
  rm "$dir/index.html.bak"
}

rm -rf "$out"
if [ -n "$tag" ]; then
  game "refs/tags/$tag" "$out"
else
  mkdir -p "$out"
  cat > "$out/index.html" <<'HTML'
<!DOCTYPE html>
<html lang="cs">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hra MHD</title>
<body style="font:18px/1.5 sans-serif;text-align:center;padding:20vh 20px">
<h1>Hra MHD</h1>
<p>První verze se připravuje.</p>
</body>
</html>
HTML
fi

# Testovací verze má v názvu a v rohu obrazovky označení a vyhledávače ji přeskočí.
game HEAD "$out/test"
sed -i.bak -e 's|<title>|<meta name="robots" content="noindex"><title>TEST |' \
  -e 's|</body>|<div style="position:fixed;right:8px;bottom:8px;padding:3px 8px 1px;border-radius:6px;background:#c22;color:#fff;font-size:12px;pointer-events:none">TEST '"$(git rev-parse --short HEAD)"'</div></body>|' "$out/test/index.html"
rm "$out/test/index.html.bak"
