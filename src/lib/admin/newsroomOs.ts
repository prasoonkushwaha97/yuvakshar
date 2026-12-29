// Pure workspace registry, multi-tab engine, and dashboard widget config
// for Yuvakshar Newsroom OS 3.0.
// Intentionally free of Next.js / React / server imports so unit tests can import directly.

export type NewsroomRoleSlug = "founder" | "admin" | "editor";

export type NewsroomWorkspaceId =
  | "home"
  | "editorial"
  | "publications"
  | "advertising"
  | "community"
  | "analytics"
  | "administration";

export interface NewsroomWorkspaceDef {
  id: NewsroomWorkspaceId;
  labelHi: string;
  labelEn: string;
  descriptionHi: string;
  descriptionEn: string;
  defaultHref: string;
  allowedRoles: NewsroomRoleSlug[];
  matchPrefixes: string[];
  badgeKey?: "pendingReviews" | "moderationReports" | "contactMessages" | "notifications";
}

export interface AdaptiveSidebarItem {
  id: string;
  labelHi: string;
  labelEn: string;
  href: string;
  allowedRoles: NewsroomRoleSlug[];
  exact?: boolean;
}

export const NEWSROOM_WORKSPACES: NewsroomWorkspaceDef[] = [
  {
    id: "home",
    labelHi: "होम",
    labelEn: "Home",
    descriptionHi: "गतिविधि-आधारित कार्यक्षेत्र",
    descriptionEn: "Activity-based workspace",
    defaultHref: "/admin",
    allowedRoles: ["founder", "admin", "editor"],
    matchPrefixes: ["/admin/notifications"],
  },
  {
    id: "editorial",
    labelHi: "संपादन",
    labelEn: "Editorial",
    descriptionHi: "लेख, समीक्षा व कैलेंडर",
    descriptionEn: "Articles, reviews & calendar",
    defaultHref: "/admin/editorial",
    allowedRoles: ["founder", "admin", "editor"],
    matchPrefixes: ["/admin/editorial", "/admin/articles", "/admin/categories"],
    badgeKey: "pendingReviews",
  },
  {
    id: "publications",
    labelHi: "प्रकाशन",
    labelEn: "Publications",
    descriptionHi: "पत्रिका, PDF व मीडिया लाइब्रेरी",
    descriptionEn: "Magazine, PDFs & media library",
    defaultHref: "/admin/publications",
    allowedRoles: ["founder", "admin", "editor"],
    matchPrefixes: ["/admin/publications", "/admin/magazine", "/admin/media"],
  },
  {
    id: "advertising",
    labelHi: "विज्ञापन",
    labelEn: "Advertising",
    descriptionHi: "Ad Manager 2.0 व CRM",
    descriptionEn: "Ad Manager 2.0 & CRM",
    defaultHref: "/admin/cms/ads",
    allowedRoles: ["founder", "admin"],
    matchPrefixes: ["/admin/cms/ads"],
  },
  {
    id: "community",
    labelHi: "चौपाल",
    labelEn: "Community",
    descriptionHi: "मॉडरेशन व संपर्क संदेश",
    descriptionEn: "Moderation & contact inbox",
    defaultHref: "/admin/community",
    allowedRoles: ["founder", "admin"],
    matchPrefixes: ["/admin/community", "/admin/contact-messages"],
    badgeKey: "moderationReports",
  },
  {
    id: "analytics",
    labelHi: "विश्लेषण",
    labelEn: "Analytics",
    descriptionHi: "प्रदर्शन, रुझान व रिपोर्ट",
    descriptionEn: "Performance, trends & reports",
    defaultHref: "/admin/analytics",
    allowedRoles: ["founder", "admin", "editor"],
    matchPrefixes: ["/admin/analytics"],
  },
  {
    id: "administration",
    labelHi: "प्रशासन",
    labelEn: "Admin",
    descriptionHi: "उपयोगकर्ता, वेबसाइट व सुरक्षा",
    descriptionEn: "Users, website & security",
    defaultHref: "/admin/users",
    allowedRoles: ["founder", "admin"],
    matchPrefixes: [
      "/admin/users",
      "/admin/audit-logs",
      "/admin/sessions",
      "/admin/cms/homepage",
      "/admin/cms/navigation",
      "/admin/cms/seo",
      "/admin/cms/settings",
    ],
  },
];

export const ADAPTIVE_SIDEBAR_MAP: Record<NewsroomWorkspaceId, AdaptiveSidebarItem[]> = {
  home: [
    { id: "home-overview", labelHi: "कार्यक्षेत्र अवलोकन", labelEn: "Workspace Home", href: "/admin", allowedRoles: ["founder", "admin", "editor"], exact: true },
    { id: "home-notifications", labelHi: "सूचना केंद्र", labelEn: "Notifications", href: "/admin/notifications", allowedRoles: ["founder", "admin", "editor"] },
    { id: "home-editorial", labelHi: "संपादन डेस्क", labelEn: "Editorial Desk", href: "/admin/editorial", allowedRoles: ["founder", "admin", "editor"] },
    { id: "home-publications", labelHi: "प्रकाशन स्टूडियो", labelEn: "Publication Studio", href: "/admin/publications", allowedRoles: ["founder", "admin", "editor"] },
    { id: "home-ads", labelHi: "विज्ञापन केंद्र", labelEn: "Ad Manager 2.0", href: "/admin/cms/ads", allowedRoles: ["founder", "admin"] },
    { id: "home-analytics", labelHi: "विश्लेषण स्टूडियो", labelEn: "Analytics Studio", href: "/admin/analytics", allowedRoles: ["founder", "admin", "editor"] },
  ],
  editorial: [
    { id: "ed-desk", labelHi: "समीक्षा कतार (Kanban)", labelEn: "Review Board", href: "/admin/editorial", allowedRoles: ["founder", "admin", "editor"], exact: true },
    { id: "ed-articles", labelHi: "सभी लेख", labelEn: "All Articles", href: "/admin/articles", allowedRoles: ["founder", "admin", "editor"], exact: true },
    { id: "ed-calendar", labelHi: "प्रकाशन कैलेंडर", labelEn: "Editorial Calendar", href: "/admin/editorial/calendar", allowedRoles: ["founder", "admin", "editor"] },
    { id: "ed-picks", labelHi: "संपादकीय चयन", labelEn: "Editorial Picks", href: "/admin/articles/editorial-picks", allowedRoles: ["founder", "admin", "editor"] },
    { id: "ed-categories", labelHi: "श्रेणियाँ", labelEn: "Categories", href: "/admin/categories", allowedRoles: ["founder", "admin", "editor"] },
  ],
  publications: [
    { id: "pub-library", labelHi: "प्रकाशन पुस्तकालय", labelEn: "Publication Library", href: "/admin/publications", allowedRoles: ["founder", "admin", "editor"], exact: true },
    { id: "pub-magazine", labelHi: "मासिक पत्रिका", labelEn: "Magazine Issues", href: "/admin/magazine", allowedRoles: ["founder", "admin", "editor"], exact: true },
    { id: "pub-analytics", labelHi: "पत्रिका विश्लेषण", labelEn: "Magazine Analytics", href: "/admin/magazine/analytics", allowedRoles: ["founder", "admin", "editor"] },
    { id: "pub-media", labelHi: "मीडिया लाइब्रेरी", labelEn: "Media Library", href: "/admin/media", allowedRoles: ["founder", "admin", "editor"], exact: true },
    { id: "pub-banners", labelHi: "बैनर प्रबंधन", labelEn: "Banners", href: "/admin/media/banners", allowedRoles: ["founder", "admin"] },
  ],
  advertising: [
    { id: "ad-manager", labelHi: "विज्ञापन केंद्र 2.0", labelEn: "Ad Manager 2.0", href: "/admin/cms/ads", allowedRoles: ["founder", "admin"], exact: true },
    { id: "ad-banners", labelHi: "होमपेज बैनर", labelEn: "Homepage Banners", href: "/admin/media/banners", allowedRoles: ["founder", "admin"] },
    { id: "ad-homepage", labelHi: "होमपेज नियंत्रण", labelEn: "Homepage Control", href: "/admin/cms/homepage", allowedRoles: ["founder", "admin"] },
  ],
  community: [
    { id: "comm-mod", labelHi: "चौपाल मॉडरेशन", labelEn: "Chaupal Moderation", href: "/admin/community", allowedRoles: ["founder", "admin"], exact: true },
    { id: "comm-contact", labelHi: "संपर्क संदेश", labelEn: "Contact Inbox", href: "/admin/contact-messages", allowedRoles: ["founder", "admin"] },
    { id: "comm-notif", labelHi: "सूचनाएँ", labelEn: "Notifications", href: "/admin/notifications", allowedRoles: ["founder", "admin", "editor"] },
  ],
  analytics: [
    { id: "ana-main", labelHi: "विश्लेषण स्टूडियो", labelEn: "Analytics Studio", href: "/admin/analytics", allowedRoles: ["founder", "admin", "editor"], exact: true },
    { id: "ana-mag", labelHi: "पत्रिका विश्लेषण", labelEn: "Magazine Analytics", href: "/admin/magazine/analytics", allowedRoles: ["founder", "admin", "editor"] },
    { id: "ana-ads", labelHi: "विज्ञापन प्रदर्शन", labelEn: "Ad Performance", href: "/admin/cms/ads", allowedRoles: ["founder", "admin"] },
  ],
  administration: [
    { id: "adm-users", labelHi: "उपयोगकर्ता व अधिकार", labelEn: "Users & Roles", href: "/admin/users", allowedRoles: ["founder", "admin"], exact: true },
    { id: "adm-privacy", labelHi: "गोपनीयता अनुरोध", labelEn: "Privacy Requests", href: "/admin/users/privacy-requests", allowedRoles: ["founder", "admin"] },
    { id: "adm-audit", labelHi: "ऑडिट लॉग", labelEn: "Audit Logs", href: "/admin/audit-logs", allowedRoles: ["founder", "admin"] },
    { id: "adm-sessions", labelHi: "सक्रिय सत्र", labelEn: "Active Sessions", href: "/admin/sessions", allowedRoles: ["founder", "admin", "editor"] },
    { id: "adm-homepage", labelHi: "होमपेज व्यवस्था", labelEn: "Homepage Layout", href: "/admin/cms/homepage", allowedRoles: ["founder", "admin"] },
    { id: "adm-nav", labelHi: "नेविगेशन मेन्यू", labelEn: "Navigation Menus", href: "/admin/cms/navigation", allowedRoles: ["founder", "admin"] },
    { id: "adm-seo", labelHi: "SEO नियंत्रण", labelEn: "SEO Control", href: "/admin/cms/seo", allowedRoles: ["founder", "admin"] },
    { id: "adm-settings", labelHi: "सिस्टम सेटिंग्स", labelEn: "System Settings", href: "/admin/cms/settings", allowedRoles: ["founder", "admin"] },
  ],
};

export function normalizeNewsroomRole(role: string | null | undefined): NewsroomRoleSlug | null {
  const s = (role || "").trim().toLowerCase();
  if (s === "founder" || s === "admin" || s === "editor") return s;
  return null;
}

export function getVisibleWorkspaces(role: string | null | undefined): NewsroomWorkspaceDef[] {
  const slug = normalizeNewsroomRole(role);
  if (!slug) return [];
  return NEWSROOM_WORKSPACES.filter((w) => w.allowedRoles.includes(slug));
}

export function resolveActiveWorkspace(pathname: string): NewsroomWorkspaceId {
  if (!pathname || pathname === "/admin") return "home";
  for (const w of NEWSROOM_WORKSPACES) {
    if (w.id === "home") continue;
    if (w.matchPrefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
      return w.id;
    }
  }
  return "home";
}

export function getAdaptiveSidebarItems(
  workspaceId: NewsroomWorkspaceId,
  role: string | null | undefined
): AdaptiveSidebarItem[] {
  const slug = normalizeNewsroomRole(role);
  if (!slug) return [];
  const items = ADAPTIVE_SIDEBAR_MAP[workspaceId] || [];
  return items.filter((item) => item.allowedRoles.includes(slug));
}

/* ── Multi-Tab Workspace Engine (bounded, metadata-only) ── */

export const MAX_OPEN_TABS = 10;

export interface WorkspaceTab {
  href: string;
  titleHi: string;
  titleEn: string;
  pinned?: boolean;
  dirty?: boolean;
  lastVisitedAt: number;
}

export function resolveRouteLabel(pathname: string): { titleHi: string; titleEn: string } {
  for (const list of Object.values(ADAPTIVE_SIDEBAR_MAP)) {
    const exact = list.find((i) => i.href === pathname);
    if (exact) return { titleHi: exact.labelHi, titleEn: exact.labelEn };
  }
  if (pathname.startsWith("/admin/articles/")) {
    return { titleHi: "लेख संपादक", titleEn: "Article Editor" };
  }
  if (pathname.startsWith("/admin/magazine/builder/")) {
    return { titleHi: "पत्रिका बिल्डर", titleEn: "Magazine Builder" };
  }
  if (pathname.startsWith("/admin/magazine/preview/")) {
    return { titleHi: "पत्रिका पूर्वावलोकन", titleEn: "Magazine Preview" };
  }
  return { titleHi: "कार्यक्षेत्र", titleEn: "Workspace" };
}

export function upsertWorkspaceTab(tabs: WorkspaceTab[], incoming: Omit<WorkspaceTab, "lastVisitedAt">, nowMs: number = Date.now()): WorkspaceTab[] {
  const existingIdx = tabs.findIndex((t) => t.href === incoming.href);
  if (existingIdx >= 0) {
    const next = [...tabs];
    next[existingIdx] = {
      ...next[existingIdx],
      titleHi: incoming.titleHi || next[existingIdx].titleHi,
      titleEn: incoming.titleEn || next[existingIdx].titleEn,
      lastVisitedAt: nowMs,
    };
    return next;
  }
  const next = [...tabs, { ...incoming, lastVisitedAt: nowMs }];
  if (next.length <= MAX_OPEN_TABS) return next;
  // Evict oldest unpinned tab
  let evictIdx = -1;
  let oldest = Infinity;
  for (let i = 0; i < next.length; i++) {
    if (next[i].pinned || next[i].dirty || next[i].href === incoming.href) continue;
    if (next[i].lastVisitedAt < oldest) {
      oldest = next[i].lastVisitedAt;
      evictIdx = i;
    }
  }
  if (evictIdx >= 0) {
    next.splice(evictIdx, 1);
  }
  return next;
}

export function closeWorkspaceTab(
  tabs: WorkspaceTab[],
  closed: WorkspaceTab[],
  href: string
): { tabs: WorkspaceTab[]; closed: WorkspaceTab[]; removed: WorkspaceTab | null } {
  const idx = tabs.findIndex((t) => t.href === href);
  if (idx < 0 || tabs[idx].pinned) {
    return { tabs, closed, removed: null };
  }
  const removed = tabs[idx];
  const nextTabs = tabs.filter((t) => t.href !== href);
  const nextClosed = [removed, ...closed.filter((c) => c.href !== href)].slice(0, 8);
  return { tabs: nextTabs, closed: nextClosed, removed };
}

export function toggleWorkspaceTabPin(tabs: WorkspaceTab[], href: string): WorkspaceTab[] {
  const updated = tabs.map((t) => (t.href === href ? { ...t, pinned: !t.pinned } : t));
  return [...updated.filter((t) => t.pinned), ...updated.filter((t) => !t.pinned)];
}

export function reorderWorkspaceTab(tabs: WorkspaceTab[], fromIndex: number, toIndex: number): WorkspaceTab[] {
  if (fromIndex < 0 || toIndex < 0 || fromIndex >= tabs.length || toIndex >= tabs.length || fromIndex === toIndex) {
    return tabs;
  }
  const next = [...tabs];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/* ── Customizable Home Workspace Widgets ── */

export type HomeWidgetId =
  | "priorities"
  | "quick_actions"
  | "metrics"
  | "publication_pulse"
  | "upcoming"
  | "activity";

export interface HomeWidgetPreference {
  id: HomeWidgetId;
  visible: boolean;
  pinned?: boolean;
}

export const HOME_WIDGET_LABELS: Record<HomeWidgetId, { hi: string; en: string }> = {
  priorities: { hi: "ध्यान देने योग्य कार्य", en: "Needs Attention" },
  quick_actions: { hi: "त्वरित कार्य", en: "Quick Actions" },
  metrics: { hi: "मुख्य आँकड़े", en: "Key Metrics" },
  publication_pulse: { hi: "प्रकाशन गति", en: "Publication Pulse" },
  upcoming: { hi: "आगामी कार्यक्रम", en: "Scheduled Next" },
  activity: { hi: "जीवंत गतिविधि समयरेखा", en: "Living Newsroom Timeline" },
};

export function getDefaultHomeWidgets(role: NewsroomRoleSlug): HomeWidgetPreference[] {
  if (role === "editor") {
    return [
      { id: "priorities", visible: true, pinned: true },
      { id: "quick_actions", visible: true },
      { id: "upcoming", visible: true },
      { id: "metrics", visible: true },
      { id: "publication_pulse", visible: true },
      { id: "activity", visible: true },
    ];
  }
  return [
    { id: "priorities", visible: true, pinned: true },
    { id: "metrics", visible: true },
    { id: "quick_actions", visible: true },
    { id: "publication_pulse", visible: true },
    { id: "upcoming", visible: true },
    { id: "activity", visible: true },
  ];
}
