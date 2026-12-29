import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("PublicLayout gates AppHeader, Footer, and MobileBottomNav with PublicChromeGate", () => {
  const layout = read("src/app/(public)/layout.tsx");
  const gate = read("src/components/layout/PublicChromeGate.tsx");

  assert.match(layout, /<PublicChromeGate>\s*<AppHeader/);
  assert.match(layout, /<PublicChromeGate>\s*<Footer/);
  assert.match(gate, /\/workspace\/articles\/new/);
  assert.match(gate, /\/workspace\/articles\/submission\//);
});

test("writingStudio helpers define exact Hindi placeholders, autosave labels, and 10 unchecked checklist items", () => {
  const src = read("src/lib/editorial/writingStudio.ts");

  assert.match(src, /coverAdd:\s*"मुख्य तस्वीर जोड़ें"/);
  assert.match(src, /headline:\s*"लेख का शीर्षक लिखें\.\.\."/);
  assert.match(src, /subtitle:\s*"संक्षिप्त परिचय लिखें\.\.\."/);
  assert.match(src, /body:\s*"अपना लेख यहाँ से लिखना शुरू करें\.\.\."/);

  assert.match(src, /saving:\s*"सहेजा जा रहा है\.\.\."/);
  assert.match(src, /saved:\s*"सभी बदलाव सुरक्षित हैं"/);
  assert.match(src, /error:\s*"बदलाव सुरक्षित नहीं हुए"/);
  assert.match(src, /retry:\s*"दोबारा प्रयास करें"/);

  const idMatches = src.match(/id:\s*"[a-z_]+"/g) || [];
  assert.equal(idMatches.length, 10, "Editorial checklist should contain exactly 10 items");
  assert.match(src, /state\[item\.id\] = false;/);
});

test("writingStudio word/character/reading-time helper handles Devanagari and English markup", async () => {
  const { computeWritingStats, validateSafeEditorialUrl, validateYoutubeEmbedUrl } = await import(
    "../src/lib/editorial/writingStudio.ts"
  );

  assert.deepEqual(computeWritingStats(""), { words: 0, characters: 0, readingMinutes: 0 });
  const hiStats = computeWritingStats("<p>यह <strong>युवाक्षर</strong> का नया लेख है।</p>");
  assert.equal(hiStats.words, 6);
  assert.ok(hiStats.characters > 0);
  assert.equal(hiStats.readingMinutes, 1);

  const mixedStats = computeWritingStats("# शीर्षक\n\nHindi and **English** [लिंक](https://yuvakshar.tech)");
  assert.equal(mixedStats.words, 5);

  assert.equal(validateSafeEditorialUrl("https://www.yuvakshar.tech").valid, true);
  assert.equal(validateSafeEditorialUrl("/articles/sample").valid, true);
  assert.equal(validateSafeEditorialUrl("javascript:alert(1)").valid, false);
  assert.equal(validateSafeEditorialUrl("data:text/html,<script>").valid, false);

  assert.equal(validateYoutubeEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ").valid, true);
  assert.equal(validateYoutubeEmbedUrl("https://youtu.be/dQw4w9WgXcQ").valid, true);
  assert.equal(validateYoutubeEmbedUrl("https://evil.example.com/watch?v=1").valid, false);
});

test("EditorToolbar removes window.prompt/prompt and uses grouped controls + overflow menu", () => {
  const toolbar = read("src/components/editor/EditorToolbar.tsx");

  assert.doesNotMatch(toolbar, /window\.prompt\s*\(/);
  assert.doesNotMatch(toolbar, /\bprompt\s*\(/);
  assert.match(toolbar, /MoreHorizontal/);
  assert.match(toolbar, /validateSafeEditorialUrl/);
  assert.match(toolbar, /validateYoutubeEmbedUrl/);
  assert.match(toolbar, /onMouseDown=\{\(e\) => e\.preventDefault\(\)\}/);
});

test("RichTextEditor renders placeholder attribute, sticky top-[56px] toolbar, IME guard, and Hindi stats", () => {
  const editor = read("src/components/editor/RichTextEditor.tsx");
  const css = read("src/app/globals.css");

  assert.match(editor, /WRITING_STUDIO_PLACEHOLDERS\.body/);
  assert.match(editor, /data-placeholder/);
  assert.match(editor, /sticky top-\[56px\]/);
  assert.match(editor, /compositionstart/);
  assert.match(editor, /compositionend/);
  assert.match(editor, /computeWritingStats/);
  assert.match(editor, /शब्द/);
  assert.match(editor, /अक्षर/);
  assert.match(css, /\.yuvakshar-editor-content \.ProseMirror\[data-empty="true"\]/);
});

test("SharedEditorClient has dedicated header, theme-aware official logos, Focus Mode, debounced autosave, and Neutral Graphite dark mode", () => {
  const client = read("src/components/editor/SharedEditorClient.tsx");

  assert.match(client, /yuvakshar_logo_header\.webp/);
  assert.match(client, /yuvakshar_logo_header_dark\.webp/);
  assert.match(client, /max-w-\[820px\]/);
  assert.match(client, /saveInFlightRef/);
  assert.match(client, /persistedIdRef/);
  assert.match(client, /focusMode/);
  assert.match(client, /EDITORIAL_CHECKLIST_ITEMS/);
  assert.match(client, /ARTICLE_TYPES/);
  assert.match(client, /dark:bg-\[#101114\]/);
  assert.match(client, /dark:bg-\[#151619\]/);
  assert.match(client, /dark:border-\[#303238\]/);
});
