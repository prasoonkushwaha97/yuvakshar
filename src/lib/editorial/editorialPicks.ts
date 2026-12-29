export const MAX_EDITORIAL_PICKS = 8;

export const EDITORIAL_PICK_LIMIT_MESSAGE_HI =
  "संपादकीय चयन में अधिकतम 8 लेख रखे जा सकते हैं। नया लेख जोड़ने के लिए पहले किसी मौजूदा लेख को हटाएँ।";

export const EDITORIAL_PICK_UNPUBLISHED_MESSAGE_HI =
  "संपादकीय चयन में केवल प्रकाशित (Published) लेख ही जोड़े जा सकते हैं।";

export const EDITORIAL_PICK_DUPLICATE_MESSAGE_HI =
  "यह लेख पहले से संपादकीय चयन में शामिल है।";

export interface EditorialPickLike {
  id: string;
  status?: string | null;
  is_editor_pick?: boolean | null;
  editor_pick_order?: number | null;
  created_at?: string | null;
}

export function isArticleEligibleForEditorialPick(
  article: Pick<EditorialPickLike, "id" | "status"> | null | undefined
): boolean {
  if (!article || !article.id) return false;
  return article.status === "Published";
}

export function normalizeEditorialPickList<T extends EditorialPickLike>(
  articles: T[],
  max: number = MAX_EDITORIAL_PICKS
): T[] {
  const safeMax = Math.max(0, Math.floor(max));
  const seen = new Set<string>();
  const eligible: T[] = [];

  for (const art of articles) {
    if (!art || !art.id || seen.has(art.id)) continue;
    if (!isArticleEligibleForEditorialPick(art)) continue;
    seen.add(art.id);
    eligible.push(art);
  }

  eligible.sort((a, b) => {
    const orderA = Number.isFinite(Number(a.editor_pick_order))
      ? Number(a.editor_pick_order)
      : Number.MAX_SAFE_INTEGER;
    const orderB = Number.isFinite(Number(b.editor_pick_order))
      ? Number(b.editor_pick_order)
      : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;

    const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
    const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
    return timeB - timeA;
  });

  return eligible.slice(0, safeMax);
}

export function validateEditorialPickAddition(params: {
  currentPicks: EditorialPickLike[];
  candidate: EditorialPickLike | null | undefined;
  max?: number;
}): { ok: true; nextOrder: number } | { ok: false; error: string } {
  const max = params.max ?? MAX_EDITORIAL_PICKS;
  const candidate = params.candidate;

  if (!isArticleEligibleForEditorialPick(candidate)) {
    return { ok: false, error: EDITORIAL_PICK_UNPUBLISHED_MESSAGE_HI };
  }

  const eligibleCurrent = normalizeEditorialPickList(params.currentPicks, Number.MAX_SAFE_INTEGER);
  if (eligibleCurrent.some((p) => p.id === candidate!.id)) {
    return { ok: false, error: EDITORIAL_PICK_DUPLICATE_MESSAGE_HI };
  }

  if (eligibleCurrent.length >= max) {
    return { ok: false, error: EDITORIAL_PICK_LIMIT_MESSAGE_HI };
  }

  const maxOrder = eligibleCurrent.reduce((acc, p) => {
    const o = Number(p.editor_pick_order);
    return Number.isFinite(o) && o > acc ? Math.floor(o) : acc;
  }, -1);

  return { ok: true, nextOrder: maxOrder + 1 };
}

export function buildSequentialPickOrders(ids: string[]): { id: string; editor_pick_order: number }[] {
  const seen = new Set<string>();
  const result: { id: string; editor_pick_order: number }[] = [];
  for (const id of ids) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push({ id, editor_pick_order: result.length });
  }
  return result;
}
