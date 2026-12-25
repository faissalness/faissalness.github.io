# Studio free hosting release

Candidate for c5553e011afc67949dea0d98487b63b217f2972e. No live change. Use only the deployed-gallery variant for production. The separate older commerce examples are not deploy targets.

## What changes

Publish uses the existing verified FJ identity, an editable address suggestion, explicit public terms and the existing independent URL probe. The signed-out sign-in link remains visible while Firebase initializes. A successful result requires a matching public page ID, HTML response and restricted CSP. No Cloudflare login for FJ hosting. If full, customers see a separate optional ZIP and Cloudflare Drop guide. The ZIP contains the same index.html bytes as Download, with no JSON backup or private notes. The provider handles upload, login and claim. Cloudflare Drop previews expire after one hour unless claimed. The user must independently verify the claimed public URL. No provider secrets or uploads pass through FJ. No guaranteed hosting time or uptime.

One eligible slot per verified identity remains enforced by studio_one_free. New free terms use free-open-v2. The existing verified sales owner UID must also agree with MUSEUM_OWNER_UID for new owner grants. First owner page uses the normal slot. Further owner grants use owner-open-v2, free_slot=0 and NULL hosting_expires_at. This combination only qualifies for the trusted owner, never an unpaid annual reservation. No client flag controls it. Prior owner purchases and all annual contracts retain their payment and cancellation rules. No use of payment infrastructure for new free pages. All states count toward the unchanged global and 20-per-user reservation caps.

## Storage and capacity

Live public terms on inspection still said free-pilot-v1 and 10 sites. Public Studio, login, Shop, Bot catalog and Studio/Shop JS matched this base after newline normalization. Terms alone cannot establish actual configured capacity or available slots. Production D1 metrics and owner eligibility require authenticated read-only access.

At 10 slots and 65,536 bytes per validated project, total project payload is bounded by 655,360 bytes (640 KiB), plus SQLite pages, indexes, metadata and unrelated app data. The existing hard maximum of 1,000 would allow 62.5 MiB of project payload. Do not raise configured limits. A new publish uses a reservation insert and one conditional update, plus index writes. A public read is an indexed slug lookup with no write or periodic renewal. The status query counts reservations only for a verified account. The hourly job reconciles paid records and other products, with no free expiry task. No new service, migration or storage product.

Cloudflare Free published limits when checked were 500 MB per D1 database, 5 GB aggregate, 5 million rows read and 100,000 rows written daily. Index writes count. Dynamic Workers share 100,000 requests per day with a 10 ms CPU allowance per HTTP invocation. A public FJ page is dynamic, not an unlimited static asset. Capacity can therefore run out before storage does. Meter observed D1 read/write counts and size plus all other Workers before releasing. No incremental bill within Free. Service may stop at limits. Independent static asset requests are free when no Worker code or Pages Functions run.

- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- https://developers.cloudflare.com/changelog/post/2026-07-08-cloudflare-drag-and-drop/
- https://developers.cloudflare.com/workers/platform/claim-deployments/
- https://developers.cloudflare.com/pages/get-started/direct-upload/

## Production checklist

1. Verify the active commerce version (reported 160d0da2-8a48-44a8-b5a4-980998736c9c), public renderer version, probe, exact asset list, Free subscription, D1 identity and compatible schema, service bindings, cron, seller and private merchant readiness via sanctioned read-only account access. Independently record both rollback versions and a D1 bookmark. No checkout, secret export or remote write for verification. Confirm the signed-in owner binding matches the existing owner check. Stop on drift.
2. Confirm the exact approved Starter Pack private payload in the deployment workspace using package-private.py and the documented hash. Never deploy the empty Git stub, expose the bundle as an asset, or replace the current manifests with example configs. Preserve all other settings including merchant, AI and payment caps. Verify private dry-run builds, static allowlist, active paid entitlements and prior cancellation coverage.
3. Choose a single fixed FREE_PAGE_SINCE in UTC Unix seconds immediately before the public rollout, never later recomputed. Pin the same value in both Workers. Verify the eligibility counts below with bound parameters in the authorized environment. Do not log identifiers, URLs or projects. Stop on owner version collisions, malformed free rows, ambiguous paid attribution or if a site would lapse during rollout. A later change to this instant could hide eligible legacy pages. The current schema stores no explicit free expiry. No backfill, new columns, data edits or grant extensions for paid rows are needed. Only legacy pages still published and unexpired at that instant qualify. Previously expired pages stay offline. Suspensions remain effective.
4. Deploy the isolated public renderer first via the verified existing configuration. Verify representative active pages using owner-authorized routes and check known inactive boundaries privately. Next deploy the commerce Worker and its reviewed assets together with FREE_PAGE_SINCE, PUBLISH_TERMS_VERSION and PUBLISH_TERMS_TEXT exactly as in commerce.example.toml except the placeholder 0. Preserve STUDIO_MAX_SITES. The launch gate rejects stale terms. Smoke-test public status, signed-out Studio and existing authorized links, monitor no regressions in verified paid access, bot or package availability. Publish the four GitHub frontend copy changes only after both Workers are confirmed. No paid UI is added to GitHub Pages.
5. Rollback if needed by restoring the exact prior commerce version and assets. Preserve the compatible renderer and fixed cutover for new free grants. The previous renderer would reinstate 30-day expiry and hide additional owner pages. Before any full rollback compare aggregate coverage and roll forward the compatible entitlement reader if required. Do not drop data, revert D1 or cancel any subscription.

Run the following SELECTs only, binding ?1 to the trusted owner UID and ?2 to the fixed cutover for the final query.

~~~sql
PRAGMA table_info(studio_sites);
PRAGMA index_list(studio_sites);
SELECT COUNT(*) AS total, SUM(terms_version IN ('owner-open-v2','free-open-v2')) AS collisions,
 SUM(free_slot=1 AND hosting_expires_at IS NOT NULL) AS anomalous_free FROM studio_sites;
SELECT COUNT(*) AS ambiguous FROM studio_sites s WHERE s.free_slot=1
 AND EXISTS(SELECT 1 FROM merchant_orders m WHERE m.site_ref=s.id AND m.sku='publish');
SELECT COUNT(*) AS published, SUM(uid=?1) AS owner_published,
 SUM(free_slot=1 AND published_at>?2-2592000) AS eligible,
 SUM(uid=?1 AND free_slot=1 AND published_at>?2-2592000) AS owner_eligible,
 SUM(uid=?1 AND free_slot=0) AS owner_nonfree
 FROM studio_sites WHERE state='published' AND published_at>0 AND published_at<=?2;
~~~

## Verification

Use Node 24 in this directory. Run node --test *.test.mjs tests/*.mjs ../deployed-merchant-gateway/*.test.mjs and FJ_CHROME_PATH=/path/to/chromium node free-page-browser.cjs with Playwright and Python 3. All 24 regression entries and three browser widths passed locally. Chromium exercised the Studio Publish tab through the real commerce handler, in-memory migrated SQLite, the public Worker renderer and a local URL verifier, checked the download with Python zipfile, and verified the signed-out and full states. Identities and payment provider responses were simulated. No customer session, Cloudflare upload or live purchase was made.

## Production activation — 25 Dec 2026

Both reviewed patches were activated on the existing Workers, public renderer first. Public version 9de98de7-85c0-42d1-804d-e5023db10bb0 (previous 7120b3b1-a33f-4389-aca2-a0ed888576d0), commerce version 407ff85e-7616-4612-a5bb-3261a6466536 (previous 160d0da2-8a48-44a8-b5a4-980998736c9c), each at 100%. Existing probe unchanged. Fixed UTC cutover: 1798191884. The shared D1 schema and unique free-slot index matched, zero site records before activation, 212,992-byte database, 1,266 rows read and 54 written in prior 24h. Read-only recovery point saved locally. No migration or existing records changed. Configured ten-site cap retained; owner binding confirmed, exact private Starter pack hash and size preserved. Three public and 39 commerce bindings unchanged; only the free cutover and two authorized terms variables differ. Owner-authenticated payment diagnostic confirmed merchant and checkout ready for Studio and Museum. All 26 regression entries reran successfully on the authorized deployment computer. All nine public assets and key commerce endpoints verified live; nonexistent site/bot denied, protected Starter routes returned 401. Authenticated owner Studio shows free within capacity, no scheduled expiry, optional assistant name, and guided Cloudflare Drop ZIP option. No actual publication, new account, live AI inference, checkout or purchase was performed; end-to-end publishing and assistant AI were exercised against local simulated provider/identity. Retain the compatible no-expiry renderer in any later rollback after real grants exist.
