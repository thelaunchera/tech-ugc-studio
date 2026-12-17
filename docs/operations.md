# Weekly operations

- Monday: review trend sources and paid opportunities; record evidence and dates.
- Tuesday–Thursday: review scheduled content and production readiness.
- Friday: record platform metrics using comparable periods; review outreach follow-ups.
- Never send outreach or publish content automatically without approval.
- Internal reminders use recorded dates. Existing Activepieces flows are the independent email-alert, daily-operations and portfolio-health workflows; check their actual enabled state and execution history in Automation Center. The research agent requires explicit approval before enabling. Remote push delivery is not certified.
- Before enabling scheduled jobs, verify isolated hosting, authentication, free-tier limits, idempotency, and execution logs.

## Owner maintenance
Open Studio → Ajustes → Guía. The guide links to existing settings, backup, recovery, media, portfolio, email and automation tools. It does not perform external actions.

Before changing devices or clearing browser storage, export the device backup and the account metadata copy, separately download the private-media inventory files, and preserve editor-specific project exports and original media. The account JSON is not a complete binary backup. Verify the files in the device's Files app.

For a release, check Studio QA and Pages deployment on the same commit. A Worker verification job is not proof of a live Worker deployment. Verify actual mobile Safari and authenticated cross-device behavior independently. See BACKEND-MIGRATION.md for architecture and resource restrictions.
