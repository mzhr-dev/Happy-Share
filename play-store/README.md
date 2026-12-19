# Publishing Paynest on Google Play

Everything you paste into Play Console is in this file. The images are in `images/`.

- App ID (package name): `app.paynest` (permanent once uploaded)
- Version: 1.2 (version code 3), targets Android 16 (API level 36)
- The upload file is `app-release.aab` (sent separately; build it again with the steps in the main README)

---

## Step 1. Create the developer account

1. Go to https://play.google.com/console and sign in with the Google account you want to own the app.
2. Choose **Personal** (or **Organization** if you have a registered business).
3. Pay the one-time $25 fee and complete identity verification (ID document and phone number). This can take a few days.

## Step 2. Create the app

In Play Console: **Create app**.

| Field | Answer |
|---|---|
| App name | Paynest: Split Expenses |
| Default language | English (United States) |
| App or game | App |
| Free or paid | Free |
| Declarations | Tick both boxes (developer policies, US export laws) |

## Step 3. Store listing (Grow users, Store presence, Main store listing)

**App name** (max 30): `Paynest: Split Expenses`

**Short description** (max 80):

```
Split bills with flatmates, friends and teams. See who owes whom and settle up.
```

**Full description** (max 4000):

```
Paynest keeps track of money you share with other people, so nobody has to keep a list in their head.

Add what each person spends, and Paynest works out who owes whom. When it's time to settle, it shows the fewest payments that clear everything.

MADE FOR
• Flatmates sharing rent, bills and groceries
• Friends on a trip splitting hotels, travel and food
• Clubs, teams and small businesses sharing costs

WHAT YOU CAN DO
• Create a group and invite people with a link. People without the app can still be added by name.
• Add an expense in seconds: what it was for, how much, who paid.
• Split equally or by custom amounts, with one or several payers.
• Get a clear receipt for every expense, ready to share.
• See your balance in every group at a glance.
• Settle up with the fewest possible payments, and record payments as they happen.
• Set up repeating bills like rent and internet that add themselves every month or week.
• Get a monthly summary of where the money went.
• Use the currency you live in: over 20 currencies supported.

SIMPLE AND PRIVATE
• No ads, ever.
• Your data is never sold.
• Only the people in a group can see its expenses.
• Delete your account and data at any time from inside the app.

Paynest records shared spending. It does not move money, store card details or make payments for you.
```

**Graphics**

| Item | File |
|---|---|
| App icon (512 × 512) | `images/app-icon-512.png` |
| Feature graphic (1024 × 500) | `images/feature-graphic.png` |
| Phone screenshots (1080 × 1920), in this order | `images/screenshot-1-groups.png`, `screenshot-2-group.png`, `screenshot-4-receipt.png`, `screenshot-3-balances.png`, `screenshot-5-add.png`, `screenshot-6-settle.png` |

Tablet screenshots are optional; skip them.

**Store settings** (Store presence, Store settings)

| Field | Answer |
|---|---|
| Category | Finance |
| Tags | Budgeting, Personal finance (pick what Play offers that is closest) |
| Email address | An email people can contact you on (shown publicly) |
| Website | https://happy-share-smoky.vercel.app |

## Step 4. App content (Policy and programs, App content)

**Privacy policy**: `https://happy-share-smoky.vercel.app/privacy`

**Ads**: No, my app does not contain ads.

**App access**: All or some functionality is restricted.
Add instructions:
- Name: `Reviewer login`
- Username / Password: a test account you create yourself (see below)
- Instructions: `Log in with the email and password above. The account has two sample groups ("Sample: Flat 4B" and "Sample: Weekend trip") with expenses, payments and repeating bills.`

To make the test account: open the website in a private browser window and sign up with a spare email address and a password. On the empty groups screen, tap **Add sample groups**. Then log out and log in again in another private window to check it works without extra steps. Type the email and password only into Play Console, nowhere else.

**Content rating**: start the questionnaire.
- Category: All other app types (utility, productivity, communication).
- Violence, sexual content, language, drugs, gambling: No to all.
- Does the app let users interact or exchange content? Yes (people in a group see each other's expenses and names).
- Does the app share the user's location? No.
- Does the app let users buy digital goods? No.
- Expected rating: Everyone / PEGI 3 or similar.

**Target audience**: 18 and over. (Choosing younger ages adds the Families policy, which Paynest doesn't need.)

**News app**: No. **Government app**: No. **Health app**: No health features.

**Financial features**: Paynest only records amounts people type in. It does not move money, lend, invest, process payments or hold accounts. Choose "My app doesn't provide any financial features". If the list has an option for budgeting or expense tracking without money movement, choose that instead.

**Data safety**

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | Yes |
| Is all collected data encrypted in transit? | Yes |
| Do you provide a way for users to request that their data is deleted? | Yes |
| Delete account URL | `https://happy-share-smoky.vercel.app/delete-account` |

Data types to tick (for each: Collected = Yes, Shared = No, Processed ephemerally = No, Required, Purpose = App functionality and Account management):

| Data type | Why |
|---|---|
| Personal info: Name | Shown to people in your groups |
| Personal info: Email address | Login and account emails |
| Personal info: User IDs | Your account ID |
| Financial info: Other financial info | Expense amounts and payments people record |

Leave everything else unticked (location, contacts, photos, messages, device IDs, app activity, web browsing, health, files, calendar, audio).

"Shared" means given to another company for its own use. Clerk, Vercel and Supabase only run the service for Paynest, so they don't count as sharing.

## Step 5. Closed test (needed before you can publish to everyone)

New personal accounts must run a closed test with **at least 12 testers opted in for 14 days in a row**.

1. Test and release, Testing, **Closed testing**, Create track (or use "Alpha").
2. **Testers**: create an email list with at least 12 Gmail addresses of people who agreed to test.
3. **Create new release**: when asked about app signing, choose **Use Google-generated key** (Play App Signing). Upload `app-release.aab`.
4. Release name: `1.2`. Release notes:

```
<en-US>
First release of Paynest: split shared costs, see who owes whom and settle up with the fewest payments.
</en-US>
```

5. Save, review, then **Start rollout to Closed testing**.
6. Copy the **opt-in link** and send it to your testers. Each tester opens it, taps "Become a tester", then installs Paynest from Google Play.
7. Ask testers to open the app every few days during the 14 days. Google may refuse production access if testers rarely use it.

## Step 6. Tell the website about Google's signing key (important)

Google re-signs the app with its own key. Until the website lists that key, the app opens with a browser address bar at the top.

1. Play Console, Test and release, **App integrity**, App signing.
2. Copy the **SHA-256 certificate fingerprint** under "App signing key certificate".
3. Send it to Claude (it is not secret). It gets added to `public/.well-known/assetlinks.json` next to the upload key that is already there.

## Step 7. Apply for production

After 14 days with 12 or more testers: Dashboard, **Apply for production**. Answer the questions about your test. Once approved, create a production release with the same bundle (or a newer one) and roll it out. Reviews usually take a few days.

---

## Keep these safe

- **Upload key**: `hisaab-release.jks` and its password, sent earlier. Every future update must be signed with it. If you lose it, Play Console can reset it, but that takes a support request.
- Never upload the keystore or its password anywhere public, including GitHub.

## Updating the app later

Website changes appear in the app straight away; no new upload needed. Upload a new bundle only to change the icon, name, web address or Android target version: raise `versionCode` in `android/app/build.gradle`, build with `gradle bundleRelease`, and upload in Play Console.
