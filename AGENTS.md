# Tech UGC Studio

Independent project. Production branch: main. Proposed hostname: ugc.thelaunchera.com.

## Boundaries
- Never modify Pop & Peel or Self Love Gym infrastructure.
- Never commit credentials, private asset links, customer records, or personal data.
- No paid resources, Supabase or Make.
- Require server-side authentication and authorization for private Studio routes and data.
- Keep public portfolio separate from private workspace.
- No automatic social publishing or outreach without owner approval.

## Delivery order
1. Isolated hosting and authentication.
2. Persistent workspace: dashboard, calendar, production, library.
3. Trend research, opportunities and CRM.
4. Portfolio and income tracking.
5. Automated tests, mobile Safari QA, HTTPS and deployment verification.

## Quality gates
Test authorization, persistence, mobile navigation, error handling, and cross-device synchronization. Never claim deployment or tests succeeded without evidence.

## Backend decision — 2026-12-11
Owner approved replacing Convex with Neon PostgreSQL, a dedicated Cloudflare Worker and private Google Drive storage. Implementation begins December 12, 2026. Do not deploy Convex or run further credential diagnostics. Preserve existing frontend, local drafts, media and export flows; legacy Convex source is reference only until replacement is verified. Use separate resources for Tech UGC Studio, never other brands' databases, workers, folders or buckets. Do not enable paid resources without owner approval. Follow BACKEND-MIGRATION.md.

No new R2 buckets or uploads; any later limited public-media R2 use requires separate owner approval. Validate Drive OAuth, quotas and video playback before enabling public publishing.


## Owner decision — December 14, 2026: independent media
The owner explicitly withdrew Google Drive as the active media backend. Use the existing dedicated Worker and Neon database for owner-authorized native media, with a 16 MiB per-file limit and a 512 MiB total native-media limit approved December 16, 2026 (previously 64 MiB; retain headroom for the existing free project). No new accounts, OAuth credentials, paid resources or other brands' resources. The two approved portraits are migrated without changing their publication IDs. Retain prior Drive originals and legacy code only for non-destructive recovery; the current UI must not call Drive sync, readiness or upload routes. Public downloads require explicit owner publication; private files remain authenticated. Validate capacity before expanding limits.
