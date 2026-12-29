import React from "react";
import ChaupalQuickComposer from "@/components/chaupal/v2/ChaupalQuickComposer";
import ChaupalComposer from "@/components/chaupal/v2/ChaupalComposer";
import { resolveEditorialSource } from "@/lib/actions/editorialSourceActions";
import { getChaupalPostById } from "@/lib/actions/chaupalFeedActions";
import { CHAUPAL_POST_TYPES, type ChaupalPostType, type EditorialSourceType } from "@/lib/chaupal/types";

export const metadata = {
  title: "चौपाल | युवाक्षर",
  description: "चर्चा, प्रश्न, मतदान, विश्लेषण, संसाधन, अनुभव या वाद-विवाद प्रकाशित करें।",
  robots: { index: false, follow: false },
};

const VALID_POST_TYPES = new Set<string>(CHAUPAL_POST_TYPES.map((t) => t.id));
const VALID_SOURCE_TYPES = new Set<string>([
  "article",
  "magazine_issue",
  "magazine_article",
  "chaupal_post",
]);

export default async function ChaupalComposePage({
  searchParams,
}: {
  searchParams: Promise<{
    type?: string;
    mode?: string;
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

  let editingPost = null;
  if (sp.edit) {
    const res = await getChaupalPostById(sp.edit);
    editingPost = res.post;
  }

  // Context-aware simplified composer when reposting or discussing existing content
  if (
    !editingPost &&
    sp.source_type &&
    VALID_SOURCE_TYPES.has(sp.source_type) &&
    (sp.source_id || sp.source_slug)
  ) {
    const resolvedSource = await resolveEditorialSource(
      sp.source_type as EditorialSourceType,
      sp.source_slug || sp.source_id || ""
    );

    if (resolvedSource) {
      const quickMode = sp.mode === "discussion" ? "discussion" : "repost";
      return (
        <ChaupalQuickComposer
          mode={quickMode}
          source={resolvedSource}
          asModal={false}
        />
      );
    }
  }

  // Independent Chaupal post or editing an existing post: preserve full composer
  return (
    <ChaupalComposer
      initialPostType={initialPostType}
      initialEditorialSource={null}
      initialRoomId={sp.room || null}
      initialTopic={sp.topic || null}
      editingPost={editingPost}
    />
  );
}
