# Optional site assistant add-on

Apply this patch only after FJ-free-pages-c5553e0.patch on c5553e011afc67949dea0d98487b63b217f2972e. This is a separate, unshipped increment. The free hosting release works without it. Follow FREE_PAGE_RELEASE.md for all deployment gates. No new provider, binding, table or migration.

## Visitor and owner

Studio → Publish → Optional site assistant accepts a short public name. Leave it blank to omit the bot. On an already published free site, select its address and confirm the update. Clearing the name removes the link. Only the verified owner of that specific page may change it. Edits use an atomic compare-and-set, retain the original content and enforce a one-minute cooldown. These settings are held in the existing bounded public project, with the timestamp excluded from responses. An already full 64 KiB project may lack room for new settings.

The link opens the existing hosted FJ Bot on a separate origin. The published site's script, form and framing restrictions remain in force. No customer script or API key is injected. The independent ZIP can optionally link to general FJ Bot only. It never submits the external site for indexing or treats an unverified external domain as an FJ tenant.

## Access and cost boundaries

Only valid published free pages qualify. The Worker checks the exact slug, active entitlement and enabled assistant, then reuses the private publication probe for the expected public URL and site ID before releasing context. No arbitrary URL fetch. The public site profile includes only a name and fields already rendered publicly. No UID, account info, notes, order metadata or unrendered model fields. Profile responses are not cached. Public profile and scoped model requests each add an indexed site read, a probe and a public render read. Account limits and provider availability still apply.

Site help searches public sections locally. General AI remains independent. Chat adds bounded public excerpts from this site in an untrusted data message. It excludes contact and location fields and filters sensitive-looking text. Screening cannot guarantee anonymization. Visitors must avoid sensitive information. Site conversations use memory only and are cleared on account change. Existing FJ chats are never loaded or saved in this mode. Only the existing, verified same-origin FJ AI route accepts a scoped question. Consent and all normal request validation apply. General, Chat, research, Deep and separately opted-in free Nemotron remain subject to the existing deployment gates. There is no paid fallback. Current source caps are 40 shared units daily, eight per account, 12 per IP and a 15-second account interval. Deep uses two units. Existing quotas are shared across sites. Local help works when AI is disabled, provided the site is accessible.

## Verification and release

Node 24 ran 26 test entries, including cross-site denial, site-only grounding, unverified and wrong-origin rejection, shared limits across sites, provider gating, owner edits, disabled/suspended sites, payment isolation, signed-out behavior, sale reconciliation and expiry boundaries. Chromium tested 320, 390 and 1280 px from Studio to a published page, its named assistant, local lookup, consent, synthetic model reply and independent ZIP. Standard bot and buyer browser regressions passed at the same widths. No real identity, provider, order or payment was used.

Use the existing /studio/status, /studio/publish, /bot/status and /bot/ask Worker-first routes. Deploy only once the hosting release is stable. Verify the commerce host, private probe, public renderer, AI free-plan settings, billing limits and static asset allowlist independently. Ship the commerce route and compatible UI first, followed by the public renderer. During mixed versions, keep the new UI off the release path until both builds are verified. Preserve the exact public CSP and the private Starter bundle. Smoke-test owner-authorized links only. For rollback restore the preceding compatible no-expiry renderer first, then its commerce version and matching assets. Existing configurations remain inert in project JSON. Do not restore an old TTL or rewrite customer records.

## Activated on 25 Dec 2026

Shipped together with the compatible free-hosting release, see FREE_PAGE_RELEASE.md. Public rendering and scoped AI use the same verified existing Workers and unchanged AI quota limits. Live owner Studio displayed the editable assistant name and independent-host limitation. The public route for a nonexistent tenant returned 404, normal Bot status stayed ready. No real site or live AI inference was created to preserve the limited free slots.
