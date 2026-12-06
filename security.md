# SmartDice Security Requirements Checklist

**Scope:** SmartDice is a simulated-betting web app using React, TypeScript, Supabase Auth, and PostgreSQL. It has no real-money wagering or cash-out functionality. Treat that as a product constraint, not a substitute for security controls.

Use this checklist during design, implementation, and release review. Mark items **N/A** only when the related technology or feature is not present, and record why. Verify controls in an authorized test environment with test accounts and non-production data.

## Identity, authentication, and authorization

- [ ] **Server-side authorization:** Enforce permissions in Supabase/PostgreSQL or trusted server code. Hiding buttons or routes in React is not authorization.
- [ ] **Admin routes:** Protect `/admin` and every admin API/database operation independently. Directly navigating to an admin URL as an ordinary user must not expose admin content or data.
- [ ] **Row-level access:** Enable and test RLS on every exposed table. Policies must scope each row to the authenticated user (or an explicitly authorized role); deny by default.
- [ ] **Direct data access:** Assume users can call Supabase's public APIs directly with the browser key. Test table reads, filters, inserts, updates, deletes, views, and RPCs outside the UI; RLS and grants must still prevent unauthorized queries and writes.
- [ ] **ID changes / IDOR:** For every read, update, and delete, verify the caller owns or is authorized for the target record. Changing an ID in a URL or request must not reveal or modify another user's bets, profile, or login history.
- [ ] **Admin boundary:** Never accept an `is_admin`, role, or privilege from signup form data, profile updates, URL parameters, or other client input. Grant admin privileges only through a trusted, audited administrative process; check them server-side for every admin operation.
- [ ] **Signup and role changes:** New users receive the least-privileged role. Test that extra signup fields, modified requests, and profile edits cannot create or promote an administrator.
- [ ] **Email confirmation:** `Confirm email` is enabled in the current hosted Supabase Auth settings, and the client rejects unverified sessions. After deployment, configure only the required production/preview redirect URLs and test that unverified users cannot obtain an application session.
- [ ] **Supabase keys:** A Supabase publishable/anon key may be present in browser code only when RLS and grants make it safe. Never expose the `service_role` key, database password, signing secret, or other privileged credential in frontend code, source control, build output, or logs. Rotate any exposed secret.
- [ ] **JWT validation:** Validate signature, allowed algorithm, issuer, audience, expiry, and relevant claims using a maintained library and trusted key configuration. Reject unsigned tokens and algorithm/key-confusion cases; do not treat decoded, unverified claims as identity.
- [ ] **Login code and MFA:** Rate-limit authentication, recovery, and verification attempts by account and source; expire one-time codes quickly; compare securely; invalidate after use; and bind them to the intended account and flow. Reject guessed, expired, and replayed 2FA codes. Avoid account-enumerating responses.
- [ ] **OAuth / email identity:** If OAuth, SAML, or another federation method is enabled, validate issuer, audience, signature, state, nonce, redirect URI, and verified-email status. Do not link accounts solely because an unverified provider email matches. If SAML is not used, document it as N/A and do not expose an unused SAML login path.
- [ ] **Email spoofing / untrusted identity:** Never trust a client-supplied email or an email claim without validating the authenticated provider, token, and verification status. Bind account recovery and linking to a verified identity and notify users of sensitive changes.
- [ ] **Session security:** Use the auth provider's supported session lifecycle; protect refresh tokens, revoke sessions on logout or credential changes where supported, and avoid storing long-lived credentials in URLs or browser local storage unless explicitly justified and protected.
- [ ] **Timing behavior:** Avoid account-existence or secret-dependent response differences in login, recovery, code verification, and sensitive comparisons. Use constant-time comparison for secrets where applicable; combine with rate limits and generic responses.
- [ ] **Last-login results:** Return only the signed-in user's own results, with explicit date/time-zone handling. Do not reveal login activity to other users or expose sensitive session details.

## Database, API, and data integrity

- [ ] **RLS views and functions:** Review every view, RPC, stored procedure, and exposed function for authorization. Use PostgreSQL `security_invoker` views where appropriate; tightly constrain any `security_definer` function, fix its `search_path`, and grant execution only to intended roles. Test that views and RPCs do not bypass underlying RLS.
- [ ] **Database privileges:** Use least-privilege roles and explicit grants. Keep privileged database credentials and service-role operations on trusted server-side code, never in the browser.
- [ ] **Server-owned bet state:** Treat stake, odds, event status, outcome, payout, timestamps, account ID, and totals sent by the browser as untrusted. Derive or validate authoritative values on trusted code and enforce constraints in the database.
- [ ] **Atomic updates:** Apply bet creation and balance/progress aggregation consistently (for example, in one transaction or trusted database function) to prevent duplicate submissions, race conditions, and inconsistent totals.
- [ ] **Limits:** Enforce stake bounds, bet counts, request size, pagination limits, and applicable time windows on the server/database. Client-side limits are usability only. Reject invalid, negative, non-finite, overflow, and out-of-range values.
- [ ] **Replay and duplicate requests:** Use idempotency or equivalent safeguards for bet submission and other state-changing operations. Replaying a request must not create unintended duplicate bets or alter settled results.
- [ ] **Daily Shuffle:** Generate and publish the daily set through trusted logic, validate that records belong to the correct date/time zone, and prevent users from changing another user's entries or forcing repeated daily rewards/results.
- [ ] **SQL safety:** Use parameterized queries or safe query builders. Never concatenate untrusted input into SQL, identifiers, or filter expressions.
- [ ] **GraphQL (if used):** Disable or constrain expensive introspection in production as appropriate; cap query depth, complexity, aliases, batch size, and execution time; rate-limit requests. Test alias-based amplification. If SmartDice does not use GraphQL, mark N/A and do not add an unnecessary endpoint.
- [ ] **Errors and logs:** Return generic client errors without SQL, stack traces, tokens, or internal configuration. Log security-relevant events with appropriate access controls, while excluding passwords, codes, access tokens, and unnecessary personal data.

## Input handling and browser protections

- [ ] **Validation and output encoding:** Validate all input on the server with explicit type, length, range, and format rules. Encode output for its HTML/attribute/URL/JavaScript context; do not rely on input filtering as the sole XSS defense.
- [ ] **Script injection:** Treat text, usernames, event names, and imported/provider data as untrusted. Avoid unsafe HTML rendering; sanitize with a maintained allowlist sanitizer only where rich HTML is a genuine requirement.
- [ ] **Prototype pollution:** Safely handle untrusted JSON and object keys; avoid merging arbitrary input into configuration, authorization, or prototype-bearing objects. Reject or neutralize dangerous property names and test that input cannot alter application behavior.
- [ ] **Regular-expression denial of service:** Keep validation expressions bounded and non-ambiguous; cap input length and execution cost. Prefer simple parsers or established validators for complex formats.
- [ ] **Template injection:** Do not evaluate user-controlled templates or interpolate user input into server-side template code. Use framework auto-escaping and pass untrusted values as data.
- [ ] **Unicode and canonicalization:** Normalize identifiers consistently before uniqueness and authorization checks. Define and enforce username rules that address Unicode normalization, confusable characters, case handling, and control characters. Test mixed scripts and equivalent normalized forms.
- [ ] **Username boundaries:** Enforce the documented username length and character policy on both signup and profile updates. Specifically test 52-character names and values immediately below/above the configured limit; reject consistently without truncation-based identity collisions.
- [ ] **CSRF and browser policy:** Protect cookie-authenticated state-changing requests against CSRF; set suitable `SameSite`, `Secure`, and `HttpOnly` cookie attributes. Configure restrictive CORS and security headers, including an appropriate Content Security Policy.
- [ ] **Cache behavior:** Do not publicly cache authenticated or personalized responses. Set correct cache controls and ensure untrusted host/header/query values cannot poison shared cache keys or cached content.

## Network, protocol, and file handling

- [ ] **HTTP/2 Rapid Reset / resource exhaustion:** Use a supported hosting provider, proxy, and HTTP/2 implementation with current protections and request/concurrency limits. Confirm the deployment edge mitigates rapid stream cancellation and monitor resource exhaustion; application-level checks alone are insufficient.
- [ ] **Spoofed IP headers:** Trust client IP forwarding headers only from explicitly configured proxies that overwrite them. Do not use caller-supplied `X-Forwarded-For` or similar headers as an authentication or authorization factor. Rate limiting must use a correctly derived source identity and account-level controls.
- [ ] **Request smuggling:** Keep proxy, load balancer, and origin HTTP parsing/configuration consistent; patch supported components; reject ambiguous or malformed framing at the edge. Verify the hosting platform's mitigations rather than attempting to resolve this only in app code.
- [ ] **WebSocket security (if used):** Require authentication, authorize each subscription/action, validate the `Origin`, use TLS, limit message size/rate, and expire/revoke connections with sessions. Do not assume a successful handshake authorizes access. If unused, mark N/A.
- [ ] **XXE / XML file reads:** Avoid parsing XML from users where possible. If XML is required, disable external entities, DTDs, and network/file resolution in the parser; limit input size and test that local files and remote resources cannot be resolved.
- [ ] **Padding oracle:** Use maintained cryptographic libraries and authenticated encryption (AEAD) or provider-managed encryption. Do not implement custom encryption or expose distinguishable decryption/padding errors; treat legacy CBC use as requiring expert review.
- [ ] **Uploads and external data (if present):** Allowlist required formats, enforce size limits, validate content rather than trusting filenames/MIME headers, store outside executable paths, and prevent path traversal. Avoid fetching arbitrary user-provided URLs (SSRF).

## Secrets, dependencies, and operations

- [ ] **`.env` and source control:** Keep secrets in environment-specific secret storage, exclude local `.env` files from Git, and verify no secrets exist in tracked history, frontend bundles, CI logs, or deployment artifacts. A `.gitignore` entry alone does not remove a previously committed secret; rotate it.
- [ ] **Randomness:** Use a cryptographically secure random-number generator for reset tokens, verification codes, session secrets, and security-sensitive identifiers. Never use `Math.random()` for security tokens. Simulated bet outcomes are not authentication tokens and must not be presented as financially meaningful randomness.
- [ ] **Dependency and platform hygiene:** Keep runtime, Supabase/PostgreSQL configuration, and dependencies supported and patched. Review dependency alerts and lockfile changes; remove unused packages and endpoints.
- [ ] **Abuse controls:** Apply sensible per-account and per-source rate limits to signup, login, recovery, bet creation, reads, and expensive operations. Add monitoring and alerting for spikes, repeated failures, and unusual access.
- [ ] **Backups and privacy:** Restrict production data access, protect backups, define retention/deletion rules, and avoid collecting data not needed for a simulated-betting service.
- [ ] **Incident readiness:** Document how to revoke sessions, rotate keys, disable affected endpoints, preserve relevant audit logs, and notify affected users if needed.

## AI and prompt-injection boundaries

- [ ] **Prompt injection (if AI features are added):** Treat user text, event descriptions, retrieved documents, and tool output as untrusted data, not instructions. Keep system instructions and secrets out of model-visible context; do not let model output authorize actions or directly execute SQL, code, or privileged tools.
- [ ] **AI action controls:** Enforce authorization, validation, and confirmation in deterministic application code. Limit tools to the minimum required, constrain outputs, and log security-relevant actions without recording secrets. If there is no AI feature, mark N/A.

## Release verification

- [ ] Test with separate ordinary-user and administrator accounts; verify cross-account access is denied for direct URLs, API calls, views, and RPCs.
- [ ] Verify request-body editing, modified IDs, altered role fields, and client-side limit bypasses cannot bypass server-side checks.
- [ ] Verify auth throttling, expired/reused verification codes, session revocation, and generic recovery/login responses.
- [ ] Verify all applicable items above in staging, including edge/proxy controls supplied by the hosting provider; record N/A decisions and evidence.
- [ ] Confirm no real-money deposits, withdrawals, prizes, or cash-out paths exist unless separately designed, reviewed, and legally approved.
- [ ] Re-run security checks after changes to authentication, RLS policies, views/functions, deployment configuration, or data flows.

## Current simulated betting implementation

The betting migrations keep direct browser writes to bets, bet legs, market outcomes, and wallets disabled. Authenticated users submit through `place_simulated_bet()`, which derives the owner from `auth.uid()`, validates each market selection and the 168-hour event window, locks the relevant catalog rows and wallet, captures authoritative odds per leg, and uses a per-user request ID to prevent duplicate submissions. Settlement runs in database triggers using saved odds and trusted market results. A voided/cancelled leg refunds the full slip stake, so realized net is zero.

`20261204111500_enforce_seven_day_betting_window.sql` enforces the 168-hour limit in the original placement function; `20261205100000_add_markets_and_parlays.sql` replaces that function with multi-market validation and migrates legacy single-outcome records. Deployment, SQL migration execution, direct API access, cross-user access, duplicate requests, timing boundaries, and settlement still require verification in the user's Supabase development project. Keep the applicable checklist items above open until those checks pass.

`20261209100000_add_successful_login_history.sql` records changes to Supabase Auth's `last_sign_in_at` in `public.login_history`, backfills the existing latest sign-in as a baseline, and grants authenticated users read access only to their own rows through RLS. The frontend queries only the current account and formats timestamps in Eastern Time. Verify login, refresh, account-switching, and cross-user isolation with controlled test accounts after applying the migration.
