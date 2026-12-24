# FJ learning and daily-help release

## Public paths
- /thinkgame-13/: Original daily four-mode quiz. Orbit: estimated most common; Depth: estimated rarest; Origin: oldest; Horizon: newest. Seven questions per seeded set, scores 0–700, 30/40-second round timer, local daily records, dated archive, untimed practice and copyable summary. 28 original popularity prompts use editorial weights, not actual survey responses; 21 time-order prompts use calendar years. No copied questions, visual identity or network ranked leaderboard. 
- /school/: 39 editorial course/resource entries across official universities, providers and learning organizations; each links out to the provider. Full-text combined filters, 9 results per page, browser-local saved learning and progress, user-added HTTPS links, weekly study planning, focus timer and wider-query link to Class Central. No scraped Class Central catalog, ratings, revenue claims or certificate guarantees. The provider controls access and price.
- /help-18/: Private browser-local Task breakdown, Tone editor, Tone check, Task focus, Explain, Decision helper, Time estimate, Brain dump, Cook. Task templates and granular decomposition; persisted checklists, completion, split/reset; common-language rewrite; visible wording cues; one-task focus; 15 local concept explanations plus research fallback; choice scoring; adjustable time ranges and recipe scaling. All nine use deterministic approximate logic, not a general LLM. No raw text is sent anywhere by these tools. Users can elect to copy a tailored prompt and open existing FJ Bot separately; no automated API usage or new billing.

## Reference research
- https://wonderhop.io/ (public overview and four modes)
- https://www.classcentral.com/ (public discovery, subjects, providers, collections, search and personal lists)
- https://goblin.tools/ (public overview of all nine tools)
Implementation, layouts, wording and assets are original; provider names and linked course title facts identify independent resources.

## Verification
- node --test tests/learning_help_test.mjs
- CHROMIUM_PATH=/path/to/chromium node tests/learning_help_browser.cjs
- Browser check loads all three actual route HTML files at 320, 390, 1280 widths, inspects overflow, JS errors, quiz completion, School saved courses/reload/study planner, all nine Help actions and task persistence.
- Deploy via existing central allowlist; README and tests are not required in the public artifact. The existing dark FJ shell remains intact; no authentication or payment code changes in this branch.
