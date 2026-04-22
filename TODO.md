# Noir Guard Roadmap

## Product direction

Build an offline multi-platform password manager that runs in the browser as a high-quality PWA, feels like a native explorer application, and keeps cryptography understandable for non-specialist users.

## Current emphasis

The completed foundation work has been removed from this file so the roadmap stays focused on what is still worth building next.

## Next 20 roadmap items

-6. Make sure tauri theme looks similar to the web theme if not, lets consider moving to capacitor.
-5. The password generator modal is transparent which is an undesirable state for either theme, make it adapt to the theme...
-4. If the vault is locked from locking itself when blur or focus lost then show instead of the button Lock vault on the top header, something like Unblock, and viceversa..
-3. The gradient colors are broken in the tauri desktop version, fix it by perhaps using other kind of colors in the desktop version.
-2. The keybindings aren't working in the tauri desktop version
-1. Make the data persist through updates without neither using network access nor writing to arbitrary path in the filesystem
0. Fix the support for importing key pass files
1. Add biometric or platform-auth assisted unlock where supported by WebAuthn or device credentials, while keeping an offline-first fallback.
2. Add a secure idle timeout with configurable lock intervals separate from blur-triggered auto-lock.
3. Add a first-run setup wizard that explains vault algorithms, backup strategy, and restore safety in plain language.
4. Add a dedicated mobile navigation mode optimized for thumb use on Android phones in portrait orientation.
5. Add tablet-specific split-pane behavior so the folder tree and credential detail views behave more like a native file manager.
6. Add a standalone credential detail drawer on mobile so users can inspect and copy fields without opening crowded dialogs.
7. Add attachment support for recovery codes, SSH config snippets, license files, and small encrypted notes.
8. Add TOTP secret storage and offline code generation for supported credentials.
9. Add passkey and WebAuthn metadata tracking for credentials that use modern authentication flows.
10. Add a proper trash or recycle-bin workflow for deleted folders and credentials with timed permanent deletion.
11. Add bulk export filters so users can export selected folders, selected credentials, or favorites only.
12. Add backup integrity verification and backup manifest summaries before restore is attempted.
13. Add a restore dry-run mode that previews collisions, folder remaps, and incoming item counts before writing anything.
14. Add device-specific sync adapters for safe local-first replication between browsers without requiring a central server.
15. Add importers for popular password managers such as KeePass CSV/XML exports, Bitwarden CSV, and browser export formats.
16. Add safer clipboard controls including per-field copy policy, shorter timers, and optional one-time reveal flows.
17. Add a PWA update manager that explains when a new offline bundle is available and lets the user refresh safely.
18. Add an accessibility pass focused on screen readers, keyboard-only navigation, reduced-motion support, and high-contrast states.
19. Add a vault health dashboard with backup freshness, stale-password counts, duplicate password counts, and restore readiness checks.
20. Add a full documentation section inside the app that explains vault format, backup behavior, restore strategy, and cryptographic choices in user-facing language.

## Near-term delivery focus

- Strengthen backup and restore trust with preview, integrity, and restore-dry-run tooling
- Improve mobile and tablet installed-PWA usability
- Expand offline authentication features such as TOTP and passkey-aware metadata
- Continue reducing friction between browser app behavior and native password-manager expectations
