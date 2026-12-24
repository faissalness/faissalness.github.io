# FJ Atlas — matte-black redesign (December 24, 2026)

## Design
- Home communicates FJ's purpose in one sentence, keeps the animated FJ emblem, and uses a five-region map with keyboard-accessible slide-out navigation. On mobile the regions become compact disclosures; common destinations are visible above the fold.
- Persistent Explore search on both hosting origins, grouped service navigation, and direct Services, Studio, Games, Equb, Museum, Shop and FJ Bot links. The hosted logo and account links lead to the canonical FJ home. Original protected account controls remain intact.
- Matte-black app chrome, reduced gradient saturation, smaller spacing, and readable contrast across the existing product surfaces. User-selected creation colors, Museum images and meaningful state/validation colors are preserved.
- Entertainment layouts take closer inspiration from the supplied references, with original code and artwork. Existing local game, radio-file, chat, video, and playlist behavior stays available. Bored retains its original layout. External protected music/TV media, proprietary catalogs and multiplayer infrastructure are not reproduced.
- Shop uses original visual product cards and a compact mobile/desktop navigation layout, search, likes, saved offers, history, and direct purchase/quote destinations. No fake product inventory or standalone physical-goods checkout. Existing Stripe terms, authorization and service routes are unchanged.

## Website to PDF
Services keeps all 164 existing workflows and adds one, `/services/#website-pdf`, for **165** total. URL reader PDFs are produced client-side from publicly CORS-enabled HTML, excluding scripts and remote assets; saved HTML also works. The user can open the original page and use the browser's Save as PDF for full-page styling or where the source blocks cross-origin access. No server proxy, credentials, subscription or remote processing of uploaded files. The Bot and site search include the new tool; public knowledge catalog contains 217 entries.

## Deployment and verification
No new runtime infrastructure, database migration, payment configuration or secrets. Continue using the GitHub Pages explicit public asset allowlist and the existing 61-file hosted commerce allowlist, with exact production configuration and existing bindings retained. Run the existing security regressions, new Atlas and PDF browser tests, entertainment and hosted shop/Studio/Museum/Bot tests, and validate both live hosts after publication. No real payment session or transaction is needed for testing.
