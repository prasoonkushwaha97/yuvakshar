import React from "react";
import PublicAdSlot from "@/components/ads/PublicAdSlot";
import type { PublicAdSlotVariant } from "@/lib/ads/adEngine";

interface ArticleRailLayoutProps {
  leftRailAd?: PublicAdSlotVariant | null;
  rightRailAd?: PublicAdSlotVariant | null;
  children: React.ReactNode;
}

/**
 * Bounded editorial grid for article pages.
 *
 * Layout guarantees:
 * - Replaces legacy `position: fixed` rails with CSS grid tracks scoped strictly
 *   to the main article container so sticky ads stop naturally before end-of-article
 *   banners, related articles, and footer.
 * - Dynamically recalculates columns when one or both rails are absent (zero empty
 *   placeholder columns).
 * - Keeps the central editorial reading column visually centered across wide desktops
 *   even when left (160×600) and right (300×600) creatives have different widths.
 * - Falls back cleanly to a single centered reading column below slot breakpoints.
 */
export default function ArticleRailLayout({
  leftRailAd = null,
  rightRailAd = null,
  children,
}: ArticleRailLayoutProps) {
  const hasLeft = Boolean(leftRailAd?.desktop);
  const hasRight = Boolean(rightRailAd?.desktop);

  if (!hasLeft && !hasRight) {
    return <div className="w-full min-w-0">{children}</div>;
  }

  // Case 1: Both left (AD10, >=1536px) and right (AD09, >=1440px) rails eligible.
  // - 1440–1535px: 2-column centered layout (reading col + right rail, left rail hidden)
  // - >=1536px: 3-column symmetric layout so reading col stays mathematically centered
  if (hasLeft && hasRight) {
    return (
      <div className="w-full min-w-0 min-[1440px]:mx-auto min-[1440px]:max-w-[1600px] min-[1440px]:grid min-[1440px]:grid-cols-[minmax(0,760px)_300px] min-[1440px]:justify-center min-[1440px]:gap-8 min-[1440px]:px-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,760px)_minmax(0,1fr)] 2xl:px-8">
        <aside
          aria-label="Left advertisement rail"
          className="hidden 2xl:block min-w-0 justify-self-end"
        >
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pt-8 md:pt-12 pb-6 w-[160px]">
            <PublicAdSlot variant={leftRailAd} className="!my-0" />
          </div>
        </aside>

        <div className="w-full min-w-0">{children}</div>

        <aside
          aria-label="Right advertisement rail"
          className="hidden min-[1440px]:block min-w-0 justify-self-start"
        >
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pt-8 md:pt-12 pb-6 w-[300px]">
            <PublicAdSlot variant={rightRailAd} className="!my-0" />
          </div>
        </aside>
      </div>
    );
  }

  // Case 2: Only right rail (AD09, >=1440px) eligible.
  if (hasRight) {
    return (
      <div className="w-full min-w-0 min-[1440px]:mx-auto min-[1440px]:max-w-[1200px] min-[1440px]:grid min-[1440px]:grid-cols-[minmax(0,760px)_300px] min-[1440px]:justify-center min-[1440px]:gap-8 min-[1440px]:px-6">
        <div className="w-full min-w-0">{children}</div>

        <aside
          aria-label="Right advertisement rail"
          className="hidden min-[1440px]:block min-w-0 justify-self-start"
        >
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pt-8 md:pt-12 pb-6 w-[300px]">
            <PublicAdSlot variant={rightRailAd} className="!my-0" />
          </div>
        </aside>
      </div>
    );
  }

  // Case 3: Only left rail (AD10, >=1536px) eligible.
  return (
    <div className="w-full min-w-0 2xl:mx-auto 2xl:max-w-[1100px] 2xl:grid 2xl:grid-cols-[160px_minmax(0,760px)] 2xl:justify-center 2xl:gap-8 2xl:px-8">
      <aside
        aria-label="Left advertisement rail"
        className="hidden 2xl:block min-w-0 justify-self-end"
      >
        <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pt-8 md:pt-12 pb-6 w-[160px]">
          <PublicAdSlot variant={leftRailAd} className="!my-0" />
        </div>
      </aside>

      <div className="w-full min-w-0">{children}</div>
    </div>
  );
}
