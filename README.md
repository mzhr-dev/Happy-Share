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
You need [Node.js](https://nodejs.org) 20 or newer and a PostgreSQL database (a free Supabase project works).

```bash
npm install
cp .env.example .env
```
Fill in `.env` with your database details, then:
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
| `src/app/actions/` | Everything that changes data (with permission checks) |
| `src/app/` | The pages |
| `prisma/schema.prisma` | Database tables |

## Going live (Supabase + Vercel)
1. **Supabase:** create a project. Click **Connect** and copy two connection strings:
   - *Transaction pooler* (port 6543): add `?pgbouncer=true` at the end. This is `DATABASE_URL`.
   - *Session pooler* (port 5432). This is `DIRECT_URL`.
   Replace `[YOUR-PASSWORD]` in both with your database password.
2. **Vercel:** import this GitHub repository. Under *Environment Variables*, add `DATABASE_URL` and `DIRECT_URL`, then click **Deploy**.
   The build creates the database tables automatically (`prisma migrate deploy`).

Security notes: sessions use secure, HTTP-only cookies; passwords are hashed with bcrypt;
10 wrong passwords lock that email for 15 minutes; every group page checks membership.
