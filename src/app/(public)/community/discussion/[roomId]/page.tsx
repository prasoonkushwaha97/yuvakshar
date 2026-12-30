import React from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, PenSquare } from "lucide-react";
import { getDiscussionRooms, getFeedPosts } from "@/lib/actions/chaupalFeedActions";
import ChaupalPostCard from "@/components/chaupal/v2/ChaupalPostCard";
import RoomCoverVisual from "@/components/chaupal/discussion/RoomCoverVisual";
import RoomScrollReset from "@/components/chaupal/discussion/RoomScrollReset";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SingleDiscussionRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  const decodedRoomId = decodeURIComponent(roomId);
  const rooms = await getDiscussionRooms();
  const room = rooms.find(
    (r) =>
      r.id === decodedRoomId ||
      r.slug === decodedRoomId ||
      r.topicKey === decodedRoomId ||
      r.id === `topic:${decodedRoomId}`
  );

  if (!room) {
    notFound();
  }

  const posts = await getFeedPosts({
    roomId: room.id.startsWith("topic:") ? undefined : room.id,
    topic: room.topicKey || undefined,
    limit: 30,
    sort: "active",
  });

  const composeUrl = room.id.startsWith("topic:")
    ? `/community/compose?topic=${encodeURIComponent(room.topicKey || "")}`
    : `/community/compose?room=${encodeURIComponent(room.id)}${room.topicKey ? `&topic=${encodeURIComponent(room.topicKey)}` : ""}`;

  return (
    <div className="pt-3 sm:pt-4 space-y-4">
      <RoomScrollReset />
      <Link
        href="/community/discussion"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-[#A1A1AA] hover:text-[#C2410C] dark:hover:text-[#FB923C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] rounded-sm"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        <span>सभी चर्चा कक्ष</span>
      </Link>

      <section className="overflow-hidden rounded-xl border border-slate-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22]">
        <RoomCoverVisual
          coverImageUrl={room.coverImageUrl}
          coverAlt={room.coverAlt}
          title={room.title}
          topicKey={room.topicKey}
          slug={room.slug}
          roomId={room.id}
          sizes="(max-width: 767px) 100vw, 680px"
          priority
          className="!aspect-[21/7] max-h-40 sm:max-h-44"
        />

        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h1 className="font-serif font-bold text-xl sm:text-2xl text-slate-900 dark:text-white leading-snug">
                {room.title}
              </h1>
              {room.description && (
                <p className="text-sm text-slate-600 dark:text-[#A1A1AA] mt-1 leading-relaxed">
                  {room.description}
                </p>
              )}
              {(room.coverCredit || room.coverSource) && (
                <p className="mt-1.5 text-[11px] text-slate-500 dark:text-[#A1A1AA]">
                  {room.coverCredit && <span>चित्र श्रेय: {room.coverCredit}</span>}
                  {room.coverCredit && room.coverSource && <span> · </span>}
                  {room.coverSource && <span>स्रोत: {room.coverSource}</span>}
                </p>
              )}
            </div>
            <Link
              href={composeUrl}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-semibold shrink-0 transition-colors min-h-[38px]"
            >
              <PenSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>इस कक्ष में लिखें</span>
            </Link>
          </div>

          {room.rules && (
            <details className="group rounded-lg border border-slate-200/80 dark:border-[#303238] bg-slate-50/70 dark:bg-[#151619]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 select-none">
                <span>कक्ष नियम</span>
                <ChevronDown
                  className="h-3.5 w-3.5 text-slate-400 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </summary>
              <div className="border-t border-slate-200/70 dark:border-[#303238] px-3 py-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {room.rules}
              </div>
            </details>
          )}
        </div>
      </section>

      {posts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 dark:border-[#303238] bg-white dark:bg-[#1C1E22] p-8 sm:p-10 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-[#A1A1AA]">
            इस चर्चा कक्ष में अभी कोई पोस्ट नहीं है। पहली सार्थक चर्चा शुरू करें।
          </p>
          <Link
            href={composeUrl}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 dark:border-[#303238] hover:border-[#f97316] hover:text-[#C2410C] dark:hover:text-[#FB923C] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
          >
            <PenSquare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>चर्चा शुरू करें</span>
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => (
            <ChaupalPostCard key={post.id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
