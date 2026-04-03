# Native Targets

Noir Guard can now be wrapped into native shells without rewriting the React application.

## Chosen stack

- Desktop: Tauri
- Android: Capacitor

This combination keeps the shared web app intact while giving a lighter desktop runtime than Electron and a proper Android project for Play Store style packaging.

## Why this stack

- Tauri is typically lighter and closer to the host platform than Electron for desktop packaging
- Capacitor is a practical Android bridge for shipping the same app in a native project shell
- Both keep the current Vite/React app as the main product surface

## Desktop build prerequisites

- Rust toolchain
- Platform-specific native build dependencies required by Tauri

## Desktop commands

```bash
pnpm native:desktop:dev
pnpm native:desktop:build
```

## Android prerequisites

- Android Studio
- Android SDK and platform tools

## Android commands

Initialize the Android project once:

```bash
pnpm native:android:init
```

Sync the latest web build into the Android shell:

```bash
pnpm native:android:sync
```

Open the native Android project:

```bash
pnpm native:android:open
```

Build and run:

```bash
pnpm native:android:run
```

Build a debug APK directly:

```bash
pnpm native:android:apk:debug
```

Build a release APK directly:

```bash
pnpm native:android:apk:release
```

## Notes

- The React app remains the single UI codebase
- PWA support still exists alongside the native shells
- Android native folders are intentionally not committed yet; they can be generated with Capacitor when the SDK is available
- The app now detects Tauri, Capacitor, and installed PWA runtime modes at startup
- Browser-only install prompts are hidden automatically in native shells
- Native-capable environments now prefer system open/save dialogs for vault snapshots and encrypted import/export flows
- Service worker registration is skipped in native shells because the wrapper already ships the bundled app locally
- Tauri icons are generated from the same SVG sources used by the web app with `pnpm native:desktop:icons`
