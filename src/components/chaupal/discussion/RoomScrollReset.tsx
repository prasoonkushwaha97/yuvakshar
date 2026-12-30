"use client";

import { useEffect } from "react";

export const DIRECTORY_SCROLL_KEY = "chaupal:directory-scroll-y";

/**
 * Ensures newly opened discussion room detail pages always start cleanly at the top
 * instead of inheriting the directory scroll offset during App Router transitions.
 */
export default function RoomScrollReset() {
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  return null;
}
