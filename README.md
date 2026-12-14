# Habit Tracker

A colorful, **offline-first** habit tracker that runs as a Progressive Web App (PWA) on iPhone and Android.

## 🛡️ Supply Chain & Security (For Developers)
If you fork or deploy this repo, please enable the following on GitHub:
- **2FA** on your GitHub account.
- **Branch protection** on `main` (require PRs, status checks).
- Review **GitHub Copilot / Actions** permissions strictly.

## 🔒 Privacy & Data
- **No Backend:** All data lives in your browser's `localStorage`. The app cannot transmit data even if it wanted to.
- **Plaintext Notes & Backups:** By default, exporting your data (JSON/CSV) creates a readable file. **If you share this file, others can read your notes.** Use the built-in "Encrypt" option when exporting JSON, or store the files securely.

## 📱 Features
- Milestones, Confetti, and Shareable Streak Cards.
- Swipe gestures to complete habits.
- Passphrase-encrypted JSON backups (WebCrypto AES-GCM).
- .ics Calendar export for offline reminders.
- Atomic imports with rollback protection.