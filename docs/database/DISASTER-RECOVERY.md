# Disaster recovery

| Target | Value |
|--------|--------|
| **RPO** | 24 hours (daily logical backup) |
| **RTO** | 4 hours (restore + verify + cutover) |

## Production backup (required)

Use **PostgreSQL logical backup**, not the in-app JSON export on Vercel:

```bash
npm run db:backup
# or:
pg_dump "$DATABASE_URL" -Fc -f erp-$(date +%Y%m%d).dump --no-owner --no-acl
```

Store dumps **off-server** (S3, another VPS, encrypted disk). Retain at least 14 daily + 4 weekly.

## Restore drill (monthly on staging)

1. Create empty database `app_db_restore_test`.
2. `pg_restore --clean --if-exists --dbname=... -Fc erp-YYYYMMDD.dump`
3. Point staging app at restore DB.
4. Run `npm run test:core` and `npm run test:db-integrity`.

## In-app JSON backup (`/api/backup`)

- Suitable for **small dev exports** only.
- Restore uses `TRUNCATE ... CASCADE` — **destructive**.
- Not available for durable storage on Vercel serverless disks.

## Failure scenarios

| Scenario | Action |
|----------|--------|
| Bad migration | Do not re-run blindly; restore last good dump to staging, fix SQL, retry migrate |
| Data corruption | Restore dump; replay missing docs manually if gap < RPO |
| Lost `DATABASE_URL` | Recover from host provider; restores unchanged |