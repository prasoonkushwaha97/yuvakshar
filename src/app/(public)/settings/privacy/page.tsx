"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Lock,
  RotateCw,
  Search,
  Send,
  Shield,
  SlidersHorizontal,
  Trash2,
  XCircle,
} from "lucide-react";
import { getUserSettings, updateUserSettings } from "@/lib/actions/settingsActions";
import {
  cancelMyPrivacyRequest,
  generateMyPersonalDataExport,
  getMyExportDownloadUrl,
  getMyPrivacyOverview,
  submitPrivacyRequest,
  updateMyConsentPreference,
  type PrivacyExportJobDTO,
  type PrivacyRequestEventDTO,
  type PrivacyRequestPublicDTO,
} from "@/lib/actions/privacyActions";
import {
  CONSENT_PURPOSE_KEYS,
  CONSENT_PURPOSE_LABELS,
  PRIVACY_COMPLAINT_CATEGORIES,
  PRIVACY_COMPLAINT_CATEGORY_LABELS,
  PRIVACY_CONTACT_EMAIL,
  PRIVACY_REQUEST_TYPE_LABELS,
  PRIVACY_STATUS_LABELS,
  isCancellableByUser,
  type ConsentPurposeKey,
  type PrivacyComplaintCategory,
  type PrivacyRequestType,
} from "@/lib/privacy/privacyCore";
import {
  MfaStepUpProvider,
  useMfaStepUp,
} from "@/components/admin/security/MfaStepUpProvider";
import { useLanguage } from "@/store/LanguageContext";

type PrivacyTab = "visibility" | "consent" | "export" | "requests_new" | "my_requests";

const STATUS_STYLE: Record<string, string> = {
  submitted: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300",
  identity_verification_required: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  under_review: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300",
  additional_info_required: "bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300",
  approved: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  in_progress: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300",
  completed: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300",
  partially_completed: "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300",
  rejected: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300",
  cancelled: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
};

function PrivacyCentreInner() {
  const { runWithMfaRetry } = useMfaStepUp();
  const { t, locale } = useLanguage();
  const isHi = locale !== "en";
  const [activeTab, setActiveTab] = useState<PrivacyTab>("visibility");

  // Existing visibility settings (preserved 100%)
  const [privacy, setPrivacy] = useState({
    profileVisibility: "public",
    activityVisibility: "public",
    searchable: true,
  });
  const [visLoading, setVisLoading] = useState(true);
  const [visSaving, setVisSaving] = useState(false);
  const [visSuccess, setVisSuccess] = useState(false);
  const [visError, setVisError] = useState("");

  // Privacy & Data Rights state
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [migrationPending, setMigrationPending] = useState(false);
  const [isFounder, setIsFounder] = useState(false);
  const [requests, setRequests] = useState<PrivacyRequestPublicDTO[]>([]);
  const [eventsByRequest, setEventsByRequest] = useState<Record<string, PrivacyRequestEventDTO[]>>({});
  const [consents, setConsents] = useState<Record<ConsentPurposeKey, { granted: boolean; updatedAt: string | null }>>({
    optional_email: { granted: true, updatedAt: null },
    newsletter: { granted: false, updatedAt: null },
    browser_push: { granted: false, updatedAt: null },
    promotional_comms: { granted: false, updatedAt: null },
    non_essential_analytics: { granted: false, updatedAt: null },
  });
  const [exportsList, setExportsList] = useState<PrivacyExportJobDTO[]>([]);
  const [consentBusy, setConsentBusy] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Request submission form
  const [reqType, setReqType] = useState<PrivacyRequestType>("data_correction");
  const [complaintCat, setComplaintCat] = useState<PrivacyComplaintCategory>("data_processing");
  const [reqSubject, setReqSubject] = useState("");
  const [reqDesc, setReqDesc] = useState("");
  const [reqTargetRef, setReqTargetRef] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [cancelBusyId, setCancelBusyId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const res = await getMyPrivacyOverview();
      if (res.ok && res.data) {
        setRequests(res.data.requests);
        setEventsByRequest(res.data.eventsByRequest);
        setConsents(res.data.consents);
        setExportsList(res.data.exports);
        setIsFounder(res.data.isFounder);
        setMigrationPending(res.data.migrationPending);
      }
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    getUserSettings()
      .then((settings) => {
        if (settings?.privacy) {
          setPrivacy({
            profileVisibility: String(settings.privacy.profileVisibility || "public"),
            activityVisibility: String(settings.privacy.activityVisibility || "public"),
            searchable: Boolean(settings.privacy.searchable ?? true),
          });
        }
      })
      .catch(() => {})
      .finally(() => setVisLoading(false));

    loadOverview();
  }, [loadOverview]);

  const handleSaveVisibility = async (e: React.FormEvent) => {
    e.preventDefault();
    setVisSaving(true);
    setVisError("");
    try {
      await updateUserSettings("privacy", privacy);
      setVisSuccess(true);
      setTimeout(() => setVisSuccess(false), 3000);
    } catch (error) {
      setVisError(error instanceof Error ? error.message : "सेटिंग्स सहेजी नहीं जा सकीं।");
    } finally {
      setVisSaving(false);
    }
  };

  const handleConsentToggle = async (key: ConsentPurposeKey, nextValue: boolean) => {
    setConsentBusy(key);
    setFeedback(null);
    const res = await updateMyConsentPreference(key, nextValue);
    setConsentBusy(null);
    if (res.ok) {
      setConsents((prev) => ({ ...prev, [key]: { granted: nextValue, updatedAt: new Date().toISOString() } }));
      setFeedback({
        kind: "ok",
        text: nextValue ? "सहमति सफलतापूर्वक दर्ज की गई।" : "सहमति सफलतापूर्वक वापस ली गई।",
      });
    } else {
      setFeedback({ kind: "err", text: res.error || "सहमति अद्यतन नहीं हो सकी।" });
    }
  };

  const handleExport = async (format: "json" | "csv") => {
    setExportBusy(true);
    setFeedback(null);
    try {
      const res = await runWithMfaRetry(
        {
          actionLabel: format === "csv" ? "व्यक्तिगत डेटा निर्यात (CSV)" : "व्यक्तिगत डेटा निर्यात (JSON)",
          description: "अपनी पात्र व्यक्तिगत जानकारी की सुरक्षित प्रति डाउनलोड करने से पहले पहचान सत्यापित करें।",
        },
        () => generateMyPersonalDataExport(format)
      );
      if ("cancelled" in res && res.cancelled) return;
      if (!res.ok || !res.data) {
        setFeedback({ kind: "err", text: res.error || "डेटा निर्यात तैयार नहीं हो सका।" });
        return;
      }
      window.open(res.data.signedUrl, "_blank", "noopener,noreferrer");
      setFeedback({
        kind: "ok",
        text: "आपकी व्यक्तिगत डेटा फ़ाइल तैयार है और सुरक्षित अल्पकालिक लिंक के माध्यम से डाउनलोड शुरू हो गया है।",
      });
      await loadOverview();
    } finally {
      setExportBusy(false);
    }
  };

  const handleRedownload = async (jobId: string) => {
    setFeedback(null);
    const res = await runWithMfaRetry(
      { actionLabel: "डेटा निर्यात पुनः डाउनलोड" },
      () => getMyExportDownloadUrl(jobId)
    );
    if ("cancelled" in res && res.cancelled) return;
    if (!res.ok || !res.data) {
      setFeedback({ kind: "err", text: res.error || "डाउनलोड लिंक नहीं बन सका।" });
      return;
    }
    window.open(res.data.signedUrl, "_blank", "noopener,noreferrer");
    await loadOverview();
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitBusy(true);
    setFeedback(null);
    try {
      const res = await submitPrivacyRequest({
        requestType: reqType,
        category: reqType === "privacy_complaint" ? complaintCat : undefined,
        subject: reqSubject,
        description: reqDesc,
        targetReference: reqTargetRef || undefined,
        confirmAccountDeletion: reqType === "account_deletion" ? confirmDelete : undefined,
      });
      if (!res.ok || !res.data) {
        setFeedback({ kind: "err", text: res.error || "अनुरोध प्रस्तुत नहीं हो सका।" });
        return;
      }
      setReqSubject("");
      setReqDesc("");
      setReqTargetRef("");
      setConfirmDelete(false);
      setFeedback({
        kind: "ok",
        text: `आपका अनुरोध सफलतापूर्वक दर्ज किया गया। संदर्भ संख्या: ${res.data.referenceCode}`,
      });
      await loadOverview();
      setActiveTab("my_requests");
    } finally {
      setSubmitBusy(false);
    }
  };

  const handleCancelRequest = async (id: string) => {
    setCancelBusyId(id);
    setFeedback(null);
    const res = await cancelMyPrivacyRequest(id);
    setCancelBusyId(null);
    if (!res.ok) {
      setFeedback({ kind: "err", text: res.error || "अनुरोध निरस्त नहीं हो सका।" });
      return;
    }
    setFeedback({ kind: "ok", text: "अनुरोध सफलतापूर्वक निरस्त कर दिया गया।" });
    await loadOverview();
  };

  const tabs: Array<{ id: PrivacyTab; label: string; icon: React.ElementType }> = [
    { id: "visibility", label: t("settings.privacy.tab.visibility"), icon: Eye },
    { id: "consent", label: t("settings.privacy.tab.consent"), icon: SlidersHorizontal },
    { id: "export", label: t("settings.privacy.tab.export"), icon: Download },
    { id: "requests_new", label: t("settings.privacy.tab.newRequest"), icon: Send },
    { id: "my_requests", label: `${t("settings.privacy.tab.myRequests")} (${requests.length})`, icon: ClipboardList },
  ];

  return (
    <div className="max-w-3xl space-y-6">
      <div className="border-b border-slate-200 dark:border-[#303238] pb-4">
        <h2 className="text-xl font-serif font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Shield className="w-5 h-5 text-primary" />
          {t("settings.privacy.title")}
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          {t("settings.privacy.subtitle")}{" "}
          <Link href="/privacy-policy" className="text-primary hover:underline inline-flex items-center gap-1">
            {t("footer.privacyPolicy")} <ExternalLink className="w-3 h-3" />
          </Link>
        </p>
      </div>

      {migrationPending && (
        <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-sm flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            {t("settings.privacy.migrationPending")}{" "}
            <a href={`mailto:${PRIVACY_CONTACT_EMAIL}`} className="underline font-medium">
              {PRIVACY_CONTACT_EMAIL}
            </a>
          </p>
        </div>
      )}

      {/* Navigation Tabs */}
      <div role="tablist" aria-label={t("settings.privacy.title")} className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-[#303238] pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveTab(tab.id);
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium transition-colors ${
                active
                  ? "bg-primary/10 text-primary font-bold"
                  : "text-slate-600 dark:text-[#A1A1AA] hover:bg-slate-100 dark:hover:bg-[#23252A]"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role={feedback.kind === "err" ? "alert" : "status"}
          className={`p-3.5 rounded-xl text-sm flex items-start gap-2 border ${
            feedback.kind === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200"
              : "bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-200"
          }`}
        >
          {feedback.kind === "ok" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <p>{feedback.text}</p>
        </div>
      )}

      {/* TAB 1: VISIBILITY */}
      {activeTab === "visibility" && (
        visLoading ? (
          <div className="py-8 flex justify-center text-slate-400">
            <RotateCw className="w-5 h-5 animate-spin" />
          </div>
        ) : (
          <form onSubmit={handleSaveVisibility} className="space-y-6">
            <div className="bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-2xl p-5">
              <div className="flex items-start gap-3 mb-4">
                <Eye className="w-5 h-5 text-slate-400 mt-0.5" />
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white">{t("settings.privacy.profileVis")}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isHi ? "तय करें कि आपकी प्रोफ़ाइल और बायो कौन देख सकता है।" : "Choose who can view your profile and bio."}
                  </p>
                </div>
              </div>
              <div className="space-y-2.5">
                {[
                  { id: "public", label: t("settings.privacy.optPublic"), desc: isHi ? "कोई भी आपकी सार्वजनिक प्रोफ़ाइल देख सकता है।" : "Anyone can view your public profile." },
                  { id: "members", label: t("settings.privacy.optMembers"), desc: isHi ? "केवल लॉग-इन उपयोगकर्ता देख सकते हैं।" : "Only signed-in members can view." },
                  { id: "private", label: t("settings.privacy.optPrivate"), desc: isHi ? "अन्य सामान्य उपयोगकर्ताओं से आपकी प्रोफ़ाइल छिपी रहेगी।" : "Hidden from other regular users." },
                ].map((opt) => (
                  <label key={opt.id} className="flex items-start gap-3 p-3 border border-slate-200 dark:border-slate-700 rounded-xl cursor-pointer hover:bg-slate-50 dark:hover:bg-[#23252A]/50">
                    <input
                      type="radio"
                      name="profileVisibility"
                      value={opt.id}
                      checked={privacy.profileVisibility === opt.id}
                      onChange={(e) => setPrivacy({ ...privacy, profileVisibility: e.target.value })}
                      className="w-4 h-4 accent-primary mt-0.5"
                    />
                    <div>
                      <span className="font-semibold text-sm text-slate-800 dark:text-slate-100">{opt.label}</span>
                      <p className="text-xs text-slate-500 mt-0.5">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-2xl p-5">
              <div className="flex items-start gap-3 mb-3">
                <Activity className="w-5 h-5 text-slate-400 mt-0.5" />
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white">{t("settings.privacy.activityVis")}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isHi ? "आपकी टिप्पणियाँ एवं सार्वजनिक प्रतिक्रियाएँ।" : "Your public comments and reactions."}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                {[
                  { id: "public", label: t("settings.privacy.optPublic") },
                  { id: "private", label: t("settings.privacy.optPrivate") },
                ].map((opt) => (
                  <label key={opt.id} className="inline-flex items-center gap-2 px-4 py-2 border border-slate-200 dark:border-slate-700 rounded-xl cursor-pointer">
                    <input
                      type="radio"
                      name="activityVisibility"
                      value={opt.id}
                      checked={privacy.activityVisibility === opt.id}
                      onChange={(e) => setPrivacy({ ...privacy, activityVisibility: e.target.value })}
                      className="w-4 h-4 accent-primary"
                    />
                    <span className="text-sm">{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-2xl p-5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <Search className="w-5 h-5 text-slate-400 mt-0.5" />
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white">{t("settings.privacy.searchable")}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">{t("settings.privacy.searchableDesc")}</p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={privacy.searchable}
                  onChange={(e) => setPrivacy({ ...privacy, searchable: e.target.checked })}
                />
                <div className="w-11 h-6 bg-slate-200 rounded-full peer dark:bg-slate-700 peer-checked:bg-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
              </label>
            </div>

            {visError && (
              <p role="alert" className="text-sm text-rose-600">{visError}</p>
            )}

            <div className="flex items-center justify-between pt-2">
              {visSuccess ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" /> {t("settings.saved")}
                </span>
              ) : <span />}
              <button
                type="submit"
                disabled={visSaving}
                className="bg-primary text-white px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 hover:bg-primary/90 disabled:opacity-50"
              >
                {visSaving && <RotateCw className="w-4 h-4 animate-spin" />}
                {t("settings.saveChanges")}
              </button>
            </div>
          </form>
        )
      )}

      {/* TAB 2: CONSENT */}
      {activeTab === "consent" && (
        <div className="space-y-4">
          <p className="text-xs text-slate-500 leading-relaxed">
            {isHi
              ? "यहाँ आप वैकल्पिक डेटा संसाधन और संचार के लिए अपनी सहमति दे सकते हैं या कभी भी वापस ले सकते हैं। आवश्यक खाता सुरक्षा एवं सेवा संबंधी संदेश इस व्यवस्था से बंद नहीं होते।"
              : "Manage or withdraw your optional data-processing and communication consents at any time. Essential security and service notices remain active."}{" "}
            <Link href="/settings/notifications" className="text-primary underline">
              {t("settings.notif.pushTitle")}
            </Link>
          </p>
          <div className="divide-y divide-slate-200 dark:divide-[#303238] border border-slate-200 dark:border-[#303238] rounded-2xl overflow-hidden bg-white dark:bg-[#1C1E22]">
            {CONSENT_PURPOSE_KEYS.map((key) => {
              const info = CONSENT_PURPOSE_LABELS[key];
              const state = consents[key];
              const busy = consentBusy === key;
              return (
                <div key={key} className="p-4 sm:p-5 flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">{info.hi}</h3>
                    <p className="text-xs text-slate-500 leading-relaxed">{info.descHi}</p>
                    {state?.updatedAt && (
                      <p className="text-[11px] text-slate-400">
                        अंतिम अद्यतन: {new Date(state.updatedAt).toLocaleString("hi-IN")}
                      </p>
                    )}
                  </div>
                  <label className={`relative inline-flex items-center shrink-0 mt-1 ${busy || migrationPending ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}>
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={Boolean(state?.granted)}
                      disabled={busy || migrationPending}
                      onChange={(e) => handleConsentToggle(key, e.target.checked)}
                    />
                    <span className="w-11 h-6 bg-slate-200 dark:bg-slate-700 rounded-full peer peer-checked:bg-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
                  </label>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: DATA ACCESS & EXPORT */}
      {activeTab === "export" && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary" />
              व्यक्तिगत डेटा की प्रति प्राप्त करें
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A1A1AA] leading-relaxed">
              निर्यात में आपकी प्रोफ़ाइल, खाता प्राथमिकताएँ, आपके लेख/प्रारूप, चौपाल पोस्ट, टिप्पणियाँ, बुकमार्क और सहमति इतिहास शामिल होंगे। सुरक्षा कारणों से पासवर्ड हैश, सत्र टोकन, MFA सीक्रेट, रिकवरी कोड, गोपनीय स्रोत एवं आंतरिक संपादकीय टिप्पणियाँ कभी शामिल नहीं की जातीं।
            </p>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              फ़ाइलें निजी संग्रहण में सुरक्षित रखी जाती हैं और डाउनलोड लिंक केवल 5 मिनट तक वैध रहते हैं।
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                disabled={exportBusy || migrationPending}
                onClick={() => handleExport("json")}
                className="bg-primary text-white px-4 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 hover:bg-primary/90 disabled:opacity-50"
              >
                {exportBusy ? <RotateCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                JSON निर्यात करें
              </button>
              <button
                type="button"
                disabled={exportBusy || migrationPending}
                onClick={() => handleExport("csv")}
                className="border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 px-4 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-[#23252A] disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                CSV निर्यात करें
              </button>
            </div>
          </div>

          {exportsList.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wide">हालिया निर्यात</h4>
              <div className="divide-y divide-slate-200 dark:divide-[#303238] border border-slate-200 dark:border-[#303238] rounded-2xl bg-white dark:bg-[#1C1E22]">
                {exportsList.map((job) => {
                  const expired = new Date(job.expires_at).getTime() < Date.now();
                  return (
                    <div key={job.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="font-bold uppercase text-slate-800 dark:text-slate-100">{job.format}</span>
                        <span className="mx-2 text-slate-300">•</span>
                        <span className="text-slate-500">{new Date(job.created_at).toLocaleString("hi-IN")}</span>
                      </div>
                      {expired ? (
                        <span className="text-slate-400">समय-सीमा समाप्त</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRedownload(job.id)}
                          className="text-primary font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" /> डाउनलोड करें
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SUBMIT REQUEST / COMPLAINT / ACCOUNT DELETION */}
      {activeTab === "requests_new" && (
        <form onSubmit={handleSubmitRequest} className="space-y-4 bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-2xl p-5">
          <p className="text-xs text-slate-500">
            अपना नाम, बायो, प्रोफ़ाइल चित्र या यूज़रनेम सीधे{" "}
            <Link href="/settings/account" className="text-primary underline">
              खाता सेटिंग्स
            </Link>{" "}
            से बदल सकते हैं। कृपया इस फ़ॉर्म में पासवर्ड, OTP, MFA कोड या अनावश्यक पहचान पत्र साझा न करें।
          </p>

          <div>
            <label htmlFor="privacy-req-type" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              अनुरोध प्रकार
            </label>
            <select
              id="privacy-req-type"
              value={reqType}
              onChange={(e) => setReqType(e.target.value as PrivacyRequestType)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101114] px-3 py-2.5 text-sm"
            >
              {(Object.keys(PRIVACY_REQUEST_TYPE_LABELS) as PrivacyRequestType[]).map((t) => (
                <option key={t} value={t}>
                  {PRIVACY_REQUEST_TYPE_LABELS[t].hi}
                </option>
              ))}
            </select>
          </div>

          {reqType === "privacy_complaint" && (
            <div>
              <label htmlFor="privacy-complaint-cat" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                शिकायत श्रेणी
              </label>
              <select
                id="privacy-complaint-cat"
                value={complaintCat}
                onChange={(e) => setComplaintCat(e.target.value as PrivacyComplaintCategory)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101114] px-3 py-2.5 text-sm"
              >
                {PRIVACY_COMPLAINT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {PRIVACY_COMPLAINT_CATEGORY_LABELS[c].hi}
                  </option>
                ))}
              </select>
            </div>
          )}

          {reqType === "account_deletion" && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-2 text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
              <p className="font-bold flex items-center gap-1.5">
                <Trash2 className="w-4 h-4" /> खाता समाप्ति से पहले महत्वपूर्ण जानकारी
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li>यह अनुरोध स्वतः खाता नष्ट नहीं करता; यह अधिकृत प्रशासनिक समीक्षा हेतु दर्ज होता है।</li>
                <li>समीक्षा पूरी होने से पहले आप ‘मेरे अनुरोध’ टैब से इसे निरस्त कर सकते हैं।</li>
                <li>प्रकाशित लेख, वैध लेखक श्रेय, पत्रिका अभिलेख और आवश्यक सुरक्षा लॉग विधिक/संपादकीय समीक्षा के अधीन रहते हैं।</li>
                <li>समाप्ति निष्पादित होने पर सक्रिय सत्र रद्द किए जाते हैं और पात्र निजी डेटा हटाया या अनाम किया जाता है।</li>
              </ul>
              {isFounder ? (
                <p className="font-bold pt-1">संस्थापक (Founder) खाता इस स्वयं-सेवा माध्यम से समाप्त नहीं किया जा सकता।</p>
              ) : (
                <label className="flex items-start gap-2 pt-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmDelete}
                    onChange={(e) => setConfirmDelete(e.target.checked)}
                    className="mt-0.5 accent-rose-600"
                  />
                  <span>मैं उपरोक्त प्रक्रिया को समझता/समझती हूँ और अपने खाते की समाप्ति हेतु समीक्षा अनुरोध प्रस्तुत करना चाहता/चाहती हूँ।</span>
                </label>
              )}
            </div>
          )}

          <div>
            <label htmlFor="privacy-req-subject" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              विषय
            </label>
            <input
              id="privacy-req-subject"
              type="text"
              required
              maxLength={200}
              value={reqSubject}
              onChange={(e) => setReqSubject(e.target.value)}
              placeholder="संक्षिप्त विषय लिखें"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101114] px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="privacy-req-ref" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              संबंधित पृष्ठ / लिंक / रिकॉर्ड (वैकल्पिक)
            </label>
            <input
              id="privacy-req-ref"
              type="text"
              maxLength={500}
              value={reqTargetRef}
              onChange={(e) => setReqTargetRef(e.target.value)}
              placeholder="जैसे लेख या पोस्ट का URL"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101114] px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="privacy-req-desc" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              विस्तृत विवरण
            </label>
            <textarea
              id="privacy-req-desc"
              required
              rows={4}
              maxLength={3000}
              value={reqDesc}
              onChange={(e) => setReqDesc(e.target.value)}
              placeholder="अपने अनुरोध या शिकायत का स्पष्ट विवरण लिखें..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#101114] px-3 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={submitBusy || migrationPending || (reqType === "account_deletion" && (isFounder || !confirmDelete))}
            className="bg-primary text-white px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center gap-2 hover:bg-primary/90 disabled:opacity-50"
          >
            {submitBusy ? <RotateCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            अनुरोध प्रस्तुत करें
          </button>
        </form>
      )}

      {/* TAB 5: MY REQUESTS */}
      {activeTab === "my_requests" && (
        <div className="space-y-3">
          {overviewLoading ? (
            <div className="py-10 flex justify-center text-slate-400">
              <RotateCw className="w-5 h-5 animate-spin" />
            </div>
          ) : requests.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl text-sm text-slate-500">
              अभी तक कोई गोपनीयता अनुरोध दर्ज नहीं किया गया है।
            </div>
          ) : (
            requests.map((r) => {
              const events = eventsByRequest[r.id] || [];
              return (
                <div key={r.id} className="bg-white dark:bg-[#1C1E22] border border-slate-200 dark:border-[#303238] rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-mono text-slate-500">{r.reference_code}</p>
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white mt-0.5">{r.subject}</h3>
                      <p className="text-xs text-slate-500">
                        {PRIVACY_REQUEST_TYPE_LABELS[r.request_type]?.hi || r.request_type} •{" "}
                        {new Date(r.created_at).toLocaleString("hi-IN")}
                      </p>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${STATUS_STYLE[r.status] || "bg-slate-100 text-slate-700"}`}>
                      {PRIVACY_STATUS_LABELS[r.status]?.hi || r.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {r.description}
                  </p>

                  {r.public_response && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                      <p className="font-bold text-slate-700 dark:text-slate-200 mb-1">युवाक्षर की प्रतिक्रिया</p>
                      <p className="text-slate-600 dark:text-slate-300 whitespace-pre-line">{r.public_response}</p>
                    </div>
                  )}

                  {r.rejection_reason && (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-200">
                      <p className="font-bold mb-1">अस्वीकृति का कारण</p>
                      <p>{r.rejection_reason}</p>
                    </div>
                  )}

                  {events.length > 0 && (
                    <div className="border-t border-slate-100 dark:border-[#303238] pt-2 space-y-1">
                      {events.slice(0, 4).map((ev) => (
                        <p key={ev.id} className="text-[11px] text-slate-400">
                          {new Date(ev.created_at).toLocaleString("hi-IN")} — {ev.message || ev.event_type}
                        </p>
                      ))}
                    </div>
                  )}

                  {isCancellableByUser(r.status) && (
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        disabled={cancelBusyId === r.id}
                        onClick={() => handleCancelRequest(r.id)}
                        className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" /> अनुरोध निरस्त करें
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

export default function PrivacySettingsPage() {
  return (
    <MfaStepUpProvider locale="hi">
      <PrivacyCentreInner />
    </MfaStepUpProvider>
  );
}
