# Public-address portfolio
Base: de05da0b697b8c3fd60b67b4f096be8397283274. Source-only patch, no production deployment or transactions. No new backend, cloud resource, credential, account, purchase or signing flow. The isolated test wallet remains separately labeled and existing Ethereum extension tools are under a collapsed panel.

## What is real
On explicit per-request consent the visitor's browser directly calls PublicNode for ETH (Ethereum, Base, Optimism), POL (Polygon), or SOL (Solana). These are native mainnet asset balances of one submitted public address, not total holdings, ownership proof, all token balances or Coinbase account balances. No external wallet/extension/sign-in needed. Exact units (BigInt), chain ID/genesis check before address disclosure, Solana finalized commitment, bounded 9s timeout/16KiB response, exact JSON-RPC response ID, no credentials/cache/referrer/redirect, no automatic polling or fallback, no addresses persisted/sent to FJ. Providers see public address and IP; failure is not zero. Older browsers that cannot preserve a large Solana JSON integer reject inexact responses. EVM reads validate exact 20-byte hex and normalize case; no transfer is performed. Bitcoin legacy Base58Check and Bech32/Bech32m witness address checks are local, then a link is prepared to Blockstream Explorer; only the visitor's explicit external link click discloses the address. No direct BTC API integration: provider public endpoint worked but free-tier documentation is oriented to individuals/prototyping; commercial deployment permission not independently established. No xpub, recovery phrases, seed, private key or transfers. Coinbase Wallet is an official external link only; not Coinbase authentication, portfolio API, buy/sell or financial service integration.

## Primary sources
- https://publicnode.com/ (public endpoints free without account, shared and rate-limited)
- https://ethereum.publicnode.com/ (Ethereum mainnet chain 1, free shared production use)
- https://base.publicnode.com/ ; https://optimism.publicnode.com/ ; https://polygon.publicnode.com/ (network RPCs)
- https://solana.publicnode.com/ (free production RPC, shared rate limits)
- https://ethereum.org/developers/docs/apis/json-rpc/
- https://solana.com/developers/docs/rpc/http/getbalance (u64 lamports, finalized)
- https://github.com/bitcoin/bips/blob/master/bip-0173.mediawiki and https://github.com/bitcoin/bips/blob/master/bip-0350.mediawiki
- https://blockstream.info/docs/rest-api/addresses ; https://blog.blockstream.com/real-time-bitcoin-data-at-scale-blockstream-explorer-api-launches-electrum-rpc (free limits appropriate for individuals/prototyping) ; https://help.blockstream.com/education/wallets/managing-and-acquiring-bitcoin/how-do-i-look-up-my-bitcoin-transaction (free public explorer)
- https://wallet.coinbase.com/ ; https://help.coinbase.com/en-gb/wallet/getting-started/what-s-the-difference-between-coinbase-com-and-wallet (separate official wallet)
No provider uptime guarantee or automated paid API upgrade.

## Tests & release
1. Apply exact patch to reviewed base; verify no overlap with subsequent changes.
2. Run `node --test wallet/*.test.mjs commercial/deployed-gallery/*.test.mjs commercial/deployed-gallery/tests/*.test.mjs` (116 passing at handoff); browser `FJ_CHROMIUM=/path/to/chromium-headless-shell python3 wallet/portfolio-browser.py` (3 viewport widths pass, all API responses intercepted). Existing browser test expands optional wallet tools. No real signing or broadcast.
3. Build standard canonical unified allowlisted assets. Include exactly wallet/portfolio.mjs and wallet/portfolio-ui.mjs added to existing wallet files (test/docs excluded). Verify both HTML meta CSP AND Worker asset headers contain exact RPC connect-src network origins; no wildcard, no Blockstream API origin. Keep the separate wallet lab isolated.
4. Production dry run, diff existing config and bindings, current known rollback version. Deploy only reviewed canonical static-assets update; do not activate any crypto/Stripe/financial flow. Verify unauthenticated /wallet/ HTTP200, module assets, response CSP, public address read with a known public system address and consent, no extension required. Test existing extension tools only with synthetic mock. Actual public provider POST balance response and CORS* (OPTIONS 204 allowing POST and content-type) checked for the five native balance networks on 2026-12-25 with known public zero/system addresses; all network identity responses matched. BTC public API technical response also worked but is intentionally not called by FJ.

## Integrated release (2026-12-25)
Combined suite 136/136. Candidate Worker 76fce755-c946-4dde-a2b2-b3854f092434: 61 bindings identical, runtime only intended wallet CSP headers changed, asset diff five specific files including headers. Preview HTTP 200 and new scoped RPC CSP verified. The CDP ramp and WalletConnect read-only contract tests pass, but remain offline-only and excluded from public assets; no provider credentials or real trading, issuance, or transfers.
