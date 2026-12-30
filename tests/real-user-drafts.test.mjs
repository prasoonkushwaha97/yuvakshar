import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("ProfileDraftsTab removes all dummy MOCK_DRAFTS and uses real Writing Studio routes", () => {
  const src = read("src/components/profile/ProfileDraftsTab.tsx");

  assert.doesNotMatch(src, /MOCK_DRAFTS/);
  assert.doesNotMatch(src, /भारत की अर्थव्यवस्था: एक नया दृष्टिकोण/);
  assert.doesNotMatch(src, /तकनीकी विकास और हमारा समाज/);
  assert.doesNotMatch(src, /जलवायु परिवर्तन का प्रभाव/);
  assert.doesNotMatch(src, /\/workspace\/articles\/\$\{draft\.id\}\/edit/);

  assert.match(src, /getUserSubmissions\(\)/);
  assert.match(src, /submitExistingDraft\(/);
  assert.match(src, /deleteUserDraft\(/);
  assert.match(src, /\/workspace\/articles\/submission\/\$\{draft\.id\}/);
  assert.match(src, /item\.status !== ArticleStatus\.Published/);
  assert.match(src, /अभी आपका कोई प्रारूप नहीं है।/);
  assert.match(src, /नया लेख लिखें/);
  assert.match(src, /setDrafts\(\[\]\)/);
  assert.match(src, /if \(!isAuthorizedOwner\)/);
});

test("userSubmissionActions enforces auth, UUID, ownership, and status checks on draft actions", () => {
  const src = read("src/lib/actions/userSubmissionActions.ts");

  assert.match(src, /export async function deleteUserDraft\(id: string\)/);
  assert.match(src, /export async function submitExistingDraft\(id: string\)/);
  assert.match(src, /\.eq\("author_id", user\.id\)/);
  assert.match(src, /existing\.author_id !== user\.id/);
  assert.match(src, /existing\.status !== ArticleStatus\.Draft/);
  assert.match(src, /EDITABLE_CONTRIBUTOR_STATUSES\.has\(existing\.status\)/);
});

test("UserProfile page strictly guards Drafts tab with Boolean owner check", () => {
  const src = read("src/app/(public)/u/[username]/page.tsx");

  assert.match(
    src,
    /const isOwner = Boolean\(currentUser\?\.id && dbUser\?\.id && currentUser\.id === dbUser\.id\);/
  );
  assert.match(src, /activeTab === "drafts" && isOwner/);
  assert.doesNotMatch(src, /const userDrafts =/);
});
