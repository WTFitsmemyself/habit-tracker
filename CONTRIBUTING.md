# Contributing to Habit Tracker

Thank you for helping improve Habit Tracker! The project is intentionally lightweight and uses vanilla HTML, CSS, and JavaScript. Please keep contributions focused and avoid adding runtime dependencies unless there is a clear, documented reason.

## Local development

1. Clone the repository and start a local static HTTP server from the repository root:

   ```sh
   python3 -m http.server 4173
   ```

2. Open http://localhost:4173 in your browser.

   Opening `index.html` directly through `file://` will prevent the service worker and full PWA functionality from working.

3. Run the built-in self-test suite:

   ```text
   http://localhost:4173/?selftest=1
   ```

## Project conventions

- **Keep the app lightweight:** avoid frameworks, build steps, and external runtime dependencies.
- **Respect the privacy model:** do not add analytics, third-party tracking, or third-party network calls. Keep application data local unless a feature is explicitly designed, documented, and reviewed otherwise.
- **Understand service-worker traffic:** `sw.js` makes same-origin requests to load or refresh navigation and cached assets. Do not describe the entire application as making no network requests.
- **Prevent XSS:** do not pass user-controlled strings to `innerHTML`. Prefer DOM APIs, `textContent`, and the `el()` helper in `app.js`.
- **Update PWA versions:** when changing cached assets, increment `CACHE` in `sw.js` and `APP_VERSION` in `app.js` so installed clients can receive updates.
- **Preserve filename casing:** use the exact existing filenames to avoid cross-platform checkout issues.

## Before opening a pull request

- Test in light and dark themes.
- Check a narrow/mobile viewport and a desktop viewport.
- Run the built-in self-test using `?selftest=1`.
- Verify offline behavior after the app has been loaded and cached.
- Include a concise summary, motivation, and testing notes in your pull request.

## Good first contributions

Documentation improvements, reproducible bug fixes, accessibility improvements, and focused browser tests are excellent starting points.

Thank you for contributing!
