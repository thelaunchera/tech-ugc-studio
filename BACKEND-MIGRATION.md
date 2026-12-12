# Tech UGC Studio — backend migration
Owner decision: December 11, 2026. Implementation target: December 12, 2026.

## Current state
GitHub Pages frontend remains unchanged. Convex integration retired from active execution, source retained for reference. No new Neon or Cloudflare resources provisioned yet. No data deletion. Local IndexedDB media and localStorage drafts remain on their originating devices.

## Execution order
- [ ] Inspect main, AGENTS.md, existing workspace and portfolio adapters, QA and deployments. Reuse existing UGC resources if any; verify ownership and free-tier capacity before creating anything.
- [ ] Provision dedicated Neon project/database and least-privilege application role, dedicated Worker and private R2 bucket, proposed names tech-ugc-studio, tech-ugc-api and tech-ugc-assets. Never share resources with Pop & Peel or Self Love Gym. Keep all credentials server-side.
- [ ] Implement owner authentication, secure persistent revocable sessions, strict CORS and authorization for every private route. Public portfolio never exposes private workspace data.
- [ ] Install versioned SQL migrations for workspace revisions, projects, content calendar, CRM, portfolio drafts, media metadata, published snapshots and access records. Enforce ownership, optimistic concurrency and idempotency.
- [ ] Implement authenticated uploads from device, private R2 storage, size/type limits, streaming or multipart uploads, safe asset retrieval. Migrate existing local drafts/media only after user authorizes import; verify integrity before clearing anything. Preserve editor crop, trim, layouts, animations, gallery, media kit and export functionality.
- [ ] Add persistent workspace and portfolio adapters with offline-safe local fallback and conflict handling. Explicit publish/unpublish; published snapshots expose only selected assets and content.
- [ ] Test unauthorized requests, upload/download, cross-device persistence, publication, mobile Safari and regression QA. Set up ugc.thelaunchera.com only after verifying DNS and HTTPS. No paid services, Supabase or Make.
- [ ] Remove obsolete Convex runtime dependencies after replacement passes QA; revoke obsolete deployment key when safe. No destructive cleanup before confirmation.

## Acceptance
Real authenticated save and reopen across devices; real photo/video upload and playback; public portfolio link works without exposing private assets; owner can edit, publish and unpublish; mobile Safari passes; no changes to other brands. Report evidence and blockers, not assumed success.
