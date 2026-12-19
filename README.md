# Paynest: shared expense tracker

Track money spent together by flatmates, friends on a trip, student groups or small teams.
Paynest shows who has paid more, who owes, and the **fewest payments** that settle everyone.

## What's in Version 1
- Sign up / log in with [Clerk](https://clerk.com) (email, Google and more; forgot-password included)
- Groups with any currency (picked from your country by default), invite link + "Share on WhatsApp"
- People who don't have an account yet (added by name; they claim their name when they join)
- Expenses with category and date, paid by one person or several
- Split equally, by exact amounts, by percent, or by shares
- Balances, settle-up suggestions and "Mark paid"
- Repeating bills (rent, WiFi…): added automatically every week or month, with pause/resume/stop
- Monthly report: spending by category and person, money moved, who settles with whom; share on WhatsApp
- Change history: every add, edit and delete is logged
- Installs on a phone home screen like an app

## Run it on your computer
You need [Node.js](https://nodejs.org) 20 or newer and a PostgreSQL database (a free Supabase project works).

```bash
npm install
cp .env.example .env
```
Fill in `.env` with your database details and Clerk keys, then:
```bash
npx prisma migrate deploy
npm run dev
```
Then open http://localhost:3000.

## Tests
```bash
npm test
```
These check the money math: splitting, rounding, balances and settle-up.

## Project map (for whoever works on it next)
| Folder | What's there |
|---|---|
| `src/lib/split.ts` | Turns an expense into each person's exact share (no lost paisa) |
| `src/lib/balances.ts` | Balances and the fewest-payments settle-up calculation |
| `src/lib/money.ts` | Parsing and formatting amounts (stored as whole paisa) |
| `src/lib/auth.ts` | Who is signed in (Clerk), linked to our own User row |
| `src/lib/recurring.ts`, `schedule.ts` | Repeating bills: dates, and adding due copies (no scheduler needed) |
| `src/app/actions/` | Everything that changes data (with permission checks) |
| `src/app/` | The pages |
| `prisma/schema.prisma` | Database tables |

## Going live (Supabase + Vercel)
1. **Supabase:** create a project. Click **Connect** and copy two connection strings:
   - *Transaction pooler* (port 6543): add `?pgbouncer=true` at the end. This is `DATABASE_URL`.
   - *Session pooler* (port 5432). This is `DIRECT_URL`.
   Replace `[YOUR-PASSWORD]` in both with your database password.
2. **Clerk:** create an application at clerk.com. Under *Configure → API keys*, copy the publishable key and the secret key.
3. **Vercel:** import this GitHub repository. Under *Environment Variables*, add `DATABASE_URL`, `DIRECT_URL`,
   `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`, then click **Deploy**.
   The build creates the database tables automatically (`prisma migrate deploy`).

Security notes: Clerk handles passwords, sessions, email verification and blocking password guessing.
Every group page checks membership. Accounts made before Clerk are linked by their verified email.

## Android app (APK)

`android/` is a Trusted Web Activity: a small Android app that opens the live
site full screen in Chrome. Site changes show up in the app straight away; you
only rebuild the APK to change the icon, name or web address.

Android trusts the app because `public/.well-known/assetlinks.json` lists the
SHA-256 fingerprints of the keys the app is signed with: your upload key, and
the key Google Play signs it with (copy that one from Play Console, under
Test and release, App integrity). **Keep the keystore and its password safe
and out of git.** Every upload to Google Play must be signed with the same key.

Build (needs the Android SDK and Java 17+):

```bash
cd android
PAYNEST_KEYSTORE=/path/to/hisaab-release.jks PAYNEST_KEYSTORE_PASSWORD='...' gradle bundleRelease
```

For an update, raise `versionCode` in `android/app/build.gradle`. The bundle
for Google Play is written to `android/app/build/outputs/bundle/release/app-release.aab`
(`gradle assembleRelease` makes an APK you can install directly instead).

Everything for the Play Store listing (texts, answers, images) is in `play-store/`.
