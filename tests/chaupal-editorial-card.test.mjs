import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("ChaupalEditorialCard removes redundant original author row, CTA labels, separators, and ExternalLink icon", () => {
  const src = read("src/components/chaupal/v2/ChaupalEditorialCard.tsx");

  const forbidden = [
    "source.authorName",
    "मूल समाचार पढ़ें",
    "मूल लेख पढ़ें",
    "मूल समाचार देखें",
    "मूल अंक पढ़ें",
    "Read Original Article",
    "Read Original News",
    "ExternalLink",
  ];
  for (const token of forbidden) {
    assert.equal(src.includes(token), false, `ChaupalEditorialCard must not contain "${token}"`);
  }

  // Must keep essential editorial preview fields
  assert.match(src, /publicationLabel/);
  assert.match(src, /source\.categoryName/);
  assert.match(src, /source\.title/);
  assert.match(src, /source\.excerpt/);
  assert.match(src, /source\.coverImage/);

  // Must be fully clickable, keyboard-focusable, reduced-motion safe, and handle unavailable state
  assert.match(src, /<Link[\s\S]*href=\{source\.canonicalUrl\}/);
  assert.match(src, /aria-label=\{source\.title \|\| publicationLabel\}/);
  assert.match(src, /focus-visible:ring-2/);
  assert.match(src, /motion-reduce:transition-none/);
  assert.match(src, /source\.status === "unavailable"/);
  assert.match(src, /rel="noopener noreferrer"/);
});

test("ChaupalPostCard keeps reposter identity in outer header and reuses ChaupalEditorialCard", () => {
  const postCard = read("src/components/chaupal/v2/ChaupalPostCard.tsx");
  assert.match(postCard, /import ChaupalEditorialCard from "\.\/ChaupalEditorialCard"/);
  assert.match(postCard, /<ChaupalEditorialCard source=\{post\.editorialSource\} \/>/);
  assert.match(postCard, /AuthorLink/);
  assert.match(postCard, /Repeat2/);
});
