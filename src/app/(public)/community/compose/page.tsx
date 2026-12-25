import React from "react";
import ChaupalComposer from "@/components/chaupal/v2/ChaupalComposer";
import { resolveEditorialSource } from "@/lib/actions/editorialSourceActions";
import { getChaupalPostById } from "@/lib/actions/chaupalFeedActions";
import { CHAUPAL_POST_TYPES, type ChaupalPostType, type EditorialSourceType } from "@/lib/chaupal/types";

export const metadata = {
  title: "नई प्रस्तुति | युवाक्षर चौपाल",
  description: "चर्चा, प्रश्न, मतदान, विश्लेषण, संसाधन, अनुभव या वाद-विवाद प्रकाशित करें।",
  robots: { index: false, follow: false },
};

const VALID_POST_TYPES = new Set<string>(CHAUPAL_POST_TYPES.map((t) => t.id));

export default async function ChaupalComposePage({
  searchParams,
}: {
  searchParams: Promise<{
    type?: string;
    source_type?: string;
    source_id?: string;
    source_slug?: string;
    room?: string;
    topic?: string;
    edit?: string;
  }>;
}) {
  const sp = await searchParams;
  const initialPostType =
    sp.type && VALID_POST_TYPES.has(sp.type) ? (sp.type as ChaupalPostType) : "discussion";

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
      initialPostType={initialPostType}
      initialEditorialSource={initialEditorialSource}
      initialRoomId={sp.room || null}
      initialTopic={sp.topic || null}
      editingPost={editingPost}
    />
  );
}
