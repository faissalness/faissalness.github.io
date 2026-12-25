#!/usr/bin/env bash
# Exact reviewed Pages public allowlist + approved hosted storefront assets; no deployment.
set -euo pipefail
PYTHON_BIN="${PYTHON_BIN:-python3}"
if ! command -v "$PYTHON_BIN" >/dev/null 2>&1; then PYTHON_BIN=python; fi
repo="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$repo"
if [[ $# != 1 ]]; then echo "Usage: $0 /absolute/new/assets-directory" >&2; exit 2; fi
dest="$("$PYTHON_BIN" -c 'import pathlib,sys; print(pathlib.Path(sys.argv[1]).resolve())' "$1")"
if [[ -e "$dest" ]]; then echo "Output must not exist: $dest" >&2; exit 2; fi
mkdir -p "$dest"
for file in \
  index.html meet.html gods.html notes.html random.html qr.html pip.html coin-toss.html ground-zero.html \
  app.js private-page.js notes.js pip.js ground-zero.js coin-toss.js equb-08.js equb-08.css note-crypto.mjs random.js qr-client.js qr-tech.js qr-url.js qr-ux.css destinations.js \
  jim-yass-06.js jim-yass-06.css jim-yass-06-audio.js jim-yass-06-entry.js jim-yass-06-entry.css \
  firebase-config.js fj-editorial.mjs meet-gallery.mjs meet-gallery.css meet-image.mjs styles.css fj.css fj-shell.mjs fj-dialog.mjs fj-dialog.css fj-hub.css fj-home.css fj-home.mjs equb-planner.mjs favicon.svg qr.png random-qr.png; do
  test -f "$file"
  cp -- "$file" "$dest"/
done
mkdir -p "$dest"/ground-zero
cp -- ground-zero.html "$dest"/ground-zero/index.html
sed -i '/<head>/a\  <base href="/">' "$dest"/ground-zero/index.html
mkdir -p "$dest"/qr
cp -- qr.html "$dest"/qr/index.html
sed -i '/<head>/a\  <base href="/">' "$dest"/qr/index.html
for route in meet gods notes; do
  mkdir -p "$dest/$route"
  cp -- "$route.html" "$dest/$route/index.html"
  sed -i '/<head>/a\  <base href="/">' "$dest/$route/index.html"
done
mkdir -p "$dest"/pip
cp -- pip.html "$dest"/pip/index.html
sed -i '/<head>/a\  <base href="/">' "$dest"/pip/index.html
mkdir -p "$dest"/coin-toss-07
cp -- coin-toss.html "$dest"/coin-toss-07/index.html
sed -i '/<head>/a\  <base href="/">' "$dest"/coin-toss-07/index.html
mkdir -p "$dest"/jim-yass-06
cp -- jim-yass-06/index.html "$dest"/jim-yass-06/index.html
sed -i '/<head>/a\  <base href="/">' "$dest"/jim-yass-06/index.html
mkdir -p "$dest"/vip-09
cp -- vip-09/index.html "$dest"/vip-09/index.html
test -s "$dest"/vip-09/index.html
mkdir -p "$dest"/equb-08
cp -- equb-08/index.html "$dest"/equb-08/index.html
sed -i '/<head>/a\  <base href="/">' "$dest"/equb-08/index.html
mkdir -p "$dest"/services
cp -- services/index.html services/services.css services/services.mjs services/catalog.mjs services/extra.mjs services/creative.mjs services/directory.mjs services/directory-core.mjs services/directory.css services/web-index.json services/selfhosted-index.json services/selfhosted-LICENSE.txt "$dest"/services/
mkdir -p "$dest"/services/vendor
for file in eng.traineddata.gz fflate-LICENSE.txt fflate.mjs gifenc-LICENSE.txt gifenc.mjs heic2any-LICENSE.txt heic2any.min.js lame-LICENSE.txt lame.min.js ocr-engine-LICENSE.txt ocr-engine.min.js pdf-lib-LICENSE.txt pdf-lib.mjs tesseract-LICENSE.txt tesseract-core-LICENSE.txt tesseract-core-lstm.wasm.js tesseract.mjs LGPL-2.1.txt NOTICES.txt; do
  cp -- "services/vendor/$file" "$dest/services/vendor/$file"
done
mkdir -p "$dest"/museum
cp -- museum/index.html museum/museum.css museum/museum.js museum/posters.html museum/posters.css museum/posters.js museum/silent-keynote.svg "$dest"/museum/
mkdir -p "$dest"/museum/assets
for image in distracted-remix.jpg doge-example.jpg drake-remix.jpg grumpy-cat.jpg ice-bucket.jpg keep-calm.jpg moo-deng.jpg rick-astley.jpg lolcat.jpg orly-owl.jpg psy.jpg dancing-baby-concept.jpg hampsterdance-concept.jpg all-your-base-concept.jpg nyan-creator.jpg harlem-shake.jpg this-is-fine-concept.jpg dress-concept.jpg woman-cat-concept.jpg bernie-mittens-concept.jpg barbenheimer.jpg demure-concept.jpg night-city.svg; do
  cp -- "museum/assets/$image" "$dest/museum/assets/$image"
done
mkdir -p "$dest"/games "$dest"/walk-11 "$dest"/debate-12 "$dest"/thinkgame-13 "$dest"/school "$dest"/help-18
cp -- games/index.html games/arcade.css games/arcade.mjs "$dest"/games/
cp -- walk-11/index.html walk-11/walk.css walk-11/walk.mjs "$dest"/walk-11/
cp -- debate-12/index.html debate-12/debate.css debate-12/debate.mjs "$dest"/debate-12/
cp -- thinkgame-13/index.html thinkgame-13/game.mjs thinkgame-13/game-core.mjs "$dest"/thinkgame-13/
cp -- school/index.html school/school.mjs school/catalog.mjs "$dest"/school/
cp -- help-18/index.html help-18/learning.css help-18/help.css help-18/help.mjs help-18/ai.mjs help-18/core.mjs "$dest"/help-18/
mkdir -p "$dest"/entertainment
cp -- entertainment/core.mjs entertainment/entertainment.css "$dest"/entertainment/
for route in bored dj-10 piano-16 playlist tv-17; do
  mkdir -p "$dest/$route"
  cp -- "$route/index.html" "$route/app.mjs" "$dest/$route/"
done
mkdir -p "$dest"/guide
cp -- guide/index.html guide/guide.css guide/guide.mjs "$dest"/guide/
mkdir -p "$dest"/wallet
cp -- wallet/index.html wallet/wallet.css wallet/wallet.mjs wallet/wallet-core.mjs wallet/portfolio.mjs wallet/portfolio-ui.mjs "$dest"/wallet/
mkdir -p "$dest"/toolbox/vendor "$dest"/studio
cp -- toolbox/index.html toolbox/toolbox.css toolbox/toolbox.js "$dest"/toolbox/
cp -- toolbox/vendor/PDFJS-LICENSE.txt toolbox/vendor/pdf.min.mjs toolbox/vendor/pdf-render.min.mjs "$dest"/toolbox/vendor/
"$PYTHON_BIN" toolbox/unpack_pdf.py "$dest"/toolbox/vendor
cp -- studio/index.html studio/studio.css studio/studio.js "$dest"/studio/
if find "$dest" -type f \( -iname '*.map' -o -iname '*worker*' -o -iname '*serviceaccount*' \) | grep -q .; then
  echo "Unexpected backend or source-map file in public artifact" >&2
  exit 1
fi
# Preserve old static archive as a separate same-host page. Never overwrite root Home.
if [[ -f museum/archive.html ]]; then cp museum/archive.html "$dest/museum/archive.html"; else cp museum/index.html "$dest/museum/archive.html"; fi
overlay=commercial/deployed-gallery/asset-overrides
# Login had occupied /; preserve it on a distinct, same-origin path.
mkdir -p "$dest/sign-in"
cp "$overlay/index.html" "$dest/sign-in/index.html"
for file in \
  bot/bot-ui.mjs \
  bot/bot.css \
  bot/client.mjs \
  bot/index.html \
  coin/index.html \
  coin/coin.css \
  coin/coin.mjs \
  coin/ledger.mjs \
  coin/miner.mjs \
  bot/public-catalog.mjs \
  content-admin/content.css \
  content-admin/content.mjs \
  content-admin/index.html \
  custom-sites/custom-ui.mjs \
  custom-sites/custom.css \
  custom-sites/index.html \
  editorial-launch.mjs \
  inline-dialog.css \
  inline-dialog.mjs \
  login.css \
  login.mjs \
  messages/index.html \
  messages/messages.css \
  messages/messages.mjs \
  site-message/index.html \
  museum/assets/night-city.svg \
  museum/index.html \
  museum/rent.css \
  museum/rent.mjs \
  museum/collectibles/index.html \
  museum/collectibles/drafts.css \
  museum/collectibles/drafts.mjs \
  museum/nft-studio/index.html \
  museum/nft-studio/nft.css \
  museum/nft-studio/nft.mjs \
  museum/nft-studio/nft-core.mjs \
  order/index.html \
  order/order.mjs \
  owner-image.mjs \
  robots.txt \
  shop/index.html \
  shop/shop.css \
  shop/shop.mjs \
  sitemap.xml \
  sign-in-next.mjs \
  starter-pack/index.html \
  starter-pack/starter-preview/cafe-desktop.webp \
  starter-pack/starter-preview/cafe-mobile.webp \
  starter-pack/starter-preview/service-desktop.webp \
  starter-pack/starter-preview/service-mobile.webp \
  starter-pack/starter-preview/stad-desktop.webp \
  starter-pack/starter-preview/stad-mobile.webp \
  starter-pack/starter.mjs \
  studio/drop-pow-worker.js \
  studio/hosted-view.mjs \
  studio/site-utilities.mjs \
  studio/studio-media.mjs \
  studio/index.html \
  studio/studio.css \
  studio/studio.js; do
  test -f "$overlay/$file"
  mkdir -p "$dest/$(dirname "$file")"
  cp -- "$overlay/$file" "$dest/$file"
done
cp commercial/deployed-gallery/unified-headers "$dest/_headers"
# Keep shared app, shell/editorial modules and assets from newest public source.
# Hosted Museum /studio retain authored overlays; private ZIP and backend never enter assets.
"$PYTHON_BIN" - "$dest" <<'PYASSET'
from pathlib import Path
import sys
p=Path(sys.argv[1]);fs=[f for f in p.rglob('*') if f.is_file()]
assert len(fs)<=20000, 'Workers Free asset count exceeds limit'
assert all(f.stat().st_size<=25*1024*1024 for f in fs), 'Workers asset exceeds 25 MiB'
for f in fs:
 r=f.relative_to(p)
 assert not any(x.startswith('.') or x in {'commercial','backend','migrations','tests','node_modules'} for x in r.parts),r
 assert f.suffix not in {'.zip','.toml','.sql','.map','.jsonl','.bak'},r
 assert f.name not in {'starter-private.mjs','worker.mjs','worker.js','wrangler.toml'},r
print(f'Unified public assets: {len(fs)} files, {sum(f.stat().st_size for f in fs)} bytes, max file {max(f.stat().st_size for f in fs)} bytes')
PYASSET
