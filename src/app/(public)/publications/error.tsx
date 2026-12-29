"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";

export default function PublicationsError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="w-full min-h-[60vh] bg-[#FAFAF9] dark:bg-[#101114] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full rounded-2xl border border-stone-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22] p-8 text-center space-y-4">
        <AlertCircle
          className="w-9 h-9 mx-auto text-[#c2410c] dark:text-[#fb923c]"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <h1 className="text-xl font-serif font-bold text-stone-900 dark:text-stone-100">
          प्रकाशन सूची लोड नहीं हो सकी
        </h1>
        <p className="text-sm font-serif text-stone-600 dark:text-[#A1A1AA]">
          अस्थायी तकनीकी समस्या के कारण सामग्री प्रदर्शित नहीं हो पाई। कृपया पुनः प्रयास करें।
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-full bg-[#c2410c] text-white px-5 py-2 text-sm font-sans font-semibold hover:opacity-90"
          >
            पुनः प्रयास करें
          </button>
          <Link
            href="/"
            className="rounded-full border border-stone-300 dark:border-zinc-700 px-5 py-2 text-sm font-sans text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-zinc-800"
          >
            मुख्य पृष्ठ
          </Link>
        </div>
      </div>
    </div>
  );
}
