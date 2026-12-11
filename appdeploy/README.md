# Tech UGC Studio — AppDeploy implementation

App: https://tech-ugc-studio-ze2e9x.v2.appdeploy.ai/
App ID: `tech-ugc-studio-ze2e9x`.
This `appdeploy/` directory mirrors AppDeploy source. The original root prototype remains available for reference only.

## Moved from GitHub

- Mobile left sidebar, private login, calendar, categorized prompts, production/campaign/delivery boards, leads/CRM, inquiries, analytics and incomes.
- Editable portfolio and separate Media Kit, versioned publishing, owner-only withdrawal/restore, public inquiry form and approved media playback.
- Private media library (4 MB per upload) and allowed YouTube/Vimeo/Drive external video links.
- Studio preferences and non-API integration shortcuts, notification controls, JSON backup/restore and QA checklist.
- 69 public editorial **example** records from `starter-data.js` are installed by `POST /api/starter/initialize` **only after authenticated user opens the app**. No manual JSON backup is needed. These include unverified prospect directories and six not-yet-recorded portfolio samples; none is a completed job. The initializer reconciles existing rows and uses an owner-scoped claim.
- The old `Recuperar Studio original` upload form was removed from the new Ajustes UI. Backup/restore there is optional for future own data.

## Boundaries and remaining QA

The AppDeploy build and screenshot smoke checks are NOT a substitute for real authenticated Safari QA. Use the Verificación module on the owner's device for write/read/delete, push reception, file upload and public inquiry review.
The 26 brand asset PNGs were verified in the identified Drive folder and match names and sizes in GitHub assets/brand. Original photo/video recordings for the six concepts were never created in this repo; don't invent or publish them.
No paid tools, credentials, customer data or third-party brand infrastructure are committed here.
