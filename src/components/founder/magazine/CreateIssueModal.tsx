"use client";

import React from "react";
import Link from "next/link";

export default function CreateIssueModal() {
  return (
    <Link
      href="/admin/magazine/create"
      className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 rounded-xl text-sm font-bold shadow-md transition-all hover:shadow-lg transform active:scale-95"
    >
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
      </svg>
      Create New Issue
    </Link>
  );
}
