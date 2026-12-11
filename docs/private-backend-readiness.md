# Tech UGC — Private backend readiness (not deployed)

The public GitHub Pages Studio continues saving to localStorage and IndexedDB on each device. This repository has a server-side workspace prototype in `server/workspace.mjs` and an isolated PostgreSQL schema in `db/001_workspace.sql`; neither provides a live backend by itself.

## Verified in automated tests
- Authentication is required before database access.
- Writes reject origins other than the approved frontend and JSON requests with invalid shape.
- Owner-scoped database access and transaction-scoped user identity.
- Optimistic revisions: stale writes return HTTP 409 rather than overwriting someone else's updates.
- Backend errors don't reveal implementation details.

## Blocking tasks before enabling cloud synchronization
1. Select or authorize a **dedicated** Tech UGC backend instance, without touching other brands' production databases.
2. Deploy `db/001_workspace.sql` with separate limited runtime role and validated transaction-scoped RLS. Verify read/write authorization against an actual database.
3. Integrate an identity provider/session verifier on the server. Never expose a GitHub PAT or database secret in GitHub Pages source or browser storage.
4. Implement and test a same-site credential/CORS and CSRF flow between the GitHub Pages domain and private API, over HTTPS.
5. Add an explicit import preview and user-approved first upload; don't silently replace the existing browser workspace. Run conflict and multi-device tests.
6. Migrate private image/video assets via a separate authenticated private object store. JSON workspace sync alone does **not** sync local IndexedDB files.
7. Collect a private AppDeploy account export through an authorized session; `appdeploy/` is code only, not the user's database.
8. Once end-to-end checks pass, expose a cloud-sync setting and decide whether to switch the source of truth.

## Safety
Do not connect unverified endpoints. Never auto-upload user data or commit backups to this public repository.
