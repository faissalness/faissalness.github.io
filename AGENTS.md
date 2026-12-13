# FJ WEBSITE — MASTER IMPLEMENTATION INSTRUCTIONS

Repository: C:\Users\faiss\OneDrive\Desktop\FJ-website
Live website: https://faissalness.github.io
GitHub: https://github.com/faissalness/faissalness.github.io
Firebase project: fj-website-384fd
Cloudflare Worker: fj-api.jimyass.workers.dev

THIS IS AN IMPLEMENTATION ASSIGNMENT.
Do not merely produce a plan, review, or list of suggestions.
Inspect the actual repository, make working changes, and test them.
Make reasonable decisions autonomously. Do not ask the user questions.

GLOBAL RULES:
- Total project budget: ZERO. Use existing free services and local tools only.
- Never activate billing, purchase credits, or configure paid APIs.
- Never read, print, copy, expose, or commit private credentials.
- Preserve existing FJ authentication and user data.
- Preserve /meet/, /gods/, /pip/ and Ground Zero owner/admin restrictions.
- Never use git reset --hard, git clean, force-push, or destructive rewrites.
- Do not deploy or push from feature-worker branches.
- The integration stage is responsible for final merging and publishing.
- Preserve third-party licences and notices.
- Use the existing architecture where practical.
- Add real backend authorization where required, not frontend-only hiding.
- Make all pages mobile-responsive and accessible.
- Do not claim features work unless implemented and tested.

=========================================================
A. PIP + NOTES — COMPLETE SOCIAL PLATFORM REDESIGN
=========================================================

Completely redesign the existing /pip/ and Notes experience using
Bluesky-style social interaction logic, but with original FJ branding,
original layouts, and original assets.

Implement:
- Home timeline and Following timeline.
- Discover and search.
- User profiles and editable profile information.
- Chronological social feeds and pagination/refresh.
- Posts, threaded replies and conversations.
- Likes, reposts and quote posts.
- Follow and unfollow relationships and existing +Pal functionality.
- Notifications, mentions, hashtags and sharing.
- Emoji/reactions where appropriate.
- Private Notes and drafts.
- Controlled conversion of private Notes into public posts.
- Clear public/private visibility controls.
- Profile photos and persistent avatars throughout the interface.
- Correct avatar in the cursor/profile UI after login.
- Graceful fallbacks for missing profile photographs.
- Responsive mobile and desktop interface.
- Secure data persistence and server-side authorization.

Preserve existing data and FJ login.
Do not replace the existing identity system with a new one.
Do not expose private Notes or private profiles.

=========================================================
B. JIMYASS 06 — FUTURISTIC CAR MARKETPLACE
=========================================================

Create a new page at /jim-yass-06/ and a homepage entry.

Homepage entry:
- On user click, play an original engine-rev sound with the
  requested "khan khan khan" effect.
- Add a futuristic animation.
- Include mute and reduced-motion controls.

Page:
- Futuristic car enthusiast animation near the top.
- Functional car marketplace.
- Registered users can browse advertisements.
- Only the actual site owner can create, edit, publish, and delete ads.
- Enforce owner-only permissions on the backend.
- Multiple advertisement photographs.
- Car price and specifications.
- Photo galleries.
- Search and filters.
- Comments.
- Request-a-quote/request-to-buy functionality inside the ad.
- Send requests to the owner without exposing private email credentials.
- Validate input and prevent spam.
- Responsive design.

=========================================================
C. COINTOSS 07 — CLIENT-SIDE FAIR COIN
=========================================================

Create a new page at /coin-toss-07/.

Requirements:
- No backend and no account requirement.
- Realistic gold coin graphic with HEADS and TAILS.
- 3D flipping animation.
- Original or properly licensed coin-flip sound.
- Use crypto.getRandomValues() for the outcome.
- Use unbiased rejection sampling for a genuinely fair 50/50 result.
- Never use Math.random() to determine the outcome.
- Custom HEADS/TAILS labels.
- Adjustable animation speed.
- Standard, currency and emoji themes.
- Session history and counts.
- Shareable URL parameters.
- Responsive interface.
- No advertising.

=========================================================
D. EQUB 08 — ETHIOPIAN/ERITREAN ROSCA PLATFORM
=========================================================

Create a new page at /equb-08/ and a navigation entry.

Groups:
- Sequential names: Group 1, Group 2, Group 3, etc.
- Browse, create and join groups.
- Pseudonymous participation.
- No KYC requirement.
- Clearly disclose anonymity limitations.
- Fixed contribution amount.
- Daily, weekly and monthly schedules.
- Maximum member count.
- Password-protected rooms.
- Creator is initial administrator.
- Administrator can transfer ownership.
- Approve/remove members before a cycle locks.
- Rules, metadata, schedules, rotation queue and pool ledger.

Rotation:
- Every active member contributes in each round.
- One member receives the pool per round.
- Every member receives the pool once before a new cycle.
- Use secure unbiased randomness for the first payout order.
- Use CoinToss-style cryptographic randomness, commitment/reveal
  and public verification where practical.
- Lock the order for the cycle.
- Allow a member vote to reset order for later cycles.
- Do not claim protection against a malicious administrator.

Communication:
- Group-specific posts, comments and chat integrated with PIP/Notes.
- Room members can communicate inside their group.

Payments:
- Do not create custody, escrow, bank credential collection,
  invented bank transfers, or claims of automated real-money payouts.
- Build a non-custodial coordination ledger.
- Record contribution evidence/payment receipts.
- Allow recipient acknowledgement.
- Deadline resolver calculates due amounts and records confirmation.
- Show payout status and outstanding contributions.
- FJ platform fee remains ZERO.
- Explain external payment fees, peer trust and risks.

=========================================================
E. SHARED FJ EXPERIENCE AND SITE NAVIGATION
=========================================================

Integrate the new pages into the existing homepage/navigation.
Maintain a consistent original FJ visual identity.
Ensure profile/avatar consistency and persistent login state.
Keep all existing routes functional.
Fix broken layouts and responsive regressions.
Ensure new features can navigate between one another.

=========================================================
F. SECURITY, COPYRIGHT AND CODE QUALITY
=========================================================

- Add proprietary FJ copyright and All Rights Reserved notices.
- Preserve all third-party licence notices.
- Do not remove files without proving they are unnecessary.
- Keep secrets out of public repository files.
- Validate untrusted user input.
- Check authorization on all protected operations.
- Add tests for permissions and important interactions.
- Review dependencies and exposed endpoints.
- Check accessibility and keyboard navigation.

=========================================================
G. PRIVATE USER MANUAL
=========================================================

The final integration agent must create:

Desktop file:
FJ-WEBSITE-USER-MANUAL.pdf

It must explain:
- Every major page and feature.
- Exact project file paths.
- How to edit each major section.
- How to manage homepage entries and navigation.
- How PIP, Notes, profiles and notifications work.
- How the car marketplace is administered.
- How CoinToss works.
- How Equb groups and rotations work.
- Authentication and security controls.
- Deployment and troubleshooting.

The manual is PRIVATE.
Do not publish it in the public GitHub repository.

=========================================================
H. COMPLETION REQUIREMENTS
=========================================================

The final integration agent must:
1. Merge all completed worker branches.
2. Merge the latest origin/main safely.
3. Resolve conflicts without discarding valid work.
4. Implement missing functionality itself.
5. Run the available build, test, lint and security checks.
6. Fix failures and rerun checks.
7. Create the private PDF manual.
8. Deploy any required Firebase/Cloudflare components using
   existing authenticated free entitlements only.
9. Prepare the final integration commit.
10. Write an honest FJ-READY.json completion report.

The report must include:
- all_features_implemented
- all_tests_passed
- security_audit_passed
- worker_branches_integrated
- manual_pdf_created
- deployment_ready
- remaining_blockers

Do not report completion while required functionality remains missing.
