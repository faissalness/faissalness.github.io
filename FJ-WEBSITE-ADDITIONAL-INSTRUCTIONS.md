When an external authorization is genuinely required, identify the exact approval screen or action, minimize the interruption, and continue all other independent work.

**Security boundaries:**

- Never ask me to paste passwords, API keys, private keys, recovery codes, or access tokens into chat.
- Never expose secrets in source code, logs, Git history, or frontend files.
- Use existing authenticated sessions and secure credential managers.
- Request only the minimum necessary permissions.
- Never bypass MFA, authentication, platform security controls, or mandatory approval.
- Never purchase services, upgrade subscriptions, or incur charges.
- Never delete production databases or user data as a shortcut.
- Never weaken security rules to make broken functionality appear operational.
- Never force-push, rewrite existing Git history, or discard existing local changes.
- Never claim that an external operation succeeded without verifying its result.

## 3. PRESERVE AND RESUME THE EXISTING PROJECT

Before changing anything:

- Inspect Git status, branches, remotes, recent commits, and uncommitted changes.
- Inspect the complete existing project structure.
- Inspect the existing Firebase and Cloudflare implementations.
- Inspect all existing tests and deployment workflows.
- Locate unfinished work from the previous agent.
- Continue the existing implementation, especially:
  - `0004_registered_email_lookup.sql`
  - `backend/worker.js`
  - Administrator account lookup.
  - Per-application permissions.

Do not rebuild the project from scratch.

Preserve working functionality, existing commits, configuration, and user data.

## 4. REGISTRATION, APPROVAL, AND AUTHENTICATION

Complete and verify:

- Registration.
- Email verification.
- Password creation.
- Login.
- Logout.
- Password reset.
- Session persistence.
- Session expiration and secure handling.
- Account approval.
- Administrator account management.

Implement automatic approval for eligible new registrations whose email username/local part ends in `fj`, case-insensitively.

Requirements:

- Verify the email address before granting approved status.
- Implement approval in trusted backend logic.
- Never trust a frontend-supplied approval flag.
- Do not confuse automatic approval with administrator privileges.
- Prevent users from granting themselves elevated permissions.
- Preserve appropriate rate limits and abuse protections.

Fix the existing error:

`Could not sign out. auth is not defined`

Fix the login problem where users who successfully create passwords cannot log in.

Verify the complete registration-to-login process using test accounts.

## 5. ADMINISTRATOR FUNCTIONALITY

Finish the administrator system.

Implement:

- Verified-account lookup.
- User approval and rejection.
- Account management.
- Per-application permissions.
- Access revocation.
- Secure role management.
- Proper administrator authorization.

Enforce permissions on the backend and in Firestore security rules.

A hidden button or frontend-only restriction does not constitute security.

Verify that unauthorized users cannot access administrator operations.

## 6. PIP, YOUR NOTES, FRIENDS, AND SHARED ACCESS

Make PIP and Your Notes usable by properly authorized users, not exclusively the site owner.

Implement and verify:

- Creating notes.
- Reading notes.
- Editing notes.
- Deleting notes.
- Uploading and retrieving attachments.
- Persistent storage.
- Sharing and access permissions.
- Friend requests.
- Accepting and rejecting friend requests.
- Access revocation.
- Correct recipient notifications.

Fix the problem where friend requests are sent but the recipient never receives them or cannot access the application.

Remove persistent and unnecessary `request sent` notifications.

Investigate and fix missing notes.

Verify data persistence across page refreshes, browser restarts, and login sessions.

## 7. TRASH / SHREDDED / RECYCLE BIN

Implement a proper Shredded/Trash function if it does not already exist.

Requirements:

- Deleted notes and attachments enter Trash.
- Items remain recoverable for 30 days.
- Users can restore items.
- Users can permanently delete items.
- Items are automatically permanently deleted after 30 days.
- Permanent deletion must include associated attachments where appropriate.
- Enforce ownership and permissions.
- Prevent unauthorized restoration, deletion, or access.
- Implement reliable scheduled expiration rather than relying on a user opening the application.

Notes and attachments must remain stored until their owner deletes them or the applicable storage limit is reached.

Do not silently discard user content.

## 8. WEBSITE DESIGN AND NAVIGATION

Restore the established website appearance and visual identity.

Fix the plain white pages, particularly:

- Choa: To the Gods.
- Meet Me.

They must follow the website's existing design language.

Ensure:

- Consistent typography.
- Consistent navigation.
- Consistent spacing and layouts.
- Responsive desktop and mobile presentation.
- Smooth transitions.
- Functional links.
- Proper loading and error states.

Remove the upward-arrow link element and replace it with `01` and `02` where appropriate.

Remove the visible `logout` text and old logout implementation.

Use the simple arrow logout control at the top-left throughout the website, with correct authentication behavior.

Do not damage existing working pages while correcting the design.

## 9. FIREBASE AND CLOUDFLARE SECURITY

Investigate and fix:

`Request not completed. Firebase blocked this action. The website access rules may need updating.`

Identify the exact failing operation before modifying permissions.

Verify:

- Firebase Authentication.
- Firestore rules.
- Firestore indexes.
- Database access.
- Cloudflare Worker authentication.
- Backend authorization.
- Application-specific permissions.
- File and attachment access.
- User ownership.
- Administrator privileges.

Test unauthorized requests as well as legitimate requests.

Preserve protection against forged tokens, unauthenticated reads, unauthorized writes, privilege escalation, and exposed source files.

Security must be enforced server-side.

## 10. COMPLETE TESTING

Run the entire available test suite.

Add missing tests.

Test at minimum:

- New registration.
- Email verification.
- Automatic approval.
- Password creation.
- Login.
- Logout.
- Session persistence.
- Password reset.
- Administrator lookup.
- Approval and rejection.
- Per-application access permissions.
- Friend requests.
- Friend acceptance and rejection.
- PIP.
- Your Notes.
- Notes creation, editing, and retrieval.
- Attachment upload and retrieval.
- Data persistence.
- Trash.
- Restoration.
- Permanent deletion.
- 30-day automatic expiration.
- Unauthorized access.
- Forged authentication.
- Mobile responsiveness.
- Desktop responsiveness.
- Broken links.
- Browser console errors.
- Backend errors.
- Production API behavior.

Do not accept a passing frontend build as proof that the entire application works.

## 11. PRODUCTION DEPLOYMENT — REQUIRED

Deploy and verify all necessary components:

1. Frontend to GitHub Pages.
2. Firebase security rules.
3. Firestore indexes.
4. Database migrations.
5. Cloudflare Worker.
6. Necessary scheduled jobs.
7. Required production configuration.

Use the existing free infrastructure.

After deployment, test the actual live website and production endpoints.

Verify that:

- Registration works.
- Login works.
- Logout works.
- Authorized users can access their applications.
- Unauthorized users are rejected.
- Friend requests work.
- Notes and attachments persist.
- Administrator permissions work.
- Trash and restoration work.
- Backend requests succeed for authorized users.
- Security protections remain effective.

Do not report deployment as complete based solely on a successful deployment command. Verify the deployed version and actual production behavior.

## 12. GIT AND CHANGE MANAGEMENT

- Preserve all existing history.
- Keep local changes safe.
- Commit completed changes with meaningful messages.
- Push normally to the existing remote when authentication permits.
- Never force-push.
- Never overwrite existing production data.
- Verify GitHub Actions and the deployed commit.
- Keep `EXECUTION_PROGRESS.md` updated.

## 13. OPTIMIZATION AND EFFICIENCY

Use Claude Sonnet 4.6 efficiently.

- Avoid unnecessary research when the existing code provides the answer.
- Avoid repeated inspections of files already understood.
- Do not produce lengthy plans instead of implementation.
- Prioritize critical broken user flows.
- Run focused tests during implementation and the full suite at completion.
- Fix related problems together where safe.
- Avoid unnecessary dependencies.
- Prefer simple, maintainable, secure implementations.
- Use free tools and infrastructure.

The fastest solution must still be secure and reliable. Do not sacrifice security for speed.

## 14. FINAL ACCEPTANCE CRITERIA

The mission is complete only when:

- All requested features are implemented.
- All critical tests pass.
- Registration and login work.
- Users receive the correct permissions.
- PIP and Your Notes work for authorized users.
- Friend requests work.
- Notes and attachments persist.
- Trash and recovery work.
- The design is consistent throughout.
- Firebase and Cloudflare are correctly configured.
- Production deployment succeeds.
- The live website has been independently tested.
- No known critical or high-severity security issue remains.

At completion, provide:

1. Exact Git commit deployed.
2. Production website URL.
3. Backend deployment URL.
4. Features completed.
5. Test results, including passed and failed counts.
6. Security verification results.
7. Confirmation of actual production functionality.
8. Any remaining non-critical limitations.

**If any acceptance criterion is unmet, the project is NOT complete. Continue working rather than declaring success.**

**FINAL DIRECTIVE: DO EVERYTHING LEGITIMATELY POSSIBLE WITH THE AVAILABLE AUTHORIZATION AND RESOURCES. FINISH, TEST, SECURE, DEPLOY, AND VERIFY THE ENTIRE FJ-WEBSITE. DO NOT VOLUNTARILY STOP AT PARTIAL COMPLETION.**