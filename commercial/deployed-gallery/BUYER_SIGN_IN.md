# Starter Pack buyer sign-in

Candidate only, based on e9e451b12b32bb6e1a8259aa1fb028df54711625. The four runtime assets are asset-overrides/index.html, login.css, login.mjs and starter-pack/index.html in this directory. Production was left unchanged.

## Buyer flow

The $7 USD one-time product page puts the bilingual sign-in action above the previews. The existing exact return path /?next=%2Fstarter-pack%2F now shows English or Swedish instructions, a language switch and a fixed link to /starter-pack/. The signed-in buyer sees the existing order or purchase screen. Checkout still requires the existing terms and explicit consent.

The new-account explanation tells people before leaving that the current request creates a membership application. The existing FJ Home account link opens a new tab so the buyer can keep the product sign-in tab open. Email verification still returns to FJ Home. The buyer must return to the store and sign in with the same verified account. The shop and FJ Home use different browser origins. A purchase grants no private membership rights.

## Scope and evidence

The live product and login pages, their two client scripts and login stylesheet matched the base after newline normalization. The public 390 × 844 mobile Chromium check used GET-only replay of the live assets because direct Chromium networking failed. It showed the old sign-in link starting near y=1216 and the generic Studio page linking to FJ Home. The last page timed out waiting for network idle. A separate public GET confirmed the account anchor, human check, Request access and registration form.

The existing app.js registration handler creates an unapproved profile and pending request, sends email verification with FJ Home as the continuation, then signs out. Private sign-in still checks approval. Firestore rules retain owner and application permissions. The shop Worker checks a signed Firebase identity with a verified email, scopes orders to that identity and separately enforces owner-only reporting. This patch leaves those files, all account creation, membership checks, seller configuration, customer orders, ZIP fulfillment and payment logic intact. A separate storefront registration path was excluded because its anti-abuse and isolation properties have not been established.

From this directory, using Node 24, Playwright and Chromium, run

    node --test *.test.mjs tests/*.mjs ../deployed-merchant-gateway/*.test.mjs
    FJ_CHROME_PATH=/path/to/chromium node buyer-browser-test.cjs

All 20 Node test entries passed. The stale inventory fixture now checks all four existing Shop offers, including the Starter link and price. Isolated Chromium passed at 320, 390 and 1280 px, with sign-in fully visible by y=463, 420 and 420 respectively. The browser follows the real Shop and product links using local assets. It tests both languages, separate registration tab, fixed return link, failed and unverified sign-in, verified return to unchecked terms, owner panel isolation, and generic destinations. Firebase, the account popup and product status are simulated. No real registration, email, payment session, charge or download was attempted. This does not verify first-purchase completion or merchant readiness.

## Release and rollback

Run git apply --check on the patch against the named base before applying it. Restrict a future release to the four reviewed public assets on the existing commerce host. Do not include tests, documentation, Worker source or the private payload in static assets. Do not redeploy the Worker from the repository's empty ZIP placeholder. Before deployment verify the active version, exact bindings, flags, merchant readiness, private bundle preservation and a known good rollback version. These prerequisites remain unconfirmed.

To undo just this candidate on a clean patched working tree, use git apply --reverse --check and then git apply --reverse with the same patch. For a future production rollback restore the prior verified commerce version or its matching four assets together, then check logged-out product and generic sign-in routes. No database or account rollback is involved.

## Production activation — 25 Dec 2026

The tested four-asset candidate was deployed on the existing commerce Worker at 100% as 160d0da2-8a48-44a8-b5a4-980998736c9c. Previous version a2f3ec4e-fdeb-48ee-a282-eb167256bc53 is the rollback point. All 41 bindings matched the previous version; no secret values were accessed or changed. The previous deployed private bundle and configuration were retained byte-for-byte, and only the four reviewed public assets changed. Merchant purchase readiness verified in the authenticated owner page before deployment; all 20 test entries reran successfully. Post-deployment exact normalized public asset comparisons and commerce route GETs passed; four unauthorized Starter routes returned 401. No payment, new account, charge or migration was attempted. The account verification requirement and separate membership access controls remain unchanged.
