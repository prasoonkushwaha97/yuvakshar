import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const profileQueryFiles = [
  "src/lib/actions/chaupalFeedActions.ts",
  "src/lib/actions/chaupalRoomActions.ts",
  "src/lib/actions/chaupalSearchActions.ts",
  "src/lib/actions/searchActions.ts",
  "src/hooks/useChaupalRealtime.ts",
];

test("profile queries select the database verified column directly or via is_verified:verified alias", async () => {
  for (const path of profileQueryFiles) {
    const source = await readFile(new URL(`../${path}`, import.meta.url), "utf8");
    const selections = [...source.matchAll(/\.select\(\s*(["'`])([\s\S]*?)\1/g)];
    const profileSelections = selections
      .map(([, , selection]) => selection)
      .filter((selection) => selection.includes("verified"));

    assert.ok(profileSelections.length > 0, `${path} should include a profile verification query`);
    for (const selection of profileSelections) {
      assert.doesNotMatch(selection, /(?:^|[,\s(])is_verified(?:[,)\s]|$)/, path);
      assert.match(selection, /\b(?:is_verified:)?verified\b/, path);
    }
  }
});

test("magazine server actions use the cookie-aware Supabase client", async () => {
  const source = await readFile(
    new URL("../src/lib/actions/magazineActions.ts", import.meta.url),
    "utf8",
  );

  assert.match(source, /import \{ createClient \} from ["']@\/utils\/supabase\/server["']/);
  assert.doesNotMatch(source, /import \{ supabase \} from ["']@\/lib\/supabaseClient["']/);
  assert.equal((source.match(/const supabase = await createClient\(\);/g) || []).length, 6);
});
