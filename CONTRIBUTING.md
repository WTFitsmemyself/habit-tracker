# Contributing to Habit Tracker

Thank you for helping improve Habit Tracker! Because this project is intentionally zero-dependency, offline-first, and built with vanilla HTML, CSS, and JavaScript, contributions should keep the footprint small and avoid external runtime dependencies.

## Local Development

1. Clone the repository and start a local static HTTP server from the root directory:
   ```sh
   python3 -m http.server 4173
   ```
2. Open `http://localhost:4173` in your browser.
   - *Note:* Opening `index.html` directly via `file://` will prevent the service worker and PWA features from registering properly.
3. Run the built-in self-test suite by visiting:
   ```text
   http://localhost:4173/?selftest=1
   ```

## Project Conventions

- **Zero dependencies:** Do not introduce npm packages, build steps, frameworks, or external CDN scripts/fonts.
- **No network requests:** Keep `app.js` and supporting scripts completely offline (`fetch`, `XMLHttpRequest`, and third-party analytics are not allowed).
- **Sanitization & XSS safety:** Never pass user-controlled strings into `innerHTML`. Build DOM nodes via `document.createElement` / `textContent` (or the `el()` helper in `app.js`).
- **Cache & version bumps:** When modifying cached assets (`index.html`, `styles.css`, `app.js`, `theme.js`, `themes.js`, `packs.js`, `manifest.json`, icons), increment `CACHE` in `sw.js` and `APP_VERSION` in `app.js` so existing PWA installs receive the update.
- **Filename casing:** Keep filenames exact (`README.md`, `CONTRIBUTING.md`, `SECURITY.md`, `styles.css`, `app.js`) to avoid checkout conflicts on case-insensitive filesystems (macOS and Windows).

## Submitting Changes

1. Fork the repository and create a feature or fix branch from `main`.
2. Test your changes in both light and dark themes, on mobile viewport sizes, and with `?selftest=1`.
3. Open a pull request describing the problem, your solution, and any manual testing performed.