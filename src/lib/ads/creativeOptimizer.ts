// Pure, non-destructive NO-CROP, NO-STRETCH creative sizing & warning engine.
// Free of Next.js/server imports so unit tests can import directly.

export interface ContainLayout {
  srcWidth: number;
  srcHeight: number;
  canvasWidth: number;
  canvasHeight: number;
  drawWidth: number;
  drawHeight: number;
  offsetX: number;
  offsetY: number;
  scale: number;
  paddingXRatio: number;
  paddingYRatio: number;
  warningsHi: string[];
  warningsEn: string[];
}

/**
 * Computes exact proportional contain-fit geometry inside a fixed-size canvas.
 * Guarantees NO cropping, NO distortion, NO stretching, and NO content loss.
 */
export function computeContainLayout(
  srcWidth: number,
  srcHeight: number,
  canvasWidth: number,
  canvasHeight: number
): ContainLayout {
  const sw = Math.max(1, Math.floor(srcWidth));
  const sh = Math.max(1, Math.floor(srcHeight));
  const cw = Math.max(1, Math.floor(canvasWidth));
  const ch = Math.max(1, Math.floor(canvasHeight));

  const scale = Math.min(cw / sw, ch / sh);
  const drawWidth = Math.max(1, Math.round(sw * scale));
  const drawHeight = Math.max(1, Math.round(sh * scale));
  const offsetX = Math.floor((cw - drawWidth) / 2);
  const offsetY = Math.floor((ch - drawHeight) / 2);

  const paddingXRatio = Math.max(0, (cw - drawWidth) / cw);
  const paddingYRatio = Math.max(0, (ch - drawHeight) / ch);

  const srcRatio = sw / sh;
  const canvasRatio = cw / ch;
  const ratioMismatch = Math.max(srcRatio / canvasRatio, canvasRatio / srcRatio);

  const warningsHi: string[] = [];
  const warningsEn: string[] = [];

  if (ratioMismatch > 2.2) {
    warningsHi.push("मूल चित्र और स्लॉट अनुपात में बड़ा अंतर है — पैडिंग अधिक होगी। इस स्लॉट के लिए अलग रचना अपलोड करना बेहतर है।");
    warningsEn.push("Large aspect-ratio mismatch — significant padding will appear. Consider uploading a dedicated creative.");
  }
  if (scale > 1.5) {
    warningsHi.push("मूल चित्र छोटा है — बड़ा करने पर स्पष्टता/टेक्स्ट पठनीयता कम हो सकती है।");
    warningsEn.push("Source image is smaller than canvas — upscaling may reduce text clarity.");
  }
  if (drawHeight < 50 && ch <= 100) {
    warningsHi.push("ऊँचाई बहुत कम होने से सूक्ष्म टेक्स्ट पढ़ना कठिन हो सकता है।");
    warningsEn.push("Rendered height is small — fine text may be hard to read.");
  }

  return {
    srcWidth: sw,
    srcHeight: sh,
    canvasWidth: cw,
    canvasHeight: ch,
    drawWidth,
    drawHeight,
    offsetX,
    offsetY,
    scale,
    paddingXRatio,
    paddingYRatio,
    warningsHi,
    warningsEn,
  };
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function computeCompressionSavingsPercent(originalBytes: number, optimizedBytes: number): number {
  if (!originalBytes || originalBytes <= 0) return 0;
  return Math.round(((originalBytes - optimizedBytes) / originalBytes) * 100);
}
