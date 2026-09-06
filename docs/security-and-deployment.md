# Security and deployment

## Before publishing

1. Rotate any real credentials previously committed in `.env`: database access, SMTP credentials, JWT signing secret and other service credentials. The files are now ignored and removed from the Git index, but earlier commits and copies still contain them. History cleanup requires coordination with repository collaborators; it was not performed automatically.
2. Preserve and plan migration for `MESSAGE_ENCRYPTION_KEY`: changing it without re-encrypting existing messages makes them unreadable. Back up and verify recovery before a key migration.
3. Remove legacy pending plaintext email-verification records in the deployment database under your normal change process. Existing pending registrations and reset links intentionally stop working with the new format; their TTLs expire them, but backups may retain old values.
4. Back up the database. Run `node scripts/checkApplicationIndex.js` read-only to report duplicate active applications. Resolve any conflicts intentionally, then run with `--apply`. It never deletes duplicates for you. Fresh databases create the constraint from the model.
5. Use a supported MongoDB replica set with authentication/TLS, private Redis and ClamAV, and working SMTP. The local Compose stack is intentionally development-only.
6. Set a real HTTPS `FRONTEND_URL`, a long random `JWT_SECRET`, and persistent 64-hex-character message key. Set `TRUST_PROXY_HOPS` only to the actual trusted proxy topology; trusting arbitrary forwarded headers defeats IP throttling.
7. Build frontend with the actual `VITE_API_URL`. Serve `frontend/dist` over HTTPS with history fallback to `index.html`. Serve versioned assets with immutable caching and HTML with revalidation. Do not publish the Vite development server.
8. Run smoke checks for registration/email delivery, login/logout, password reset, uploading clean and infected test fixtures using the scanner's documented testing procedure, ownership denials, and account deletion in a disposable staging dataset.

## Implemented controls

- New passwords use bcrypt cost 12, minimum 12 characters and a 72-byte UTF-8 maximum. Password composition rules are not required. Existing users can still sign in with an older password and upgrade it.
- Registration stores only a password hash and keyed PIN digest. PINs come from `crypto.randomInt`. Verification attempts increment atomically; resending never extends expiry or resets attempts.
- Authentication/email throttles are database-backed and shared across processes. Email sends have a one-minute cooldown. Database failures fail closed for throttled endpoints.
- Access JWTs last 15 minutes, with an 8-hour absolute refresh ceiling, fixed issuer/audience/algorithm, and database session-version checks. Logout signs out all sessions; password changes/resets revoke old sessions. Client-side bearer tokens remain in sessionStorage, so XSS prevention and CSP remain important.
- Reset tokens are random and stored as SHA-256 digests; transactional consumption prevents reuse. User JSON serialization excludes credentials and internal security state even when the password was loaded explicitly.
- CV and avatar signatures/extensions are checked; uploads fail closed when ClamAV cannot return an explicit clean result. A signature check is not a complete file-format verifier. Parser limits and scanner operational monitoring remain important for hostile documents.
- API responses set nosniff, frame denial, no-referrer, restrictive CSP and no-store. Production adds HSTS. Configure equivalent frontend-host headers; API CSP does not protect a separately hosted SPA.

Suggested SPA host CSP (substitute the actual API origin):

```text
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://YOUR-API-ORIGIN; connect-src 'self' https://YOUR-API-ORIGIN; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'
```

The SPA still uses inline styles, so its style policy permits them. Deploy CSP in report-only mode first if your hosting/assets differ; resolve violations rather than broadening script access.

## Data lifecycle

Account deletion removes the account, its jobs/applications, associated conversations/messages/files, related notifications/saved jobs/profile views/reports, and pending authentication records in one MongoDB transaction. GridFS metadata and chunks are removed together. Surviving job counters are recalculated. Failure rolls back the deletion. Deleting a conversation also removes the other participant's copy; communicate this policy before collecting real user data. Backups and short-lived hashed throttle counters follow their own expiry/retention policies.

The static privacy/terms pages are product drafts, not proof of legal compliance. Adapt them to your actual controller identity, operating countries, retention/backups, processors, contact methods and rights-request process before collecting real data. This project does not claim WCAG, ASVS or legal certification.

## Operations

Monitor error rates, API latency, database connectivity, scanner availability/signature age and failed emails. `/api/health` reports database readiness, not the health of every dependency. Configure process supervision and tested database restore procedures. Run dependency audits regularly; a clean audit is a point-in-time package check, not a penetration test.

Create administrators with `ADMIN_EMAIL` and `ADMIN_PASSWORD` environment variables and `node scripts/createAdmin.js`; no built-in password is supplied or printed.
