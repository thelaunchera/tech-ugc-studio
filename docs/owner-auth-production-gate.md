# Owner-only Studio authentication: production gate

Scope: Tech UGC Studio only. Reuse the existing Cloudflare Worker and Neon project. No new service, paid plan, R2 bucket, or duplicated database credential.

## Existing Worker settings

Keep the existing secret `DATABASE_URL` for restricted `ugc_worker`. Never copy its value into this repository, logs, or browser storage. Set these runtime settings in the existing Worker:

| Setting | Expected value |
| --- | --- |
| STUDIO_ORIGIN | https://ugc.thelaunchera.com |
| AUTH_ISSUER | Exact Neon Auth base URL matching the owner record |
| OWNER_SUBJECT | Existing verified owner account ID, obtained privately from Neon |
| ENABLE_SESSIONS | true |
| ENABLE_OTP_LOGIN | false until the gates below pass |

The cookie-only path does not require JWT audience or JWKS settings. The legacy bearer login still requires both `AUTH_AUDIENCE` and `AUTH_JWKS_URL`. Do not substitute guessed values or weaken JWT checks. Preserve existing Drive settings; do not turn on uploads or reads prematurely.

## Deployment and verification

1. Confirm the actual existing Worker name in Cloudflare and the route `ugc.thelaunchera.com/v1/*`. Do not change DNS or create a new Worker just to match a local configuration file.
2. Run Studio QA, including private Worker tests, on the exact candidate commit. Deploy that candidate to the existing Worker with OTP disabled.
3. Confirm anonymous GET /v1/session, /v1/workspace and /v1/media return 401 (not 503); confirm cross-origin mutations return 403. Never expose runtime variables in a public readiness response.
4. Confirm the managed Neon Auth email OTP endpoint contract and provider account sign-up restriction. Enable OTP only for controlled owner verification. Confirm one code reaches the owner, wrong/expired codes are rejected, correct code creates a secure 30-day cookie, and reload does not request another code.
5. Confirm logout revokes that cookie server-side; a second device can independently authenticate and sync with explicit approval. Never clear existing local drafts or media during QA.
6. Publish the final frontend only after the production gates pass. Keep rollback to the previous Worker version available. If real authentication fails, disable ENABLE_OTP_LOGIN and retain local workspace access without claiming synchronization.

## Current evidence (2026-12-12)

The existing database owner allowlist is populated; the restricted role can execute the login reservation and session functions without direct owner-table reads. A query using the actual restricted role returned zero rows for unknown owner and session digests. Both candidate PRs previously passed CI with mocked OTP; the consolidated PR #1 requires fresh checks. This does not certify real delivery, browser persistence, provider responses, or the current production Worker. Production /v1/session previously returned HTTP 503. No real OTP sent in this change. PR #1 is the canonical implementation; PR #2 is superseded.
