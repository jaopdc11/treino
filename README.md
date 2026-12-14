# Treino

Single-user Android gym app: workout log, morning weight, streak and XP. React + Vite + TypeScript + Tailwind CSS 3.3.2 inside Capacitor 8. Data lives on the VPS (`web/treino-api`); the phone keeps a cache and an outbox in IndexedDB (no SQLite).

## Scripts

- `npm test` runs Vitest.
- `npm run build` type-checks and builds to `dist/` (deployed to GitHub Pages on push to `main`).
- `npx cap sync android` updates the Android project; needed only when native code, plugins or `capacitor.config.json` change.

## Android shell

The app does not bundle the site: `server.url` in `capacitor.config.json` makes the WebView load the live site at `https://treino.jaopd.dev`, so a site deploy reaches the phone without a new APK. Capacitor still injects its bridge into that origin, so the native plugins (fingerprint, rest notification, haptics, weight widget) keep working. `shell/index.html` exists only because Capacitor requires a `webDir`.

`public/sw.js` caches the site on each online visit, so the app opens without signal after the first launch. The outbox keeps sets until the network returns.

`VITE_API_URL` sets the API base URL (default `https://treino.api.jaopd.dev`). The page origin is `https://treino.jaopd.dev`, which the API must allow in `ORIGEM`.

## Release signing warning

The Android release build type is signed with the **debug** keystore (`signingConfig signingConfigs.debug`) so it can be installed and measured without a keystore. This must be replaced with a real signing config before any store publish. Judge smoothness only on a release build.
