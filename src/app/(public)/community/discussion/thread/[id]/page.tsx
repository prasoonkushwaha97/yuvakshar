import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getChaupalPostById } from "@/lib/actions/chaupalFeedActions";
import ChaupalPostCard from "@/components/chaupal/v2/ChaupalPostCard";
import ChaupalThreadedComments from "@/components/chaupal/v2/ChaupalThreadedComments";

export const dynamic = "force-dynamic";

export default async function ChaupalThreadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { post, comments } = await getChaupalPostById(id);

  if (!post) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <Link
        href={post.roomId ? `/community/discussion/${post.roomId}` : "/community"}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-[#f97316]"
      >
        <ArrowLeft className="w-4 h-4" />
        {post.roomTitle ? `${post.roomTitle} पर लौटें` : "मुख्य चौपाल पर लौटें"}
      </Link>

      <ChaupalPostCard post={post} isDetail={true} />

      <ChaupalThreadedComments
        postId={post.id}
        isLocked={post.isLocked}
        initialComments={comments}
      />
    </div>
  );
}
