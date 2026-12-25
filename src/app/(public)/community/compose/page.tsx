import React from "react";
import ChaupalComposer from "@/components/chaupal/v2/ChaupalComposer";
import { resolveEditorialSource } from "@/lib/actions/editorialSourceActions";
import { getChaupalPostById } from "@/lib/actions/chaupalFeedActions";
import type { EditorialSourceType } from "@/lib/chaupal/types";

export const metadata = {
  title: "नई प्रस्तुति | युवाक्षर चौपाल",
  description: "चर्चा, प्रश्न, मतदान, विश्लेषण, संसाधन, अनुभव या वाद-विवाद प्रकाशित करें।",
  robots: { index: false, follow: false },
};

export default async function ChaupalComposePage({
  searchParams,
}: {
  searchParams: Promise<{
    source_type?: string;
    source_id?: string;
    source_slug?: string;
    room?: string;
    topic?: string;
    edit?: string;
  }>;
}) {
  const sp = await searchParams;

  let initialEditorialSource = null;
  if (
    sp.source_type &&
    (sp.source_type === "article" ||
      sp.source_type === "magazine_issue" ||
      sp.source_type === "magazine_article") &&
    (sp.source_id || sp.source_slug)
  ) {
    initialEditorialSource = await resolveEditorialSource(
      sp.source_type as EditorialSourceType,
      sp.source_slug || sp.source_id || ""
    );
  }

  let editingPost = null;
  if (sp.edit) {
    const res = await getChaupalPostById(sp.edit);
    editingPost = res.post;
  }

  return (
    <ChaupalComposer
      initialEditorialSource={initialEditorialSource}
      initialRoomId={sp.room || null}
      initialTopic={sp.topic || null}
      editingPost={editingPost}
    />
  );
}
