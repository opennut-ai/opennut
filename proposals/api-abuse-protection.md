# Protect public API routes from automated abuse

## Question
How can OpenNut reduce spam, automated request floods and avoidable service costs without blocking legitimate visitors or collecting unnecessary personal data?

The current API has different exposure and protection levels. The community member handler already applies database-backed request and email quotas. The public aggregate counter and legacy invitation endpoint have no equivalent application-level quota in their handlers. Browser-origin and consent headers help validate expected requests, but they are not authentication and can be forged by non-browser clients.

## Proposed contribution
Adopt a layered rate-limiting design for every public write endpoint. Prefer a hosting-edge or shared store limiter that works across serverless instances. Do not use a module-level Map, process memory or per-instance counters: serverless instances are temporary and independent, so those controls can be bypassed by spreading requests across instances.

Start with a maintainer-reviewed endpoint inventory and separate policies for:
- `POST /api/count`: a conservative per-client burst and sustained request ceiling that still permits normal aggregate page-view and activity events. Return 429 with a short `Retry-After` value when a limit is reached. Do not store event payloads or visitor identifiers in the limiter.
- `POST /api/network`: strict per-client and per-action limits, with tighter limits for invitation creation and account deletion attempts. This legacy route should remain disabled unless a maintainer confirms it is still needed.
- `POST /api/community`: retain the existing database-backed quotas for requests, verification attempts, email address and global email volume. Add an edge-level ceiling as a second layer so a burst cannot exhaust database connections before application quotas run.

Use the trusted platform-provided client address only at the edge or server boundary. If a shared application store needs a client key, use a keyed HMAC with a secret that is never exposed to the browser. Store only the minimum bucket key and counter, with a short expiry; do not retain raw IP addresses, request bodies, email addresses or invitation codes in rate-limit records. Keep separate quotas for separate actions so one endpoint cannot consume all capacity for another.

Set explicit request-body limits, validate content type and method before parsing, fail closed if the limiter is unavailable for sensitive write operations, and return generic errors that do not reveal whether an email or account exists. Keep legitimate aggregate analytics resilient: limits must be based on observed normal traffic and tested against page-load and activity-pulse patterns before enforcement.

## Evidence
Before selecting thresholds, inspect aggregate request volume and endpoint behaviour without publishing raw events or identifiers. Test normal browsing, multiple tabs, consent opt-out, UTC rollover, invitation recovery and email verification. Exercise bursts from multiple serverless instances in a staging environment. Confirm that 429 responses include a useful retry interval and that rejected requests do not write records or send email.

The existing community handler uses database-backed quotas and HMAC-derived bucket keys. This is a useful starting point, but it does not protect the API before a database connection is acquired. The counter and legacy invitation handlers need separate review. A rate limiter configured only in one serverless process would not provide reliable protection.

## Privacy and limits
Do not add CAPTCHA, fingerprinting, third-party tracking or permanent IP logs as a default. Do not place private keys in frontend code or commit secrets. Do not run load tests against production. Edge firewall rules, environment variables, database retention and provider configuration require maintainer access and a staging test. A repository change alone cannot activate provider-side protection.

## First step
A maintainer should confirm which invitation routes remain active, review the endpoint inventory and normal traffic, then configure a low-risk edge limit on staging. After observing false positives and service impact, add shared-store limits for any remaining gaps and document the approved thresholds and rollback procedure.
