# FJ open tools release

This update expands the existing site without changing existing authentication, databases, user accounts or protected routes. The existing personal/project site remains on GitHub Pages and the previous VIP purchase implementation is retained in Git history at c2cb565; the open tools are non-commercial client-side utilities, without ads, subscription gates, checkout or automatic commercial hosting.

## User-facing tools
- **Home**: open tool directory available without crossing the existing login gate. Links to the toolbox, Studio, Equb planner, and FJ Guide.
- **Toolbox**: browser-only image/PDF tools, icons, QR and text transforms. PDF.js dependencies are bundled with source license and font notices. Files stay local to the browser. Supported types depend on browser codecs; no claim to support every format.
- **Studio**: visual one-page builder, template matching, editing/reordering, local notes and drafts, preview and portable HTML/project exports. An export is not a hosted/deployed website. Additional-page price estimate of 750 SEK/page is not an order or payment. Any commercial service, hosting, or checkout requires a separate compatible host.
- **FJ Guide**: deterministic directory and keyword search over site capabilities; no external model or account access. No paid AI API.
- **Equb**: private local circle calculator, date-safe recurring schedules, contribution checklist, CSV output. Existing shared-group backend remains noncustodial. New shared ledger UI requires backend reporting the safe-contract flag. It derives recipients from locked order server-side, records external contributions only and leaves funds entirely with members. Never provide bank credentials or sensitive receipt images.
- **Backend Equb**: hardened group membership redaction, membership capacity, administrator transfer, locked roster/rotation, ledger recipient consistency, duplicate records, and receipt acknowledgement. This requires a separate Worker deployment, only after test and account/environment verification.
- **Commercial**: separately prepared payment integration code must not be copied to Pages. See commercial deployment documentation and tests. Real provider readiness, settlement, regulatory eligibility, business/consumer disclosures and authenticated hosting require verification before activation. Do not mix Equb with retail payments.

## Verification and release
Run the existing regression suite: `node tests/run_all_tests.js` (Node 24 recommended for SQLite tests). New open tool tests: `node tests/fj_open_tools_test.mjs`; Studio: `node studio/studio.test.mjs`. See toolbox and commerce test instructions. Run python tests/open_pages_browser.py dist against a fresh artifact with Python Playwright and FJ_CHROMIUM pointing to a Chromium executable. This runs isolated browser tests without any production network request. CI public artifact explicitly contains only production files; no credentials, rules, backend code, test files, or repository documents should be copied to dist. Verify the Pages workflow after the final commit, then check homepage, toolbox, studio, guide, and Equb routes on mobile and desktop. Existing Firebase/Worker protected routes must retain authorization.

## Known deployment boundaries
- No automatic free public hosting for arbitrary user content until an appropriate hosting service with authenticated publishing, per-user ownership, safe content moderation, quotas and takedown is configured.
- No real pooled funds, bank/wallet balances or payout automation on Equb. This is a coordination utility; participants manage money outside FJ. No revenue projections or guarantees.
- The Pages VIP view preserves signed-in membership access and cancellation. It no longer offers subscriptions, loads Stripe checkout or follows checkout redirects. Existing subscriptions and the external VIP Worker are unchanged. No credentials in this release. A separate merchant service needs verified payment provider and settlement readiness; disabled checkout must remain explicit rather than simulated.
- No general-purpose AI API or platform-wide personal data access. The FJ Guide is local search, not a generative assistant.

## International Studio and Museum MEME

Studio lets visitors select one of 11 starters or use a short brief. Choose Start with template, edit example text, enter public hours and contact methods, and check the mobile preview. Optional country-code phone numbers generate call and SMS links. WhatsApp opens the external messaging service only after a click. Email inquiry subjects can request a booking or quote. No message is sent automatically and no appointment or transaction is confirmed. Language selection changes labels and reading direction, while visitors write their own content. Currency is a display label. Exported HTML has no runtime dependencies. The JSON backup includes planning notes, so share only the reviewed HTML.

The proposed USD 10 publishing fee is unavailable. Publishing requests download locally. The separate merchant starter requires verified hosting, terms, provider onboarding and private capacity reservations. Its 30% net-revenue reserve is a planning hypothesis for a finite term. Review commercial/README.md for cost limits and renewal risks. The free export and 750 SEK per additional bespoke page estimate remain available independently.

Museum MEME presents 18 sourced exhibits with original cover art. Visitors can filter and save exhibits on their device. The poster editor at /museum/posters.html includes six separate original designs for local captioning and PNG export. No admission charge or external media embeds are enabled.
