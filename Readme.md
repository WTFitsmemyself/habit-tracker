# Habit Tracker

A colorful, **offline-first** habit tracker that runs as a Progressive Web App (PWA) on iPhone and Android. No accounts, no backend, no tracking — **your data never leaves your device**.

![Made with vanilla JS](https://img.shields.io/badge/made%20with-vanilla%20JS-yellow)
![No dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![PWA](https://img.shields.io/badge/PWA-installable-blue)
![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)

**Live:** https://your-username.github.io/habit-tracker/

---

## ✨ Features

- **Multiple schedule types** — Daily, Mon–Fri, Weekends, 1×–3×/week, once/2 weeks, custom N/week, specific weekdays.
- **Time-of-day grouping** — tag habits as Morning, Afternoon, Evening, or Anytime. The Today view auto-filters to the current slot + Anytime, with a "N more today" expander for the rest.
- **Tap-to-mark** — Tap the circle on any habit to check it off. Full month calendar with per-day notes.
- **Today ring** — A single ring showing today's completion (X of Y).
- **Monthly heatmap + insights** — GitHub-style monthly grid; "Best day" and "Most consistent habit" cards after 14 days of data.
- **Streaks & milestones** — Current/best streak per habit; optional "streak grace" forgives one miss per week. Confetti at 7/30/100 day streaks and when all habits are done.
- **Shareable streak card** — export a 1080×1080 PNG card via the share sheet.
- **Habit packs** — Fitness, Reading, Focus, and Sobriety starter sets.
- **Custom themes** — Nord, Dracula, Catppuccin, Solarized, Gruvbox, GitHub built-in, plus import your own JSON.
- **Install prompt** — Settings shows an "Install app" row using `beforeinstallprompt` on Chromium and an iOS Share → Add to Home Screen guide.
- **Import / export** — JSON (with optional AES-GCM passphrase encryption), CSV, and .ics calendar files.
- **100% private** — All data lives in `localStorage` on your device. No network requests.

---

## 📱 Install on your phone

### iPhone (Safari only)
1. Open the hosted URL in **Safari**.
2. Tap **Share → Add to Home Screen** (or use **Settings → Install app** for a guide).
3. Launch from the Home Screen — the service worker caches everything for offline use.

### Android (Chrome)
1. Open the URL in **Chrome**.
2. Tap the **⋮** menu, then **Install app** (or use **Settings → Install app**).
3. Launch once to cache.

After the first launch, the app works fully offline. GitHub is only needed for code updates.

---

## 🛠 Tech

- **Vanilla HTML / CSS / JavaScript** — no build step, no framework, no runtime dependencies.
- **localStorage** — habits stored as base36 bitmasks (`ht:d:<id>:YYYY-MM`); notes at `ht:n:<id>:YYYY-MM-DD`; meta at `ht:meta:v1`; two auto-backup slots at `ht:autobackup_1/2`.
- **Service Worker** — cache-first for assets, network-first for navigation.
- **Web App Manifest** — installable PWA with standalone display.
- **WebCrypto** — AES-GCM encryption for JSON exports.

### Files

| File | Purpose |
|------|---------|
| `index.html` | App shell |
| `styles.css` | iOS-style UI (light + dark) |
| `app.js` | All application logic |
| `theme.js` | Pre-paint theme + accent loader (synchronous, in `<head>`) |
| `themes.js` | Six preset palettes (`window.HABIT_THEMES`) |
| `packs.js` | Four starter habit packs (`window.HABIT_PACKS`) |
| `manifest.json` | PWA metadata |
| `sw.js` | Offline service worker |
| `icon.svg` | App icon (vector) |
| `icon-180.png` | iOS and manifest icon |
| `.eslintrc.json` | ESLint config (no-undef gate) |
| `.github/workflows/ci.yaml` | CI: syntax, ESLint, critical-function grep |

---

## 🧑‍💻 Run locally

No build step or dependencies. From the repo root run `python3 -m http.server 4173`, then open `http://localhost:4173` in a browser. A local HTTP server is required because service workers need HTTP, not `file://`.

---

## 🚀 Deploy your own copy

1. Fork or create a new public repo.
2. Upload all files above to the repo root.
3. Go to **Settings → Pages → Source: Deploy from a branch → Branch: `main` / root → Save**.
4. Wait about a minute. Your site is live at `https://<username>.github.io/<repo>/`.

Then:
- Update the "Live" link at the top of this README.
- Bump `CACHE` in `sw.js` and `APP_VERSION` in `app.js` every time you change assets.

---

## 💾 Backups

Habit data lives **only on your phone**. Auto-backups rotate daily into `localStorage`, but they're erased along with the app data if you clear the site — so use Export regularly.

- **Settings → Export JSON** — saves a file. Optional passphrase (AES-GCM 256, PBKDF2 100k iterations).
- **Settings → Export CSV** — for spreadsheets.
- **Settings → Import** — restores any of the above (plain or encrypted).
- **Settings → Restore Auto-Backup** — reverts to yesterday's snapshot.

---

## 🔒 Privacy

- **No network requests.** Zero `fetch()`, `XMLHttpRequest`, `WebSocket`, `EventSource`, or `sendBeacon` calls in `app.js`.
- **CSP enforced.** `default-src 'self'` via meta tag; `connect-src 'self'` blocks accidental third-party traffic.
- **Service worker** only intercepts same-origin GETs.
- **No analytics, ads, or telemetry.**

---

## 📄 License

MIT — do whatever you like with it.