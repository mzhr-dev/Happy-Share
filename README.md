# Hisaab: shared expense tracker

Track money spent together by hostel roommates, student groups, trips or small business partners.
Hisaab shows who has paid more, who owes, and the **fewest payments** that settle everyone.

## What's in Version 1
- Sign up / log in (email + password)
- Groups with any currency (PKR by default), invite link + "Share on WhatsApp"
- People who don't have an account yet (added by name; they claim their name when they join)
- Expenses with category and date, paid by one person or several
- Split equally, by exact amounts, by percent, or by shares
- Balances, settle-up suggestions and "Mark paid"
- Change history: every add, edit and delete is logged
- Installs on a phone home screen like an app

## Run it on your computer
You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
cp .env.example .env
npx prisma migrate dev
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
| `src/app/actions/` | Everything that changes data (with permission checks) |
| `src/app/` | The pages |
| `prisma/schema.prisma` | Database tables |

## Going live (later)
1. Create a free Postgres database on Supabase.
2. In `prisma/schema.prisma` change `provider = "sqlite"` to `provider = "postgresql"`.
3. Set `DATABASE_URL` to the Supabase connection string, delete `prisma/migrations`, and run `npx prisma migrate dev --name init`.
4. Push to GitHub and import the repo on Vercel, adding `DATABASE_URL` in Vercel's settings.
