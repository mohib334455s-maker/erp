# Database migration strategy

## Principles

1. **Single source of truth:** `src/db/schema.ts` defines the model; migrations are generated from it.
2. **Version control:** Every schema change = one migration folder under `drizzle/` (to be created in Phase 4).
3. **No destructive surprise:** `DROP`, `TRUNCATE`, column type narrowing require explicit approval + backup.
4. **Production:** run `drizzle-kit migrate` (or `npm run db:migrate`); **never** `drizzle-kit push`.
5. **Development:** `push` allowed locally only; prefer migrate for parity with production.

## Workflow (target)

```bash
# 1. Edit src/db/schema.ts
# 2. Generate migration
npm run db:generate -- --name describe_change

# 3. Review SQL in drizzle/<timestamp>_describe_change/
# 4. Apply locally
npm run db:migrate

# 5. Run tests
npm run test:core
npm run test:reports

# 6. Commit schema + migration SQL together
```

## Current state

| Mechanism | Use |
|-----------|-----|
| `npm run db:generate` | Generate SQL after editing `schema.ts` |
| `npm run db:migrate` | Apply migrations in `drizzle/` |
| `npm run db:stamp-baseline` | Brownfield: mark `0000_baseline` applied without re-running DDL |
| `npm run db:push` | Local dev only — no migration history |
| `npm run migrate:gaps` | **Deprecated** — folded into baseline schema |

See [RECONCILE-EXISTING-DB.md](./RECONCILE-EXISTING-DB.md).

## Rollback

- Drizzle migrations are **forward-only** by default.
- Each migration PR must include **manual down SQL** in PR description or `drizzle/down/` notes for critical changes.
- Production rollback = restore from `pg_dump` if migration failed mid-deploy.

## CI (Phase 11)

- Job spins up PostgreSQL service.
- `db:migrate` → `test:core` → `test:reports` → optional `test:db-integrity`.

## Checklist before production migration

- [ ] Backup completed (`pg_dump -Fc`) and verified on staging
- [ ] Migration reviewed by second person
- [ ] Lock window communicated if table rewrite expected
- [ ] App version compatible with new schema (deploy order: migrate first OR backward-compatible expand)