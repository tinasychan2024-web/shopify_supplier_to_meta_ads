-- Prisma needs a shadow database during `prisma migrate dev`.
-- Created here once on first container boot.
CREATE DATABASE app_shadow;
GRANT ALL PRIVILEGES ON DATABASE app_shadow TO app;
