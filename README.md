# Treino

Single-user Android gym app: workout log, morning weight, streak and XP. React + Vite + TypeScript + Tailwind CSS 3.3.2 inside Capacitor 8. Data lives on the VPS (`web/treino-api`); the phone keeps a cache and an outbox in IndexedDB (no SQLite).

## Scripts

- `npm test` runs Vitest.
- `npm run build` type-checks and builds to `dist/`.
- `npx cap sync` copies the build into the Android project.

`VITE_API_URL` sets the API base URL (default `https://treino.api.jaopd.dev`). The WebView origin is `https://localhost`, which the API must allow in `ORIGEM`.

## Release signing warning

The Android release build type is signed with the **debug** keystore (`signingConfig signingConfigs.debug`) so it can be installed and measured without a keystore. This must be replaced with a real signing config before any store publish. Judge smoothness only on a release build.
