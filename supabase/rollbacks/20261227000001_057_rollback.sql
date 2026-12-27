-- Rollback for Migration 057 (removes distributed auth rate-limit table & RPC)
BEGIN;

DROP FUNCTION IF EXISTS public.consume_auth_rate_limit(text, integer, integer);
DROP TABLE IF EXISTS public.auth_rate_limits;

COMMIT;
