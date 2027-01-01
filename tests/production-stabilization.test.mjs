import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (p) => fs.readFileSync(path.resolve(p), "utf8");

test("upload limits fit inside the Server Action and Vercel request caps", () => {
  assert.match(read("next.config.ts"), /bodySizeLimit: "4\.4mb"/);
  assert.match(read("src/lib/actions/adCreativeActions.ts"), /MAX_ORIGINAL_BYTES = 4 \* 1024 \* 1024/);
});

test("non-uuid audit targets are kept in details instead of the uuid column", () => {
  const src = read("src/lib/actions/governanceAuditActions.ts");
  assert.match(src, /entity_id: entityUuid/);
  assert.match(src, /safeDetails\.entity_ref = entity_id/);
});

test("user audit history does not embed the unexposed auth.users relation", () => {
  assert.doesNotMatch(read("src/lib/actions/auditActions.ts"), /performed_by\(id\)/);
});
