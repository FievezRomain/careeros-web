# CareerOS Web â€” service overview

## Responsibility

User interface for profiles, job discovery, tailored resumes, ATS reports and application tracking.

## Data ownership

Presentation state and browser-side interaction only.

## Interfaces

- Inputs: Versioned APIs exposed by the CareerOS services.
- Outputs: Explicit user commands; no autonomous application submission.
- Dependencies: identity, profile, job, matching, resume, ATS, application, communication and analytics services.

## Application shell and authentication

The React application is a public OIDC client. `OidcSession` is the only adapter that imports
`oidc-client-ts`; components depend on the local `SessionPort` through `AuthProvider`. This keeps
session restoration, sign-in, callback completion and sign-out replaceable and deterministic in
tests.

Authorization Code with PKCE is mandatory. The OAuth transaction uses `sessionStorage`. OIDC user
state uses origin-scoped storage so a person can close and reopen the same browser. The UI receives
the subject and display name. Provider failures use stable messages and omit token responses.

A foreground return or trusted interaction starts a five-day inactivity window. The adapter
renews on use with short, rotating Keycloak tokens, coordinates refreshes across tabs when Web Locks
are available, and clears local state across tabs on sign-out. Background reads cannot extend
the window. Keycloak enforces the underlying SSO policy and revocation.

All `/app` routes are children of one authentication guard. The guard renders no private shell
while restoration is pending, redirects anonymous sessions to `/sign-in` with a validated local
return path, and fails closed when restoration errors.

## Interface languages

All product-authored interface copy is served from the browser-side localization catalog. English
and French are available from the public sign-in screen and the authenticated top bar. The initial
choice follows a previously saved browser preference, then the browser language, with English as
the fallback. Changing the language immediately updates copy, accessible labels, dates, numbers
and the document language, and stores only the locale code in local storage. User-entered and
service-provided source content is displayed as received rather than machine-translated.

## Profile onboarding and editor

The protected `/app/profile` route loads owned profile facts through the local `ProfilePort`.
`HttpProfile` is the only profile HTTP adapter: it obtains the access token from an injected
`AccessTokenPort`, calls the versioned profile API and validates every successful response with Zod
before returning typed data to the UI. Components never receive or render the token.

The editor supports direct entry and correction of experiences, education items and self-declared
skills. It validates required fields, ISO dates, current-item state and chronological date ranges
before transport. Loading, empty, saved, validation, temporary-service and authorization-denial
states are explicit. A denied session clears the profile view and does not expose previously loaded
facts or provider details. Server-side authorization and ownership remain authoritative.

The same protected view exposes the account's active job-search criteria through the profile
port. A user can activate, update, pause or resume the daily search, see the immutable criteria
version and configure its IANA timezone and execution window. The initial values are explicitly
shown as `Europe/Paris`, `08:00`–`10:00`; they are defaults, not a hidden scheduler decision.
Every mutation carries a fresh idempotency key and every successful response is validated before
rendering. The UI also explains which profile changes request rematching; the profile service
remains authoritative for that classification.

## Job catalog and recommendations

`/app/jobs` preserves the matching service's recommendation order.
`/app/jobs/catalog` browses the owned job catalog and
`/app/jobs/:id` displays an immutable job version, source and evidence state.
The match explanation appears only when the evaluation uses the displayed
version. The service supplies the score, evidence, uncertainty and eligibility
reason. The browser keeps the access token in the HTTP adapter and validates
each response before rendering. Denied requests display a generic error.
Explicit qualification findings display the required and confirmed values in
months of experience, skill level or CEFR, alongside any hard conflict.

## Resume preview and approval

An eligible recommendation offers **Create resume** in its list and detail
views. The action sends the evaluation and pinned source identifiers. The
review shows missing requirements, a protected PDF preview and an explicit
approval for that version. Stale facts require refreshed recommendations.

The browser calls the resume API through `/api/resume` by default or
`VITE_RESUME_API_BASE_URL`. Configure `resume:drafts:generate`,
`resume:versions:read`, `resume:versions:write` and
`resume:versions:approve` in the identity provider.

The review can assess its PDF with the ATS service. The browser calls the
versioned structure and relevance endpoints through `/api/ats` or
`VITE_ATS_API_BASE_URL` using `ats:extractions:read`, `resume:versions:read`
and `matching:recommendations:read`. It checks the resume version, artifact
digest and pinned offer before displaying findings. Qualification evidence
also requires the pinned profile snapshot and current source facts.

The view shows the technical document score, source-quoted wording and
qualification findings with their own evidence. Inconclusive and unavailable
results keep the PDF accessible. Regenerating opens a new version with an
independent assessment and approval.

## Application pipeline

The protected pipeline lists owned applications with their status and
pinned offer. From an offer or a current approved Resume PDF, the person
can select an existing application for that version or create a draft.
A duplicate requires an explicit choice to create a separate application.

The detail allows a separate approval of the exact Resume PDF and pinned
offer and opens the resulting receipt. The status editor records a manual
submission only after the person confirms they already submitted through
the employer's channel. Corrections link to the prior history entry.
Explicit reopening starts a new draft phase.

The browser calls the Application API through `/api/applications` or
`VITE_APPLICATION_API_BASE_URL`, using `applications:read`,
`applications:write` and `applications:approve` alongside the existing
Job, Resume and Profile scopes.

## Analytics dashboard

The authenticated `/app/analytics` route reads
`GET /v1/analytics/funnel` with `analytics:funnel:read`. The dashboard
starts with the last 30 UTC calendar days, including today. It submits
inclusive dates as a start and an exclusive end to Analytics. The owner
can inspect observed counts and conversion rates with their cohort
numerator and denominator. The report labels its account scope and UTC
period.

Unavailable sources and observed zeroes have distinct display states.
Validated resumes have an unavailable count until Analytics receives a
validated-resume lifecycle source. The browser reads only the aggregate
report. Changes of account or period clear the prior figures, and stale or
denied requests cannot restore them.

Configure `analytics:funnel:read` as a default scope for authorized Web
access tokens before rollout. Route `/api/analytics` to the Analytics service and strip the
prefix, or set `VITE_ANALYTICS_API_BASE_URL`.

## Contract rules

- APIs and events are versioned.
- Consumers must be idempotent where retries are possible.
- Correlation identifiers are propagated without logging sensitive payloads.
- Authorization and ownership are checked at the service boundary.

## Non-goals

This service does not absorb responsibilities owned by another CareerOS service. Cross-service workflows are coordinated through explicit contracts rather than shared databases.

## Security and privacy

Persist the minimum data required, record provenance, define retention, redact logs and use synthetic examples in this public repository.
