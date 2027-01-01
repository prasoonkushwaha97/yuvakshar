# Recovery: migration 20261230122237

If a legitimate action fails with "permission denied" or an RLS error after this
migration, add the narrow permission that is missing in a new migration.

- A new user-editable profile column needs:
  `grant update (<column>) on public.profiles to authenticated;`
- Privileged profile columns are written only by server code using the service role.

Do not restore the previous broad policies. Test on staging first.

## Migration history warning
Some files in `supabase/migrations` have versions that differ from the versions
recorded in production, and some were never recorded. Do not run
`supabase db push` against production until `supabase migration list` has been
reconciled.
