# FJ Toolbox

A static browser-only workbench. There are no uploads, remote conversion APIs, registrations, analytics, billing or shared data. All generated files are downloaded on demand. Object URLs are revoked on clear or tool switch. The toolbox works on the same origin as FJ; PDF rendering uses bundled Mozilla PDF.js 5.6.205 (Apache-2.0) with local worker, character maps and font resources. PDF scripting/XFA, JavaScript evaluation and WASM decoding are not enabled. The worker's filename is pdf-render.min.mjs to satisfy the project's public artifact guard. Preserve the vendor license and associated notices.

## Features and bounds

- Browser-decoded raster formats PNG, JPEG, WebP, GIF (single frame), BMP, AVIF and ICO. Convert to PNG, JPEG or WebP; transparent pixels become white in JPEG. Unsupported browser codecs fail visibly. File metadata is not copied.
- Square/circle icon crop at 128–1024 pixels. Center fit/fill; not AI super-resolution or automatic face recognition.
- Combine images into a PDF with one page per image, aspect-fit or A4, selectable JPEG compression. Max 2,800 pixel image edge for generated PDFs.
- Render normal PDFs into per-page, 144-DPI PNG downloads. Limit 20 pages and 32 MP per page. Encrypted files not supported; uncommon codecs may fail with WASM disabled.
- QR: existing FJ generator, v4-M, ≤55 UTF-8 bytes.
- Text: word/character/line count, whitespace normalization, upper/lower case and JSON formatting.
- Up to 15 image inputs, 25 MB per file, 60 MB total; image raster limit 32 MP or 12,000 px edge. Client device memory and browser support remain constraints.

## Verification

After a fresh checkout, run python3 toolbox/unpack_pdf.py to expand the bundled character maps, fonts, color profile and licenses for local serving. The Pages build uses the same checksum-verified extraction directly into its artifact. Run syntax: `node --check toolbox/toolbox.js`. Run browser smoke from repo root with Playwright and installed Chromium: `node toolbox/smoke.cjs`. Set FJ_PLAYWRIGHT_MODULE and FJ_CHROMIUM when using nondefault installations. Do not copy smoke.cjs to production. Tests generate a synthetic image, exercise WebP, icon, both PDF paths, QR, text and responsive width. The compatibility build of PDF.js passed the Chromium 143 round trip from image to PDF to PNG. The PDF writer also passed independent two-page Poppler validation.
