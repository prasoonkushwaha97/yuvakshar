"use client";

import React from "react";
import { usePathname } from "next/navigation";

/**
 * Routes that render their own dedicated workspace header and full-screen
 * layout without the public website header, footer, or mobile bottom nav.
 */
export function isDedicatedWritingRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === "/workspace/articles/new" ||
    pathname.startsWith("/workspace/articles/new/") ||
    pathname.startsWith("/workspace/articles/submission/")
  );
}

export default function PublicChromeGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (isDedicatedWritingRoute(pathname)) {
    return null;
  }
  return <>{children}</>;
}
