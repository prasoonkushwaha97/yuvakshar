"use client";

import { Toaster } from "sonner";
import { useAppearance } from "@/store/AppearanceContext";

export function ToastProvider() {
  const { resolvedTheme, hydrated } = useAppearance();

  if (!hydrated) return null;

  return (
    <Toaster
      position="bottom-right"
      theme={resolvedTheme}
      toastOptions={{
        className: "font-sans text-sm shadow-xl border-border",
        style: {
          background: resolvedTheme === "dark" ? "#1C1E22" : "#ffffff",
          color: resolvedTheme === "dark" ? "#F5F5F5" : "#0F172A",
          border: resolvedTheme === "dark" ? "1px solid #303238" : "1px solid #E2E8F0",
        },
      }}
    />
  );
}
