import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("globals.css implements official PDF.js v6 text-layer scaling, transform, and selection rules", () => {
  const css = read("src/app/globals.css");

  const requiredRules = [
    "--min-font-size: 1;",
    "--text-scale-factor: calc(var(--total-scale-factor, 1) * var(--min-font-size));",
    "--min-font-size-inv: calc(1 / var(--min-font-size));",
    "font-size: calc(var(--text-scale-factor) * var(--font-height));",
    "transform: rotate(var(--rotate)) scaleX(var(--scale-x)) scale(var(--min-font-size-inv));",
    ".pdf-text-layer .markedContent",
    "display: contents;",
    ".pdf-text-layer .endOfContent",
    ".pdf-text-layer br::selection",
    ".pdf-text-layer .mag-search-hit",
    "background: rgba(194, 65, 12, 0.22);",
  ];

  for (const rule of requiredRules) {
    assert.ok(css.includes(rule), `Missing required PDF.js v6 text-layer rule: ${rule}`);
  }
});

test("PdfPageCanvas aligns TextLayer scale to rounded container width and decouples searchQuery from remount", () => {
  const src = read("src/components/magazine/reader/PdfPageCanvas.tsx");

  assert.match(src, /const boxWidth = Math\.max\(1, Math\.round\(displayWidth\)\);/);
  assert.match(src, /setProperty\("--total-scale-factor", String\(exactScale\)\)/);
  assert.match(src, /setProperty\("--scale-round-x", "1px"\)/);
  assert.match(src, /setProperty\("--scale-round-y", "1px"\)/);
  assert.match(src, /searchQueryRef/);
  assert.match(src, /classList\.add\("selecting"\)/);
  assert.match(
    src,
    /\}, \[pdfDoc, pageNumber, displayWidth, enableTextLayer, onTextLayerAvailability\]\);/
  );
});

test("MagazineFlipbook does not hijack mouse drag text selection on PDF text spans", () => {
  const src = read("src/components/magazine/reader/MagazineFlipbook.tsx");
  assert.match(src, /closest\?\.\("\.pdf-text-layer span"\)/);
});
