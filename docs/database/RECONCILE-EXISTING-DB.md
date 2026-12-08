# Brownfield: DB already created with `db:push`

If tables already exist and match `src/db/schema.ts`, **do not** run `0000_baseline` DDL again.

## Steps

1. Backup: `npm run db:backup` (or `pg_dump` manually).
2. Stamp baseline only:
   ```bash
   npm run db:stamp-baseline
   ```
3. Apply incremental migrations (constraints + indexes):
   ```bash
   npm run db:migrate
   ```
4. Verify:
   ```bash
   npm run test:core
   npm run test:db-integrity
   npm run test:reports
   ```

## Fresh database

```bash
npm run db:migrate
npm run ensure:split
```

No stamp needed.

## Legacy `migrate:gaps`

If you ran `migrate:gaps` before Phase 4, schema should already include `export_returns`, `credit_limit`, etc. The baseline migration matches full `schema.ts`; stamping is still correct for brownfield.