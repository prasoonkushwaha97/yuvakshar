"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { ChaupalRoomItem } from "@/lib/chaupal/types";
import RoomCoverVisual from "@/components/chaupal/discussion/RoomCoverVisual";
import { DIRECTORY_SCROLL_KEY } from "@/components/chaupal/discussion/RoomScrollReset";

export default function RoomExplorerCard({
  room,
  locale,
  priority = false,
}: {
  room: ChaupalRoomItem;
  locale: "hi" | "en";
  priority?: boolean;
}) {
  const href = room.id.startsWith("topic:")
    ? `/community/discussion/${encodeURIComponent(room.slug || room.topicKey || room.id)}`
    : `/community/discussion/${encodeURIComponent(room.id)}`;

  const postCount = typeof room.postCount === "number" ? room.postCount : 0;

  const handleNavigate = () => {
    try {
      sessionStorage.setItem(DIRECTORY_SCROLL_KEY, String(window.scrollY));
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  };

  return (
    <Link
      href={href}
      onClick={handleNavigate}
      className="group flex flex-col h-full overflow-hidden rounded-xl border border-slate-200/90 dark:border-[#303238] bg-white dark:bg-[#1C1E22] transition-colors duration-200 hover:border-[#f97316]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] motion-reduce:transition-none"
    >
      <RoomCoverVisual
        coverImageUrl={room.coverImageUrl}
        coverAlt={room.coverAlt}
        title={room.title}
        topicKey={room.topicKey}
        slug={room.slug}
        roomId={room.id}
        locale={locale}
        priority={priority}
      />

      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <h2 className="font-serif text-[14.5px] sm:text-[15.5px] font-semibold leading-snug text-slate-900 dark:text-[#F5F5F5] group-hover:text-[#C2410C] dark:group-hover:text-[#FB923C] transition-colors duration-200 break-words motion-reduce:transition-none">
          {room.title}
        </h2>

        {room.description && (
          <p className="mt-1.5 text-[12px] sm:text-[12.5px] leading-relaxed text-slate-600 dark:text-[#A1A1AA] line-clamp-2">
            {room.description}
          </p>
        )}

        <div className="mt-auto pt-3 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-[#A1A1AA]">
          <span>
            {postCount > 0
              ? locale === "en"
                ? `${postCount} ${postCount === 1 ? "discussion" : "discussions"}`
                : `${postCount} चर्चाएँ`
              : ""}
          </span>
          <ArrowUpRight
            className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#C2410C] dark:group-hover:text-[#FB923C] motion-reduce:transition-none"
            aria-hidden="true"
          />
        </div>
      </div>
    </Link>
  );
}
