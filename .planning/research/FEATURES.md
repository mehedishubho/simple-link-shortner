# Feature Research

**Domain:** Link shortening / link management workspace (single-admin, first-party, GShort-style)
**Researched:** 2026-12-22
**Confidence:** MEDIUM (competitor lists from official product pages where fetched — Short.io features page, Dub analytics help article, Shlink homepage — cross-checked with third-party reviews; Bitly/YOURLS from official blogs/sites via search; UX guidance from multiple independent design references. Complaint-theme findings are LOW confidence.)

> Scope constraints respected per PROJECT.md (do not re-propose): single admin, no public signup, no provider integrations (Adsterra / Google link / Search.app dropped), no quota or billing, no advanced options in v1 (no custom alias, expiry input, password protection, campaign metadata), one first-party short URL per link on a configurable short domain, analytics = total clicks + rolling-30-day unique visitors (HMAC cookie, no raw IPs).
>
> "Users" here = the one client-admin. Table stakes are judged against what that admin will expect after seeing products like Bitly/Short.io/Dub and the reference screenshot.

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Create short link from valid HTTP/HTTPS destination | The core act of the product; universal across Bitly/Dub/Short.io/Shlink/YOURLS | LOW | In PRD (FR-LINK-01/02): Zod validation server-side, crypto-secure code + DB uniqueness |
| Copy full short URL with inline confirmation | Every competitor has a copy affordance on each row; copy-with-checkmark feedback is the standard pattern (toasts alone are considered worse UX) | LOW | In PRD (FR-LINK-06); use Clipboard API with selectable-text fallback; announce to AT |
| Paginated link list, newest first | All link managers paginate; PRD forbids loading all links into the browser | LOW | In PRD (FR-LINK-04/05); cursor pagination |
| Duplicate a link (new code, same destination) | Standard action in Bitly/Dub/Short.io row menus | LOW | In PRD (FR-LINK-07) |
| Edit destination URL | Standard action; marketing links change frequently | LOW | In PRD (FR-LINK-08) |
| Activate/deactivate with clearly shown status | Standard toggle; needed to retire a campaign link without deleting history | LOW | In PRD (FR-LINK-09) |
| Delete with confirmation, soft-delete | Standard; soft-delete preserves analytics and prevents code reuse accidents | LOW | In PRD (FR-LINK-10) |
| Honest redirect behavior: 302/307, deliberate not-found/gone pages, no fabricated success | User trust feature — a short link must never lie about its state | LOW–MEDIUM | In PRD (FR-REDIR-01..05); expired/disabled/deleted get intentional responses |
| Total clicks + unique visitors per link row | This is the screenshot's data columns; Bitly/Dub/Short.io all show per-link counts in the table | LOW | In PRD (FR-AN-01..03); rolling 30-day uniques via HMAC cookie is decided |
| Configurable short domain applied to new links, host-agnostic code resolution | Short.io's headline feature (multiple custom domains); the client explicitly asked for a configurable main short domain | MEDIUM | In PRD (Settings page); decision logged: existing links keep their creation-time domain |
| Favicon with neutral fallback on original URL cell | Reference screenshot shows it; PRD explicitly forbids server-side favicon fetching without SSRF protections | LOW | In PRD (§5.4); client-side Google-style favicon service is NOT approved — use neutral fallback unless a safe approach is approved |
| Search by destination URL or short code | **PRD gap.** Every competitor has search/filter (Bitly "link filters", Dub search bar, Short.io search). With campaign-scale link counts, pasting a destination to find its link is the second most-used action after creation | LOW | SQL `ILIKE` on destination + code, server-side, within existing paginated list API. Cheapest missing table-stake |
| Status filter (all / active / inactive) | **PRD gap.** Activate/deactivate without a filter makes disabled links either clutter the list or become effectively unreachable | LOW | Same list API query param; pairs with the status column already planned |
| Visible default sort + sortable key columns | Data-table UX best practice: default sort shown and visible; sorting is a baseline table affordance (Pencil & Paper, Tabulator guides) | LOW–MEDIUM | Newest-first default is planned; column sorting (created, clicks) is a small addition |
| Empty / loading / error states with retry; clipboard fallback | Baseline quality expectation; screenshot-driven product lives or dies on states | LOW | In PRD (§5.5) |
| Accessible keyboard operation, announced feedback | WCAG baseline; icon-only actions need accessible names | MEDIUM | In PRD (§9.4) |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required, but valuable.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| Privacy-first first-party analytics posture | Decided design (HMAC cookie, rolling 30-day window, no raw IPs, honest "unique ≠ humans" labeling) differentiates from Bitly-style third-party tracking; zero additional build — it is the existing analytics model, just marketed honestly in UI copy | LOW | Already decided (PRD §11 + user decisions). Copy in UI should state the definition |
| Per-link QR code download (PNG, optionally SVG) | Standard in Short.io/Bitly/Shlink; for Facebook/social campaigns that also run print/offline, QR of the short URL is expected; short domain makes codes scannable and stable | LOW–MEDIUM | Generate on demand from the composed short URL; no new data collection. v1.x candidate |
| Per-link detail view with clicks-over-time chart | Dub's core UX: clicking a link opens a time-series. For this scope a lightweight chart (total clicks and uniques over time from existing `click_events`) adds insight without the deferred rich-analytics privacy burden | MEDIUM | Uses data already recorded; no referrer/device/geo collection. v1.x candidate |
| CSV export of the links list | Data ownership for the client; Short.io/Bitly support export; cheap insurance against lock-in; shares the list API with search/filter | LOW | v1.x candidate. Export of click data can follow later with privacy review |
| Bulk actions on multi-select (activate/deactivate/delete) | Data-table best practice is bulk actions revealed on row selection; campaign admins end-of-life many links at once (Bitly bulk QR management pattern) | MEDIUM | v1.x candidate; requires selection UI + batch endpoints; keep batch size bounded |
| Link title/label column | Nearly universal in link managers (Dub, Short.io, Bitly) — many links to the same domain become indistinguishable without names | LOW | **Needs product-owner sign-off:** user decided "no campaign metadata" for v1; a title straddles that line. If approved, one nullable column, optional at creation |
| Load-validated burst redirect as a product promise | The stated core value — "dependable at social-campaign scale" — is itself the differentiator vs generic shorteners; the load-test gate makes it real rather than claimed | MEDIUM | In PRD (§9.1, load test before production sizing) |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem good but create problems — for THIS product, mostly features competitors ship that this scope deliberately excludes.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Provider output columns (Adsterra / Google link / Search.app) | Was in the original screenshot | Decided against (2026-12-22): fabricated provider behavior risk, whole provider-output subsystem dropped | Single first-party Short link column on the configured domain |
| Quota / billing / subscription UI | Screenshot showed a quota panel | User decision: no quota system or subscription type; quota enforcement also creates rejection edge states | Read-only usage summary (total links, active links) in the same panel position |
| Advanced options in v1 (custom alias, expiry input, password protection, campaign metadata) | PRD candidate options; competitors all ship them | User decision (2026-12-22): panel stays collapsed and inert in v1. Alias+expiry+password each add unique validation, redirect-path branching, and abuse surface | Basic creation flow only; redirect path still checks status/expiry defensively. Revisit as v1.x individually if the client asks |
| Public signup / multi-user teams / roles / workspaces / folders | Short.io (teams, roles), Dub (workspaces, folders), Bitly (campaigns) center on collaboration | Decided: single admin, no signup. Folder/tag hierarchies add schema, permissions, and UI complexity with one user to serve | Search + status filter + (later) title/label cover organization for one person |
| Rich analytics breakdowns (referrers, devices, countries, clickstream, date-range pickers) | Dub/Short.io headline features; tempting "just add a dimension" | PRD defers to P1 pending privacy decisions (FR-AN-06/07); each dimension needs data collection policy; clickstream at 100–150k visits/day is a storage concern; keeps hot path heavier | Keep total + rolling-30-day uniques; per-link time-series chart (no new collection) as v1.x; revisit breakdowns only after a privacy/retention review |
| Bot-aware OG interception / cloaked preview pages on the redirect | Some shorteners serve social crawlers an HTML page with OG tags on the short domain to fix preview cards | Renders HTML on the hot path (contradicts minimal redirect + "no ad interstitials" constraint); UA-sniffing is brittle; couples redirect to scraping/caching destination metadata (SSRF exposure) | Plain 302: Facebook's crawler follows the redirect and reads OG tags from the destination page (standard behavior). If preview issues arise, fixing the destination's OG tags is the honest fix |
| Device/geo/language targeting redirect rules | Shlink rule-based redirects, Short.io mobile targeting | Adds per-request decision logic to the hottest path; geo requires IP data (conflicts with no-raw-IP policy) | Not built; if iOS/Android split is ever needed, evaluate as a separate approved requirement |
| Public developer API / API-key portal | YOURLS and Shlink are API-first; enterprise expectation | Explicitly excluded (PRD §3); with one admin and no integrations there is no consumer for keys | Internal Route Handlers + server-only services remain; the UI is the only client |
| Plugin/extension architecture | YOURLS's 300+ plugin ecosystem is a selling point for self-hosters | Massive abstraction cost; single-admin product has no third-party extension demand | Keep modular-monolith service boundaries clean so features can be added directly |
| Bulk/spreadsheet link creation | Short.io bulk creation via spreadsheet | Single admin creating links one at a time; bulk import adds validation/error UX for little value | Simple UI creation; CSV export covers the "get data out" need |
| A/B testing, conversion tracking, real-time events stream | Dub's attribution platform features | Out of scope entirely — this is a link workspace, not an attribution platform | Not built |
| AI slug suggestions | Short.io AI slug generation | No value for one admin; unpredictable output; dependency cost | Crypto-secure auto codes (decided) |
| Import from other shorteners | Migration convenience (Shlink supports it) | Greenfield single-admin product; no source links exist to import | Not built; CSV export enables future migration tooling if ever needed |

## Feature Dependencies

```
[Settings: short domain config]
    └──requires──> [Host-agnostic code lookup on redirect]
                       └──requires──> [Indexed short-code schema]

[Short link column w/ Copy]
    └──requires──> [Short domain config] ──requires──> [Settings page]

[Search / status filter / sort]
    └──requires──> [Paginated list API with query params] (FR-LINK-05)

[Bulk actions] ──requires──> [Selection UI + per-action endpoints] ──requires──> [List API]

[QR code download] ──requires──> [Short URL composition from configured domain]

[Per-link time-series chart] ──requires──> [click_events recording] (FR-AN-01)

[Row click/uniques counts] ──requires──> [click_events recording] + [rolling-30d unique visitor store]

[Activate/deactivate toggle] ──requires──> [status field] ──enhances──> [redirect status check]

[Soft delete] ──enhances──> [code reuse control + historical analytics]

[CSV export] ──requires──> [List API + search/filter] (shares the same query surface)

[Trash/restore UI] (future) ──requires──> [Soft delete] (already planned)
```

### Dependency Notes

- **Copy/QR/chart all depend on the configured short domain:** URL composition must come from Settings (DB-backed), not env-only, or the short link column shows stale domains after the client changes it.
- **Search/filter/sort require the paginated list API to accept server-side query params** — design the list endpoint for this in v1 even if UI lands in v1.x, so v1.x needs no schema/API change.
- **Per-link chart requires click_events to store a usable timestamp per accepted visit** — already the PRD data model; no extra collection.
- **Status filter depends on the status toggle** (both cheap) — ship filter with or just after the toggle, otherwise deactivated links are hard to find.
- **Rich analytics conflicts with the minimal hot path + no-raw-IP policy** — any dimension beyond total/unique needs a privacy/retention review first (PRD FR-AN-06/07), so it must not be combined with redirect-path phases.

## MVP Definition

### Launch With (v1)

Aligned with the PROJECT.md Active list (already decided — listed here as the feature MVP):

- [ ] Admin sign-in (Better Auth email/password), protected routes, server-side ownership checks — the workspace is private by design
- [ ] Create link from valid HTTP/HTTPS destination, collision-resistant codes (crypto generator + DB uniqueness) — the core act
- [ ] Links table: Original URL (favicon fallback) → Short link (configured domain + Copy) → All Clicks → Unique → Actions
- [ ] Link management: newest-first paginated list, copy, duplicate, edit destination, activate/deactivate, delete with confirmation (soft-delete)
- [ ] First-party redirect: 302/307, status/expiry checked defensively, deliberate not-found/gone responses, host-agnostic code resolution, no external calls on the hot path
- [ ] Click analytics: total clicks + rolling-30-day unique visitors (HMAC first-party cookie, no raw IPs)
- [ ] Settings page: profile, theme (light/dark/system), short domain setup
- [ ] Dashboard usage summary (total links, active links) replacing the screenshot's quota panel
- [ ] Empty/loading/failure states, clipboard fallback, responsive + accessible UI
- [ ] Redirect-path load test (p50/p95/p99, error rate, connections) before production sizing

### Add After Validation (v1.x)

- [ ] Search by destination/short code — trigger: link count past ~1 page; cheapest gap-closer
- [ ] Status filter (active/inactive) — trigger: first deactivated link makes the gap visible
- [ ] Per-link QR download (PNG, then SVG) — trigger: client asks for offline/print distribution
- [ ] Per-link detail view with clicks-over-time chart — trigger: client wants "when did this campaign perform"
- [ ] CSV export of links — trigger: client wants data out / backup
- [ ] Bulk actions on selection — trigger: repeated end-of-life of many links at once
- [ ] Link title/label — trigger: product-owner approval that a title is not "campaign metadata"; schema-ready (nullable column) so it needs no migration pain

### Future Consideration (v2+)

- [ ] Rich analytics (referrers, devices, countries, date ranges, CSV of events) — only after the privacy/retention review the PRD gates it behind
- [ ] Trash/restore UI on top of soft-delete — trigger: accidental-deletion incidents
- [ ] Custom not-found/deactivated destination page — trigger: client wants branded error experience
- [ ] Import from other shorteners — only if the client arrives with existing links

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Create + redirect + copy (core loop) | HIGH | MEDIUM | P1 |
| Links table (screenshot fidelity, single Short link column) | HIGH | MEDIUM | P1 |
| Total + rolling-30d uniques | HIGH | MEDIUM | P1 |
| Activate/deactivate/edit/duplicate/delete | HIGH | LOW | P1 |
| Configurable short domain (Settings) + host-agnostic resolution | HIGH | MEDIUM | P1 |
| Usage summary replacing quota panel | MEDIUM | LOW | P1 |
| States + accessibility + responsive | HIGH | MEDIUM | P1 |
| Search (destination/code) | HIGH | LOW | P2 |
| Status filter + column sorting | MEDIUM | LOW | P2 |
| Per-link QR download | MEDIUM | LOW–MEDIUM | P2 |
| Per-link clicks-over-time view | MEDIUM | MEDIUM | P2 |
| CSV export of links | MEDIUM | LOW | P2 |
| Bulk actions | MEDIUM | MEDIUM | P2 |
| Link title/label | MEDIUM | LOW | P2 (pending sign-off) |
| Rich analytics breakdowns | MEDIUM | HIGH | P3 (privacy-gated) |
| Trash/restore UI | LOW | LOW | P3 |
| Custom 404 destination | LOW | LOW | P3 |

**Priority key:**
- P1: Must have for launch
- P2: Should have, add when possible (v1.x)
- P3: Nice to have, future consideration (v2+)

## Competitor Feature Analysis

| Feature | Bitly | Dub | Short.io | Shlink / YOURLS (self-hosted) | Our Approach |
|---------|-------|-----|----------|-------------------------------|--------------|
| Custom short domains | Branded domains (paid) | Yes | Multiple domains per account (core feature) | Shlink: multiple domains per instance | Yes — one configurable main domain via Settings, host-agnostic resolution (v1) |
| Search/filter links | Link filters incl. QR-attached filter | Search bar + faceted filters | Yes | Shlink CLI/API listing | v1 table lacks it — add search + status filter in v1.x (P2, LOW cost) |
| Tags / folders / workspaces | Campaigns, channels | Tags 2.0 multi-tagging, folders, workspaces | Tags, bundles, teams | Shlink tags | NOT BUILT — single admin; search/filter suffices (anti-feature here) |
| QR codes | Generator + scan tracking, bulk QR | Yes | PNG/SVG/PDF, customization | Shlink built-in QR | v1.x: per-link PNG download (P2) |
| Analytics depth | Clicks, scans, campaign analytics | Time-series + facets (referrers, geo, devices, UTM), events stream, CSV export | Locations/OS/browser/referrer/times + clickstream | Shlink: visits + geolocation | Total + rolling-30d uniques only; lightweight per-link time-series as v1.x; breakdowns privacy-gated (P3) |
| Custom alias | Yes | Yes | Yes | Yes (Shlink) | v1: NO (decided — advanced options inert); auto crypto codes only |
| Expiry / password / device targeting | Expiration management | Expiry, device/geo targeting | Expiration, password, mobile targeting | Shlink validity windows, max visits, rule-based redirects | v1: NO (decided); redirect path still checks status/expiry defensively; schema keeps door open |
| Bulk actions | Bulk QR management | Yes | Spreadsheet/API bulk create | Shlink bulk via API | v1.x: bulk activate/deactivate/delete on selection (P2) |
| Import/export | Export on paid tiers | Yes | Import & export links | Shlink import from other services | v1.x CSV export of links (P2); no import (greenfield) |
| API | Public API (paid) | Full API | Free API | API-first (Shlink, YOURLS) | NO public API (excluded); internal Route Handlers only |
| Teams / multi-user | Enterprise seats | Workspaces, partners | Teams with roles | YOURLS public/private mode | Single seeded admin, no signup (decided) |
| Social preview handling | Standard redirect | OG handling | Cloaking options | Plain redirect | Plain 302 — crawler reads destination OG tags; no interception (anti-feature here) |
| Honesty/posture | 3rd-party tracking | Attribution platform | Marketing suite | Privacy self-hosted | Privacy-first first-party analytics, honest "unique ≠ humans" labeling |

## Sources

- Short.io official features page (fetched directly): https://short.io/features — domains, tags, bundles, statistics dimensions, QR PNG/SVG/PDF, bulk creation, teams, import/export (HIGH — official product page)
- Dub official analytics help article (fetched directly): https://dub.co/help/article/dub-analytics — time-series, facets, filters, date ranges, CSV export, events stream (MEDIUM-HIGH — official)
- Dub tags/analytics blog + third-party review: https://dub.co/blog/introducing-tags ; https://www.rebrandly.com/blog/dub-co-review (MEDIUM)
- Bitly official blog on link filtering: https://bitly.com/blog/simplifying-your-bitly-experience-filtering-and-settings ; G2 features list: https://www.g2.com/products/bitly/features (MEDIUM)
- Shlink official site (fetched via redirect to https://getshlink.org/) + reviews: https://linuxhandbook.com/blog/shlink-review ; https://faun.dev/toolbox/shlink-vs-yourls ; https://shlink.io/documentation/advanced/dynamic-rule-based-redirects-system (MEDIUM)
- YOURLS official site: https://yourls.org (MEDIUM)
- Open Graph protocol + Meta sharing docs: https://ogp.me ; https://developers.facebook.com/documentation/sharing/webmasters (MEDIUM — official specs)
- Redirect/preview behavior guides: https://shortlen.com/blog/301-vs-302-redirects ; https://reslug.com/guides/link-previews-and-short-links (MEDIUM — multiple independent guides agree)
- Data table UX best practices: https://www.pencilandpaper.io/articles/ux-pattern-analysis-enterprise-data-tables ; https://www.tabulator.info/blog/data-table-ui-design ; https://uxpatterns.dev/patterns/data-display/table ; https://www.setproduct.com/blog/data-table-ui-design (MEDIUM)
- Copy-button/clipboard patterns: https://developer.chrome.com/docs/modern-web-guidance/guides ; https://www.reddit.com/r/webdev/comments/1fzi1ht/toasts_are_bad_ux (MEDIUM)
- Complaint themes (LOW): r/selfhosted project megathread Apr 2026; Chhoto URL positioning ("no unnecessary features") — anecdotal, no authoritative catalog found

---
*Feature research for: single-admin first-party link workspace (GShort-style)*
*Researched: 2026-12-22*
