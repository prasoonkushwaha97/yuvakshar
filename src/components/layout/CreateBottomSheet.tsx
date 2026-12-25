"use client";

import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  FileSearch,
  HelpCircle,
  MessageSquare,
  PenTool,
  Scale,
  Sparkles,
  X,
} from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { designTokens } from "@/config/designTokens";
import { useCms } from "@/store/CmsContext";
import type { ChaupalPostType } from "@/lib/chaupal/types";

interface CreateBottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

const CHAUPAL_CREATE_OPTIONS: Array<{
  type: ChaupalPostType;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { type: "discussion", label: "चर्चा", desc: "विचार और दृष्टिकोण साझा करें", icon: MessageSquare },
  { type: "question", label: "प्रश्न", desc: "समुदाय से सार्थक प्रश्न पूछें", icon: HelpCircle },
  { type: "poll", label: "मतदान", desc: "गोपनीय जनमत सर्वेक्षण शुरू करें", icon: BarChart3 },
  { type: "analysis", label: "विश्लेषण", desc: "तथ्य, आँकड़े और निष्कर्ष लिखें", icon: FileSearch },
  { type: "resource", label: "संसाधन", desc: "रिपोर्ट, पुस्तक या लिंक साझा करें", icon: BookOpen },
  { type: "experience", label: "अनुभव", desc: "व्यक्तिगत अवलोकन और सीख", icon: Sparkles },
  { type: "debate", label: "वाद-विवाद", desc: "पक्ष, विपक्ष और तटस्थ तर्क", icon: Scale },
];

export default function CreateBottomSheet({ isOpen, onClose }: CreateBottomSheetProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { currentUser } = useCms();

  const isCommunity = pathname?.startsWith("/community");
  const isAdmin =
    currentUser?.role === "Founder" ||
    currentUser?.role === "Admin" ||
    currentUser?.role === "Editor";

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 280 }}
            className="fixed bottom-0 left-0 right-0 z-[70] bg-white dark:bg-[#0F172A] rounded-t-2xl shadow-xl border-t border-slate-200 dark:border-slate-800 max-h-[82vh] flex flex-col"
            style={{ paddingBottom: Math.max(16, parseInt(designTokens.spacing.safeAreaBottom) || 0) }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-sheet-title"
          >
            <div className="w-full flex justify-center pt-2.5 pb-1" onClick={onClose} aria-hidden="true">
              <div className="w-10 h-1 bg-slate-200 dark:bg-slate-700 rounded-full" />
            </div>

            <div className="px-5 pt-1 pb-2 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <h2
                id="create-sheet-title"
                className="text-base font-bold font-serif text-slate-900 dark:text-white"
              >
                {isCommunity ? "चौपाल में नई प्रस्तुति" : "क्या प्रकाशित करना चाहते हैं?"}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="बंद करें"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto px-5 py-2">
              {isCommunity ? (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {CHAUPAL_CREATE_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    return (
                      <li key={opt.type}>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            router.push(`/community/compose?type=${opt.type}`);
                          }}
                          className="w-full py-3 flex items-center gap-3.5 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
                        >
                          <span className="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 text-[#ea580c] flex items-center justify-center shrink-0">
                            <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                              {opt.label}
                            </span>
                            <span className="block text-xs text-slate-500 dark:text-slate-400">
                              {opt.desc}
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="py-2 space-y-1">
                  <Link
                    href="/workspace/articles/new"
                    onClick={onClose}
                    className="flex items-center gap-3.5 p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <span className="w-10 h-10 flex items-center justify-center rounded-full bg-orange-50 dark:bg-orange-950/40 text-[#f97316] shrink-0">
                      <PenTool className="w-[18px] h-[18px]" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {isAdmin ? "नया लेख" : "नया लेख भेजें"}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {isAdmin ? "विस्तृत लेख, रिपोर्ट या कहानी लिखें" : "संपादकीय समीक्षा के लिए भेजें"}
                      </p>
                    </div>
                  </Link>
                  <Link
                    href="/community/compose"
                    onClick={onClose}
                    className="flex items-center gap-3.5 p-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <span className="w-10 h-10 flex items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                      <MessageSquare className="w-[18px] h-[18px]" strokeWidth={1.8} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        चौपाल चर्चा शुरू करें
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        प्रश्न, विश्लेषण, मतदान या संवाद जोड़ें
                      </p>
                    </div>
                  </Link>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
