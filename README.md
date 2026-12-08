# ERP — Trade & accounting (Next.js + PostgreSQL)

Multilingual ERP (Dari / Pashto / English): purchases, sales, exports, exchange, parties, inventory, accounting, partners, and reports.

## Requirements

- **Node.js** 20+
- **PostgreSQL** 16 (or use Docker below)

## Quick start (activation)

### 1. Database

**With Docker (recommended):**

```bash
docker compose up -d
```

**Or** install PostgreSQL locally and create database `app_db`.

### 2. Environment

```bash
cp .env.example .env
```

Edit `DATABASE_URL` if your host, port, or password differ. Default Docker port is **5434**.

### 3. Install & schema

```bash
npm install
npm run db:setup
```

**Existing DB from older `db:push`?** See [docs/database/RECONCILE-EXISTING-DB.md](docs/database/RECONCILE-EXISTING-DB.md) (`db:stamp-baseline` then `db:migrate`).

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. First-time setup (activate the app)

On the **first visit**, the login page shows **initial setup** (no users in the database yet):

1. Business name  
2. Your full name  
3. Username & password for the admin user  

After submit, log in with that user. Chart of accounts and default warehouse are created automatically.

## Production

```bash
npm run build
npm run start
```

Set `DATABASE_URL` on the server (Vercel/Railway/VPS). Apply schema with `npm run db:migrate` (and `ensure:split`) before go-live. Schedule `npm run db:backup` off-server — see [docs/database/DISASTER-RECOVERY.md](docs/database/DISASTER-RECOVERY.md).

### Deploy on Vercel

1. Import the GitHub repo `mohib334455s-maker/erp` (Framework: **Next.js**).
2. Add a hosted PostgreSQL (e.g. [Neon](https://neon.tech), Supabase, or Vercel Postgres).
3. **Postgres on Vercel:** Project → **Storage** → Create **Postgres** (or use Neon and paste the URL).
4. **Environment variables:** The app reads **`DATABASE_URL`** or **`POSTGRES_URL`** (Vercel Postgres sets `POSTGRES_URL` automatically). Apply to **Production** and **Preview**.
5. **Redeploy.** The `vercel-build` script runs migrations when a URL is present.
6. Open **`/login`** on your live URL and complete **first-time setup** (business name + admin user). Optional demo: `npm run demo:reset` locally with the same URL in `.env`.

The build no longer needs `DATABASE_URL` at compile time.

**UI-only deploy:** If you omit `DATABASE_URL`, the app runs in **preview mode** (dashboard and menus open with empty data; a banner explains that saving needs a database). Add `DATABASE_URL` when you want a full system.

## Useful scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Development server |
| `npm run db:setup` | **Migrate + default split** (first run & production) |
| `npm run db:migrate` | Apply SQL migrations in `drizzle/` |
| `npm run db:generate` | Generate migration after `schema.ts` change |
| `npm run db:stamp-baseline` | Brownfield DB (was `db:push`) |
| `npm run db:push` | Dev only — no migration history |
| `npm run reset:admin` | Reset login password (local) |
| `npm run test:db-integrity` | GL balance & stock checks |
| `npm run demo:seed` | Sample data (optional) |
| `npm run demo:clear` | Remove sample data |
| `npm run test:core` | Ledger / FIFO smoke test |
| `npm run test:reports` | All report queries smoke test |

## Demo data

```bash
npm run demo:seed    # load sample transactions
npm run demo:clear   # remove demo-only rows
```

## Repository

[https://github.com/mohib334455s-maker/erp](https://github.com/mohib334455s-maker/erp)

## License

MIT — see [LICENSE](LICENSE).