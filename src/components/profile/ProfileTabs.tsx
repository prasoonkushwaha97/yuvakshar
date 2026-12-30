import React from "react";
import { BookOpen, User, FileEdit, Bookmark } from "lucide-react";
import { useLanguage } from "@/store/LanguageContext";

export type ProfileTabId = "articles" | "about" | "drafts" | "bookmarks";

interface ProfileTabsProps {
  activeTab: ProfileTabId;
  setActiveTab: (tab: ProfileTabId) => void;
  isOwner: boolean;
}

export default function ProfileTabs({ activeTab, setActiveTab, isOwner }: ProfileTabsProps) {
  const { t } = useLanguage();
  const publicTabs = [
    { id: "articles" as ProfileTabId, label: t("profile.tab.articles"), icon: BookOpen },
  ];

  const ownerTabs = isOwner
    ? [
        { id: "drafts" as ProfileTabId, label: t("profile.tab.drafts"), icon: FileEdit },
        { id: "bookmarks" as ProfileTabId, label: t("profile.tab.bookmarks"), icon: Bookmark },
      ]
    : [];

  // "About" always comes last
  const aboutTab = { id: "about" as ProfileTabId, label: t("profile.tab.about"), icon: User };

  const tabs = [...publicTabs, ...ownerTabs, aboutTab];

  return (
    <div className="sticky top-[72px] z-30 bg-slate-50/80 dark:bg-[#101114]/80 backdrop-blur-md pt-2 border-b border-slate-200 dark:border-[#303238]">
      <div className="flex items-center gap-6 overflow-x-auto no-scrollbar px-2 sm:px-0 pb-1">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex items-center gap-2 py-4 px-1 text-sm font-bold font-serif whitespace-nowrap transition-colors cursor-pointer ${
                isActive 
                  ? "text-slate-900 dark:text-white" 
                  : "text-slate-500 hover:text-slate-700 dark:text-[#A1A1AA] dark:hover:text-slate-200"
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? "text-[#F97316]" : ""}`} />
              <span>{tab.label}</span>
              
              {/* Animated underline */}
              {isActive && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#F97316] rounded-t-full" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
