# Studio independent assistants, hosted preview and sign-in

Tested candidate on faissalness/faissalness.github.io main 2c4650a5f37d30d69934fa1e1bda3546b0e8f609. No production changes. This supersedes the export limitation in SITE_ASSISTANT_RELEASE.md.

## Using Studio

Choose Publish, Host it yourself for free, then Add your own free assistant. With a verified FJ account, name the assistant, review the public content and confirm sharing. Download the ZIP or HTML. Upload the ZIP through the existing Cloudflare guide. The exported link opens the named assistant on FJ. The export needs no script, key, embed, external host registration or third-party account credentials. A plain export or the separate general FJ Bot link still works without FJ sign-in.

The assistant uses a creator-shared public snapshot. It neither reads the external domain nor verifies the business. Anyone with a link can read or share those public details. Do not publish private or unauthorized content. Local help works signed out. Optional remote modes retain verified visitor identity, explicit consent, filtering, existing free providers and shared limits, including separate Deep consent where applicable. AI can be unavailable. Chat uses selected public excerpts. General AI remains general. Research sends only the eligible question to the existing Wikipedia endpoint.

One independent link per account is a deliberate initial limit. Updating a snapshot changes answers for every copy of the same link. Export again to change the actual static page or the visible link label. A changed draft must be reconfirmed to attach an updated snapshot. Disable clears stored public facts and revokes the old ID. Re-enabling makes a new link. Already downloaded answers, static files or open tabs cannot be recalled. Keep your own private project backup.

The FJ hosted preview and public Worker use the same renderer. Hosted pages, including existing ones, gain validated email, phone and SMS links. Other contact data stays text. FJ hosting terms prohibit external website links, so the WhatsApp number is text there. A valid international number gets a WhatsApp link in the independent export. The preview is sandboxed and does not test the customer's local phone or email apps.

Studio's publishing login has English and Swedish guidance and a return link. The shared FJ Home human check, pending membership request, verification email and separate private approval controls remain in place. FJ Home is still the email continuation. Return to the Studio tab in the same browser after verification. Studio itself checks verified identity and publishing eligibility. A signup shortcut was excluded because the shared registration path also creates access records and some shared rules rely on verified email. No additional registration boundary was proven in an emulator.

## Limits and isolation

Only the commerce Worker manages /studio/export-bot. GET reports the signed-in owner's current link metadata. POST requires verified identity, same origin, JSON, confirmation and a matching revision. Owner UID comes from the token. Users cannot submit a target UID or ID. An x_ prefix followed by 32 hexadecimal characters from a random UUID cannot collide with a hosted slug. The public lookup uses the existing scoped bot endpoints. No external URL, new AI route or external-domain CORS permission was added.

The new D1 table is independent of studio_sites and orders. It stores one row per account, up to 100 total including disabled slots. The 32 KiB request and 24 KiB snapshot limits bound public snapshot storage at 2,457,600 bytes plus indexes, metadata and SQLite overhead. The 100-slot limit is a proposed ceiling pending operator capacity verification. A save can change one row per minute and at most 12 times per UTC day per account. Identical saves do not write. Revocation remains available during cooldown and clears public text and ID, retaining the account counter and reserved slot. This permits at most 2,400 changed profile rows per UTC day including revocations, plus index writes and at most one carry-over disable per slot. D1 bills index writes separately. Read traffic and other products share provider quotas. The existing 40 global, 8 user and 12 IP daily AI units, 15-second interval and two-unit Deep cost are unchanged.

## Verification

The existing logged-out Publish route was checked with 390 × 844 Chromium using GET-only replay of public resources. It reached the generic sign-in and FJ Home human check. No form was submitted. Direct Chromium networking was unavailable.

From commercial/deployed-gallery with Node 24, Playwright, Chromium and Python 3 installed, use FJ_CHROME_PATH for your Chromium executable.

    node --test *.test.mjs tests/*.mjs ../deployed-merchant-gateway/*.test.mjs
    node free-page-browser.cjs
    node buyer-browser-test.cjs
    node bot-chat-browser-test.cjs

32/32 Node entries passed. All three browser suites passed at 320, 390 and 1280 pixels. Studio tested the actual app CSP, hosted HTML byte equality and matching heading, card and action geometry at the same viewport. It tested the real ZIP HTML on a simulated external host, link opening, signed-out local answers, scoped sign-in return, updating and disabling, unchanged general fallback, translations, draft recovery and privacy. Tests used in-memory SQLite, synthetic auth and mocked provider responses. No real account, email, domain upload, inference, private ZIP fulfillment, payment or live customer verification took place.

## Controlled release

1. In an isolated checkout confirm the base hash and apply with git -c core.whitespace=cr-at-eol apply --check followed by git -c core.whitespace=cr-at-eol apply using the patch path. Re-run the checks above. If main moved, re-review rather than overwriting changes.
2. In the authorized private deployment workspace verify the live commerce and public versions. The coordinator reported 407ff85e-7616-4612-a5bb-3261a6466536 and 9de98de7-85c0-42d1-804d-e5023db10bb0 respectively. Confirm actual rollback versions before proceeding. Check both Workers' existing D1 identity, publication probe, hosts, free-plan headroom, AI limits, merchant readiness, seller settings, secret bindings and Starter Pack private ZIP hash and positive test per STARTER_PACK_RELEASE.md. Preserve the real private module. Never deploy the Git stub or substitute example configs.
3. Confirm production Commerce D1 migrations through 0011 and absence of a conflicting 0012 or studio_export_bots table. Capture a recovery bookmark. After approval run only the reviewed additive SQL against the existing exact database using the private configuration, from this directory.

       wrangler d1 execute COMMERCE_DB --remote --config "$PRIVATE_COMMERCE_CONFIG" --file migrations/0012_export_bots.sql
       wrangler d1 execute COMMERCE_DB --remote --config "$PRIVATE_COMMERCE_CONFIG" --command "SELECT sql FROM sqlite_schema WHERE name='studio_export_bots'"
       wrangler d1 execute COMMERCE_DB --remote --config "$PRIVATE_COMMERCE_CONFIG" --command "SELECT count(*) FROM studio_export_bots"

   Check the schema, constraints and empty count. If the deployment uses Wrangler migration tracking, use the established migration runner instead of direct SQL after checking that only 0012 is pending. Never run both.
4. Bundle the shared asset-overrides/studio/hosted-view.mjs at its exact relative path for both Workers. Add /studio/export-bot to the existing commerce run_worker_first list. Preserve all existing routes and flags. Keep the complete approved static asset set and overlay only login.mjs, bot/bot-ui.mjs, studio/index.html, studio/studio.js, studio/studio.css and studio/hosted-view.mjs from asset-overrides. Check the .mjs JavaScript MIME type and existing _headers. Keep backend modules, SQL, configs, tests and private payloads outside public assets. No GitHub Pages or merchant deployment.
5. Dry-run both exact bundles privately and inspect binding and asset diffs. Release the public renderer then commerce with its matching assets. Verify logged-out Publish, both preview modes, the signup return link, denial of anonymous profile management and unavailable unknown bot IDs. No synthetic live site or order is required. Stop on drift or any failed check.
6. Roll back commerce and public renderer to the confirmed preceding versions if needed. Retain the additive table. No existing site, entitlement or order needs a rewrite or restoration. An older commerce Worker will reject new snapshot IDs. Before restoring the feature, review any outstanding revocations. Do not use a whole-database restore that would discard unrelated customer activity.

## Production activation — 25 Dec 2026

Released on the existing public renderer eb98b32f-d696-487f-a1bb-e0f4fb42d2e4 and commerce ace7990d-cfd1-47e3-b68a-e60eaceeeec3, 100% each. Prior rollback public 9de98de7-85c0-42d1-804d-e5023db10bb0 and commerce 407ff85e-7616-4612-a5bb-3261a6466536 retained; existing free cutover unchanged. All four public and 42 commerce bindings matched exactly. Only approved six assets, four backend modules and Worker-first management route changed. Existing D1 had migrations 0001–0011, 212,992-byte database, 1,200 rows read/54 written over prior 24h. Recovery bookmark saved; established tracked migration runner applied only 0012_export_bots, verified empty table and constraints, unchanged aggregate site and Starter counts. No paid resources, data rewrite or purchase. Private Starter ZIP checksum/length and positive mocked fulfillment test passed. All 32 regression tests reran on the authorized deployment computer; three local Chromium suites passed. Live exact assets, JavaScript MIME, denied anonymous /studio/export-bot and invalid profile ID, preserved Bot status, no-expiry Studio status and paid product readiness verified. In an authorized live browser, owner Studio displayed the free owner policy, new independent assistant name and Share and add to export control, both preview modes, and Studio-specific login/return. No real user profile, new site, external claim, live inference or payment was created. Independent chatbot uses a creator-shared public snapshot, not an external domain crawl. Existing free-site capacity and shared AI quota unchanged.
