# Project Workflow Rules — GRIDLOCK: City Under Pressure

## Automatic GitHub Sync After Modifications

- **Target Repository:** `https://github.com/chakibKED999/atelier-creative-projet-2.git` (`origin`, branch `main`).
- **Required After Every Modification:** Whenever files in this repository are created, edited, or deleted:
  1. Verify checks pass cleanly (`npm run typecheck; npm run build`).
  2. Review `git status --short` to ensure build outputs and secrets (`node_modules/`, `dist/`, `.netlify/`, `.env*`) remain excluded by `.gitignore`.
  3. Stage modified/new/deleted project files, create a concise commit describing the change, and run `git push origin main`.
  4. Never spoof credentials or bypass Git authentication; if pushing fails, stop and report the exact error to the user.
