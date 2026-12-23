# FJ free Studio / Bot deployment record — 23 December 2026

Production release basis: GitHub SHA 81d62b85278835c0cd89454ce2e24c5edaa20b6d (reviewed public Studio/commerce source), with deploy-only login, finite-expiry guard, exact assets allowlist, and reviewed Bot module/consent/quota integration. No GitHub Pages commercial checkout.

## Resources
- Commerce host: https://fj-studio-commerce.jimyass.workers.dev/ — version eb5d8c8a-b82b-45de-94bb-9c1c5860934e, config commerce.toml. /studio/ free pilot and /bot/ optional AI.
- Public renderer: https://fj-studio-public.jimyass.workers.dev — version c57cfbf5-e4d9-4585-9822-33dcbcae1691, public.toml. Escaped static content, no scripts/forms/third-party URLs; 30-day expiry.
- Private probe service fj-studio-probe — version d2a0968f-ef99-477a-b869-f93bf70129b9, probe.toml. No public target. Service binding PUBLICATION_PROBE.
- Isolated D1 fj-studio-state-v1 in WEUR, ID [isolated database ID omitted]; binding COMMERCE_DB; migrations 0001–0004 applied. No existing FJ production DB changes.
- Firebase exact dedicated commerce authorized domain was added by project owner/administrator, existing domains preserved. Uses verified email/password FJ account. Do not copy tokens or create test customer accounts.

## Gates and quotas
- Studio first static page free for 30-day pilot; max 10 total reserved sites, one free site per verified-email account, no unlimited/lifetime promise.
- Merchant flags CHECKOUT_ENABLED, PUBLISH_ENABLED, MERCHANT_REVIEWED all false. $10 additional page and 750 SEK/page bespoke catalog informational only; no charges. Never route Equb payments through this merchant system.
- AI binding only on commerce Worker. BOT_AI_ENABLED and BOT_FREE_PLAN_REVIEWED true after no-subscription evidence and disabled-first testing. Official @cf/google/gemma-4-26b-a4b-it free eligible; 9091 neurons/M input and 27273 neurons/M output; 40 global/day, 5/account/day, 15-second interval, server explicit consent; 480-byte question, 3500 combined user + selected catalog bytes, 32 completion tokens. Conservative ~1525 neurons/day worst-case estimate vs 10000 free account allowance. Provider free-plan cap final guard. No AI Gateway/retries/paid escalation. Source catalog only; model selects numbered public route, response rendered from trusted catalog, user input no private account retrieval. Local search always works.
- Cloudflare account subscriptions API returned [] before and after deployment; standard account type, official default Workers Free; no paid subscription activated. Model eligibility https://developers.cloudflare.com/changelog/post/2026-07-28-models-require-workers-paid/ and rates https://developers.cloudflare.com/workers-ai/platform/pricing/.

## Verified
- Local commerce: 10 tests pass (real SQLite/mocked payment and publication). Bot: opt-in, authorization, privacy, quota, safe catalog, fallback tests pass. No actual model call performed; D1 quota rows 0 at smoke.
- Live: /, /studio/, /bot/ HTTP 200; /studio/status publicationReady true, checkoutReady false; /bot/status ready true, exact model; anonymous publish and bot ask 401; hostile origin 403; checkout 503; missing public page 404.
- Temporary labeled synthetic D1 page real public GET 200, exact site ID/CSP/content verified, actual probe implementation verifies remote URL 200. Exact disposable fixture removed; 0 remaining. This proves hosting/readback only, not a customer's end-to-end authenticated publication. User needs their own verified FJ sign-in and explicit AI opt-in to test actual inference; no credentials requested here.

## Safe rollback and shutdown
- Last disabled AI version 142607c1-fe0d-4633-b85c-ce06d1e09942; initial Studio-only version 33f8fb45-0767-4c3c-8bd6-af5b471aaea2. Review resource version metadata before any rollback; no DB destructive rollback. Leave additive quota table intact.
- To disable inference, set BOT_AI_ENABLED=false and redeploy reviewed commerce config; local Bot remains. To stop new publishing, set STUDIO_ENABLED=false; to remove public serving set PUBLICATION_ENABLED=false on public Worker. Preserve all records, exports, and old paid obligations (none accepted).
- Deploy only reviewed files from isolated staging; no existing FJ/VIP Workers modified here. Never publish worker code, config, migration, tests or credentials as static assets. Run provider subscription query and dry run before deployment; abort any upgrade or newly required paid product. No automatic AI or payment calls on smoke.

