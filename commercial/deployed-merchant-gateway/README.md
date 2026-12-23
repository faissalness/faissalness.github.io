# Private fixed-price merchant adapter
This source-only record excludes the existing VIP worker, live configuration, account identifiers, merchant identity/address and all credentials. It is not a Pages asset or a standalone deployable worker. The existing named MerchantService entrypoint invokes privateMerchantRequest using the server-only provider binding.

- Production Worker version: c796652f-bc95-4b67-9291-d71d796ee942; previous disabled rollback version: 90425083-14fb-4791-8041-162db78fe0be.
- Both private SKU gates were enabled only after verified unchanged storage/runtime/binding metadata and a separate authenticated seller configuration review. All public commercial gates remain independently controlled by the commerce Worker. Keep all gates false by default in any fresh environment.
- Studio annual additional-page subscription: USD 10 annually until cancelled; one page entitlement per fixed-price SKU.
- Museum: USD 5, one-time, 30 days, subject to availability and approved moderation.
- Billing country evidence: ISO code only; no full buyer address or email returned; no geographic restriction. Merchant public checkout profile fields are strictly allowlisted and only available to the private named gateway. The authenticated commerce worker supplies approved customer disclosures independently; never store the seller's address in a public repo.
- Never trust redirects or a client's payment state; verify provider account/session/order ownership and invoice/charge evidence on the server. No synthetic live charge made.

Offline tests: node profile.test.mjs; node merchant-annual.test.mjs.
