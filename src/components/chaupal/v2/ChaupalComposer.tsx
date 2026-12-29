"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import LinkExtension from "@tiptap/extension-link";
import ImageExtension from "@tiptap/extension-image";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Link2,
  Table2,
  Image as ImageIcon,
  Video,
  Paperclip,
  Hash,
  AtSign,
  BookMarked,
  Eye,
  PenLine,
  Save,
  Send,
  Plus,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
} from "lucide-react";
import {
  CHAUPAL_POST_TYPES,
  CHAUPAL_TOPICS,
  type ChaupalAttachment,
  type ChaupalPostItem,
  type ChaupalPostType,
  type ChaupalReference,
  type ChaupalRoomItem,
  type EditorialSourceRef,
} from "@/lib/chaupal/types";
import { sanitizeChaupalHtml, toSafeVideoEmbedUrl } from "@/lib/chaupal/codec";
import { safeUrl } from "@/lib/security/safe";
import { createPost, editPost, getDiscussionRooms } from "@/lib/actions/chaupalFeedActions";
import { supabase } from "@/lib/supabaseClient";
import { optimizeImageForUpload } from "@/lib/media/clientUploadOptimize";
import { useCms } from "@/store/CmsContext";
import { toast } from "sonner";
import ChaupalEditorialCard from "./ChaupalEditorialCard";

interface ChaupalComposerProps {
  initialPostType?: ChaupalPostType;
  initialEditorialSource?: EditorialSourceRef | null;
  initialRoomId?: string | null;
  initialTopic?: string | null;
  editingPost?: ChaupalPostItem | null;
  onSuccess?: (post: ChaupalPostItem) => void;
  onCancel?: () => void;
}

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"]);
const ALLOWED_DOC_TYPES = new Set([
  "application/pdf",
  "text/plain",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_DOC_BYTES = 10 * 1024 * 1024;

export default function ChaupalComposer({
  initialPostType = "discussion",
  initialEditorialSource = null,
  initialRoomId = null,
  initialTopic = null,
  editingPost = null,
  onSuccess,
  onCancel,
}: ChaupalComposerProps) {
  const router = useRouter();
  const { currentUser, openAuthModal } = useCms();
  const isEditing = Boolean(editingPost);

  const autoSaveKey = isEditing
    ? `yuvakshar_chaupal_edit_${editingPost!.id}`
    : initialEditorialSource
      ? `yuvakshar_chaupal_repost_${initialEditorialSource.sourceId}`
      : "yuvakshar_chaupal_draft_new";

  const [postType, setPostType] = useState<ChaupalPostType>(editingPost?.postType || initialPostType);
  const [title, setTitle] = useState(editingPost?.title || "");
  const [topic, setTopic] = useState(editingPost?.topic || initialTopic || "");
  const [roomId, setRoomId] = useState(editingPost?.roomId || initialRoomId || "");
  const [rooms, setRooms] = useState<ChaupalRoomItem[]>([]);
  const [bodyHtml, setBodyHtml] = useState(editingPost?.body || "");

  // Structured type fields
  const [pollQuestion, setPollQuestion] = useState(editingPost?.poll?.question || "");
  const [pollOptions, setPollOptions] = useState<string[]>(
    editingPost?.poll?.options.map((o) => o.text) || ["", ""]
  );
  const [pollDurationHours, setPollDurationHours] = useState(editingPost?.poll?.durationHours || 72);
  const [debateProposition, setDebateProposition] = useState(editingPost?.debate?.proposition || "");
  const [debateSupport, setDebateSupport] = useState(editingPost?.debate?.supportPoints || "");
  const [debateAgainst, setDebateAgainst] = useState(editingPost?.debate?.againstPoints || "");
  const [debateNeutral, setDebateNeutral] = useState(editingPost?.debate?.neutralPoints || "");
  const [analysisConclusion, setAnalysisConclusion] = useState(editingPost?.analysis?.conclusion || "");
  const [experienceLearnings, setExperienceLearnings] = useState(editingPost?.experience?.learnings || "");
  const [resourceUrl, setResourceUrl] = useState(editingPost?.resource?.sourceUrl || "");
  const [resourceName, setResourceName] = useState(editingPost?.resource?.sourceName || "");

  // 12 Editor features state
  const [mediaUrl, setMediaUrl] = useState(editingPost?.mediaUrl || "");
  const [videoInput, setVideoInput] = useState("");
  const [videoUrls, setVideoUrls] = useState<string[]>(editingPost?.videoUrls || []);
  const [attachments, setAttachments] = useState<ChaupalAttachment[]>(editingPost?.attachments || []);
  const [references, setReferences] = useState<ChaupalReference[]>(editingPost?.references || []);
  const [refTitle, setRefTitle] = useState("");
  const [refUrl, setRefUrl] = useState("");
  const [hashtagInput, setHashtagInput] = useState("");
  const [hashtags, setHashtags] = useState<string[]>(editingPost?.hashtags || []);
  const [editSummary, setEditSummary] = useState("");
  const [editorialSource, setEditorialSource] = useState<EditorialSourceRef | null>(
    editingPost?.editorialSource || initialEditorialSource
  );

  // UI state
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoSavedAt, setAutoSavedAt] = useState<string | null>(null);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentionResults, setMentionResults] = useState<Array<{ id: string; name: string; username: string }>>([]);
  const [showRefsPanel, setShowRefsPanel] = useState(Boolean(editingPost?.references?.length));
  const [showVideoPanel, setShowVideoPanel] = useState(false);

  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const submitLockRef = useRef(false);

  // TipTap editor instance (reuses project's installed TipTap v3 extensions!)
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Underline,
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
      }),
      ImageExtension,
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: bodyHtml,
    editorProps: {
      attributes: {
        class:
          "min-h-[180px] sm:min-h-[220px] p-4 focus:outline-none prose prose-sm sm:prose-base dark:prose-invert max-w-none font-sans leading-relaxed",
      },
    },
    onUpdate: ({ editor: ed }) => {
      setBodyHtml(ed.getHTML());
    },
  });

  // Load discussion rooms
  useEffect(() => {
    getDiscussionRooms().then(setRooms).catch(() => {});
  }, []);

  // Draft recovery from localStorage (only when creating a new post)
  useEffect(() => {
    if (isEditing || typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem(autoSaveKey);
      if (!saved) return;
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === "object" && (parsed.title || parsed.bodyHtml)) {
        if (parsed.title) setTitle(parsed.title);
        if (parsed.bodyHtml) {
          setBodyHtml(parsed.bodyHtml);
          editor?.commands.setContent(parsed.bodyHtml);
        }
        if (parsed.postType) setPostType(parsed.postType);
        if (parsed.topic) setTopic(parsed.topic);
        if (parsed.hashtags) setHashtags(parsed.hashtags);
        if (parsed.references) setReferences(parsed.references);
        setAutoSavedAt("बरामद");
      }
    } catch {
      // Ignore corrupt draft
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoSaveKey, isEditing]);

  // Debounced auto-save to localStorage (D-14 feature #10)
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!title && !bodyHtml && !pollQuestion && !debateProposition) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(
          autoSaveKey,
          JSON.stringify({ postType, title, topic, bodyHtml, hashtags, references, savedAt: Date.now() })
        );
        setAutoSavedAt(new Date().toLocaleTimeString("hi-IN", { hour: "2-digit", minute: "2-digit" }));
      } catch {
        // Storage quota full
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [autoSaveKey, postType, title, topic, bodyHtml, hashtags, references, pollQuestion, debateProposition]);

  // @Mention autocomplete lookup
  useEffect(() => {
    if (!mentionOpen || mentionQuery.trim().length < 2) {
      setMentionResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      const clean = mentionQuery.trim().replace(/^@/, "").toLowerCase();
      const { data } = await supabase
        .from("profiles")
        .select("id, name, username")
        .or(`username.ilike.%${clean}%,name.ilike.%${clean}%`)
        .limit(6);
      setMentionResults(
        (data || []).filter((p): p is { id: string; name: string; username: string } => Boolean(p.username))
      );
    }, 250);
    return () => window.clearTimeout(timer);
  }, [mentionOpen, mentionQuery]);

  const uploadToStorage = useCallback(
    async (file: File, kind: "image" | "document") => {
      if (!currentUser) throw new Error("फ़ाइल अपलोड करने के लिए लॉगिन करें।");
      if (kind === "image") {
        if (!ALLOWED_IMAGE_TYPES.has(file.type)) throw new Error("केवल JPG, PNG, WebP या GIF चित्र समर्थित हैं।");
        if (file.size > MAX_IMAGE_BYTES) throw new Error("चित्र का आकार अधिकतम 5 MB हो सकता है।");
      } else {
        if (!ALLOWED_DOC_TYPES.has(file.type)) throw new Error("केवल PDF, TXT या DOC/DOCX दस्तावेज़ समर्थित हैं।");
        if (file.size > MAX_DOC_BYTES) throw new Error("दस्तावेज़ का आकार अधिकतम 10 MB हो सकता है।");
      }
      const uploadPayload = kind === "image" ? await optimizeImageForUpload(file, "chaupal_image") : file;
      const ext = (uploadPayload.name.split(".").pop() || (kind === "image" ? "webp" : "pdf")).replace(/[^a-zA-Z0-9]/g, "");
      const safePath = `${currentUser.id}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const bucket = kind === "image" ? "chaupal-media" : "articles";
      const { error: upErr } = await supabase.storage.from(bucket).upload(safePath, uploadPayload, {
        contentType: uploadPayload.type,
        cacheControl: kind === "image" ? "31536000" : "3600",
      });
      if (upErr) throw new Error("फ़ाइल अपलोड नहीं हो सकी।");
      const { data } = supabase.storage.from(bucket).getPublicUrl(safePath);
      return data.publicUrl;
    },
    [currentUser]
  );

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const url = await uploadToStorage(file, "image");
      if (!mediaUrl) setMediaUrl(url);
      else editor?.chain().focus().setImage({ src: url, alt: file.name }).run();
      toast.success("चित्र जोड़ा गया।");
    } catch (err) {
      setError(err instanceof Error ? err.message : "चित्र अपलोड विफल।");
    } finally {
      setUploading(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const handleDocPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const url = await uploadToStorage(file, "document");
      setAttachments((prev) => [
        ...prev,
        { name: file.name, url, mimeType: file.type, sizeBytes: file.size, kind: "document" },
      ]);
      toast.success("दस्तावेज़ संलग्न किया गया।");
    } catch (err) {
      setError(err instanceof Error ? err.message : "दस्तावेज़ अपलोड विफल।");
    } finally {
      setUploading(false);
      if (docInputRef.current) docInputRef.current.value = "";
    }
  };

  const addVideo = () => {
    const embed = toSafeVideoEmbedUrl(videoInput);
    if (!embed) {
      setError("केवल मान्य YouTube या Vimeo HTTPS वीडियो लिंक समर्थित हैं।");
      return;
    }
    setVideoUrls((prev) => (prev.includes(embed) ? prev : [...prev, embed].slice(0, 5)));
    setVideoInput("");
    setShowVideoPanel(false);
    setError(null);
  };

  const addHyperlink = () => {
    if (!editor) return;
    const raw = window.prompt("लिंक URL दर्ज करें (https://...):");
    if (!raw) return;
    const cleaned = safeUrl(raw, "");
    if (!cleaned) {
      toast.error("केवल सुरक्षित https:// या http:// लिंक की अनुमति है।");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: cleaned }).run();
  };

  const addReference = () => {
    const cleanUrl = refUrl.trim() ? safeUrl(refUrl.trim(), "") : "";
    if (!refTitle.trim() && !cleanUrl) return;
    setReferences((prev) => [...prev, { title: refTitle.trim() || cleanUrl, url: cleanUrl }]);
    setRefTitle("");
    setRefUrl("");
  };

  const addHashtag = () => {
    const tag = hashtagInput.trim().replace(/^#/, "").normalize("NFC").toLowerCase();
    if (tag.length < 2) return;
    if (!hashtags.includes(tag) && hashtags.length < 15) {
      setHashtags((prev) => [...prev, tag]);
    }
    setHashtagInput("");
  };

  const handleSubmit = async (asDraft: boolean) => {
    if (submitLockRef.current || submitting) return;
    if (!currentUser) {
      openAuthModal(undefined, "चौपाल पर लिखने के लिए कृपया लॉगिन करें।");
      return;
    }

    setError(null);
    submitLockRef.current = true;
    setSubmitting(true);

    try {
      const actualRoomId = roomId && !roomId.startsWith("topic:") ? roomId : null;
      const derivedTopic =
        topic || (roomId && roomId.startsWith("topic:") ? roomId.replace("topic:", "") : null);

      if (isEditing && editingPost) {
        const updated = await editPost(editingPost.id, {
          title,
          content: bodyHtml,
          summary: editSummary || "संपादन किया गया",
          references,
          isDraft: asDraft,
        });
        window.localStorage.removeItem(autoSaveKey);
        toast.success(asDraft ? "ड्राफ्ट अपडेट हुआ।" : "प्रस्तुति सफलतापूर्वक अपडेट हुई!");
        if (onSuccess) onSuccess(updated);
        else router.push(`/community/discussion/thread/${updated.id}`);
        return;
      }

      const created = await createPost({
        postType,
        title,
        content: bodyHtml,
        topic: derivedTopic,
        roomId: actualRoomId,
        mediaUrl: mediaUrl || null,
        isDraft: asDraft,
        references,
        attachments,
        videoUrls,
        hashtags,
        analysis: postType === "analysis" ? { conclusion: analysisConclusion } : null,
        debate:
          postType === "debate"
            ? {
                proposition: debateProposition || title,
                supportPoints: debateSupport,
                againstPoints: debateAgainst,
                neutralPoints: debateNeutral,
              }
            : null,
        experience: postType === "experience" ? { learnings: experienceLearnings } : null,
        resource:
          postType === "resource"
            ? {
                sourceUrl: resourceUrl ? safeUrl(resourceUrl, "") || undefined : undefined,
                sourceName: resourceName || undefined,
              }
            : null,
        pollQuestion: postType === "poll" ? pollQuestion || title : null,
        pollOptions: postType === "poll" ? pollOptions : undefined,
        pollDurationHours: postType === "poll" ? pollDurationHours : undefined,
        editorialSource: editorialSource
          ? {
              sourceType: editorialSource.sourceType,
              sourceId: editorialSource.sourceId,
              sourceSlug: editorialSource.sourceSlug,
            }
          : null,
      });

      window.localStorage.removeItem(autoSaveKey);
      toast.success(asDraft ? "ड्राफ्ट सुरक्षित हो गया।" : "आपकी प्रस्तुति चौपाल पर प्रकाशित हो गई!");
      if (onSuccess) onSuccess(created);
      else router.push(asDraft ? "/community/my-posts?tab=drafts" : `/community/discussion/thread/${created.id}`);
    } catch (err) {
      // Preserve unsaved content on failure!
      setError(err instanceof Error ? err.message : "पोस्ट करने में त्रुटि हुई। कृपया पुनः प्रयास करें।");
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  if (!currentUser) {
    return (
      <div className="bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-2xl p-8 text-center">
        {editorialSource && (
          <div className="mb-5 text-left">
            <p className="text-xs font-bold text-slate-500 mb-2">रीपोस्ट हेतु चयनित सामग्री:</p>
            <ChaupalEditorialCard source={editorialSource} compact />
          </div>
        )}
        <h2 className="font-serif font-bold text-xl text-slate-900 dark:text-white mb-2">
          चौपाल पर अपने विचार साझा करें
        </h2>
        <p className="text-sm text-slate-600 dark:text-[#A1A1AA] mb-5">
          नई प्रस्तुति लिखने या समाचार रीपोस्ट करने के लिए कृपया अपने युवाक्षर खाते से लॉगिन करें।
        </p>
        <button
          type="button"
          onClick={() => openAuthModal(undefined, "चौपाल पर लिखने के लिए कृपया लॉगिन करें।")}
          className="px-6 py-2.5 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white font-bold text-sm cursor-pointer"
        >
          लॉगिन करें
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-2xl p-4 sm:p-6 space-y-5">
      {/* Header & Write/Preview toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-[#303238] pb-3">
        <div>
          <h2 className="font-serif font-bold text-xl text-slate-900 dark:text-white">
            {isEditing ? "प्रस्तुति संपादित करें" : editorialSource ? "चौपाल में रीपोस्ट करें" : "नई प्रस्तुति लिखें"}
          </h2>
          {autoSavedAt && (
            <p className="text-[11px] text-emerald-600 flex items-center gap-1 mt-0.5">
              <CheckCircle2 className="w-3 h-3" /> ऑटो-सेव: {autoSavedAt}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setMode("write")}
              className={`px-3 py-1.5 rounded-full flex items-center gap-1 cursor-pointer ${
                mode === "write" ? "bg-white dark:bg-[#1C1E22] text-slate-900 dark:text-white shadow-sm" : "text-slate-500"
              }`}
            >
              <PenLine className="w-3.5 h-3.5" /> लिखें
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className={`px-3 py-1.5 rounded-full flex items-center gap-1 cursor-pointer ${
                mode === "preview" ? "bg-white dark:bg-[#1C1E22] text-slate-900 dark:text-white shadow-sm" : "text-slate-500"
              }`}
            >
              <Eye className="w-3.5 h-3.5" /> पूर्वावलोकन
            </button>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="बंद करें"
              className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-[#23252A] text-slate-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Attached Editorial Source Preview (Repost) */}
      {editorialSource && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-[#A1A1AA]">
            <span>संदर्भित मूल सामग्री (रीपोस्ट)</span>
            {!isEditing && (
              <button
                type="button"
                onClick={() => setEditorialSource(null)}
                className="text-red-500 hover:underline cursor-pointer"
              >
                हटाएँ
              </button>
            )}
          </div>
          <ChaupalEditorialCard source={editorialSource} compact />
        </div>
      )}

      {mode === "preview" ? (
        <div className="space-y-4 py-2 border-y border-slate-100 dark:border-[#303238] min-h-[200px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200">
              {CHAUPAL_POST_TYPES.find((t) => t.id === postType)?.labelHi}
            </span>
            {topic && (
              <span className="text-xs text-slate-500">
                #{CHAUPAL_TOPICS.find((t) => t.key === topic)?.labelHi || topic}
              </span>
            )}
          </div>
          {title && <h3 className="font-serif font-bold text-xl text-slate-900 dark:text-white">{title}</h3>}
          {postType === "debate" && debateProposition && (
            <div className="p-3 rounded-xl bg-rose-50/40 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900 text-sm font-bold">
              प्रस्ताव: {debateProposition}
            </div>
          )}
          <div
            className="prose prose-sm sm:prose-base dark:prose-invert max-w-none font-sans leading-relaxed"
            dangerouslySetInnerHTML={{ __html: sanitizeChaupalHtml(bodyHtml) || "<p><em>(कोई सामग्री नहीं)</em></p>" }}
          />
          {postType === "poll" && pollQuestion && (
            <div className="p-4 rounded-xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900 space-y-2">
              <p className="font-bold text-sm">{pollQuestion}</p>
              {pollOptions.filter(Boolean).map((o, i) => (
                <div key={i} className="px-3 py-2 rounded-lg bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-slate-700 text-xs">
                  {o}
                </div>
              ))}
            </div>
          )}
          {references.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-[#303238] text-xs">
              <p className="font-bold mb-1">संदर्भ:</p>
              {references.map((r, i) => (
                <div key={i}>[{i + 1}] {r.title}</div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* D-03: 7 Content Type Selector */}
          {!isEditing && (
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-[#A1A1AA] mb-2">
                प्रस्तुति का प्रकार चुनें
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CHAUPAL_POST_TYPES.map((t) => {
                  const active = postType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPostType(t.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                        active
                          ? "bg-[#f97316] text-white border-[#f97316]"
                          : "bg-slate-50 dark:bg-[#1C1E22] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-orange-300"
                      }`}
                    >
                      {t.labelHi}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                {CHAUPAL_POST_TYPES.find((t) => t.id === postType)?.descriptionHi}
              </p>
            </div>
          )}

          {/* Title */}
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={240}
            placeholder={
              postType === "question"
                ? "अपना स्पष्ट प्रश्न लिखें..."
                : postType === "debate"
                  ? "वाद-विवाद का शीर्षक..."
                  : postType === "poll"
                    ? "मतदान का शीर्षक (वैकल्पिक)..."
                    : "शीर्षक लिखें (अनुशंसित)..."
            }
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-[#1C1E22]/60 px-4 py-2.5 text-base font-serif font-bold focus:outline-none focus:ring-2 focus:ring-[#f97316]"
          />

          {/* Topic & Discussion Room Selection */}
          {!isEditing && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                aria-label="विषय चुनें"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1C1E22] px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#f97316]"
              >
                <option value="">विषय चुनें (वैकल्पिक)</option>
                {CHAUPAL_TOPICS.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.labelHi}
                  </option>
                ))}
              </select>

              <select
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                aria-label="चर्चा कक्ष चुनें"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1C1E22] px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#f97316]"
              >
                <option value="">मुख्य चौपाल (सार्वजनिक फ़ीड)</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    कक्ष: {r.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Poll Builder */}
          {postType === "poll" && !isEditing && (
            <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/30 dark:bg-indigo-950/20 p-4 space-y-3">
              <input
                type="text"
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                maxLength={300}
                placeholder="मतदान प्रश्न लिखें *"
                className="w-full rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-[#1C1E22] px-3 py-2 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const next = [...pollOptions];
                        next[idx] = e.target.value;
                        setPollOptions(next);
                      }}
                      maxLength={140}
                      placeholder={`विकल्प ${idx + 1}`}
                      className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1C1E22] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                        className="p-2 text-slate-400 hover:text-red-500 cursor-pointer"
                        aria-label="विकल्प हटाएँ"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {pollOptions.length < 10 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions([...pollOptions, ""])}
                    className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> विकल्प जोड़ें
                  </button>
                )}
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-2">
                  अवधि:
                  <select
                    value={pollDurationHours}
                    onChange={(e) => setPollDurationHours(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1C1E22] px-2 py-1 text-xs"
                  >
                    <option value={24}>24 घंटे</option>
                    <option value={72}>3 दिन</option>
                    <option value={168}>7 दिन</option>
                    <option value={336}>14 दिन</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* Debate Structured Fields */}
          {postType === "debate" && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/30 dark:bg-rose-950/15 p-4 space-y-3">
              <input
                type="text"
                value={debateProposition}
                onChange={(e) => setDebateProposition(e.target.value)}
                placeholder="केंद्रीय प्रस्ताव लिखें *"
                className="w-full rounded-lg border border-rose-200 dark:border-rose-800 bg-white dark:bg-[#1C1E22] px-3 py-2 text-sm font-semibold focus:outline-none"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <textarea
                  value={debateSupport}
                  onChange={(e) => setDebateSupport(e.target.value)}
                  rows={3}
                  placeholder="पक्ष में तर्क (वैकल्पिक)"
                  className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-white dark:bg-[#1C1E22] p-2.5 text-xs focus:outline-none"
                />
                <textarea
                  value={debateAgainst}
                  onChange={(e) => setDebateAgainst(e.target.value)}
                  rows={3}
                  placeholder="विपक्ष में तर्क (वैकल्पिक)"
                  className="rounded-lg border border-rose-200 dark:border-rose-900 bg-white dark:bg-[#1C1E22] p-2.5 text-xs focus:outline-none"
                />
              </div>
              <textarea
                value={debateNeutral}
                onChange={(e) => setDebateNeutral(e.target.value)}
                rows={2}
                placeholder="तटस्थ या स्वतंत्र दृष्टिकोण (वैकल्पिक)"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1C1E22] p-2.5 text-xs focus:outline-none"
              />
            </div>
          )}

          {/* Resource Fields */}
          {postType === "resource" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/30 dark:bg-amber-950/15 p-3.5">
              <input
                type="text"
                value={resourceName}
                onChange={(e) => setResourceName(e.target.value)}
                placeholder="स्रोत का नाम (उदा. RBI रिपोर्ट 2026)"
                className="rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-[#1C1E22] px-3 py-2 text-xs focus:outline-none"
              />
              <input
                type="url"
                value={resourceUrl}
                onChange={(e) => setResourceUrl(e.target.value)}
                placeholder="स्रोत लिंक (https://...)"
                className="rounded-lg border border-amber-200 dark:border-amber-800 bg-white dark:bg-[#1C1E22] px-3 py-2 text-xs focus:outline-none"
              />
            </div>
          )}

          {/* TipTap 12-Feature Rich Text Editor */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-[#101114]/40">
            <div className="flex flex-wrap items-center gap-0.5 px-2 py-1.5 border-b border-slate-200 dark:border-[#303238] bg-slate-50 dark:bg-[#1C1E22]/80">
              <ToolBtn title="बोल्ड" onClick={() => editor?.chain().focus().toggleBold().run()} active={editor?.isActive("bold")}>
                <Bold className="w-4 h-4" />
              </ToolBtn>
              <ToolBtn title="इटैलिक" onClick={() => editor?.chain().focus().toggleItalic().run()} active={editor?.isActive("italic")}>
                <Italic className="w-4 h-4" />
              </ToolBtn>
              <ToolBtn title="अंडरलाइन" onClick={() => editor?.chain().focus().toggleUnderline().run()} active={editor?.isActive("underline")}>
                <UnderlineIcon className="w-4 h-4" />
              </ToolBtn>
              <ToolBtn title="शीर्षक" onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} active={editor?.isActive("heading", { level: 2 })}>
                <Heading2 className="w-4 h-4" />
              </ToolBtn>
              <ToolBtn title="बुलेट सूची" onClick={() => editor?.chain().focus().toggleBulletList().run()} active={editor?.isActive("bulletList")}>
                <List className="w-4 h-4" />
              </ToolBtn>
              <ToolBtn title="क्रमांकित सूची" onClick={() => editor?.chain().focus().toggleOrderedList().run()} active={editor?.isActive("orderedList")}>
                <ListOrdered className="w-4 h-4" />
              </ToolBtn>
              <ToolBtn title="उद्धरण" onClick={() => editor?.chain().focus().toggleBlockquote().run()} active={editor?.isActive("blockquote")}>
                <Quote className="w-4 h-4" />
              </ToolBtn>
              <ToolBtn title="तालिका जोड़ें" onClick={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}>
                <Table2 className="w-4 h-4" />
              </ToolBtn>
              <ToolBtn title="लिंक जोड़ें" onClick={addHyperlink}>
                <Link2 className="w-4 h-4" />
              </ToolBtn>
              <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" />
              <ToolBtn title="चित्र जोड़ें" onClick={() => imageInputRef.current?.click()} disabled={uploading}>
                <ImageIcon className="w-4 h-4" />
              </ToolBtn>
              <ToolBtn title="वीडियो लिंक (YouTube/Vimeo)" onClick={() => setShowVideoPanel((v) => !v)}>
                <Video className="w-4 h-4" />
              </ToolBtn>
              <ToolBtn title="PDF / दस्तावेज़ संलग्न करें" onClick={() => docInputRef.current?.click()} disabled={uploading}>
                <Paperclip className="w-4 h-4" />
              </ToolBtn>
              <ToolBtn title="@उल्लेख करें" onClick={() => setMentionOpen((m) => !m)}>
                <AtSign className="w-4 h-4" />
              </ToolBtn>
              <ToolBtn title="संदर्भ / उद्धरण जोड़ें" onClick={() => setShowRefsPanel((r) => !r)}>
                <BookMarked className="w-4 h-4" />
              </ToolBtn>
              {uploading && <Loader2 className="w-4 h-4 animate-spin text-[#f97316] ml-2" />}
            </div>

            <input ref={imageInputRef} type="file" accept="image/*" onChange={handleImagePick} className="hidden" />
            <input ref={docInputRef} type="file" accept=".pdf,.txt,.doc,.docx" onChange={handleDocPick} className="hidden" />

            <EditorContent editor={editor} />
          </div>

          {/* @Mention Popover */}
          {mentionOpen && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1C1E22] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={mentionQuery}
                  onChange={(e) => setMentionQuery(e.target.value)}
                  placeholder="उपयोगकर्ता का नाम या @username खोजें..."
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101114] px-3 py-1.5 text-xs focus:outline-none"
                />
                <button type="button" onClick={() => setMentionOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {mentionResults.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {mentionResults.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        editor?.chain().focus().insertContent(`@${u.username} `).run();
                        setMentionOpen(false);
                        setMentionQuery("");
                      }}
                      className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-[#f97316] cursor-pointer"
                    >
                      {u.name} (@{u.username})
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Video Link Panel */}
          {showVideoPanel && (
            <div className="flex gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1C1E22] p-3">
              <input
                type="url"
                value={videoInput}
                onChange={(e) => setVideoInput(e.target.value)}
                placeholder="YouTube या Vimeo HTTPS वीडियो लिंक पेस्ट करें..."
                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101114] px-3 py-1.5 text-xs focus:outline-none"
              />
              <button
                type="button"
                onClick={addVideo}
                className="px-3.5 py-1.5 rounded-lg bg-[#f97316] text-white text-xs font-bold cursor-pointer"
              >
                जोड़ें
              </button>
            </div>
          )}

          {/* Uploaded Media & Video & Attachments Preview */}
          {(mediaUrl || videoUrls.length > 0 || attachments.length > 0) && (
            <div className="flex flex-wrap gap-2 text-xs">
              {mediaUrl && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
                  <ImageIcon className="w-3.5 h-3.5 text-[#f97316]" /> मुख्य चित्र संलग्न
                  <button type="button" onClick={() => setMediaUrl("")} className="text-slate-400 hover:text-red-500 cursor-pointer"><X className="w-3 h-3" /></button>
                </span>
              )}
              {videoUrls.map((v, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
                  <Video className="w-3.5 h-3.5 text-blue-500" /> वीडियो {i + 1}
                  <button type="button" onClick={() => setVideoUrls(videoUrls.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-red-500 cursor-pointer"><X className="w-3 h-3" /></button>
                </span>
              ))}
              {attachments.map((att, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
                  <Paperclip className="w-3.5 h-3.5" /> {att.name}
                  <button type="button" onClick={() => setAttachments(attachments.filter((_, idx) => idx !== i))} className="text-slate-400 hover:text-red-500 cursor-pointer"><X className="w-3 h-3" /></button>
                </span>
              ))}
            </div>
          )}

          {/* Analysis Conclusion / Experience Learning */}
          {postType === "analysis" && (
            <textarea
              value={analysisConclusion}
              onChange={(e) => setAnalysisConclusion(e.target.value)}
              rows={2}
              placeholder="मुख्य निष्कर्ष संक्षेप में (वैकल्पिक)"
              className="w-full rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/20 dark:bg-emerald-950/10 p-3 text-xs focus:outline-none"
            />
          )}
          {postType === "experience" && (
            <textarea
              value={experienceLearnings}
              onChange={(e) => setExperienceLearnings(e.target.value)}
              rows={2}
              placeholder="इस अनुभव से मुख्य सीख (वैकल्पिक)"
              className="w-full rounded-xl border border-teal-200 dark:border-teal-900 bg-teal-50/20 dark:bg-teal-950/10 p-3 text-xs focus:outline-none"
            />
          )}

          {/* Citations & References Panel */}
          {showRefsPanel && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1C1E22]/60 p-3.5 space-y-2.5">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                <BookMarked className="w-3.5 h-3.5" /> संदर्भ एवं उद्धरण
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <input
                  type="text"
                  value={refTitle}
                  onChange={(e) => setRefTitle(e.target.value)}
                  placeholder="संदर्भ शीर्षक / लेखक"
                  className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101114] px-3 py-1.5 text-xs focus:outline-none"
                />
                <input
                  type="url"
                  value={refUrl}
                  onChange={(e) => setRefUrl(e.target.value)}
                  placeholder="https://..."
                  className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101114] px-3 py-1.5 text-xs focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addReference}
                  className="rounded-lg bg-slate-800 dark:bg-slate-700 text-white text-xs font-bold py-1.5 px-3 cursor-pointer"
                >
                  जोड़ें
                </button>
              </div>
              {references.length > 0 && (
                <ul className="space-y-1 text-xs">
                  {references.map((r, i) => (
                    <li key={i} className="flex items-center justify-between gap-2 bg-white dark:bg-[#101114] px-2.5 py-1.5 rounded-lg border border-slate-100 dark:border-[#303238]">
                      <span className="truncate">[{i + 1}] {r.title}</span>
                      <button type="button" onClick={() => setReferences(references.filter((_, idx) => idx !== i))} className="text-red-500 cursor-pointer"><X className="w-3.5 h-3.5" /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Hashtags Input */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Hash className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={hashtagInput}
                  onChange={(e) => setHashtagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addHashtag();
                    }
                  }}
                  placeholder="हैशटैग जोड़ें (Enter दबाएँ)"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1C1E22] pl-8 pr-3 py-2 text-xs focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={addHashtag}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold hover:bg-slate-200 cursor-pointer"
              >
                जोड़ें
              </button>
            </div>
            {hashtags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {hashtags.map((t) => (
                  <span key={t} className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 text-xs font-semibold">
                    #{t}
                    <button type="button" onClick={() => setHashtags(hashtags.filter((h) => h !== t))} className="hover:text-red-600 cursor-pointer"><X className="w-3 h-3" /></button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {isEditing && (
            <input
              type="text"
              value={editSummary}
              onChange={(e) => setEditSummary(e.target.value)}
              placeholder="संपादन का संक्षिप्त विवरण (इतिहास हेतु)..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1C1E22] px-3 py-2 text-xs focus:outline-none"
            />
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-xs sm:text-sm text-red-700 dark:text-red-300 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Action Buttons (Immediate Publish — D-04) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-[#303238]">
        <button
          type="button"
          disabled={submitting || uploading}
          onClick={() => handleSubmit(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#23252A] disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" /> ड्राफ्ट सहेजें
        </button>

        <button
          type="button"
          disabled={submitting || uploading}
          onClick={() => handleSubmit(false)}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#f97316] hover:bg-[#ea580c] text-white text-sm font-bold shadow-sm disabled:opacity-50 cursor-pointer"
        >
          {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>{isEditing ? "बदलाव प्रकाशित करें" : "तुरंत प्रकाशित करें"}</span>
        </button>
      </div>
    </div>
  );
}

function ToolBtn({
  title,
  onClick,
  active,
  disabled,
  children,
}: {
  title: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`p-2 rounded-lg transition-colors cursor-pointer disabled:opacity-40 ${
        active
          ? "bg-orange-100 dark:bg-orange-950/60 text-[#f97316]"
          : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#23252A]"
      }`}
    >
      {children}
    </button>
  );
}
