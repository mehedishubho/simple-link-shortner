# Phase 1: Foundation & Authenticated Shell - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-22
**Phase:** 1-Foundation & Authenticated Shell
**Areas discussed:** Signed-out routing, Admin seeding & session, Theme mechanics, Shell scope & stub, Sign-in screen details, Setup screen details, Logout confirmation, Mobile header scope

---

## Signed-out routing

| Option | Description | Selected |
|--------|-------------|----------|
| Redirect to sign-in | `/` immediately forwards signed-out visitors to the sign-in page | ✓ |
| Minimal public placeholder | Small public page at `/` with app name + Sign in link | |
| Redirect to /dashboard | `/` forwards signed-in admins to /dashboard; root is an entry alias | ✓ |
| Keep `/` as its own page | Distinct page at `/` for signed-in admins (nothing planned for v1) | |
| /sign-in | Matches Better Auth docs conventions | ✓ |
| /login | Shorter, common alternative | |
| Sign-in page | Logout ends at the sign-in form, no redirect chain | ✓ |
| Root `/` | Logout sends to `/`, which forwards per earlier answers (extra hop) | |
| Redirect to /dashboard when signed in | Already-authenticated admins never see the form | ✓ |
| Show the form anyway | Form renders regardless; simpler guard logic | |
| Themed 404 page | Honest not-found page for unknown paths | ✓ |
| Auth-aware catch-all | Unknown paths redirect by auth state; hides typos | |
| Standalone page | Sign-in renders without app header/nav | ✓ |
| Inside the app shell | Sign-in wrapped in full shell with nav visible | |
| Silent redirect | Expired session bounces to /sign-in with no notice | ✓ |
| Redirect + expiry notice | Same redirect with "Your session expired" state carried through | |

**User's choice:** All recommended options; routing fully locked (8 decisions, D-01…D-08).
**Notes:** Roadmap already locks "return to requested page after sign-in" — not re-asked.

---

## Admin seeding & session

| Option | Description | Selected |
|--------|-------------|----------|
| Env-chosen credentials | ADMIN_EMAIL + ADMIN_PASSWORD from .env, read at seed time | |
| Generated password, shown once | Email from env; random password printed once to terminal | |
| **Other (free text)** | "first setup admin account when application setup first time" → clarified to first-visit in-browser setup screen | ✓ |
| 7 days | Better Auth default session expiry | ✓ |
| 30 days | Re-login roughly monthly | |
| 24 hours | Most conservative, re-login daily | |
| Minimum 12 chars | Setup form enforces ≥ 12 (Better Auth floor stays 8) | ✓ |
| Default (8 chars) | No extra rule layered on | |
| You decide | Planner picks a sensible floor | |
| Signed in, straight in | Setup completes → auto sign-in → /dashboard | ✓ |
| Then sign in manually | Setup creates account, then normal sign-in flow | |
| Gone — redirect to /sign-in | Setup URL vanishes once admin exists | ✓ |
| "Already completed" page | Small notice page instead of redirect | |

**User's choice:** First-visit setup screen (free text, clarified in conversation); all edge behaviors per recommendations.
**Notes:** User explicitly chose the browser-based first-run setup over CLI/env seeding after hearing the security tradeoffs. Guarding requirements (one-time, race-safe, disappears post-setup) recorded as D-09.

---

## Theme mechanics

| Option | Description | Selected |
|--------|-------------|----------|
| Device-local | Browser storage, shadcn/ui + next-themes convention | ✓ |
| DB profile (synced) | Preference stored on admin profile, follows across devices | |
| Follow the OS | System default, responds to live OS switches | ✓ |
| Always light / Always dark | Fixed default until explicit choice | |
| 3-state cycle button | light → dark → system, icon shows current mode; matches screenshot's single icon button | ✓ |
| Dropdown (3 labeled options) | Popover with Light / Dark / System | |
| 2-state light/dark only | Would fall short of roadmap criterion naming all three switchable | |
| Yes — themed | Sign-in and setup pages respect theme system | ✓ |
| App pages only | Auth pages always light | |

**User's choice:** All recommended; theme fully locked (D-14…D-17).
**Notes:** Reference screenshot shows a single sun-icon toggle button top-right — grounded the cycle-button choice.

---

## Shell scope & stub

| Option | Description | Selected |
|--------|-------------|----------|
| Full header now | Screenshot header trimmed to allowed items: logo + wordmark, My links, Settings, logout, theme toggle | ✓ |
| Minimal header first | Only logout + theme now; nav pills arrive in Phase 2 | |
| **Other (free text)** | "Now make it Simple Link Shortner and can be change from setting with logo" | ✓ |
| Panel + empty state | Shell + panel headings + honest empty state; no fake numbers or inert forms | ✓ |
| Bare shell, blank content | Header/footer only | |
| Full layout, inert | Full screenshot layout with everything disabled (rejected: project rules discourage nonfunctional scaffolding) | |
| Bare stub page | /settings = protected stub noting Phase 4 | ✓ |
| Stub + theme row | Stub plus working theme preference section | |

**User's choice:** Full header now; brand "Simple Link Shortner" (free text, clarified); panel + empty state; bare stub.
**Notes:** User clarified the free-text answer: name is "Simple Link Shortner", and name + logo should be configurable from Settings. The configurability part was deferred (new capability → Phase 4 candidate; recorded in Deferred Ideas). Phase 1 hardcodes the brand.

---

## Sign-in screen details

| Option | Description | Selected |
|--------|-------------|----------|
| Omit entirely | No forgot-password link — no email infra, honest UI | ✓ |
| Static hint text | "Contact the operator" style hint, no flow | |
| Inline alert in card | Themed alert with generic "Invalid email or password" | ✓ |
| Toast notification | Floating toast announces failure | |
| Centered card | Wordmark above centered form card, themed background | ✓ |
| Split-screen | Brand panel + form side by side | |
| Show-password toggle | Eye icon toggles password visibility | ✓ |
| No toggle | Plain password field | |

**User's choice:** All recommended (D-23…D-26).

---

## Setup screen details

| Option | Description | Selected |
|--------|-------------|----------|
| With confirm field | Email + password + confirm-password (typo guard, no email recovery) | ✓ |
| Email + password only | Relies on show/hide toggle alone | |
| Visible rule, live check | "At least 12 characters" shown up front, validated live | ✓ |
| Error after submit | Rule appears only on failed submit | |
| Welcoming + explains itself | "Set up Simple Link Shortner" + one-time explanation | ✓ |
| Utilitarian | Plain "Create admin account" form | |
| Preserve input + retry | Failure keeps entries, shows retryable error; create must be retry-safe | ✓ |
| Reset on failure | Form empties, admin retypes | |

**User's choice:** All recommended (D-27…D-30).

---

## Logout confirmation

| Option | Description | Selected |
|--------|-------------|----------|
| Immediate | One click signs out → /sign-in; no dialog | ✓ |
| Confirm dialog | "Sign out?" confirmation every time | |
| Icon-only + tooltip | Matches screenshot's compact icon style + accessible name | ✓ |
| Labeled text button | Explicit "Log out" text | |

**User's choice:** Immediate logout, icon-only control (D-31/D-32).

---

## Mobile header scope

| Option | Description | Selected |
|--------|-------------|----------|
| Simply usable now | Working narrow layout; thorough responsive pass deferred to Phase 5 (UI-03/UI-04 verified against final page set) | ✓ |
| Polished responsive now | Full hamburger/collapse treatment in Phase 1 | |
| Desktop-only for now | Mobile may look cramped until Phase 5 | |

**User's choice:** Simply usable now (D-33).

---

## Claude's Discretion

- None — every decision was made explicitly by the user.

## Deferred Ideas

- Site name + logo configurable from the Settings page — Phase 4 candidate; needs a formal roadmap addition before Phase 4 planning. Phase 1 hardcodes "Simple Link Shortner".
