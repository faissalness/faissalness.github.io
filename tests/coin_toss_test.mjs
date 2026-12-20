import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const coinModuleUrl = new URL("../coin-toss.js", import.meta.url);
const coinScript = readFileSync(coinModuleUrl, "utf8");
const coinPage = readFileSync(new URL("../coin-toss.html", import.meta.url), "utf8");

assert.doesNotMatch(coinScript, /Math\.random\s*\(/, "CoinToss must never use Math.random");
assert.match(coinScript, /crypto\.getRandomValues/, "CoinToss must use crypto.getRandomValues");
assert.match(coinScript, /UINT32_LIMIT/, "CoinToss must perform bounded rejection sampling");
assert.match(coinScript, /value\s*<\s*UINT32_LIMIT/, "CoinToss must reject values outside the unbiased range");

const { fairCoinOutcome, fairCoinIndex } = await import(coinModuleUrl.href);

let sequence = [0xffffffff, 0, 0xffffffff, 0xffffffff, 0xffffffff, 1];
let calls = 0;
const rejectionResult = fairCoinOutcome(() => sequence[calls++]);
assert.equal(rejectionResult, "heads");
assert.equal(calls, 2, "The out-of-range first value must be rejected");
assert.equal(fairCoinIndex(() => 0), 0, "Even uint32 values must map to heads");
assert.equal(fairCoinIndex(() => 1), 1, "Odd uint32 values must map to tails");

const counts = { heads: 0, tails: 0 };
for (let i = 0; i < 50000; i += 1) {
    counts[fairCoinOutcome()] += 1;
}
const proportion = counts.heads / 50000;
assert.ok(proportion > 0.485 && proportion < 0.515, `50/50 proportion should remain near 0.5, got ${proportion}`);

assert.match(coinPage, /id="coin-toss-button"/);
assert.match(coinPage, /id="coin-history-list"/);
assert.match(coinPage, /id="coin-speed"/);
assert.match(coinPage, /id="heads-label"/);
assert.match(coinPage, /id="tails-label"/);
assert.match(coinPage, /data-theme="currency"/);
assert.match(coinPage, /data-theme="emoji"/);

console.log("=== COINTOSS FAIRNESS AND PAGE TEST: 12 / 12 PASSED ===");
