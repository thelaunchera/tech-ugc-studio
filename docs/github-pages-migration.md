# Tech UGC Studio — GitHub Pages version

## Status and cost
The root of this repository is a standalone static, local-first Studio. It can run on GitHub Pages without AppDeploy, Supabase, Convex, or paid credits. GitHub Pages **must be enabled once by the repository owner**: Settings > Pages > Build and deployment > **Deploy from a branch** > branch **main** > folder **/(root)** > Save. GitHub automatically publishes the branch contents; the previous Actions Pages deployment was disabled after GitHub rejected the API permission.

Pages URL after setup: https://thelaunchera.github.io/tech-ugc-studio/

## Security / backend reality
GitHub Pages is static hosting, **not an authenticated private backend**. No GitHub access token or API key should ever be embedded in these public files. Records and uploaded photos/videos in this version are saved in the device's localStorage / IndexedDB. They are **not automatically synced** to other devices or GitHub. Do not enter confidential client data in this public static app until a secure server/API/auth layer is connected.

The authenticated AppDeploy app and its records are separate. This repository mirrors the AppDeploy code at `appdeploy/`, but does not include user-specific private AppDeploy database records. Transfer those with an authorized private JSON backup from inside the logged-in AppDeploy account; do not commit private backups or media to this public repository.

## What works immediately (once Pages is enabled)
- Studio navigation, editable plans, calendar, production board, opportunities, CRM, campaigns, portfolio, prompts, analytics and income tools.
- 69 original editorial example records and 36 additional editable prompt templates (local-first, deduplicated by title).
- Portfolio and Media Kit draft editing, photo/video attachments in browser IndexedDB, design colors/fonts, preview and HTML export.
- Downloadable JSON backup; later restore from file within the same device/browser. No automatic publication or outreach.

## What needs a backend to match AppDeploy
- Login and private cloud synchronization across iPhone/iPad/desktop.
- Safe private server-backed file and video upload (large assets), signed URLs.
- Public collaboration inquiry form receiving submissions and authenticated CRM storage.
- Private push notifications, shared revision history and safe cloud backup.
GitHub Actions can build/deploy static content but does not provide an always-on authenticated API. Use a free secure API/hosting service or another private server only after owner approval; do not attempt GitHub PAT-in-browser workarounds.

## Production safety
Before enabling public domain or publishing creator portfolio, review explicit approvals and asset permissions. Published data should be a manually reviewed HTML export committed through authorized GitHub changes, not a local draft automatically exposed.
