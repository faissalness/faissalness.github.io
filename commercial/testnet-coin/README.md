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
