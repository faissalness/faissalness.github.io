# FJ Services (104 browser-local functions)

Copy index.html, services.css, services.mjs, catalog.mjs and extra.mjs to /services/. Link /services/ from the main site and allowlist these five public files. Test and README files are not runtime files. There is no backend, account, cloud processing, paid API, simulated AI, tracking or paid checkout. The UI offers seven category filters, keyword search, sample data, actual form fields, validation, copy, download and print. Tool URLs support direct hash links. Invoice and quote are editable draft text, not legally complete invoicing/accounting services. Financial calculators are mathematical estimates only; rate/tax inputs are provided by the user. CSV export neutralizes formula-like text for spreadsheets.

Research (official primary guidance, no source code copied):
- https://www.sba.gov/counseling/plan-your-business/break-even-point-calculator/ — break-even planning and contribution margin.
- https://www.sba.gov/counseling/manage-your-business/ — business planning and practical financial/marketing workflows.
- https://developer.mozilla.org/en-US/docs/Web/API/URL/searchParams — native URL query handling.
- https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html — WCAG contrast levels.
- https://www.w3.org/WAI/GL/wiki/Relative_luminance — sRGB luminance.
- https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.365-2024.pdf — physical conversion references.
- https://developers.google.com/search/docs/appearance/structured-data/local-business — local-business structured-data pattern. Output is draft and does not guarantee rich results.
- Existing FJ Toolbox is linked for image/PDF/QR tasks rather than duplicated here.

Test: from service directory, run `node --check services.mjs && node test.mjs && node ui-test.mjs`. 104 distinct functions have expected sample outputs; tests additionally reject invalid input, invalid dates, dangerous URL protocol, zero denominator and spreadsheet formula injection. These tests exercise real catalog code. No live browser visual test was run in the current cloud shell; previous Chromium executable was missing. Runtime assets total ~52 KB uncompressed, no network dependencies.
- https://www.isbn-international.org/content/what-isbn/10 — ISBN-13 modulo-10 check digit, alternate 1 and 3 weights.
- https://ref.gs1.org/standards/genspecs/15.0.0/#page=465 — GS1 GTIN check digit method.
- https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/clamp — CSS responsive value bounds; prefer relative units when controlling font sizes.

## Creative Services expansion (Dec 24, 2026)

The Services catalog now contains **164 entries**: 104 original practical
utilities, 54 new creative/editor workflows and six existing Toolbox actions
integrated into the same searchable workspace. The old /toolbox/ route remains
compatible. Each new workflow is exposed through /services/#ID; the metadata
exports in creative.mjs provide id, category, title and description for the
FJ guide and navigation. The registry does not send files, user input, or media
to external APIs.

The dark grid and embedded mature Toolbox workspace support keyboard focus,
mobile search, deep links, local outputs and explicit file-size limits. File
inputs are user-supplied; up to 20 files and 64 MB total per creative operation,
with separate per-tool page, pixel, duration and frame limits. File results are
downloadable blobs, and generated text results are displayed with textContent.
Object URLs are revoked when changing or clearing a tool. Browser support
varies for local video encoders and animated image decoding. Where a codec is
not available, the UI reports that rather than simulating a conversion.

### Reference coverage and honest differences

Reference inventory consulted:
https://ratrecordsnexus.com/pages/creative-studio (45 tools, Dec 24).
FJ implements original features and uses separately licensed local codecs,
not the reference site's code, graphics, API or branding.

- General: integrated QR, word counter, image-to-PDF/PDF-to-images; added PDF
  merge, page extraction, rotation, text export, text-to-PDF and actual English
  OCR with a searchable PDF plus TXT. No TTS generation in this release.
- Eight online source-download workflows: consolidated into one **authorized
  video import** supporting YouTube, Instagram, TikTok, Reddit, X, Facebook,
  Pinterest and Threads exports. It accepts a video or ZIP already provided by
  the visitor, extracts supported local files, and hands them to local trim/
  convert tools. It does not retrieve arbitrary online links, protected
  recordings, scrape services, bypass restrictions, or imply permission.
- Images: resizer, local interpolation upscaler, keyed color background
  removal, real HEIC-to-JPG, WebP-to-PNG, pixel conversion, crop, rotate,
  compressor, watermark, collage and adjustments. Upscaling/background
  removal are not AI segmentation/reconstruction.
- Video/GIF: browser-supported conversion/trim, compression, audio extraction
  into MP3/WAV, mute, thumbnail, GIF maker, video-to-GIF, animated GIF resize
  and frame export. Subtitle editor exports SRT/VTT from supplied transcript
  lines with uniform assigned timing; it does not perform automated speech
  recognition. Recording is real-time, up to 60 seconds; actual codec support
  is checked when used.
- Audio editing: MP3/WAV conversion, mastering (peak/soft compression),
  center-channel cancellation and isolation, frequency-band splitting,
  high-pass/noise gate, trim/fade, mono/gain, analyzer, approximate tempo
  and dominant pitch class and silent waveform artwork. These process only
  provided files. Center cancellation/band splitting are not neural vocal or
  instrument separation. No automatic original music/beat generation, no
  generated SFX, and no fabricated claims of AI mastering/restoration.
- Pixel art: drawing with two layers, multiple frames, onion skin, undo,
  PNG/GIF/sprite sheet export; palette extractor (CSS/GPL/TXT/PNG), pixelated
  text, profile image in five sizes, original parameterized character sprites,
  sprite outline. Album cover design uses original layout and user input.
- Game dev: sprite sheet slicing/animation preview, packing with atlas,
  tileset painter with map export, seamless tile preview, connected seeded
  dungeons with image/CSV/JSON, seeded fantasy names.

The 164 catalog entries are actual reachable workflows, not a claim that all
45 reference tools were copied or that all neural capabilities are equivalent.
Authorized local import, manual caption timing and local signal processing
are intentionally distinct from remote social downloading and cloud-model
features. TTS, generative beat and SFX tools are not included.

### Dependencies / verification

Open-source pinned browser distributions are in services/vendor/; see
vendor/NOTICES.txt and companion license files. Only used dependencies load.
The existing PDF.js 5.6.205 resources remain in toolbox/vendor/ and are unpacked
by the public allowlist build. OCR's original worker script is renamed
ocr-engine.min.js to avoid publishing unrelated backend files under the public
allowlist guard.

- node services/test.mjs (104 original fixtures)
- node services/ui-test.mjs (original and combined search/UI behavior)
- node services/creative-test.mjs (164 unique registry entries, algorithm checks)
- services/creative-fixtures.py generates private synthetic geometric image,
  PDF, animated GIF and silent audio/video fixtures for tests; optional
  pillow-heif makes a genuine HEIC fixture.
- FJ_CHROMIUM=/path/to/chromium python services/creative-browser-test.py
  (all 54 new workflows and six Toolbox entry points, 60/60 actual browser
  downloads; includes OCR text validation and 320/390/1280 width checks).
  No external resource requests are allowed by the browser test.

## Website-to-PDF addition (matte-black redesign)

165 tools total. The new website-pdf entry converts public HTML fetched by the visitor's browser (only where the website explicitly permits CORS; no credentials, redirects, proxy, paid requests, or private network IPs), or a user-selected HTML file, into an actual readable PDF download. It extracts headings, lists, and textual content, omits executable content and remote assets, and does not reproduce original site styling, scripts, or images. A separate Open original to print link enables the browser's Print → Save as PDF workflow for full page layout, including sites that do not permit direct HTML access. Limits: 2 MB HTML, 100,000 characters, 100 pages. Reader PDFs use selectable text where supported and browser-rendered glyphs for other alphabets. Browser print operation is user-controlled.
