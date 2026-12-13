# FJ-WEBSITE — MASTER PROJECT INSTRUCTIONS

URGENT: Complete the FJ-website project using the available Claude/GPT weekly quota. Work continuously and prioritize implementation over discussion. Do not stop after planning, partial fixes, or explanations.

PROJECT:
`C:\Users\faiss\OneDrive\Desktop\FJ-website`

## IMPORTANT

- Resume from the exact existing local repository and inspect all current changes first.
- Continue the unfinished administrator and permissions implementation, including the existing `0004_registered_email_lookup.sql` and `backend/worker.js` changes.
- Preserve all existing commits, uncommitted work, working features, and deployment configuration.
- Do not reset, overwrite, force-push, rebuild from scratch, or discard existing work.
- Do not ask me questions. Make sensible, secure decisions and document assumptions.
- Do not use paid services or parallel agents.
- Use the available Claude/GPT quota. Avoid wasting it on lengthy plans or repeated explanations.
- Work through the entire task list, test each feature, fix failures, and continue until the project is genuinely usable.

## REQUIRED WORK

### 1. REGISTRATION AND LOGIN

- Automatically approve eligible new accounts whose email username ends in `fj`, while retaining email verification and secure server-side authorization.
- Fix registration, password creation, login, logout, session persistence, and password reset.
- A user who successfully creates a password must be able to log in.
- Fix the error: `Could not sign out. auth is not defined`.
- Verify the complete process with newly registered accounts.

### 2. ADMINISTRATION

- Finish administrator account lookup and per-application permissions.
- Ensure approval and access permissions are enforced by Firebase/Firestore rules and trusted backend logic, not merely hidden frontend controls.
- Ensure the administrator can manage users and permissions.

### 3. PIP, YOUR NOTES AND FRIENDS

- Make PIP and Your Notes accessible to properly authorized users other than the site owner.
- Fix friend requests so recipients actually receive them and can accept or reject them.
- Ensure accepted friends receive the intended access.
- Remove persistent or leftover `request sent` notifications.
- Fix missing notes and ensure notes and attachments persist across sessions and reloads.

### 4. DATA RETENTION AND TRASH

- Notes and attachments in Notes, PIP and Your Notes must persist until the owner deletes them or storage limits are reached.
- Implement a Shredded/Trash/Recycle Bin function if missing.
- Deleted items must remain recoverable for 30 days before permanent deletion.
- Implement restore, permanent deletion, and automated expiration safely.
- Enforce ownership and permissions on every operation.

### 5. VISUAL DESIGN

- Restore the proper existing website design and visual identity.
- Redesign the plain white pages, including “Choa: To the Gods” and “Meet Me”, so they match the rest of the website.
- Make navigation, layouts, typography, spacing, responsiveness, and transitions consistent.
- Remove the upward-arrow link element and replace it with `01` and `02` as appropriate.
- Remove the visible word `logout` and its current functionality.
- Use the simple arrow logout control at the top-left, consistently site-wide, with correct working logout behavior.

### 6. SECURITY AND TESTING

- Test registration, verification, login, logout, session persistence, approval, admin permissions, friend requests, PIP, notes, attachments, trash, restoration, and permanent deletion.
- Test both authorized and unauthorized users.
- Do not weaken Firebase rules to make errors disappear.
- Fix `Firebase blocked this action` by identifying the actual failing operation and correcting its authorization/rules/backend implementation.
- Test all production-facing Worker and Firestore operations.
- Check for data loss, permission escalation, broken links, console errors, and mobile/desktop layout problems.

### 7. DEPLOYMENT

- Run the complete available test suite.
- Fix failing tests and add missing tests.
- Deploy the frontend, Firebase rules/indexes and Cloudflare Worker where authentication permits.
- Verify the actual production website after deployment.
- If authentication blocks a deployment, finish all local work and clearly identify the exact remaining authorization step. Never claim deployment succeeded unless verified.

## WORK METHOD

- First inspect Git status, branches, recent commits, existing code, tests, and unfinished changes.
- Establish a prioritized checklist and update `EXECUTION_PROGRESS.md`.
- Implement the highest-priority broken user flows first.
- Continue through every requirement without waiting for me.
- Run tests after each major implementation and the full suite at the end.
- Commit completed work with descriptive commits, preserving all prior history.
- Push normally only if authentication works; never force-push.
- Keep `EXECUTION_PROGRESS.md` updated so another agent can resume exactly where you stop.

Do not stop at the first obstacle. Investigate it, implement the safest working solution, and continue.

## COMPLETION EXPECTATION

The objective is a fully functioning, secure, tested, and deployed FJ-website—not merely code changes or a partial implementation. Follow the additional mandatory requirements in `FJ-WEBSITE-ADDITIONAL-INSTRUCTIONS.md` as part of this same project specification. Do not declare completion until the actual production website has been tested against the acceptance criteria in both files.
