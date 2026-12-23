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
