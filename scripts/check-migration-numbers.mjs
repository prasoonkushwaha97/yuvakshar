import fs from "node:fs";
import path from "node:path";

const migrationsDir = path.join(process.cwd(), "supabase", "migrations");
const LEGACY_DUPLICATE_ALLOWLIST = new Set(["038"]);

if (!fs.existsSync(migrationsDir)) {
  console.log("No supabase/migrations directory found; skipping.");
  process.exit(0);
}

const files = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith(".sql"))
  .sort();

const byNum = new Map();
for (const file of files) {
  // Matches either `048_name.sql` or `20261222000001_048_name.sql`
  const m = file.match(/^(?:\d{14}_)?(\d{3})_/);
  if (!m) continue;
  const num = m[1];
  const list = byNum.get(num) || [];
  list.push(file);
  byNum.set(num, list);
}

let hasConflict = false;
for (const [num, list] of [...byNum.entries()].sort()) {
  if (list.length > 1) {
    if (LEGACY_DUPLICATE_ALLOWLIST.has(num)) {
      console.warn(`[WARN] Legacy historical duplicate migration ${num}: ${list.join(", ")}`);
    } else {
      console.error(`[ERROR] Duplicate migration number ${num}: ${list.join(", ")}`);
      hasConflict = true;
    }
  }
}

if (hasConflict) {
  console.error("Migration numbering conflict detected. Renumber new migrations to next unused ID (052+).");
  process.exit(1);
}

console.log(`Migration numbering check passed (${files.length} SQL files scanned).`);
