#!/usr/bin/env bash
# Build the isolated static Lab only; never merge with FJ commerce assets.
set -euo pipefail
cd "$(dirname "$0")"
if [[ $# != 1 || -e "$1" ]]; then echo "Specify a new absolute assets directory" >&2; exit 1; fi
out="$(realpath -m "$1")"
mkdir -p "$out/vendor"
check="$(sha256sum vendor/ethers-6.18.0.mjs | cut -d ' ' -f1)"
test "$check" = b016b0c3898c78fd8156466eb1ff1f42c9df951c2f0d64c9bdf799fe745b0a6c
cp -- index.html lab.css lab.mjs core.mjs favicon.svg _headers "$out/"
cp -- vendor/ethers-6.18.0.mjs vendor/ETHERS-LICENSE.txt "$out/vendor/"
if [[ -f vendor/THIRD-PARTY-NOTICES.txt ]]; then cp vendor/THIRD-PARTY-NOTICES.txt "$out/vendor/"; fi
find "$out" -type f | LC_ALL=C sort
