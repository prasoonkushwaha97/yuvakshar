export type AdminLocale = "hi" | "en";
export type AdminThemeMode = "light" | "dark" | "system";

export const ADMIN_IST_TIMEZONE = "Asia/Kolkata";

export const ADMIN_LOCALE_STORAGE_KEY = "yuvakshar_admin_locale";
export const ADMIN_THEME_STORAGE_KEY = "yuvakshar_admin_theme";
export const ADMIN_SIDEBAR_STORAGE_KEY = "yuvakshar_admin_sidebar_collapsed";

const HI_DICT = {
  // Brand & Shell
  "brand.name": "युवाक्षर",
  "brand.subtitle": "समाचार कक्ष सीएमएस",
  "shell.viewSite": "मुख्य वेबसाइट",
  "shell.collapseSidebar": "साइडबार समेटें",
  "shell.expandSidebar": "साइडबार फैलाएँ",
  "shell.openMenu": "नेविगेशन खोलें",
  "shell.closeMenu": "नेविगेशन बंद करें",
  "shell.searchPlaceholder": "लेख, उपयोगकर्ता, श्रेणियाँ खोजें...",
  "shell.searchShortcut": "⌘K",
  "shell.noSearchResults": "कोई परिणाम नहीं मिला।",
  "shell.searching": "खोजा जा रहा है...",
  "shell.searchStartTyping": "खोजने के लिए कम से कम 2 अक्षर लिखें।",
  "shell.searchGroupPages": "नेविगेशन",
  "shell.searchGroupArticles": "लेख",
  "shell.searchGroupUsers": "उपयोगकर्ता",
  "shell.searchGroupCategories": "श्रेणियाँ",
  "shell.searchGroupMagazines": "पत्रिकाएँ",
  "shell.searchGroupMessages": "संपर्क संदेश",
  "shell.themeLight": "लाइट",
  "shell.themeDark": "डार्क",
  "shell.themeSystem": "सिस्टम",
  "shell.themeLabel": "थीम",
  "shell.languageLabel": "भाषा",
  "shell.notifications": "सूचनाएँ",
  "shell.markAllRead": "सभी पढ़ा चिह्नित करें",
  "shell.viewAllNotifications": "सभी सूचनाएँ देखें",
  "shell.noUnreadNotifications": "कोई नई सूचना नहीं है।",
  "shell.profileMenu": "खाता मेनू",
  "shell.myProfile": "सार्वजनिक प्रोफ़ाइल",
  "shell.accountSettings": "खाता सेटिंग्स",
  "shell.sessionSecurity": "सत्र एवं सुरक्षा",
  "shell.signOutDevice": "इस डिवाइस से लॉगआउट",
  "shell.signOutAll": "सभी डिवाइस से लॉगआउट",
  "shell.liveConnected": "लाइव समन्वय सक्रिय",
  "shell.liveFallback": "नियमित समन्वय",

  // Navigation Groups
  "nav.group.workspace": "कार्यक्षेत्र",
  "nav.group.publications": "प्रकाशन",
  "nav.group.community": "समुदाय एवं संवाद",
  "nav.group.website": "वेबसाइट प्रबंधन",
  "nav.group.administration": "प्रशासन",

  // Navigation Items
  "nav.overview": "सारांश",
  "nav.editorialDesk": "संपादकीय डेस्क",
  "nav.editorialCalendar": "संपादकीय कैलेंडर",
  "nav.articles": "लेख",
  "nav.editorialPicks": "संपादकीय चयन",
  "nav.magazineStudio": "पत्रिका स्टूडियो",
  "nav.mediaLibrary": "मीडिया पुस्तकालय",
  "nav.chaupalModeration": "चौपाल मॉडरेशन",
  "nav.contactMessages": "संपर्क संदेश",
  "nav.notifications": "सूचनाएँ",
  "nav.homepage": "होमपेज प्रबंधन",
  "nav.categories": "श्रेणियाँ एवं टैग",
  "nav.navigation": "नेविगेशन प्रबंधन",
  "nav.banners": "बैनर एवं प्रचार",
  "nav.seo": "एसईओ प्रबंधन",
  "nav.users": "उपयोगकर्ता एवं भूमिकाएँ",
  "nav.analytics": "विश्लेषण",
  "nav.auditLogs": "ऑडिट लॉग",
  "nav.sessions": "सत्र प्रबंधन",
  "nav.settings": "सिस्टम सेटिंग्स",

  // Roles
  "role.Founder": "संस्थापक",
  "role.Admin": "प्रशासक",
  "role.Editor": "संपादक",
  "role.Member": "सदस्य",

  // Article Statuses
  "status.Draft": "प्रारूप",
  "status.Submitted": "प्रस्तुत",
  "status.Under Review": "समीक्षाधीन",
  "status.Revision Requested": "संशोधन आवश्यक",
  "status.Approved": "स्वीकृत",
  "status.Scheduled": "निर्धारित",
  "status.Published": "प्रकाशित",
  "status.Rejected": "अस्वीकृत",
  "status.Archived": "संग्रहीत",

  // Common Actions & States
  "common.loading": "लोड हो रहा है...",
  "common.saving": "सहेजा जा रहा है...",
  "common.save": "सहेजें",
  "common.saved": "सहेजा गया",
  "common.cancel": "रद्द करें",
  "common.close": "बंद करें",
  "common.delete": "हटाएँ",
  "common.edit": "संपादित करें",
  "common.preview": "पूर्वावलोकन",
  "common.refresh": "ताज़ा करें",
  "common.create": "नया बनाएँ",
  "common.search": "खोजें",
  "common.filter": "फ़िल्टर",
  "common.all": "सभी",
  "common.actions": "कार्रवाई",
  "common.status": "स्थिति",
  "common.date": "तिथि",
  "common.author": "लेखक",
  "common.category": "श्रेणी",
  "common.previous": "पिछला",
  "common.next": "अगला",
  "common.page": "पृष्ठ",
  "common.of": "में से",
  "common.results": "परिणाम",
  "common.exportCsv": "CSV निर्यात",
  "common.confirm": "पुष्टि करें",
  "common.unauthorizedTitle": "अनुमति अस्वीकृत",
  "common.unauthorizedDesc": "इस अनुभाग तक पहुँचने के लिए आपके खाते के पास आवश्यक अनुमति नहीं है।",
  "common.errorTitle": "डेटा लोड नहीं हो सका",
  "common.errorRetry": "पुनः प्रयास करें",
  "common.emptyDefault": "चयनित फ़िल्टर के लिए कोई रिकॉर्ड उपलब्ध नहीं है।",
  "common.newArticle": "नया लेख",
  "common.istNote": "भारतीय मानक समय (IST)",

  // Dashboard
  "dashboard.subtitleFounder": "संगठन के प्रकाशन, सुरक्षा, समुदाय और प्रशासन का समग्र परिदृश्य",
  "dashboard.subtitleAdmin": "दैनिक संचालन, समीक्षा कतार, समुदाय मॉडरेशन और वेबसाइट प्रबंधन",
  "dashboard.subtitleEditor": "आपके सौंपे गए कार्य, समीक्षाधीन लेख और प्रकाशन समय-सारणी",
  "dashboard.greetingMorning": "सुप्रभात",
  "dashboard.greetingAfternoon": "शुभ दोपहर",
  "dashboard.greetingEvening": "शुभ संध्या",
  "dashboard.greetingNight": "शुभ रात्रि",
  "dashboard.editorialPipeline": "संपादकीय पाइपलाइन",
  "dashboard.quickActions": "त्वरित कार्य",
  "dashboard.recentActivity": "हाल की गतिविधियाँ",
  "dashboard.recentNotifications": "हाल की सूचनाएँ",
  "dashboard.systemHealth": "सिस्टम स्थिति",
  "dashboard.magazineStatus": "पत्रिका एवं प्रत्यायोजन",
  "dashboard.viewAll": "सभी देखें",
  "dashboard.metric.published": "प्रकाशित लेख",
  "dashboard.metric.drafts": "प्रारूप",
  "dashboard.metric.pendingReview": "समीक्षा हेतु लंबित",
  "dashboard.metric.revision": "संशोधन आवश्यक",
  "dashboard.metric.scheduled": "निर्धारित लेख",
  "dashboard.metric.rejected": "अस्वीकृत",
  "dashboard.metric.archived": "संग्रहीत",
  "dashboard.metric.featured": "विशेष लेख",
  "dashboard.metric.assignments": "सक्रिय असाइनमेंट",
  "dashboard.metric.magazines": "पत्रिका अंक",
  "dashboard.metric.staff": "संपादकीय टीम",
  "dashboard.metric.totalUsers": "पंजीकृत उपयोगकर्ता",
  "dashboard.metric.openReports": "खुली रिपोर्ट",
  "dashboard.metric.newMessages": "नए संदेश",
  "dashboard.metric.auditEvents": "ऑडिट घटनाएँ",
  "dashboard.metric.securityEvents": "सुरक्षा घटनाएँ",
  "dashboard.metric.myDrafts": "मेरे प्रारूप",

  // Editorial Desk / Kanban / Calendar
  "editorial.title": "संपादकीय डेस्क",
  "editorial.subtitle": "एक ही स्रोत से सूची, कानबन बोर्ड और कैलेंडर के माध्यम से संपूर्ण संपादकीय कार्यप्रवाह",
  "editorial.viewList": "सूची",
  "editorial.viewKanban": "कानबन",
  "editorial.viewCalendar": "कैलेंडर",
  "editorial.moveTo": "स्थिति बदलें",
  "editorial.includeClosed": "अस्वीकृत व संग्रहीत दिखाएँ",
  "editorial.reschedule": "पुनर्निर्धारित करें",
  "editorial.monthView": "माह",
  "editorial.weekView": "सप्ताह",
  "editorial.today": "आज",
  "editorial.conflictError": "यह लेख किसी अन्य उपयोगकर्ता द्वारा अपडेट किया गया है। कृपया ताज़ा करें।",
  "editorial.scheduleNote": "सभी समय UTC में सुरक्षित किए जाते हैं और IST में दिखाए जाते हैं। माइग्रेशन 060 लागू होने पर pg_cron प्रत्येक 1 मिनट में निर्धारित लेख स्वतः प्रकाशित करता है (दैनिक 08:30 IST Vercel क्रॉन बैकअप)।",
  "editorial.noScheduled": "इस अवधि में कोई निर्धारित या प्रकाशित लेख नहीं है।",

  // Media Library
  "media.title": "मीडिया पुस्तकालय",
  "media.subtitle": "लेख चित्र, पत्रिका कवर, PDF और बैनर — सुरक्षित उपयोग जाँच सहित",
  "media.upload": "फ़ाइल अपलोड करें",
  "media.gridView": "ग्रिड",
  "media.listView": "सूची",
  "media.allTypes": "सभी प्रकार",
  "media.images": "छवियाँ",
  "media.pdfs": "PDF",
  "media.altText": "वैकल्पिक पाठ (Alt Text)",
  "media.usageCount": "उपयोग संदर्भ",
  "media.inUseWarning": "यह फ़ाइल प्रकाशित सामग्री में उपयोग हो रही है; सुरक्षित रूप से हटाने से पहले संदर्भ हटाएँ।",
  "media.storageUsed": "दर्ज भंडारण आकार",

  // Audit & Sessions
  "audit.title": "ऑडिट लॉग",
  "audit.subtitle": "प्रशासनिक, भूमिका, संपादकीय और सुरक्षा घटनाओं का अपरिवर्तनीय रिकॉर्ड",
  "sessions.title": "सत्र एवं सुरक्षा प्रबंधन",
  "sessions.subtitle": "वर्तमान सत्र, MFA स्थिति, लॉगिन इतिहास और डिवाइस लॉगआउट नियंत्रण",
  "sessions.limitationNote": "Supabase Auth मानक क्लाइंट API अन्य डिवाइस के सक्रिय रिफ्रेश टोकन की लाइव सूची प्रदान नहीं करता। वास्तविक दर्ज लॉगिन इतिहास नीचे प्रदर्शित है और वैश्विक लॉगआउट सभी सक्रिय सत्रों को निरस्त करता है।",

  // Analytics
  "analytics.title": "विश्लेषण केंद्र",
  "analytics.subtitle": "डेटाबेस से प्रत्यक्ष मापे गए प्रकाशन, पाठक और समुदाय आँकड़े",
  "analytics.range7d": "7 दिन",
  "analytics.range30d": "30 दिन",
  "analytics.range90d": "90 दिन",
  "analytics.rangeAll": "संपूर्ण",
  "analytics.noHistoricalData": "इस तालिका में अभी पर्याप्त ऐतिहासिक घटनाएँ दर्ज नहीं हैं। जैसे-जैसे वास्तविक गतिविधि होगी, चार्ट अपने आप अद्यतन होंगे।",

  // Website CMS
  "cms.homepage.title": "होमपेज प्रबंधन",
  "cms.homepage.subtitle": "होमपेज अनुभाग, क्रम, दृश्यता और लेआउट संस्करण प्रबंधित करें",
  "cms.seo.title": "एसईओ प्रबंधन",
  "cms.seo.subtitle": "रूट-स्तरीय मेटा शीर्षक, विवरण, कैनोनिकल URL और स्लग रीडायरेक्ट",
  "cms.settings.title": "सिस्टम सेटिंग्स",
  "cms.settings.subtitle": "प्लेटफ़ॉर्म कॉन्फ़िगरेशन, ब्रांडिंग और फ़ीचर फ़्लैग्स",
} as const;

export type AdminTranslationKey = keyof typeof HI_DICT;

const EN_DICT: Record<AdminTranslationKey, string> = {
  // Brand & Shell
  "brand.name": "Yuvakshar",
  "brand.subtitle": "Newsroom CMS",
  "shell.viewSite": "View Website",
  "shell.collapseSidebar": "Collapse sidebar",
  "shell.expandSidebar": "Expand sidebar",
  "shell.openMenu": "Open navigation",
  "shell.closeMenu": "Close navigation",
  "shell.searchPlaceholder": "Search articles, users, categories...",
  "shell.searchShortcut": "⌘K",
  "shell.noSearchResults": "No matching results found.",
  "shell.searching": "Searching...",
  "shell.searchStartTyping": "Type at least 2 characters to search.",
  "shell.searchGroupPages": "Navigation",
  "shell.searchGroupArticles": "Articles",
  "shell.searchGroupUsers": "Users",
  "shell.searchGroupCategories": "Categories",
  "shell.searchGroupMagazines": "Magazines",
  "shell.searchGroupMessages": "Contact Messages",
  "shell.themeLight": "Light",
  "shell.themeDark": "Dark",
  "shell.themeSystem": "System",
  "shell.themeLabel": "Theme",
  "shell.languageLabel": "Language",
  "shell.notifications": "Notifications",
  "shell.markAllRead": "Mark all read",
  "shell.viewAllNotifications": "View all notifications",
  "shell.noUnreadNotifications": "You are all caught up.",
  "shell.profileMenu": "Account menu",
  "shell.myProfile": "Public Profile",
  "shell.accountSettings": "Account Settings",
  "shell.sessionSecurity": "Sessions & Security",
  "shell.signOutDevice": "Sign out this device",
  "shell.signOutAll": "Sign out all devices",
  "shell.liveConnected": "Live sync active",
  "shell.liveFallback": "Standard sync",

  // Navigation Groups
  "nav.group.workspace": "Workspace",
  "nav.group.publications": "Publications",
  "nav.group.community": "Community",
  "nav.group.website": "Website Management",
  "nav.group.administration": "Administration",

  // Navigation Items
  "nav.overview": "Overview",
  "nav.editorialDesk": "Editorial Desk",
  "nav.editorialCalendar": "Editorial Calendar",
  "nav.articles": "Articles",
  "nav.editorialPicks": "Editorial Picks",
  "nav.magazineStudio": "Magazine Studio",
  "nav.mediaLibrary": "Media Library",
  "nav.chaupalModeration": "Chaupal Moderation",
  "nav.contactMessages": "Contact Messages",
  "nav.notifications": "Notifications",
  "nav.homepage": "Homepage Management",
  "nav.categories": "Categories & Tags",
  "nav.navigation": "Navigation Management",
  "nav.banners": "Banners & Featured",
  "nav.seo": "SEO Management",
  "nav.users": "Users & Roles",
  "nav.analytics": "Analytics",
  "nav.auditLogs": "Audit Logs",
  "nav.sessions": "Session Management",
  "nav.settings": "System Settings",

  // Roles
  "role.Founder": "Founder",
  "role.Admin": "Admin",
  "role.Editor": "Editor",
  "role.Member": "Member",

  // Article Statuses
  "status.Draft": "Draft",
  "status.Submitted": "Submitted",
  "status.Under Review": "Under Review",
  "status.Revision Requested": "Revision Requested",
  "status.Approved": "Approved",
  "status.Scheduled": "Scheduled",
  "status.Published": "Published",
  "status.Rejected": "Rejected",
  "status.Archived": "Archived",

  // Common Actions & States
  "common.loading": "Loading...",
  "common.saving": "Saving...",
  "common.save": "Save",
  "common.saved": "Saved",
  "common.cancel": "Cancel",
  "common.close": "Close",
  "common.delete": "Delete",
  "common.edit": "Edit",
  "common.preview": "Preview",
  "common.refresh": "Refresh",
  "common.create": "Create New",
  "common.search": "Search",
  "common.filter": "Filter",
  "common.all": "All",
  "common.actions": "Actions",
  "common.status": "Status",
  "common.date": "Date",
  "common.author": "Author",
  "common.category": "Category",
  "common.previous": "Previous",
  "common.next": "Next",
  "common.page": "Page",
  "common.of": "of",
  "common.results": "results",
  "common.exportCsv": "Export CSV",
  "common.confirm": "Confirm",
  "common.unauthorizedTitle": "Access Denied",
  "common.unauthorizedDesc": "Your account does not have permission to access this administration module.",
  "common.errorTitle": "Unable to load data",
  "common.errorRetry": "Retry",
  "common.emptyDefault": "No records match the current filters.",
  "common.newArticle": "New Article",
  "common.istNote": "India Standard Time (IST)",

  // Dashboard
  "dashboard.subtitleFounder": "Organization-wide publishing, security, community, and governance overview",
  "dashboard.subtitleAdmin": "Daily operations, review queues, moderation, and website management",
  "dashboard.subtitleEditor": "Your assigned stories, pending reviews, and publishing schedule",
  "dashboard.greetingMorning": "Good morning",
  "dashboard.greetingAfternoon": "Good afternoon",
  "dashboard.greetingEvening": "Good evening",
  "dashboard.greetingNight": "Good evening",
  "dashboard.editorialPipeline": "Editorial Pipeline",
  "dashboard.quickActions": "Quick Actions",
  "dashboard.recentActivity": "Recent Activity",
  "dashboard.recentNotifications": "Recent Notifications",
  "dashboard.systemHealth": "System Health",
  "dashboard.magazineStatus": "Magazine & Delegation",
  "dashboard.viewAll": "View all",
  "dashboard.metric.published": "Published Articles",
  "dashboard.metric.drafts": "Drafts",
  "dashboard.metric.pendingReview": "Pending Review",
  "dashboard.metric.revision": "Revision Requested",
  "dashboard.metric.scheduled": "Scheduled",
  "dashboard.metric.rejected": "Rejected",
  "dashboard.metric.archived": "Archived",
  "dashboard.metric.featured": "Featured Articles",
  "dashboard.metric.assignments": "Active Assignments",
  "dashboard.metric.magazines": "Magazine Issues",
  "dashboard.metric.staff": "Editorial Team",
  "dashboard.metric.totalUsers": "Registered Users",
  "dashboard.metric.openReports": "Open Reports",
  "dashboard.metric.newMessages": "New Messages",
  "dashboard.metric.auditEvents": "Audit Events",
  "dashboard.metric.securityEvents": "Security Events",
  "dashboard.metric.myDrafts": "My Drafts",

  // Editorial Desk / Kanban / Calendar
  "editorial.title": "Editorial Desk",
  "editorial.subtitle": "Unified list, Kanban board, and calendar powered by live article records",
  "editorial.viewList": "List",
  "editorial.viewKanban": "Kanban",
  "editorial.viewCalendar": "Calendar",
  "editorial.moveTo": "Move to",
  "editorial.includeClosed": "Show Rejected & Archived",
  "editorial.reschedule": "Reschedule",
  "editorial.monthView": "Month",
  "editorial.weekView": "Week",
  "editorial.today": "Today",
  "editorial.conflictError": "This article was updated by someone else. Please refresh to continue.",
  "editorial.scheduleNote": "Timestamps are stored in UTC and displayed in IST. With migration 060, pg_cron publishes due scheduled articles every 1 minute (with daily 08:30 IST Vercel Cron backup).",
  "editorial.noScheduled": "No scheduled or published articles in this range.",

  // Media Library
  "media.title": "Media Library",
  "media.subtitle": "Article imagery, magazine covers, PDFs, and banners with reference safety checks",
  "media.upload": "Upload File",
  "media.gridView": "Grid",
  "media.listView": "List",
  "media.allTypes": "All Types",
  "media.images": "Images",
  "media.pdfs": "PDFs",
  "media.altText": "Alt Text",
  "media.usageCount": "References",
  "media.inUseWarning": "This asset is referenced by live content. Replace or unlink references before deleting.",
  "media.storageUsed": "Tracked Storage Size",

  // Audit & Sessions
  "audit.title": "Audit Logs",
  "audit.subtitle": "Immutable trail of administrative, role, editorial, and security events",
  "sessions.title": "Session Management",
  "sessions.subtitle": "Current session metadata, MFA status, login history, and device sign-out controls",
  "sessions.limitationNote": "Standard Supabase Auth client APIs do not enumerate other active device refresh tokens. Actual recorded login history is shown below, and global sign-out revokes all active sessions.",

  // Analytics
  "analytics.title": "Analytics Center",
  "analytics.subtitle": "Live database-backed publishing, readership, and community metrics",
  "analytics.range7d": "7 days",
  "analytics.range30d": "30 days",
  "analytics.range90d": "90 days",
  "analytics.rangeAll": "All time",
  "analytics.noHistoricalData": "Insufficient recorded events yet. Charts populate automatically as real activity is captured.",

  // Website CMS
  "cms.homepage.title": "Homepage Management",
  "cms.homepage.subtitle": "Manage homepage sections, ordering, visibility, and layout versions",
  "cms.seo.title": "SEO Management",
  "cms.seo.subtitle": "Route metadata, descriptions, canonical URLs, and slug redirects",
  "cms.settings.title": "System Settings",
  "cms.settings.subtitle": "Platform configuration, branding, and feature flags",
};

export const ADMIN_TRANSLATIONS: Record<AdminLocale, Record<AdminTranslationKey, string>> = {
  hi: HI_DICT,
  en: EN_DICT,
};

export function adminT(locale: AdminLocale, key: AdminTranslationKey): string {
  return ADMIN_TRANSLATIONS[locale]?.[key] ?? EN_DICT[key] ?? key;
}

export function formatAdminNumber(value: number, locale: AdminLocale): string {
  return new Intl.NumberFormat(locale === "hi" ? "hi-IN" : "en-IN").format(Number(value) || 0);
}

export function formatAdminDate(value: string | Date | null | undefined, locale: AdminLocale): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: ADMIN_IST_TIMEZONE,
  }).format(date);
}

export function formatAdminDateTime(value: string | Date | null | undefined, locale: AdminLocale): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(locale === "hi" ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: ADMIN_IST_TIMEZONE,
  }).format(date);
}

export function getAdminIstHour(now: Date = new Date()): number {
  const hourStr = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    hour12: false,
    timeZone: ADMIN_IST_TIMEZONE,
  }).format(now);
  const parsed = Number(hourStr);
  return Number.isFinite(parsed) ? parsed % 24 : 12;
}

export function getAdminGreetingKey(now: Date = new Date()): AdminTranslationKey {
  const hour = getAdminIstHour(now);
  if (hour >= 5 && hour < 12) return "dashboard.greetingMorning";
  if (hour >= 12 && hour < 17) return "dashboard.greetingAfternoon";
  if (hour >= 17 && hour < 21) return "dashboard.greetingEvening";
  return "dashboard.greetingNight";
}
