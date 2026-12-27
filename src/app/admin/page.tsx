import Link from "next/link";
import {
  Bell,
  BookOpen,
  CheckCircle2,
  Clock3,
  FileEdit,
  Mail,
  PenLine,
  Star,
} from "lucide-react";
import { dashboardAnalyticsService } from "@/lib/dashboardAnalyticsService";
import { getContactStats } from "@/lib/actions/contactActions";
import { getRecentNotifications } from "@/lib/actions/notificationActions";
import { getCurrentUser, getCurrentUserRoles, hasPermission } from "@/lib/rbacService";
import { hasPermission as hasCmsPermission } from "@/domains/users/permissions";

export const dynamic = "force-dynamic";

function getHindiGreeting(userName: string): { greeting: string; subtitle: string } {
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(new Date())
  );

  if (hour >= 5 && hour < 12) {
    return { greeting: `सुप्रभात, ${userName}!`, subtitle: "आज के संपादकीय कार्यों का सारांश" };
  }
  if (hour >= 12 && hour < 17) {
    return { greeting: `शुभ दोपहर, ${userName}!`, subtitle: "आज के संपादकीय कार्यों का सारांश" };
  }
  if (hour >= 17 && hour < 21) {
    return { greeting: `शुभ संध्या, ${userName}!`, subtitle: "आज के संपादकीय कार्यों का सारांश" };
  }
  return { greeting: `शुभ रात्रि, ${userName}!`, subtitle: "आज के संपादकीय कार्यों का सारांश" };
}

const formatHindiNumber = (value: number) => new Intl.NumberFormat("hi-IN").format(value);

export default async function AdminDashboardPage() {
  const [user, roles, canCreateArticle, canManageMagazine, data, recentNotifications] = await Promise.all([
    getCurrentUser(),
    getCurrentUserRoles(),
    hasPermission("manage_articles"),
    hasPermission("manage_system"),
    dashboardAnalyticsService.getDashboardStats(),
    getRecentNotifications(5),
  ]);

  const canViewContactMessages = roles.some((role) =>
    hasCmsPermission(role.name, "manage_contact_messages")
  );
  const contactRes = canViewContactMessages ? await getContactStats() : null;
  const contactStats = contactRes?.success ? contactRes.stats : null;
  const metadataName = user?.user_metadata?.full_name ?? user?.user_metadata?.name;
  const userName =
    typeof metadataName === "string" && metadataName.trim()
      ? metadataName.trim()
      : user?.email?.split("@")[0] || "संपादक";
  const { greeting, subtitle } = getHindiGreeting(userName);

  const stats = [
    {
      label: "प्रकाशित लेख",
      value: data.publishedArticles,
      icon: CheckCircle2,
      tone: "text-emerald-600 bg-emerald-50 dark:text-emerald-400 dark:bg-emerald-400/10",
    },
    {
      label: "प्रारूप",
      value: data.draftArticles,
      icon: FileEdit,
      tone: "text-slate-600 bg-slate-100 dark:text-slate-300 dark:bg-slate-700/50",
    },
    {
      label: "संपादकीय कतार",
      value: data.pendingReview,
      icon: Clock3,
      tone: "text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-400/10",
    },
    {
      label: "विशेष लेख",
      value: data.featuredArticles,
      icon: Star,
      tone: "text-violet-600 bg-violet-50 dark:text-violet-400 dark:bg-violet-400/10",
    },
    ...(canManageMagazine
      ? [{
          label: "पत्रिका के अंक",
          value: data.magazineIssues,
          icon: BookOpen,
          tone: "text-blue-600 bg-blue-50 dark:text-blue-400 dark:bg-blue-400/10",
        }]
      : []),
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-8">
      <section className="relative overflow-hidden rounded-3xl border border-rose-900/20 bg-gradient-to-br from-[#3b1027] via-[#5b1832] to-[#7c2d3b] px-6 py-8 text-white shadow-sm sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -right-16 -top-28 h-72 w-72 rounded-full border-[36px] border-white/5" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-rose-100/75">
              Yuvakshar · संपादकीय कार्यस्थल
            </p>
            <h1 className="font-serif text-3xl font-bold tracking-tight sm:text-4xl">
              {greeting}
            </h1>
            <p className="mt-2 text-sm text-rose-100/80">{subtitle}</p>
          </div>
          {canCreateArticle && (
            <Link
              href="/admin/articles/new"
              className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-white px-5 py-3 text-sm font-bold text-rose-950 shadow-sm transition hover:bg-rose-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:self-auto"
            >
              <PenLine className="h-4 w-4" aria-hidden="true" />
              नया लेख
            </Link>
          )}
        </div>
      </section>

      <section aria-labelledby="dashboard-stats-heading">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 id="dashboard-stats-heading" className="text-lg font-bold text-slate-900 dark:text-white">
              संपादकीय स्थिति
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              वर्तमान सामग्री और प्रकाशन गतिविधि
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(({ label, value, icon: Icon, tone }) => (
            <div
              key={label}
              className="flex min-h-28 items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${tone}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                  {formatHindiNumber(value)}
                </p>
                <p className="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">{label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {contactStats && (
        <section
          aria-labelledby="contact-stats-heading"
          className="rounded-2xl border border-orange-200 bg-white p-5 shadow-sm dark:border-orange-900/50 dark:bg-slate-900 sm:p-6"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-400/10 dark:text-orange-400">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 id="contact-stats-heading" className="font-bold text-slate-900 dark:text-white">
                  संपर्क संदेश
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">पाठकों से प्राप्त संदेश</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3 sm:gap-5">
              {[
                { label: "कुल", value: contactStats.total },
                { label: "नए", value: contactStats.newCount },
                { label: "आज", value: contactStats.todayCount },
              ].map((item) => (
                <div key={item.label} className="min-w-16 text-center">
                  <p className="text-lg font-bold text-slate-900 dark:text-white">
                    {formatHindiNumber(item.value)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section
        aria-labelledby="recent-notifications-heading"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600 dark:bg-amber-400/10 dark:text-amber-400">
              <Bell className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 id="recent-notifications-heading" className="font-bold text-slate-900 dark:text-white">
              हाल की सूचनाएँ
            </h2>
          </div>
        </div>
        {recentNotifications.length > 0 ? (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {recentNotifications.map((notification) => (
              <li key={notification.id}>
                <Link
                  href={notification.action_url || "/admin/notifications"}
                  className="flex items-start gap-3 px-5 py-4 transition hover:bg-slate-50 dark:hover:bg-slate-800/50 sm:px-6"
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      notification.is_read ? "bg-slate-300 dark:bg-slate-600" : "bg-amber-500"
                    }`}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {notification.title}
                    </span>
                    <span className="mt-1 block truncate text-xs text-slate-500 dark:text-slate-400">
                      {notification.description}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
            अभी कोई नई सूचना नहीं है।
          </p>
        )}
      </section>
    </div>
  );
}
