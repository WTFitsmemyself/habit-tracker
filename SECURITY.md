# Security Policy

## Architecture & Threat Model

Habit Tracker is a static, client-side Progressive Web App with **no backend servers or user accounts**:

- **Local storage only:** All habit logs, notes, and preferences are stored in `localStorage` on the user's device.
- **No network traffic:** The app makes zero network requests after initial asset caching, enforced by a strict Content Security Policy (`default-src 'self'; connect-src 'self'`).
- **Encrypted backups:** Optional password-protected JSON exports use WebCrypto (`AES-GCM` 256-bit with `PBKDF2` SHA-256, 100,000 iterations). Passwords are never stored or recoverable.
- **Import validation:** Imported JSON backups and custom themes are schema-validated and sanitized before being written to storage.

## Supported Versions

Security fixes are applied to the latest version on the `main` branch.

| Version | Supported |
| ------- | --------- |
| `main` (v6+) | Yes |
| Older snapshots | No |

## Reporting a Vulnerability

If you discover a security vulnerability—such as Cross-Site Scripting (XSS) via imported JSON/themes, CSV formula injection bypasses, CSP weaknesses, or service worker cache issues—please report it responsibly:

1. **Do not open a public GitHub issue** with exploit details.
2. Use **GitHub Private Vulnerability Reporting** (under the repository's **Security → Advisories** tab) if enabled, or contact the maintainer directly through their GitHub profile.
3. Include a clear description of the issue, reproduction steps, and potential impact.

You can expect an acknowledgment within a few days and a fix once the issue is verified.
