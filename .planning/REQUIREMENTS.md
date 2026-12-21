# Requirements: Gshort — Link Management Workspace

**Defined:** 2026-12-22
**Core Value:** A signed-in admin can create a short link from any valid HTTP/HTTPS destination, and that link redirects visitors to its destination dependably — fast, correct, and honest about its state — at social-campaign scale.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Authentication

- [ ] **AUTH-01**: Admin can sign in with email/password using the single seeded account (no public signup path exists)
- [ ] **AUTH-02**: Dashboard and Settings routes require an authenticated session and redirect unauthenticated visitors to sign-in
- [ ] **AUTH-03**: Every server-side read and mutation verifies ownership via the authenticated session; client-supplied user IDs are never trusted
- [ ] **AUTH-04**: Admin can log out, which invalidates the active session

### Links

- [ ] **LINK-01**: Admin can create a link from a valid HTTP/HTTPS destination, trimmed and validated on both client and server (Zod 4 `httpUrl` semantics); empty, malformed, and non-HTTP(S) schemes are rejected
- [ ] **LINK-02**: System generates collision-resistant, URL-safe short codes with a cryptographically secure generator backed by a database uniqueness constraint
- [ ] **LINK-03**: Admin can optionally give a link a title/label (nullable; no other metadata in v1)
- [ ] **LINK-04**: Admin can list only their own links, newest first by default, with cursor pagination (never loading all links into the browser)
- [ ] **LINK-05**: Admin can search links by destination URL or short code (server-side)
- [ ] **LINK-06**: Admin can filter the list by status (all / active / inactive)
- [ ] **LINK-07**: Admin can sort the list by created date and click count, with the default sort visible
- [ ] **LINK-08**: Each row shows the original URL with a favicon (neutral fallback when unavailable; no server-side fetching of destinations), visually truncated with full value accessible
- [ ] **LINK-09**: Admin can copy the full first-party short URL (composed on the configured domain) with accessible success/failure feedback and a selectable-text fallback when the clipboard is unavailable
- [ ] **LINK-10**: Admin can duplicate a link — same destination and title, new unique code
- [ ] **LINK-11**: Admin can edit a link's destination URL and title after server-side validation; the link ID and short code are preserved
- [ ] **LINK-12**: Admin can activate/deactivate a link, with the current status clearly shown
- [ ] **LINK-13**: Admin can delete a link after confirmation (soft-delete; the short link stops working)
- [ ] **LINK-14**: Creation success updates the list without a full page refresh, errors preserve the input, and duplicate submissions are prevented
- [ ] **LINK-15**: Dashboard shows real usage statistics — total links and active links — in the panel position of the reference screenshot's quota summary

### Redirect

- [ ] **REDIR-01**: A valid active short code resolves to its stored destination on any host that routes to the app (host-agnostic code lookup)
- [ ] **REDIR-02**: Redirect behavior checks link status and expiry first, then issues a temporary redirect (302 default) with `Cache-Control: private, no-store`
- [ ] **REDIR-03**: Unknown codes return a deliberate not-found response; deactivated, expired, and deleted codes return intentional unavailable/gone responses — never a fabricated success
- [ ] **REDIR-04**: Redirect resolution performs no external API calls, no destination fetching, and no expensive metadata/geo lookups inline
- [ ] **REDIR-05**: Redirect destination is taken solely from the stored link record, never from untrusted query parameters

### Analytics

- [ ] **AN-01**: The system records valid redirect visits as insert-only click events (no hot-row counter updates), tagging bot/crawler requests
- [ ] **AN-02**: The dashboard displays total clicks per link
- [ ] **AN-03**: The dashboard displays unique visitors per link using a rolling 30-day window on a first-party cookie identifier stored only as a keyed hash (no raw IPs; unique ≠ human labeling)
- [ ] **AN-04**: Analytics failure never redirects a visitor to an untrusted destination or exposes internal errors

### Settings

- [ ] **SET-01**: Admin can configure the main short domain from the Settings page; it applies to newly created links while existing links keep their creation-time domain
- [ ] **SET-02**: Admin can set a theme preference (light / dark / system)
- [ ] **SET-03**: Admin can edit basic profile information supported by the auth implementation

### Dashboard & States

- [ ] **UI-01**: The links table matches the reference layout with column order: Original URL → Short link (with Copy) → All Clicks → Unique → Actions, each action icon-labeled and tooltiped (duplicate, edit, activate/deactivate, delete)
- [ ] **UI-02**: Loading (skeleton), empty ("create your first link"), and error-with-retry states exist; deactivated, deleted, and expired links are visibly distinct
- [ ] **UI-03**: Mobile/tablet layouts preserve access to all table fields and actions (horizontal scroll or readable card layout)
- [ ] **UI-04**: Full keyboard operation, accessible names on all icon-only buttons, announced copy/error feedback, adequate contrast in light and dark themes, reduced-motion respected

### Performance

- [ ] **PERF-01**: The redirect path is load-tested (p50/p95/p99 latency, error rate, database connection usage) at the defined social-burst profile, and results are documented before production sizing is approved

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Link Productivity

- **PROD-01**: Per-link QR code download (PNG, then SVG) of the composed short URL
- **PROD-02**: Per-link detail view with clicks-over-time chart built from existing click events
- **PROD-03**: CSV export of the links list
- **PROD-04**: Bulk actions on multi-select (activate/deactivate/delete)
- **PROD-05**: Trash/restore UI on top of soft-delete

### Platform

- **PLAT-01**: Custom branded not-found/expired destination page
- **PLAT-02**: Rich analytics breakdowns (referrers, devices, countries, date ranges) — privacy/retention review required first
- **PLAT-03**: Import from other shorteners

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Subscription/billing UI | PRD §3 exclusion; user confirmed "no quota system or subscription type" (2026-12-22) |
| Affiliate Commission dashboard | PRD §3 exclusion |
| Developer API portal / API-key UI | PRD §3 exclusion; the UI is the only client |
| Support/help-center | PRD §3 exclusion |
| Adsterra integration / ad redirect chains | Dropped during initialization (2026-12-22); no interstitials, timers, popups, or forced redirects |
| Google link / Search.app link provider columns | Replaced by single first-party Short link column (2026-12-22) |
| Quota/entitlement system | User decision (2026-12-22); usage stats shown instead |
| Advanced options (custom alias, expiry input, password protection, campaign metadata) | User decision (2026-12-22): panel stays collapsed and inert in v1; redirect still checks status/expiry defensively |
| Public registration / multi-user / teams / workspaces / tags-folders | Single seeded admin; search/filter/sort/title cover organization for one person |
| Redis / BullMQ | Deferred until measured load justifies them; Postgres-only validated with ~3 orders of magnitude headroom |
| Bot-aware OG interception / cloaked preview pages | Renders HTML on the hot path; plain 302 lets crawlers read destination OG tags |
| Device/geo/language redirect targeting | Hot-path decision logic; geo conflicts with no-raw-IP policy |
| Bulk/spreadsheet link creation | Little value for a single admin; creation is one-at-a-time |
| AI slug suggestions / A/B testing / conversion tracking | Out of scope — link workspace, not attribution platform |
| Server-side favicon/metadata fetching of destinations | SSRF exposure (PRD §5.4); neutral fallback or client-side-only approaches only |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| AUTH-01 | Phase 1 | Pending |
| AUTH-02 | Phase 1 | Pending |
| AUTH-03 | Phase 1 | Pending |
| AUTH-04 | Phase 1 | Pending |
| LINK-01 | Phase 2 | Pending |
| LINK-02 | Phase 2 | Pending |
| LINK-03 | Phase 2 | Pending |
| LINK-04 | Phase 2 | Pending |
| LINK-05 | Phase 5 | Pending |
| LINK-06 | Phase 5 | Pending |
| LINK-07 | Phase 5 | Pending |
| LINK-08 | Phase 2 | Pending |
| LINK-09 | Phase 2 | Pending |
| LINK-10 | Phase 3 | Pending |
| LINK-11 | Phase 3 | Pending |
| LINK-12 | Phase 3 | Pending |
| LINK-13 | Phase 3 | Pending |
| LINK-14 | Phase 2 | Pending |
| LINK-15 | Phase 5 | Pending |
| REDIR-01 | Phase 2 | Pending |
| REDIR-02 | Phase 2 | Pending |
| REDIR-03 | Phase 2 | Pending |
| REDIR-04 | Phase 2 | Pending |
| REDIR-05 | Phase 2 | Pending |
| AN-01 | Phase 3 | Pending |
| AN-02 | Phase 3 | Pending |
| AN-03 | Phase 3 | Pending |
| AN-04 | Phase 3 | Pending |
| SET-01 | Phase 4 | Pending |
| SET-02 | Phase 1 | Pending |
| SET-03 | Phase 4 | Pending |
| UI-01 | Phase 3 | Pending |
| UI-02 | Phase 5 | Pending |
| UI-03 | Phase 5 | Pending |
| UI-04 | Phase 5 | Pending |
| PERF-01 | Phase 6 | Pending |

**Coverage:**
- v1 requirements: 36 total
- Mapped to phases: 36
- Unmapped: 0 ✓

---
*Requirements defined: 2026-12-22*
*Last updated: 2026-12-22 after roadmap creation (traceability mapped)*
