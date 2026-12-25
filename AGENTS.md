# VS Code / AI development handoff

## Project
- Canonical repository: rgwvb/personal-website, branch main.
- Production: https://rgwvb.github.io/personal-website/
- Graduation: https://rgwvb.github.io/personal-website/graduation/
- Traditional Chinese (Taiwan) interface. Preserve mobile layout and existing personal site.
- Static GitHub Pages site; no build step or npm dependencies required. Node.js 20+ for tests and local preview.
- Do not create another repository, rewrite main history, force push, or change Pages hosting without owner instruction.

## Development workflow
1. Confirm Git status, origin and main are current; use git pull --ff-only before starting clean work.
2. Work on a feature branch when possible. Keep changes focused on the requested feature.
3. Run npm test before proposing or publishing; test real UI on desktop/mobile using synthetic data.
4. Inspect git diff and staged files. Never stage private files blindly.
5. Commit and push the intended branch only when the owner requests publication. After merge to main, verify Pages visibly serves the changed UI and preserve the previous functionality.
6. When changing graduation JavaScript/CSS, bump affected script query versions in app.html/index.html and bump the Service Worker cache version; test PWA and mixed old/new resources.
7. Report changes, remaining limitations, test commands and deploy status accurately.

## Graduation architecture
- graduation/index.html: app shell, sign-in and sync controls.
- graduation/app.html: graduation record manager, private import and OCR.
- graduation/firebase-cloud.js: Firebase Web client (system-aeust). Public web config already present; no Admin SDK.
- graduation/cloud-core.js & cloud-ui.js: validated scoped local storage, UID isolation, cloud sync/merge and backups.
- graduation/hub-core.js & hub-ui.js & hub.css: personal timetable, OCR parsing, course planning, tasks, portfolio, exports.
- graduation/analytics.js: grade analytics. sw.js/pwa.js/manifest.webmanifest: installable PWA.
- Existing tests: analytics.test.cjs, cloud.test.cjs, hub.test.cjs, pwa.test.cjs.
- README-firebase.md, README-analytics.md, README-hub.md, README-pwa.md document behavior and constraints.
- Latest OCR fixes: AEUST seven-column purple course list, coded weekday/period, punctuation tolerance, editable preview. Historical school period reference requires verification; direct campus API access remains unverified.

## Privacy and safety
- Never commit real student names/IDs, grades, personal schedules, screenshots, localStorage exports, Firebase Authentication credentials/tokens, service-account keys, private backups or secrets.
- GitHub Pages serves public code and public website assets only. Real student records remain scoped to the current browser or authenticated UID in Cloud Firestore. Do not weaken security rules or add public read access.
- Do not leak data through logs, sample fixtures, URLs, analytics, OCR services or commits. OCR is processed by the browser; first use downloads public models.
- Course import must preview and validate before writing. Preserve existing records and handle duplicates without destructive replacement.
- Local Firebase Auth requires an authorized localhost domain if testing sign-in; do not change production security settings without owner approval.
