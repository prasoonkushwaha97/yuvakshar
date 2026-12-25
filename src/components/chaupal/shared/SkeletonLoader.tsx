import React from "react";

interface SkeletonProps {
  type: "feed-card" | "room-item" | "chat-bubble" | "group-card" | "profile-header";
  count?: number;
}

function FeedCardSkeleton() {
  return (
    <div className="py-5 flex flex-col gap-3 animate-pulse">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-full bg-slate-200/80 dark:bg-slate-800 shrink-0" />
        <div className="h-3.5 w-28 bg-slate-200/80 dark:bg-slate-800 rounded" />
        <div className="h-3 w-16 bg-slate-100 dark:bg-slate-800/60 rounded" />
      </div>
      <div className="space-y-2">
        <div className="h-4 w-4/5 bg-slate-200/80 dark:bg-slate-800 rounded" />
        <div className="h-3.5 w-full bg-slate-100 dark:bg-slate-800/70 rounded" />
        <div className="h-3.5 w-2/3 bg-slate-100 dark:bg-slate-800/70 rounded" />
      </div>
      <div className="flex items-center gap-5 pt-1">
        <div className="h-3 w-12 bg-slate-100 dark:bg-slate-800/60 rounded" />
        <div className="h-3 w-8 bg-slate-100 dark:bg-slate-800/60 rounded" />
        <div className="h-3 w-8 bg-slate-100 dark:bg-slate-800/60 rounded" />
      </div>
    </div>
  );
}

function RoomItemSkeleton() {
  return (
    <div className="py-3.5 flex flex-col gap-2 animate-pulse">
      <div className="h-4 w-40 bg-slate-200/80 dark:bg-slate-800 rounded" />
      <div className="h-3 w-5/6 bg-slate-100 dark:bg-slate-800/70 rounded" />
    </div>
  );
}

export default function SkeletonLoader({ type, count = 1 }: SkeletonProps) {
  const Skeletons = Array.from({ length: count }).map((_, i) => {
    switch (type) {
      case "feed-card":
        return <FeedCardSkeleton key={i} />;
      case "room-item":
        return <RoomItemSkeleton key={i} />;
      default:
        return <div key={i} className="h-16 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse my-2" />;
    }
  });

  return <>{Skeletons}</>;
}
