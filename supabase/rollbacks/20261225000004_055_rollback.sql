-- Rollback for Migration 055 (leaves existing notifications & preferences intact)
BEGIN;
DROP TABLE IF EXISTS public.notification_audit_logs;
DROP TABLE IF EXISTS public.notification_delivery_logs;
DROP TABLE IF EXISTS public.notification_delivery_jobs;
DROP TABLE IF EXISTS public.notification_campaigns;
DROP TABLE IF EXISTS public.notification_rules;
DROP TABLE IF EXISTS public.push_subscriptions;
COMMIT;
