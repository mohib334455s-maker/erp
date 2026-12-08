# Database roles (recommended production layout)

## Roles

| Role | Purpose |
|------|---------|
| `erp_owner` | Migrations, DDL, backups (human/CI only) |
| `erp_app` | Application runtime (`DATABASE_URL`) — DML on app tables |
| `erp_readonly` | Reporting / BI read-only |

## Example (run as superuser once)

```sql
CREATE ROLE erp_app LOGIN PASSWORD '...';
GRANT CONNECT ON DATABASE app_db TO erp_app;
GRANT USAGE ON SCHEMA public TO erp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO erp_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO erp_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO erp_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO erp_app;
```

Migrations should use a connection string with `erp_owner`, not `erp_app`.

## Application

- Passwords: scrypt in `users.password_hash`.
- Sessions: HTTP-only cookie; SHA-256 session id in DB.
- No SQL concatenation from user input in app code; use Drizzle / parameterized SQL.
- Set `COOKIE_SECURE=true` in production HTTPS.