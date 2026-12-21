# Product Requirements Document (PRD)

**Project:** GShort-style link management application  
**Document status:** Draft for GSD discovery  
**Version:** 0.1  
**Primary reference:** `docs/reference/dashboard-reference.png`  
**Target stack:** Next.js 16.5.3, TypeScript, PostgreSQL, Drizzle ORM, Zod 4, Better Auth  

> This PRD captures the visible dashboard, the stated short-link use case, and the agreed technical direction. It does not invent undocumented provider contracts. GSD Core should use this document as product context, research the open questions, assign requirement IDs, and generate the implementation roadmap.

---

## 1. Product overview

Build a responsive, authenticated URL-shortening and link-management application. A user can submit a destination URL, create a short link, copy the available link outputs, and manage links from a single dashboard. The dashboard should closely follow the supplied screenshot's layout and interaction model while omitting the Subscription, Affiliate Commission, Developer API, and Support sections.

The application is expected to support a traffic planning assumption of approximately **100,000–150,000 short-link visits per day**. This is a capacity target to validate through load testing, not a promise that a particular server configuration will meet it. Facebook/social traffic may arrive in bursts, so peak concurrency and redirect latency matter more than the daily average alone.

The user has also described an **“Adstree” shortening/redirect use case**. This may be a typo or shorthand for **Adsterra**, but that is not confirmed. A check of Adsterra's official 2026 guide describes its Smart Direct Link as a URL-only monetization ad unit requested from a publisher account; a click sends the visitor to an advertising offer/landing page, and the guide explicitly discusses social traffic. This is materially different from a conventional URL-shortening API. GSD must ask whether the intended service is Adsterra, inspect the actual publisher account/API documentation, and determine whether the app should use a publisher-provided SmartLink as a configured target or whether another integration is intended. Do not assume the app can programmatically create SmartLinks, preserve a user's original destination after an ad click, or insert an ad timer/interstitial/popup. See [Adsterra's official Direct Link Monetization guide](https://adsterra.com/blog/guide-for-working-with-direct-links/) (published July 9, 2026).

## 2. Product goals

1. Make creating a short link fast and straightforward.
2. Provide a clear dashboard for finding and managing a user's links.
3. Expose the provider-specific output columns shown in the reference: **Google link** and **Search.app link**.
4. Track total clicks and unique visitors using a documented definition.
5. Provide a lightweight, dependable redirect path.
6. Keep the first deployment operationally simple while preserving a clear path to Redis and background workers if measured traffic requires them.
7. Keep the implementation secure, testable, and maintainable as a modular monolith.

## 3. Non-goals and explicit exclusions

Do not build or display the following in the initial product:

- Subscription or billing pages, navigation, checkout, or plan management.
- Affiliate Commission dashboard or affiliate/referral management.
- Developer API portal, API-key management UI, or public API documentation interface.
- Support/help-centre navigation, ticketing, or support portal.
- Microservices as the initial architecture.
- Redis or BullMQ as mandatory first-release infrastructure.
- Ad interstitials, countdown pages, popups, forced redirects, or ad scripts unless the Adstree requirements are explicitly verified and approved.
- Fabricated Google or Search.app URLs or mocked claims that a provider integration is working.

The quota/plan summary visible in the screenshot may remain as read-only account entitlement information. It must not link to or imply a Subscription section.

## 4. Users and permissions

### 4.1 Primary user

An authenticated account owner who creates and manages their own short links.

### 4.2 Authorization rules

- Users may list, view, edit, duplicate, activate/deactivate, and delete only links they own.
- Every server-side read and mutation must verify ownership using the authenticated session.
- Never trust a client-supplied `userId` as the authorization source.
- The first version does not require an admin dashboard unless GSD discovers a concrete operational need. Administrative quota configuration may be environment- or database-backed without exposing a user-facing billing workflow.

### 4.3 Authentication assumptions

Use Better Auth unless repository inspection or GSD research identifies a stronger reason to choose another established option. Email/password is a candidate baseline. Email verification, password reset delivery, social login, and public sign-up policy require decisions during discovery because they depend on product policy and an email provider.

## 5. Product experience and UI requirements

The screenshot is a visual and functional reference, not evidence of hidden backend APIs. Preserve its information hierarchy, restrained styling, and compact workspace.

### 5.1 Header

The header contains:

- Brand mark and configurable wordmark (working name: Gshort.net; branding must be configurable).
- **My links** as the primary workspace navigation item.
- **Settings**.
- Logout icon action.
- Theme toggle.

The header must not contain, link to, or reserve space for Subscription, Affiliate Commission, Developer API, or Support.

### 5.2 Main heading and link creation form

Display:

- Eyebrow: `Devsroom · SIMPLE LINK WORKSPACE`.
- Heading: `Create your short link`.
- Description: `Paste a destination, shorten it and manage everything below.`
- URL input placeholder: `https://example.com/your-long-link`.
- Round primary action with a scissors icon and accessible name/tooltip `Shorten link`.
- Checkbox labelled **Advanced options**.

Creation behavior:

- Trim input and validate on both client and server.
- Accept only valid `http:` and `https:` destination URLs.
- Reject empty, malformed, `javascript:`, `data:`, `file:`, and other unsupported schemes.
- Show loading/pending state and prevent duplicate submissions.
- Preserve the user's input after validation or server errors.
- On success, update the link list without a full page refresh and provide copy access to every successfully generated output.
- Show a useful inline error or toast on failure.

The screenshot does not show the expanded Advanced options panel. GSD should discover which options are required. Candidate options include custom alias, expiry, password protection, and campaign metadata, but these are **not committed requirements** until approved. The basic creation flow must work with Advanced options collapsed and empty.

### 5.3 Link management panel

A white rounded panel below the creation form contains:

- Eyebrow: `LINK MANAGEMENT`.
- Title: `Your links`.
- Quota/validity summary on the right.
- Total links count.
- Links table.



All quota, date, and plan values must come from real account entitlement/configuration data. Screenshot values are examples only. If entitlement data is not ready, development data must be labelled as mock/demo and must never be presented as real production data. There is no subscription management flow in this product scope.

### 5.4 Links table

Desktop column order must match the screenshot:

1. Original URL
2. Google link
3. Search.app link
4. All Clicks
5. Unique
6. Actions

**Original URL**

- Show a favicon if safely and reliably available; otherwise show a neutral fallback icon.
- Show the destination URL, visually truncated without altering its stored/copied value.
- Show hostname and created date as secondary text.
- Provide full URL access through a details view, title, or tooltip.
- Do not fetch arbitrary destination URLs from the server just to obtain favicons or metadata without explicit SSRF/egress protections. A neutral fallback is acceptable.

**Google link** and **Search.app link**

- Show the corresponding provider mark, full provider URL in the underlying data, a truncated visual representation, and a **Copy** action.
- Copy the complete URL and announce success/failure accessibly.
- Support explicit states such as available, pending, unavailable, and failed.
- Do not generate placeholder URLs and do not label the application's own URL as a provider URL.
- The official API/URL-generation contract for each provider is an open discovery item. Keep provider adapters isolated from core link creation.

**All Clicks**

- Count valid visits that reached the redirect handler and were successfully accepted by the analytics policy.
- Label/caption may use `ALL CLICKS` as in the screenshot.

**Unique**

- Count distinct pseudonymous browser identifiers according to the approved uniqueness window and policy.
- Label/caption may use `UNIQUE` as in the screenshot.
- Do not imply that a unique browser identifier equals a unique human.

**Actions**

The screenshot visually suggests four icon actions. Use the following conventional mapping, each with a tooltip and accessible name:

- Duplicate: create a new link record with the same destination and a new unique code; provider outputs must be newly generated if supported.
- Edit: open an editor for the destination. Preserve the link ID and code unless a separately approved alias workflow changes it.
- Activate/deactivate: change whether the short link can redirect. Show the current status clearly.
- Delete: confirm before deletion and explain that the short link will stop working. Prefer a soft-delete record so code reuse and historical analytics remain controlled.

### 5.5 Empty, loading, and failure states

Include:

- Initial page loading and table skeleton.
- Empty state with a prompt to create the first link.
- List/API error with retry.
- Provider unavailable/error state that does not erase the core link.
- Clipboard unavailable state with a selectable full URL fallback.
- Disabled, deleted, and expired link states.
- Link quota reached state with a clear explanation and no Subscription link.
- Responsive mobile layout that preserves access to all table fields and actions.

### 5.6 Settings page

The Settings page is intentionally small. Candidate initial contents:

- Basic profile information supported by the auth implementation.
- Theme preference (light, dark, system).
- Optional timezone/display preference if needed for dates.
- shortn domain setup
- Sign-out access may remain in the header.

Do not add billing, affiliate, developer API, support, or provider-secret management screens.

## 6. Functional requirements

Requirement priorities: **P0** = required for first usable release; **P1** = important but can follow core functionality; **Discovery** = needs research/approval before it can be made an implementation commitment.

### 6.1 Authentication and ownership

- **FR-AUTH-01 (P0):** Users can sign in using the approved authentication flow.
- **FR-AUTH-02 (P0):** Protected dashboard routes require an authenticated session.
- **FR-AUTH-03 (P0):** Each link is associated with its owner.
- **FR-AUTH-04 (P0):** Server-side authorization prevents cross-user access and mutation.
- **FR-AUTH-05 (P1):** Logout invalidates the active session.
- **FR-AUTH-06 (Discovery):** Decide public registration, email verification, password reset, and any social login requirements.

### 6.2 Link creation and management

- **FR-LINK-01 (P0):** An authenticated user can create a link from a valid HTTP/HTTPS destination.
- **FR-LINK-02 (P0):** The system generates a collision-resistant, URL-safe short code using a cryptographically secure generator and a database uniqueness constraint.
- **FR-LINK-03 (P0):** Link creation applies the owner's configured link quota atomically.
- **FR-LINK-04 (P0):** The user can list only their own links, newest first by default.
- **FR-LINK-05 (P0):** The list supports pagination/cursor loading; never require loading all links into the browser.
- **FR-LINK-06 (P0):** The user can copy the full first-party short URL.
- **FR-LINK-07 (P0):** The user can duplicate a link using a new code.
- **FR-LINK-08 (P0):** The user can edit the destination URL after server-side validation.
- **FR-LINK-09 (P0):** The user can activate/deactivate a link.
- **FR-LINK-10 (P0):** The user can delete a link after confirmation; deletion behavior is consistent and documented.
- **FR-LINK-11 (Discovery):** Define the fields and semantics of Advanced options.
- **FR-LINK-12 (Discovery):** Define custom alias policy, reserved codes, and code length if custom aliases are included.

### 6.3 Provider outputs

- **FR-PROV-01 (P0 UI):** The dashboard has distinct Google link and Search.app link columns.
- **FR-PROV-02 (P0):** The app stores provider output status separately from the core first-party link.
- **FR-PROV-03 (P0):** Provider failure does not delete or invalidate the core first-party link.
- **FR-PROV-04 (P0):** Provider failures are visible and never represented as successful output.
- **FR-PROV-05 (Discovery):** Verify official Google link-generation requirements, API availability, permissions, and terms.
- **FR-PROV-06 (Discovery):** it will be ownder domain .
- **FR-PROV-07 (Discovery):** Verify the exact role of Adstree and whether it is a link destination, API-based shortener, monetization redirect, or another service.

### 6.4 Redirect behavior

- **FR-REDIR-01 (P0):** A valid active short code resolves to its stored destination/approved redirect target.
- **FR-REDIR-02 (P0):** Redirect behavior checks link status and expiry before issuing a redirect.
- **FR-REDIR-03 (P0):** Unknown codes return a deliberate not-found response/page.
- **FR-REDIR-04 (P0):** Disabled, deleted, or expired codes do not redirect; use an intentional unavailable/gone response.
- **FR-REDIR-05 (P0):** Redirects use a temporary status (302/307) by default so later destination/status changes are honored.
- **FR-REDIR-06 (P0):** Redirect resolution does not call an external provider API or perform expensive metadata/geo lookups inline.
- **FR-REDIR-07 (Discovery):** Define the approved Adstree redirect chain and whether an interstitial is required. No ad behavior is enabled by default.
- **FR-REDIR-08 (P1):** Configure a dedicated short-link hostname separately from the dashboard origin when needed.

### 6.5 Analytics

- **FR-AN-01 (P0):** The system records valid redirect visits.
- **FR-AN-02 (P0):** The dashboard displays total clicks per link.
- **FR-AN-03 (P0):** The dashboard displays unique visitors per link using the documented policy.
- **FR-AN-04 (P0):** Analytics failure must not redirect a visitor to an untrusted destination or expose internal errors.
- **FR-AN-05 (Discovery):** Approve the uniqueness window and cookie/identifier retention.
- **FR-AN-06 (Discovery):** Approve raw event retention, privacy notice, and deletion behavior.
- **FR-AN-07 (P1):** Add richer reporting (date ranges, referrers, devices, country) only after privacy and product requirements are defined.

### 6.6 Quota and settings

- **FR-QUOTA-01 (P0):** The dashboard displays configured total quota, used count, remaining count, and validity date when available.
- **FR-QUOTA-02 (P0):** Quota enforcement is server-side and atomic under concurrent submissions.
- **FR-QUOTA-03 (P0):** Quota display is informational; no Subscription page or billing flow is provided.
- **FR-SET-01 (P1):** A minimal Settings page supports the approved user preferences.
- **FR-SET-02 (P1):** Light, dark, and system theme modes are supported if feasible with the selected UI primitives.

## 7. Data and domain requirements

Suggested core entities:

- Authentication entities managed by Better Auth's supported PostgreSQL/Drizzle integration.
- `links`: owner, short code, destination, status, lifecycle timestamps, optional expiry, click counters if used.
- `link_provider_outputs`: provider key, output URL, provider reference, status, error category, timestamps.
- `click_events`: one row per accepted redirect visit with privacy-minimized fields.
- `link_unique_visitors`: one row per link and pseudonymous visitor key, protected by a unique constraint.
- `user_entitlements` or equivalent: configured link quota and validity metadata, without a billing/subscription workflow.
- `user_preferences`: theme/timezone or other approved settings if not stored by auth.

PostgreSQL is the source of truth. Drizzle schema and version-controlled migrations define the database shape. Unique constraints and indexes must be enforced in the database, not only in application code.

Detailed proposal: `docs/DATA-MODEL.md`.

## 8. API and application routes

Use Next.js App Router. Prefer a single consistent server boundary for data mutations; the initial recommendation is REST-style Route Handlers for link APIs, with server-only domain services behind them.

Suggested routes:

- `/` — redirect authenticated users to `/links`; route unauthenticated users to the sign-in flow.
- `/links` — authenticated main dashboard.
- `/settings` — authenticated settings.
- `/login` — sign-in page and any approved registration flow.
- `/api/auth/[...all]` — Better Auth handler if Better Auth is selected.
- `POST /api/links` — create a link.
- `GET /api/links` — list the authenticated user's links with pagination.
- `GET /api/links/:id` — retrieve one owned link where required.
- `PATCH /api/links/:id` — update destination and/or status.
- `POST /api/links/:id/duplicate` — duplicate with a new code.
- `DELETE /api/links/:id` — delete according to the approved soft-delete policy.
- `GET /:code` (or route on the dedicated short domain) — resolve and redirect.

Validate request bodies and query parameters with Zod on the server. Return predictable status codes and structured error responses. Do not expose provider credentials or raw external provider error payloads.

## 9. Non-functional requirements

### 9.1 Performance and capacity

- Plan for 100,000–150,000 redirect visits/day as a stated workload assumption.
- The corresponding average is approximately 1.16–1.74 visits/second; this is not a peak-load estimate.
- GSD must establish a burst factor and concurrent request test profile based on expected Facebook/social campaign behavior.
- Keep the redirect code path small: indexed short-code lookup, minimal status/expiry checks, minimal click persistence, then 302/307.
- No external API calls, geolocation enrichment, or heavy dashboard work on the redirect path.
- Add a load test for redirect p50/p95/p99 latency, error rate, database connections, write throughput, and analytics correctness.
- Do not choose VPS CPU/RAM solely from the daily average. Benchmark the actual app and database on target infrastructure.

### 9.2 Reliability

- PostgreSQL is the durable source of truth.
- Migrations are version-controlled and applied intentionally.
- Link code uniqueness is enforced in PostgreSQL.
- Provider outages do not prevent the core first-party link from being saved.
- A redirect should still be returned if optional provider integrations are down.
- Any later background event pipeline must be durable and idempotent; do not use untracked fire-and-forget promises as a production queue.

### 9.3 Security

- Authenticate all dashboard data and mutations.
- Enforce ownership in the server/domain layer.
- Use secure session cookie settings supported by Better Auth.
- Validate destinations on the server and permit only HTTP/HTTPS.
- Generate short codes with a cryptographically secure random source.
- Apply abuse controls to registration, login, and link creation. Do not place an aggressive per-visitor limit on normal redirects.
- Keep secrets server-only and validate environment variables.
- Use parameterized SQL/Drizzle queries.
- Prevent open redirect manipulation through untrusted query parameters.
- Avoid server-side requests to arbitrary destination hosts unless SSRF protections and explicit requirements exist.
- Do not store raw IP addresses by default.
- Set appropriate security headers and protect mutations against the threats relevant to the chosen auth/session architecture.

### 9.4 Accessibility and responsive design

- Semantic navigation, headings, labels, buttons, tables, and dialogs.
- All icon-only buttons need accessible names and keyboard focus indicators.
- Keyboard operation for advanced options, copy actions, menus, dialogs, theme toggle, and navigation.
- Announce important success/error feedback to assistive technologies.
- Adequate contrast in light/dark themes; respect reduced-motion preferences.
- Desktop uses the six reference columns; tablet/mobile use horizontal scrolling or a readable card layout rather than compressing columns.

### 9.5 Observability

Log structured application errors without secrets or full sensitive URLs where avoidable. Monitor:

- Redirect request rate, latency, and error rate.
- PostgreSQL connection pool usage and query latency.
- Click-event persistence failures and analytics lag.
- Provider success/failure rates after integrations are implemented.
- Cache hit ratio and queue depth only after Redis/queue are introduced.

## 10. Recommended initial technical stack

| Area | Decision |
|---|---|
| Framework | Next.js 16.5.3 App Router |
| Language | TypeScript, strict mode |
| Runtime | Node.js runtime for database/redirect handlers unless a route is intentionally edge-compatible |
| Package manager | pnpm |
| Database | PostgreSQL |
| ORM/migrations | Drizzle ORM + Drizzle Kit |
| Validation | Zod 4 |
| Authentication | Better Auth, subject to GSD verification |
| Styling | Tailwind CSS |
| UI primitives | shadcn/ui or existing accessible equivalents |
| Forms | Native form handling; React Hook Form only if complexity justifies it |
| Tests | Vitest for unit/integration; Playwright for E2E |
| Cache/queue | No Redis/BullMQ in initial baseline; add only when justified by tests or required functionality |
| Architecture | Modular monolith |

## 11. Analytics uniqueness proposal

Proposed default for GSD to validate:

- Issue a random first-party visitor identifier cookie from the short-link hostname.
- Store only a keyed hash/HMAC of the visitor identifier in analytics tables.
- A unique visitor is a distinct browser identifier per link over the approved lifetime window; it is not a claim about a distinct person.
- Cookie deletion, private browsing, and multiple devices can affect the estimate.
- Avoid raw IP storage by default. If network-derived signals are later requested, complete a privacy and retention review first.

## 12. Acceptance summary

The first release is acceptable only when:

1. The screenshot-based `/links` workspace is implemented responsively.
2. The four excluded navigation areas are entirely absent.
3. A signed-in user can create, list, copy, duplicate, edit, deactivate/reactivate, and delete owned short links.
4. A first-party short code redirects correctly and honors status and expiry.
5. Total and unique click counts are recorded using the documented policy.
6. Provider output columns accurately show real success/failure/unconfigured states.
7. Quota limits are enforced server-side and the quota summary uses real configuration/data.
8. Cross-user access is prevented and covered by tests.
9. Core unit, integration, and end-to-end tests pass.
10. Redirect load and burst testing is completed and its results documented before production sizing is approved.
11. Adstree and provider-specific behavior is either verified and implemented or explicitly shown as not yet integrated; it must not be fabricated.

See `docs/ACCEPTANCE-CRITERIA.md` for a testable checklist and `docs/OPEN-QUESTIONS.md` for decisions GSD must resolve.

## 13. Product metrics

Initial metrics to instrument:

- Link creation success/failure rate.
- Redirect success/error rate.
- Redirect latency percentiles.
- Total accepted clicks and unique browser identifiers.
- Provider-output generation success/failure, once enabled.
- Quota rejections.
- Authentication and abuse-prevention events.

Do not add product analytics that collects unnecessary personal data. Define the event retention policy before production.

## 14. GSD instruction

Use `/gsd-new-project` and this PRD as source context. GSD should:

1. Inspect the repository and current versions/configuration before changing files.
2. Research Next.js 16.5.3, Better Auth, Drizzle/PostgreSQL, Zod 4, provider requirements, Adstree, and security/performance concerns using official sources where available.
3. Turn P0/P1/Discovery statements into versioned requirements with IDs.
4. Challenge unclear or contradictory assumptions rather than silently inventing behavior.
5. Create and maintain its own `.planning/PROJECT.md`, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `.planning/STATE.md`, config, and research artifacts according to the installed GSD Core version.
6. Present unresolved product decisions before implementation phases depend on them.
7. Produce a phased plan and wait for the user's approval at the normal GSD checkpoint.

Do not manually pre-create GSD-managed planning artifacts in this documentation pack.
