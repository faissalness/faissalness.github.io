# FJ Coin Lab — educational proof-of-work only

Route: `/coin/`; linked back to FJ Wallet. The Wallet team may add a clearly labeled link here. The lab is completely separate from any connected wallet, Ethereum network, checkout, Stripe, or FJ account. Test credits are local, non-transferable, nonredeemable and have no monetary value. This does not issue a cryptocurrency or establish a real-world price. No mainnet or testnet contract is deployed, no purchases or token listings, and no wallet addresses, private keys, deposits, trades or custody.

## Protocol

A random 128-bit browser-local lab ID separates local ledgers. Canonical JSON-array header includes the fixed network domain and protocol version, required difficulty, local ledger ID, block height, previous SHA-256 hash, fixed reward, and unsigned 32-bit nonce. Genesis previous hash is 64 zeros. SHA-256 proof has exactly at least 10 leading zero bits; the main thread independently recomputes each hash and checks every consecutive block, reward, nonce, field, ID, and link before accepting a new block or existing local storage. Twenty accepted blocks award five test credits each, so each local lab ledger caps at 100 test credits. There is deliberately **no global supply** or transaction ledger, fork selection, mining pool, peer network or exchange. Local storage can be replaced; valid proofs are tamper-evident under these rules, not immutable or Byzantine-resistant. A new reset lab has a different ID.

One explicit Start click permits one dedicated module worker and one attempt only: at most 2,048 nonce hashes or 2.2 seconds, whichever occurs first; yield 8 ms every 16 non-winning hashes; hard page deadline 2.5 seconds; terminate on Stop, page hidden, page exit, worker error or result. No auto-start or repeat, no background mining, no wake locks, no service worker, no third-party requests. Browser localStorage only; mismatched/stale storage fails closed and reset confirmation is in-page. CSP permits only same-origin local static scripts/styles/worker, disallows connect and forms; deployed build includes only five explicit new static files.

Original educational protocol inspired by the documented nonce/hash and links concept, not copied Bitcoin code or an implementation of Bitcoin consensus:
- [Bitcoin proof of work and peer network design](https://bitcoin.org/bitcoin.pdf#page=3)
- [Bitcoin developer blockchain guide](https://developer.bitcoin.org/devguide/block_chain.html)
- [Web Crypto API and worker availability](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)

This lab is not a production blockchain, real token, financial product, financial advice or a way to make money. A genuine public coin would need a separate audited network, distribution and security model plus legal/provider review, with explicit launch authorization. Its market value could never be guaranteed. No production token code or provider credential is necessary for this local lab.

## Tests

`node --test commercial/deployed-gallery/*test.mjs`: 90 passing in isolated source baseline e3f5b02, including five new grouped tests covering actual SHA-256 comparison, 20-block cap, tamper and malformed storage rejection, exact target, nonce/time/abort limits, independently verified append, dedicated worker module accepts one request and closes, and static privacy checks.

`coin-lab-browser.cjs` optional Playwright regression exercises 320/390/1280 width, one-block credit, actual local Worker, reload, verification, hidden-tab termination and reset using strict CSP and no external network. Browser executable absent in current environment; this browser test is supplied but not claimed as executed.

The optional Support FJ link opens the owner-supplied Buy Me a Coffee profile only when clicked. Tips are unrelated to test credits or mining eligibility. No production deployments, accounts created, paid resources or persistent financial state.
