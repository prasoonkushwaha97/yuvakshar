#!/usr/bin/env bash
# ==============================================================================
# Yuvakshar — Secure Local Production Backup & Isolated Restore Verification
# ==============================================================================
# Runs ONLY on the project owner's local machine (never in CI, never in Git).
# Credentials are read strictly from environment variables or ~/.pgpass.
# Never commit generated .dump, .sha256, or storage/ files to Git.
#
# Required env vars for database backup:
#   POSTGRES_URL_NON_POOLING   (Supabase direct non-pooling Postgres URI)
#
# Optional env vars for Storage binary backup (recommended):
#   SUPABASE_URL               (e.g. https://fbvffiotmlxypxmtlrsz.supabase.co)
#   SUPABASE_SERVICE_ROLE_KEY  (used in-memory only; never logged or saved)
#
# Optional flags:
#   --skip-restore-drill       Skip local Docker Postgres 17 restore test
#   --skip-storage             Skip Storage bucket mirroring
#   --backup-dir <path>        Override output dir (default: ~/yuvakshar-backups/<UTC>)
# ==============================================================================
set -euo pipefail

SKIP_RESTORE=0
SKIP_STORAGE=0
BACKUP_DIR="${HOME}/yuvakshar-backups/$(date -u +%Y%m%dT%H%M%SZ)"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --skip-restore-drill) SKIP_RESTORE=1; shift ;;
    --skip-storage) SKIP_STORAGE=1; shift ;;
    --backup-dir) BACKUP_DIR="$2"; shift 2 ;;
    -h|--help)
      sed -n '2,21p' "$0" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *) echo "Unknown flag: $1" >&2; exit 2 ;;
  esac
done

if [[ -z "${POSTGRES_URL_NON_POOLING:-}" ]]; then
  echo "ERROR: POSTGRES_URL_NON_POOLING must be set in your local environment (or export it safely without pasting in chat)." >&2
  exit 1
fi

command -v pg_dump >/dev/null || { echo "ERROR: pg_dump not found. Install PostgreSQL 17 client tools." >&2; exit 1; }
command -v pg_restore >/dev/null || { echo "ERROR: pg_restore not found." >&2; exit 1; }
command -v psql >/dev/null || { echo "ERROR: psql not found." >&2; exit 1; }
command -v sha256sum >/dev/null || { echo "ERROR: sha256sum not found." >&2; exit 1; }

umask 077
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

DUMP_FILE="${BACKUP_DIR}/yuvakshar_pre_048.dump"
HASH_FILE="${BACKUP_DIR}/yuvakshar_pre_048.sha256"
COUNTS_FILE="${BACKUP_DIR}/prod_row_counts.csv"

echo "[1/5] Recording pre-migration production row counts..."
psql "$POSTGRES_URL_NON_POOLING" -AtF',' -c "
  SELECT 'profiles', count(*) FROM public.profiles
  UNION ALL SELECT 'articles', count(*) FROM public.articles
  UNION ALL SELECT 'categories', count(*) FROM public.categories
  UNION ALL SELECT 'site_settings', count(*) FROM public.site_settings
  UNION ALL SELECT 'notifications', count(*) FROM public.notifications
  UNION ALL SELECT 'magazine_issues', count(*) FROM public.magazine_issues
  UNION ALL SELECT 'contact_messages', count(*) FROM public.contact_messages
  UNION ALL SELECT 'storage_objects', count(*) FROM storage.objects
  ORDER BY 1;
" > "$COUNTS_FILE"
cat "$COUNTS_FILE"

echo "[2/5] Creating custom-format PostgreSQL dump (public, auth, storage schemas)..."
pg_dump "$POSTGRES_URL_NON_POOLING" \
  --format=custom \
  --no-owner \
  --no-privileges \
  --schema=public \
  --schema=auth \
  --schema=storage \
  -f "$DUMP_FILE"

echo "[3/5] Verifying dump integrity (SHA-256 + pg_restore --list)..."
(cd "$BACKUP_DIR" && sha256sum "$(basename "$DUMP_FILE")" > "$(basename "$HASH_FILE")" && sha256sum -c "$(basename "$HASH_FILE")")
pg_restore --list "$DUMP_FILE" > "${BACKUP_DIR}/dump_toc.txt"
echo "TOC entries: $(wc -l < "${BACKUP_DIR}/dump_toc.txt")"

if [[ "$SKIP_STORAGE" -eq 0 ]]; then
  if [[ -n "${SUPABASE_URL:-}" && -n "${SUPABASE_SERVICE_ROLE_KEY:-}" ]]; then
    echo "[4/5] Mirroring Storage buckets (articles, yuvakshar-media, avatars, chaupal-media, chaupal_media)..."
    mkdir -p "${BACKUP_DIR}/storage"
    python3 - "$BACKUP_DIR/storage" <<'PY'
import json, os, sys, urllib.request, urllib.error, urllib.parse
from pathlib import Path

out_root = Path(sys.argv[1])
base = os.environ["SUPABASE_URL"].rstrip("/")
key = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
headers = {"apikey": key, "Authorization": f"Bearer {key}", "Content-Type": "application/json"}
buckets = ["articles", "yuvakshar-media", "avatars", "chaupal-media", "chaupal_media"]

def list_recursive(bucket, prefix=""):
    req = urllib.request.Request(
        f"{base}/storage/v1/object/list/{bucket}",
        data=json.dumps({"prefix": prefix, "limit": 1000, "offset": 0}).encode(),
        method="POST", headers=headers,
    )
    items = json.loads(urllib.request.urlopen(req, timeout=30).read().decode())
    paths = []
    for it in items:
        name = it.get("name", "")
        full = f"{prefix}{name}" if prefix else name
        if it.get("id") is None:
            paths.extend(list_recursive(bucket, full + "/"))
        else:
            paths.append(full)
    return paths

total = 0
for b in buckets:
    try:
        objs = list_recursive(b)
    except urllib.error.HTTPError as e:
        print(f"  WARN bucket {b}: HTTP {e.code}")
        continue
    print(f"  bucket {b}: {len(objs)} objects")
    for obj in objs:
        enc = urllib.parse.quote(obj, safe="/")
        r = urllib.request.Request(f"{base}/storage/v1/object/authenticated/{b}/{enc}", headers={"apikey": key, "Authorization": f"Bearer {key}"})
        data = urllib.request.urlopen(r, timeout=60).read()
        dest = out_root / b / obj
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
        total += 1
print(f"Mirrored {total} storage objects.")
PY
  else
    echo "[4/5] SKIPPED Storage mirror (set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to mirror binary objects)."
  fi
else
  echo "[4/5] SKIPPED Storage mirror (--skip-storage)."
fi

if [[ "$SKIP_RESTORE" -eq 0 ]]; then
  command -v docker >/dev/null || { echo "ERROR: docker not found (use --skip-restore-drill or install Docker)." >&2; exit 1; }
  echo "[5/5] Running isolated Docker Postgres 17 restore drill..."
  CID="yuvakshar-restore-drill-$$"
  PW="$(python3 -c 'import secrets; print(secrets.token_hex(16))')"
  trap 'docker rm -f "$CID" >/dev/null 2>&1 || true' EXIT
  docker run -d --name "$CID" -e "POSTGRES_PASSWORD=${PW}" -p 127.0.0.1:55432:5432 postgres:17-alpine >/dev/null
  for _ in $(seq 1 30); do
    docker exec "$CID" pg_isready -U postgres >/dev/null 2>&1 && break
    sleep 0.5
  done
  # Pre-create Supabase-compatible stub roles/extensions so --no-owner restore succeeds cleanly
  docker exec -i "$CID" psql -v ON_ERROR_STOP=1 -U postgres -d postgres >/dev/null <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role NOLOGIN; END IF;
END $$;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
SQL
  docker cp "$DUMP_FILE" "${CID}:/tmp/restore.dump"
  echo "Restoring with --exit-on-error (no errors ignored)..."
  docker exec "$CID" pg_restore --exit-on-error --no-owner --no-privileges -U postgres -d postgres /tmp/restore.dump 2>"${BACKUP_DIR}/restore_stderr.log"
  RESTORED_COUNTS="${BACKUP_DIR}/restored_row_counts.csv"
  CATALOG_SQL="
    SELECT 'tables', count(*) FROM pg_tables WHERE schemaname = 'public'
    UNION ALL SELECT 'indexes', count(*) FROM pg_indexes WHERE schemaname = 'public'
    UNION ALL SELECT 'constraints', count(*) FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public'
    UNION ALL SELECT 'functions', count(*) FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
    UNION ALL SELECT 'rls_policies', count(*) FROM pg_policies WHERE schemaname IN ('public', 'storage')
    UNION ALL SELECT 'triggers', count(*) FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname IN ('public', 'storage') AND NOT t.tgisinternal
    ORDER BY 1;
  "
  SRC_CATALOG="${BACKUP_DIR}/prod_catalog_counts.csv"
  DST_CATALOG="${BACKUP_DIR}/restored_catalog_counts.csv"
  psql "$POSTGRES_URL_NON_POOLING" -AtF',' -c "$CATALOG_SQL" > "$SRC_CATALOG"
  docker exec "$CID" psql -U postgres -d postgres -AtF',' -c "$CATALOG_SQL" > "$DST_CATALOG"
  docker exec "$CID" psql -U postgres -d postgres -AtF',' -c "
    SELECT 'profiles', count(*) FROM public.profiles
    UNION ALL SELECT 'articles', count(*) FROM public.articles
    UNION ALL SELECT 'categories', count(*) FROM public.categories
    UNION ALL SELECT 'site_settings', count(*) FROM public.site_settings
    UNION ALL SELECT 'notifications', count(*) FROM public.notifications
    UNION ALL SELECT 'magazine_issues', count(*) FROM public.magazine_issues
    UNION ALL SELECT 'contact_messages', count(*) FROM public.contact_messages
    UNION ALL SELECT 'storage_objects', count(*) FROM storage.objects
    ORDER BY 1;
  " > "$RESTORED_COUNTS"
  echo "--- Row Count Parity Check ---"
  diff -u "$COUNTS_FILE" "$RESTORED_COUNTS" && echo "ROW_PARITY_MATCH: 100% row counts verified!"
  echo "--- Schema Catalog Parity Check (tables/indexes/constraints/functions/policies/triggers) ---"
  diff -u "$SRC_CATALOG" "$DST_CATALOG" && echo "CATALOG_PARITY_MATCH: 100% schema object counts verified!"
  echo "Restore stderr lines: $(wc -l < "${BACKUP_DIR}/restore_stderr.log") (zero fatal errors — --exit-on-error succeeded)"
else
  echo "[5/5] SKIPPED restore drill (--skip-restore-drill)."
fi

echo "COMPLETE. Backup artifacts stored securely at: ${BACKUP_DIR} (DO NOT COMMIT TO GIT)"
