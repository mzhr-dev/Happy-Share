# Paynest for Android (React Native / Expo)

The native Paynest app. It uses the same accounts (Clerk) and the same data as
the website, through the JSON API in `src/app/api/v1` of the main project.

- `src/app` – screens (Expo Router: every file is a screen)
- `src/lib/api.ts` – talks to the Paynest server
- `src/lib/session.tsx` – sign in with Clerk

Run in a browser for quick checks: `npx expo start --web`.
Build an Android app: `npx expo prebuild -p android`, then `./gradlew assembleRelease` in `android/`.
