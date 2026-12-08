# Production readiness (database track)

**Date:** Phase 4–11 implementation  
**App:** Single-tenant trade ERP on PostgreSQL 16

## Done in repo

| Item | Location |
|------|----------|
| Baseline migration | `drizzle/0000_baseline.sql` |
| Constraints + indexes | `drizzle/0001_constraints_indexes.sql` |
| Migrate / stamp / backup scripts | `scripts/db-migrate.ts`, `db-stamp-baseline.ts`, `db-backup.ts` |
| Integrity tests | `npm run test:db-integrity` |
| Deadlock retry (2 retries) | `src/lib/server.ts` `tx()` |
| DR guide | [DISASTER-RECOVERY.md](./DISASTER-RECOVERY.md) |
| Brownfield reconcile | [RECONCILE-EXISTING-DB.md](./RECONCILE-EXISTING-DB.md) |
| CI | `.github/workflows/db-ci.yml` |

## Before go-live checklist

- [ ] `DATABASE_URL` uses dedicated `erp_app` role (see [SECURITY-ROLES.md](./SECURITY-ROLES.md))
- [ ] Schema applied via `db:migrate` (not `db:push`) on production
- [ ] Brownfield: `db:stamp-baseline` then `db:migrate` if upgrading from push
- [ ] Daily `pg_dump` scheduled off-server
- [ ] Monthly restore drill documented
- [ ] `COOKIE_SECURE=true` on HTTPS
- [ ] Vercel: do not rely on JSON backup API for DR

## Known limitations

- JSON in-app restore remains destructive (`TRUNCATE CASCADE`).
- Numeric still parsed as JS `number` at ORM layer ([DECIMAL-STRATEGY.md](./DECIMAL-STRATEGY.md)).
- No read replica / partitioning until volume requires it.