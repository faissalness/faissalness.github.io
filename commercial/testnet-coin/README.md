# FJ Test Coin — **no real value**, unaudited prototype

This is a separate, genuinely mineable **educational ERC-20 test token** contract, not the browser-local FJ Coin Lab. It has not been deployed to any public network and is not offered for sale or redemption. Simulated test credits remain separate and cannot convert to the contract token. There is no launch, listing, liquidity pool, investment offer, presale, payment acceptance, or custody. Do not send money for it. No user wallet or private keys are required for these tests.

## Verified local development

Run these commands only in an isolated development checkout with Node 24 (the tested version):

```sh
cd commercial/testnet-coin
npm ci --ignore-scripts --no-audit --no-fund
npm run compile
npm test
```

Verified clean npm ci installation succeeded. All dependencies are exact versions pinned in `package.json` and `package-lock.json`: official OpenZeppelin Contracts 5.4.0, Solidity compiler 0.8.30, ethers 6.15.0, and Ganache 7.9.2. Ganache is a local development dependency only; no HTTP server, RPC URL, credentials or mainnet access is used. Node 24's native µWS module was unavailable in the test environment, so Ganache fell back to its bundled Node implementation successfully. This isolated prototype is not part of FJ's static asset allowlist or deployed Worker. This directory is source code, not a website route (public repository visibility may still make source readable).

Compilation verified Solidity 0.8.30+commit.73712a01, Shanghai EVM target, optimizer 200 runs, 4,124-byte creation and 3,404-byte runtime. Four grouped actual in-process EVM tests passed:
- Constructor **reverts** on emulated Ethereum mainnet (1), Goerli (5) and Optimism (10); accepts emulated local 31337 and Sepolia 11155111.
- Real SHA-256 PoW recomputed independently with ABI encoding; valid proof mints only to the actual miner. Wrong address/contract, duplicate proof, and stale/future epochs reject. Chain ID is included explicitly. Epoch rollover changes the blockhash seed and invalidates previous proofs.
- 20 successful mint transactions fill the 100 FJTEST cap; additional valid proofs revert without consuming the proof or changing supply. Standard ERC-20 transfer, allowance, transferFrom, zero-address checks and conservation of supply verified.
- ABI contains no public owner mint, owner role, burn, withdrawal, upgrade, pause, real-money sale or payable function. An actual local ETH deposit transaction reverts; no private data or real payment.

## Fixed educational protocol

- Symbol: FJTEST; name explicitly says No Value.
- ERC-20 decimals 18; cap 100 FJTEST, fixed reward 5 FJTEST per unique accepted proof. Zero premint. OpenZeppelin ERC20Capped independently enforces the supply limit. No owner, adjustable settings, upgrade proxy, or privileged mint.
- Exactly 10 leading zero bits in SHA-256 is required (target (2^{246}-1)); deliberately low difficulty for a 20-claim test, not real security or scarcity.
- PoW digest is SHA-256 of Solidity `abi.encode(DOMAIN, block.chainid, address(this), miner, epoch, seed, nonce)` where DOMAIN is keccak256 of FJ_TEST_COIN_MINING_V1, epoch = block.number / 64, seed is deployment parent blockhash for epoch zero, otherwise previous epoch's last blockhash. The current challenge is obtained via the read-only `currentChallenge()` method. `proofFor(miner,epoch,nonce)` independently returns the digest only for the current challenge. Nonce may be any uint256.
- Each successful proof is recorded once by its complete digest; `mine(epoch,nonce)` credits only msg.sender. Copying an old proof cannot steal the original miner's credit. A new epoch permits fresh hashes, even for the same nonce. Proof search happens off-chain; submission requires an on-chain transaction and test gas. It is not Ethereum validator mining, and is not a standalone peer-to-peer consensus network.
- ERC-20 transfer and allowance work on the permitted chain IDs. No public burn; zero-address transfers reject. Note that EVM contracts can be force-sent native currency by other contracts despite rejecting normal deposits: this contract offers no withdrawal.

## Limits and a future Sepolia trial

No deployment scripts or signing credentials are supplied. Tests deploy exclusively to a disposable local EVM. The constructor and mint/transfer hooks explicitly restrict chain IDs to 31337 and 11155111. This does not distinguish an emulator impersonating those IDs or prevent anyone copying/changing the public source; it is a guard against accidentally deploying this exact bytecode to another standard chain. Never use mainnet for this prototype. Even Sepolia deployment and mining require test ETH for transactions; no actual testnet transactions have been made.

Before any public testnet trial: review the contract and exact compiler settings/bytecode with an independent smart-contract reviewer, approve the trial separately, verify `eth_chainId = 0xaa36a7` (11155111) through an official Sepolia provider, use only a dedicated test-only wallet and legitimately free test ETH, and ensure the deployment address and source verification match the audited artifact. Stop on any request to pay, buy tokens, expose a key, or use mainnet funds. The existing FJ Wallet does not include this contract until an independently verified deployment is explicitly authorized. The prototype's low difficulty means a single participant can exhaust the test supply; no fairness, decentralization, price or economic return is guaranteed. Block producers can influence blockhash seeds and inclusion; public test networks may reorganize. Do not use this proof as a production currency consensus mechanism.

Primary references: [OpenZeppelin ERC20 and ERC20Capped](https://docs.openzeppelin.com/contracts/5.x/api/token/erc20), [Solidity ABI encoding and blockhash](https://docs.soliditylang.org/en/latest/cheatsheet.html), [Ethereum test and development networks](https://ethereum.org/developers/docs/networks/), [Ethereum JSON-RPC network IDs](https://ethereum.org/developers/docs/apis/json-rpc/).

## Transfer and receive demonstration (local only)

```sh
npm run demo
```

This command accepts no arguments, RPC, wallet connection, user address, or credential. It deploys the original FJTestCoin bytecode to a disposable in-process EVM on chain 31337; the tests also run the same workflow on an **in-process emulation** of Sepolia chain ID 11155111. No public chain is contacted. The report contains only generated fixture addresses and local transaction receipts; **never send assets to these publicly known development fixture addresses**. They are not real FJ deposit or contract addresses.

The demonstration starts at zero supply, mines one verified five-token reward, sends two test tokens from simulated Alice to simulated Bob, then returns one. Verified final balances are Alice 4 FJTEST, Bob 1 FJTEST, total supply 5 FJTEST. Each transfer checks the exact ERC-20 Transfer event's contract address, sender, recipient and amount plus both before/after balances and the chain ID. Tests reject a changed chain, token address, creation transaction, creation bytecode, runtime bytecode, missing/mismatched expected runtime hash, and malformed compiler immutable references. The original 100 cap, 5 reward and contract source are unchanged.

`deployment-proof.mjs` verifies an exact successful contract-creation transaction, its CREATE address, chain, receipt/block metadata, original compiler creation bytecode, and full runtime bytecode. The compiler's immutable-reference offsets identify the fixed cap and initial epoch seed; the verifier reconstructs each expected runtime value from the fixed cap and actual deployment block parent hash. The required independently reviewed runtime hash must also match. It then verifies token name, symbol, decimals, cap, reward, difficulty target, epoch length and current supply. The verifier accepts a caller-provided provider but includes no remote configuration, RPC URL, signing, or deployment action. The local demo uses only Ganache.

### Gated future public Sepolia readiness

**Status: not deployed on public Sepolia; no approved public contract address exists.** Never use a local demo address or transaction hash for a public-wallet integration.

Before a public Sepolia trial:
1. Independent review of the exact source, compiler/import lock, creation bytecode, immutable references, mining/transfer behavior, and no-value test-only scope. This uses a pinned OpenZeppelin library; the custom contract has not been independently audited. Recheck the local-only development dependency set before any remote integration.
2. Obtain distinct authorization for the actual testnet exercise, verify the human owns a fresh disposable test-only wallet, select Sepolia chain ID 11155111 through a trusted provider, and obtain legitimately free test ETH without buying anything or sharing recovery words/private keys. Do not select or use mainnet or any wallet holding real assets.
3. After the human-approved deployment, obtain from independent trusted Sepolia sources the exact creation transaction and successful receipt, current canonical/finalized block, deployed contract address, runtime code hash, chain ID, verified source/compiler metadata and cap/reward/zero initial supply. Independently validate the immutable values and bytecode with the verifier above, establishing the approved expected runtime hash. Do not treat arbitrary or unverified token contracts as FJTEST.
4. Only then consider a **test-only** Wallet read-only balance/receive view restricted to that one verified address and Sepolia network. Human user explicitly approves each later test transfer in their disposable wallet, verifies destination and amount, and checks an independently confirmed Transfer event and both balances. No automatic transfer or chain switch, no real ETH, public sale, bridging, liquidity, redemption or price claim.
5. Keep separate from browser-mined lab points. No actual token issuance, real-world price or fiat value is established by Sepolia activity. Reassess after any source/address/chain mismatch, provider change, chain reorganization or unexpected token movement. Any production cryptocurrency would require a separate reviewed project, legal issuer and market/provider prerequisites; no implicit upgrade from testnet.

All six grouped in-process tests passed on Node 24, including the original four contract tests and two new transfer/identity verification suites. Public asset build excludes this tooling.
