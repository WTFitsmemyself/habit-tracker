# Habit Tracker

**Build better habits. Track your progress. Own your data.**

A privacy-first, offline-first habit tracker built as a lightweight Progressive Web App. Create routines, track streaks, and review your progress — without accounts, subscriptions, or cloud sync.

[**Open the live app**](https://ashutoshchopde.github.io/habit-tracker/) · [Report a bug](https://github.com/ashutoshchopde/habit-tracker/issues) · [Request a feature](https://github.com/ashutoshchopde/habit-tracker/issues)

![Vanilla JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-yellow)
![Runtime dependencies](https://img.shields.io/badge/runtime%20dependencies-0-brightgreen)
![PWA](https://img.shields.io/badge/PWA-installable-blue)
![License](https://img.shields.io/badge/license-MIT-lightgrey)

---

## Why Habit Tracker?

Your habits are personal. Your habit data should stay that way.

Habit Tracker is designed to make daily consistency easier while keeping your data on your device. Install it on your phone or desktop, build routines, and review your progress — including when you are offline after the app has been loaded and cached.

- **Private by design:** habit data is stored in your browser's local storage.
- **Offline-capable:** a service worker caches the app shell and assets.
- **No account required:** no registration, subscription, or cloud account.
- **Lightweight:** built with HTML, CSS, and vanilla JavaScript, with no runtime package dependencies.

## Features

### Build routines
- Daily, weekday, weekend, weekly, fortnightly, custom-frequency, and specific-day schedules.
- Morning, afternoon, evening, and anytime habit groups.
- Starter habit packs for Fitness, Reading, Focus, and Sobriety.
- Custom habit icons, colours, and themes.

### Stay consistent
- One-tap habit completion.
- Current and best streak tracking.
- Optional weekly streak grace.
- Streak milestones and completion celebrations.
- Monthly calendar with per-day notes.

### Understand your progress
- Daily completion ring.
- Monthly activity heatmap.
- Best-day and most-consistent-habit insights.
- Shareable 1080 × 1080 streak cards.

### Make it yours
- Light, dark, and system appearance.
- Nord, Dracula, Catppuccin, Solarized, Gruvbox, and GitHub themes.
- Import custom theme JSON.
- Installable PWA with an Add Habit shortcut.

### Keep control of your data
- JSON export and import.
- Optional AES-GCM encrypted JSON exports.
- CSV export for spreadsheets.
- Calendar export using `.ics`.
- Rotating local auto-backups.

## Try it now

**Live application:** https://ashutoshchopde.github.io/habit-tracker/

No installation is required to try the app.

### Install on iPhone
1. Open the live app in Safari.
2. Tap **Share → Add to Home Screen**.
3. Launch Habit Tracker from your Home Screen.

### Install on Android
1. Open the live app in Chrome.
2. Open the browser menu.
3. Select **Install app** or **Add to Home Screen**.

The service worker caches the app shell and assets. Navigation requests use a network-first strategy with a cached app-shell fallback, while static assets are served from cache when available and refreshed from the same origin.

## Screenshots

Screenshots and a short demo GIF are planned for a follow-up update. Contributions of screenshots from different screen sizes and themes are welcome.

## Privacy and offline architecture

Habit Tracker does not require an account or remote data service. Habit records are stored in browser `localStorage`.

The service worker:
- Handles same-origin GET requests only.
- Uses a network-first strategy for navigation, falling back to the cached app shell when the network is unavailable.
- Uses cached assets when available and attempts to refresh them from the same origin.

The Content Security Policy restricts connections to the app's own origin. The application does not include analytics or third-party tracking.

**Back up your data:** browser storage is not permanent. Clearing browser or site data can erase your habits. Export your data regularly and keep encrypted export passwords safe.

## Technology

- HTML5
- CSS3
- Vanilla JavaScript
- Browser `localStorage`
- Service Workers
- Web App Manifest
- Web Crypto API

No framework, build step, or runtime package installation is required.

## Run locally

Clone the repository:

```bash
git clone https://github.com/ashutoshchopde/habit-tracker.git
cd habit-tracker
```

Start a local server:

```bash
python3 -m http.server 4173
```

Open http://localhost:4173 in your browser.

A local HTTP server is required for service-worker and PWA functionality; opening `index.html` directly through `file://` will not provide the full PWA experience.

### Run the built-in self-test

Open:

```text
http://localhost:4173/?selftest=1
```

## Project structure

| File | Purpose |
|---|---|
| `index.html` | Application shell and security policy |
| `app.js` | Application logic |
| `styles.css` | UI styling and base themes |
| `theme.js` | Early theme initialization |
| `themes.js` | Built-in theme palettes |
| `packs.js` | Starter habit packs |
| `manifest.json` | PWA metadata |
| `sw.js` | Offline caching and updates |
| `.github/workflows/ci.yaml` | Continuous integration checks |

## Back up your habits

Your data is stored in your browser, not in a cloud account.

Use **Settings → Export JSON** to create a backup. You can optionally encrypt the export with a passphrase. CSV is available for spreadsheet use, and `.ics` exports can be imported into compatible calendar applications.

Keep your export somewhere safe. The app cannot recover data after browser storage is cleared unless you have a backup.

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

Useful contribution areas include:
- Browser-based automated tests.
- Accessibility and keyboard navigation.
- Mobile usability and responsive layouts.
- Documentation and translations.
- Bug fixes and performance improvements.

## Roadmap

Ideas being considered:
- More detailed long-term habit analytics.
- Yearly progress visualizations.
- Improved accessibility and keyboard navigation.
- More comprehensive browser automation tests.
- Improved onboarding and documentation.

Have an idea? Open a [feature request](https://github.com/ashutoshchopde/habit-tracker/issues).

## License

This project is licensed under the [MIT License](LICENSE).
