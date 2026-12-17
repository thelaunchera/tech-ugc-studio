# Tech UGC Studio — backend migration
Owner decision: December 11, 2026. Implementation target: December 12, 2026.

## Maintenance update — 2026-12-17 (supersedes historical plans below)
- Production Studio: https://ugc.thelaunchera.com/; GitHub repository `thelaunchera/tech-ugc-studio`, branch `main`.
- Dedicated Neon project `falling-cloud-02489597`, existing Cloudflare Worker (configured name `tech-ugc-studio`), authenticated owner sessions and native media. Existing approved limits: 16 MiB per upload, 512 MiB total native-media capacity. Do not create a separate paid service.
- GitHub Pages serves frontend releases. The repository's existing Worker verification workflow checks authentication boundaries; it does not deploy the Worker. Confirm actual Worker release separately.
- Convex: historical source retained; root runtime dependency removed, manual deployment workflow is now an inert notice. Do not use retired deployment keys or run Convex commands. AppDeploy historical source retained for reference; do not deploy it.
- Google Drive: manual access to old originals only, not the current upload backend. Preserve legacy media retrieval code until every old reference is verified and the owner authorizes removal. Do not call old Drive sync or upload routes from the current UI.
- Activepieces: existing email alerts, daily operations and portfolio health checks. Research agent remains disabled unless owner explicitly approves. Resend handles approved transactional email; Gmail and Canva use their authenticated connections. Other tool links are manual shortcuts only.
- No Supabase, Make, new R2 resources, automatic social publication, or commercial outreach. Keep credentials and private exports out of GitHub. The Settings backup center offers account metadata export and separate media downloads; full account restoration and live Safari checks are not yet certified.
- Pending: verify current release in production, authenticated cross-device behavior and real downloads. No destructive cleanup, credential rotation or provider cancellation has been performed.

## Historical migration plan (retained for reference)
## Current state
GitHub Pages frontend remains unchanged. Convex integration retired from active execution, source retained for reference. No new Neon or Cloudflare resources provisioned yet. No data deletion. Local IndexedDB media and localStorage drafts remain on their originating devices.

## Execution order
- [ ] Inspect main, AGENTS.md, existing workspace and portfolio adapters, QA and deployments. Reuse existing UGC resources if any; verify ownership and free-tier capacity before creating anything.
- [ ] Provision dedicated Neon project/database and least-privilege application role, dedicated Worker and a dedicated private Google Drive folder, proposed names tech-ugc-studio, tech-ugc-api and Tech UGC Studio / Media. Never share resources with Pop & Peel or Self Love Gym. Verify existing Drive storage quota, supported Google OAuth consent and durable access before provisioning. Do not create a new R2 bucket. Keep all credentials server-side.
- [ ] Implement owner authentication, secure persistent revocable sessions, strict CORS and authorization for every private route. Public portfolio never exposes private workspace data.
- [ ] Install versioned SQL migrations for workspace revisions, projects, content calendar, CRM, portfolio drafts, media metadata, published snapshots and access records. Enforce ownership, optimistic concurrency and idempotency.
- [ ] Implement authenticated uploads from device, private Google Drive storage, size/type limits, resumable upload sessions and authenticated retrieval using server-side OAuth credentials. Neon stores metadata and Drive file IDs, never binaries or OAuth credentials in the frontend. Migrate existing local drafts/media only after user authorizes import; verify integrity before clearing anything. Preserve editor crop, trim, layouts, animations, gallery, media kit and export functionality.
- [ ] Add persistent workspace and portfolio adapters with offline-safe local fallback and conflict handling. Explicit publish/unpublish; published snapshots expose only selected assets and content. Serve only explicitly published media through a Worker-controlled allowlist of immutable publication asset references. Validate HTTP Range, video playback, caching and Drive/Worker quotas; never make the original Drive folder public. If this fails, present a bounded optimized-public-assets option for owner approval before using any R2 resources.
- [ ] Test unauthorized requests, upload/download, cross-device persistence, publication, mobile Safari and regression QA. Set up ugc.thelaunchera.com only after verifying DNS and HTTPS. No paid services, Supabase or Make.
- [ ] Remove obsolete Convex runtime dependencies after replacement passes QA; revoke obsolete deployment key when safe. No destructive cleanup before confirmation.

## Storage decision — 2026-12-12
Google Drive is the primary private media store. No R2 provisioning or usage in initial implementation. The owner may separately approve limited optimized public media on R2 only if needed. Reuse existing free capacity, without using storage belonging to another brand or committing paid resources. Google Drive OAuth and video serving are unverified integration gates; the frontend must retain working local drafts until those pass.

## Acceptance
Real authenticated save and reopen across devices; real photo/video upload and playback; public portfolio link works without exposing private assets; owner can edit, publish and unpublish; mobile Safari passes; no changes to other brands. Report evidence and blockers, not assumed success.


## Owner decision — December 14, 2026: independent media
The owner explicitly withdrew Google Drive as the active media backend. Use the existing dedicated Worker and Neon database for owner-authorized native media, with a 16 MiB per-file limit and a 64 MiB total native-media limit until larger independent storage has been approved and verified. No new accounts, OAuth credentials, paid resources or other brands' resources. The two approved portraits are migrated without changing their publication IDs. Retain prior Drive originals and legacy code only for non-destructive recovery; the current UI must not call Drive sync, readiness or upload routes. Public downloads require explicit owner publication; private files remain authenticated. Validate capacity before expanding limits.
