export interface RectLike {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface SizeLike {
  width: number;
  height: number;
}

export interface FloatingPositionResult {
  top: number;
  left: number;
  maxHeight: number;
  placement: "bottom" | "top";
}

/**
 * Pure viewport-aware floating placement solver for AdminMenu & AdminPopover.
 * - Prefers opening downward when sufficient space exists.
 * - Flips upward only when downward space is insufficient and upward space is larger.
 * - Shifts horizontally to remain inside viewport padding (never clips left/right).
 * - Computes dynamic maxHeight so internal scrolling activates ONLY when content
 *   genuinely exceeds available viewport height.
 */
export function computeFloatingPosition({
  anchor,
  floating,
  viewport,
  align = "right",
  offset = 6,
  padding = 12,
}: {
  anchor: RectLike;
  floating: SizeLike;
  viewport: SizeLike;
  align?: "left" | "right";
  offset?: number;
  padding?: number;
}): FloatingPositionResult {
  const spaceBelow = Math.max(0, viewport.height - anchor.bottom - offset - padding);
  const spaceAbove = Math.max(0, anchor.top - offset - padding);

  const openBottom = spaceBelow >= floating.height || spaceBelow >= spaceAbove;
  const placement: "bottom" | "top" = openBottom ? "bottom" : "top";
  const availableHeight = openBottom ? spaceBelow : spaceAbove;
  const maxHeight = Math.max(96, Math.floor(availableHeight));
  const renderedHeight = Math.min(floating.height, maxHeight);

  const rawTop = openBottom
    ? anchor.bottom + offset
    : anchor.top - offset - renderedHeight;
  const minTop = padding;
  const maxTop = Math.max(padding, viewport.height - padding - renderedHeight);
  const top = Math.round(Math.min(Math.max(rawTop, minTop), maxTop));

  const rawLeft = align === "right" ? anchor.right - floating.width : anchor.left;
  const minLeft = padding;
  const maxLeft = Math.max(padding, viewport.width - padding - floating.width);
  const left = Math.round(Math.min(Math.max(rawLeft, minLeft), maxLeft));

  return {
    top,
    left,
    maxHeight,
    placement,
  };
}
