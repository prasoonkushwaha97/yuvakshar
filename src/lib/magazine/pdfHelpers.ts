"use client";

/**
 * Client-side PDF inspection & cover extraction using self-hosted pdfjs-dist worker.
 * Avoids sending large multi-megabyte PDFs through Next.js serverless routes.
 */

export async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }
  return pdfjs;
}

export interface ExtractedPdfMeta {
  pageCount: number;
  coverBlob: Blob;
  coverPreviewUrl: string;
}

export async function extractPdfMetaAndCover(file: File): Promise<ExtractedPdfMeta> {
  // Check PDF magic bytes (%PDF-)
  const headerBuf = await file.slice(0, 8).arrayBuffer();
  const headerText = new TextDecoder().decode(headerBuf);
  if (!headerText.startsWith("%PDF-")) {
    throw new Error("अमान्य PDF फ़ाइल। कृपया एक सही PDF दस्तावेज़ चुनें।");
  }

  const pdfjs = await loadPdfJs();
  const arrayBuf = await file.arrayBuffer();
  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(arrayBuf) });
  const pdfDoc = await loadingTask.promise;

  const pageCount = pdfDoc.numPages;
  if (!pageCount || pageCount < 1) {
    throw new Error("इस PDF में कोई पढ़ने योग्य पृष्ठ नहीं मिला।");
  }

  // Render first page as optimized cover thumbnail (~720px wide)
  const page = await pdfDoc.getPage(1);
  const baseViewport = page.getViewport({ scale: 1 });
  const targetWidth = 720;
  const scale = Math.min(2.0, targetWidth / Math.max(1, baseViewport.width));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("कवर चित्र बनाने में त्रुटि हुई।");
  }

  ctx.fillStyle = "#FAF7F2";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvasContext: ctx, viewport, canvas }).promise;

  const coverBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("कवर इमेज जनरेट नहीं हो सकी।"))),
      "image/webp",
      0.86
    );
  });

  const coverPreviewUrl = URL.createObjectURL(coverBlob);

  try {
    await loadingTask.destroy();
  } catch {
    // ignore cleanup warning
  }

  return { pageCount, coverBlob, coverPreviewUrl };
}
