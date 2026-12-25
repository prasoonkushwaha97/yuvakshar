import React from "react";
import Link from "next/link";
import { ArrowLeft, BookOpen, PenSquare } from "lucide-react";
import { getDiscussionRooms, getFeedPosts } from "@/lib/actions/chaupalFeedActions";
import ChaupalPostCard from "@/components/chaupal/v2/ChaupalPostCard";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function SingleDiscussionRoomPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;
  const rooms = await getDiscussionRooms();
  const room = rooms.find((r) => r.id === roomId || r.slug === roomId);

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
    <div className="space-y-4">
      <Link
        href="/community/discussion"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-[#f97316]"
      >
        <ArrowLeft className="w-4 h-4" /> सभी चर्चा कक्ष
      </Link>

      <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-serif font-extrabold text-2xl text-slate-900 dark:text-white">
              {room.title}
            </h2>
            {room.description && (
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{room.description}</p>
            )}
          </div>
          <Link
            href={composeUrl}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-xs font-bold shrink-0"
          >
            <PenSquare className="w-3.5 h-3.5" /> इस कक्ष में लिखें
          </Link>
        </div>

        {room.rules && (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800 p-3 flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
            <BookOpen className="w-4 h-4 text-[#f97316] shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-slate-900 dark:text-white">कक्ष नियम: </span>
              {room.rules}
            </div>
          </div>
        )}
      </div>

      {posts.length === 0 ? (
        <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-sm text-slate-500">
          इस चर्चा कक्ष में अभी कोई पोस्ट नहीं है। पहली सार्थक चर्चा शुरू करें।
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
