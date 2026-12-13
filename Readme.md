# Habit Tracker

A colorful, **offline-first** habit tracker that runs as a Progressive Web App (PWA) on iPhone and Android. No accounts, no backend, no tracking — **your data never leaves your device**.

![Made with vanilla JS](https://img.shields.io/badge/made%20with-vanilla%20JS-yellow)
![No dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)
![PWA](https://img.shields.io/badge/PWA-installable-blue)
![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey)

---

## ✨ Features

- **Multiple schedule types** — Daily, Mon–Fri, Weekends, 1×/week, 2×/week, 3×/week, and Once/2 weeks.
- **Tap-to-mark** — Tap the circle on any habit to check it off. Full month calendar to backfill missed days.
- **Weekly progress ring** — See how the current week is going across all habits at a glance.
- **Monthly status** — Green (≥80%), Amber (50–79%), Red (<50%) based on expected vs. completed.
- **Trends & streaks** — 3-month trend dots per habit, plus current and best streak.
- **Daily motivation** — A new quote every day, personalized greeting, and celebratory toasts.
- **Colorful & native-feeling UI** — iOS-style grouped lists, gradient hero card, automatic dark mode.
- **Compact storage** — One base36 bitmask per habit per month (~6 chars/month), plus export/import JSON backups.
- **100% private** — All data lives in `localStorage` on your device. Nothing is sent anywhere.

---

## 📱 Install on your phone

### iPhone (Safari only)
1. Open the hosted URL in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Launch from the Home Screen — the service worker caches everything for offline use.

### Android (Chrome)
1. Open the URL in **Chrome**.
2. Tap **⋮ → Install app** (or "Add to Home screen").
3. Launch once to cache.

After the first launch, the app works fully offline. GitHub is no longer needed for day-to-day use.

---

## 🛠 Tech

- **Vanilla HTML / CSS / JavaScript** — no build step, no framework, no dependencies.
- **`localStorage`** — habits stored as base36 bitmasks; export/import as JSON.
- **Service Worker** — offline caching via a standard cache-first strategy.
- **Web App Manifest** — installable PWA with standalone display mode.

Files:

| File | Purpose |
|------|---------|
| `index.html` | App shell |
| `styles.css` | iOS-style UI (light + dark) |
| `app.js` | All logic, storage, rendering |
| `manifest.json` | PWA metadata |
| `sw.js` | Offline service worker |
| `icon.svg` | App icon |
| `icon-180.png` | iOS and manifest app icon |

---

## 🧑‍💻 Run locally

This app has no build step or package dependencies. From the repository root, serve the files over HTTP:

```sh
python3 -m http.server 4173
```

Open `http://localhost:4173`. A local HTTP server is recommended because service workers require HTTP (not `file://`) and PWA installs require a secure context.

---

## 🚀 Deploy your own copy

1. **Fork** or create a new public repo.
2. Upload all seven files listed above to the repo root.
3. Go to **Settings → Pages → Source: Deploy from a branch → Branch: `main` / root → Save**.
4. Wait ~1 minute. Your site will be live at `https://<username>.github.io/<repo>/`.

That's it — no build, no config.

---

## 💾 Backups

Habit data lives **only on your phone**. To protect against loss:

- Go to **Settings → Export data** regularly to save a JSON backup.
- Restore any time with **Settings → Import data**.
- On Android, tap **Protect data** once to request persistent storage from the browser.

---

## 📄 License

MIT — do whatever you like with it.