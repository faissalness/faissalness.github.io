# FJ learning and daily-help release

## Public paths
- /thinkgame-13/: Original daily four-mode quiz. Orbit: estimated most common; Depth: estimated rarest; Origin: oldest; Horizon: newest. Seven questions per seeded set, scores 0–700, 30/40-second round timer, local daily records, dated archive, untimed practice and copyable summary. 28 original popularity prompts use editorial weights, not actual survey responses; 21 time-order prompts use calendar years. No copied questions, visual identity or network ranked leaderboard.
- /school/: 39 editorial course/resource entries across official universities, providers and learning organizations; each links out to the provider. Full-text combined filters, 9 results per page, browser-local saved learning and progress, user-added HTTPS links, weekly study planning, focus timer and wider-query link to Class Central. No scraped Class Central catalog, ratings, revenue claims or certificate guarantees. The provider controls access and price.
- /help-18/: Original matte-black, icon-rail workspace with nine tools: Magic ToDo (manual and generated task trees, edit/add/remove, task estimates, local list tabs, categories, undo/redo, drag and keyboard reorder, file import/export, Markdown/CSV/iCalendar tasks, print), Formalizer (14 tone presets, intensity, favorites and comparison), Judge (multi-message conversation, tone interpretation, suggested reply), Taskmaster (shared ToDo or separate focus list, timer, progress, next, skip, breakdown), Professor (simplicity), Consultant (tradeoffs, score options), Estimator (difficulty), Compiler (action extraction, editable tasks, send to Magic ToDo), and Chef (ingredients, servings, restrictions, send steps to Magic ToDo). Lists and favorites are browser-local with import/export rather than server sync. No commercial templates or third-party assets copied. Existing v1 list records migrate locally.
- Optional cloud AI runs through FJ's existing authenticated worker; no text is sent until the user explicitly enables cloud AI and submits an action. The verified Firebase email account is required, request limits and privacy validation apply, and a visible local fallback handles unavailable/quota errors. FJ Help exact origin and CORS are enforced; AI output is untrusted text, and AI task items remain fully editable. No paid calls, credentials in code, or silent cloud submissions.

## Reference research
- https://wonderhop.io/ (public overview and four modes)
- https://www.classcentral.com/ (public discovery, subjects, providers, collections, search and personal lists)
- https://goblin.tools/ (public overview of all nine tools; public ToDo, Formalizer, Judge, Taskmaster, Professor, Consultant, Estimator, Compiler, Chef interfaces researched individually).
Implementation, layouts, wording and assets are original; provider names and linked course title facts identify independent resources.

## Verification
- node --test tests/learning_help_test.mjs
- CHROMIUM_PATH=/path/to/chromium node tests/learning_help_browser.cjs
- Browser check loads all three actual route HTML files at 320, 390, 1280 widths, inspects overflow, JS errors, quiz completion, School saved courses/reload/study planner, all nine Help actions and task persistence.
- node help-18/help.test.mjs tests exact-origin transport, verified email, consent, request length and privacy checks, free quota and AI provenance.
- CHROMIUM_PATH=/path/to/chromium node help-18/help-browser-test.cjs tests 27 responsive route/tool layouts and synthetic worker responses (no real Firebase or AI request), editable persistent task lists, timers, export, compiler transfer, consent and fallback.
- Deploy via existing central allowlist including help.css and ai.mjs; README and tests are not public assets. FJ shell and payment code are unchanged by this UI work.
