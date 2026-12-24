# FJ AI and Help 18 — December 24, 2026

The existing free Cloudflare commerce Worker now powers all nine Help 18 workflows and a multi-turn conversational assistant. Existing Studio, Museum, Stripe, Equb, Firebase identity, and protected page logic do not change.

## Help 18
Help uses original matte-black interaction design inspired by the current Goblin.tools public UX: Magic ToDo task breakdown, tone rewriting, tone interpretation, task focusing, explanations, decision support, time estimates, brain dump compilation, and cooking. It preserves the nine existing hash URLs and uses local fallback without requiring cloud AI. The ToDo list and focus tools stay on the user's device; export and import move data between devices. With a verified FJ account and explicit cloud consent, pressing an AI action submits only the visible question/options and receives real generated content. The UI indicates the source and handles rejected inputs and quota exhaustion. It does not silently submit private documents or form data.

## FJ Bot
Select Chat for a genuine conversational history under the existing free quota; General AI provides one-shot answers and Site help remains available locally. Chat sends bounded recent turns, not the entire saved conversation. The chat sidebar offers local history, new, rename, delete, export, safe rendered plain text/Markdown and code, copy/retry, and explicit consent. Chat can ground website-related questions in verified FJ public entries (217 entries, including 165 Services tools) and optional public factual research uses only Wikimedia's English Wikipedia Action API, with attributable links fetched by the server, not invented by the model. This is not broad live web search, a private account/file search, or an autonomous agent with tools that act on your behalf.

## Cost and security
The shared provider is the already tested free-eligible Gemma 4 26B model via Workers AI. The optional exact OpenRouter NVIDIA free-model binding remains gated, absent in production unless separately configured. The Cloudflare plan hard free allocation is account-wide. Per-day, per-account, per-IP and minimum interval safeguards are atomic using existing D1 quota records; no new DB schema. Validate all modes, input size, history and options, avoid secrets and private information, and render model responses as text. Only FJ's exact GitHub origin may cross to the commerce Worker for the Help API; all other origins and cross-origin chat/payment requests remain blocked. No paid resources or actual checkout test. Wikipedia fetch has fixed HTTPS host, bounded responses, no credentials or arbitrary URL input. Sources can still be incomplete or inaccurate.

Primary references: https://goblin.tools/ ; https://developers.cloudflare.com/workers-ai/platform/pricing/ ; https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/ ; https://www.mediawiki.org/wiki/API:Search .

## Release verification
Run the master security suite, Atlas/mobile navigation, Help local and AI mock browser tests, Bot chat browser test, backend AI authorization/CORS/input/atomic quota/provider tests, commerce regression suites, and exact public asset allowlist. Live checks should use only synthetic non-private prompts with an already authorized owner session and no paid test purchases.
