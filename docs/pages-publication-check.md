# GitHub Pages release check

Static site entrypoint: `/index.html` on `main` at the repository root.

If publishing from a branch, set Settings > Pages > Source: Deploy from a branch; Branch: `main`; Folder: `/(root)`.

Expected URL after deployment: https://thelaunchera.github.io/tech-ugc-studio/

A green Studio QA run checks code; it does not prove Pages deployed. Check GitHub Actions for `pages-build-deployment` or Settings > Pages for a published-site confirmation.

Keep the existing AppDeploy app until the new site and any private data export have been verified.
