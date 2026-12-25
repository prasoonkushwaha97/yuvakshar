"use client";

import React, { useEffect, useState } from "react";
import {
  Flag,
  LifeBuoy,
  LayoutGrid,
  Megaphone,
  Loader2,
  CheckCircle2,
  EyeOff,
  Plus,
  Send,
} from "lucide-react";
import {
  createDiscussionRoom,
  getAdminChaupalDashboard,
  resolveChaupalReport,
  respondToSupportRequest,
} from "@/lib/actions/chaupalSupportActions";
import { broadcastPlatformAnnouncement } from "@/lib/actions/userNotificationActions";
import { formatRelativeTimeHi } from "@/lib/chaupal/codec";
import { toast } from "sonner";

type Tab = "reports" | "support" | "rooms" | "announcements";

interface AdminReportRow {
  id: string;
  content_type: string;
  content_id: string;
  reason: string;
  status: string;
}

interface AdminSupportRow {
  id: string;
  category: string;
  name: string;
  subject: string;
  content: string;
  status: string;
  created_at: string;
}

interface AdminRoomRow {
  id: string;
  title: string;
  description: string | null;
}

export default function AdminChaupalDashboard() {
  const [tab, setTab] = useState<Tab>("reports");
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<AdminReportRow[]>([]);
  const [supportItems, setSupportItems] = useState<AdminSupportRow[]>([]);
  const [rooms, setRooms] = useState<AdminRoomRow[]>([]);

  // Room creation
  const [roomTitle, setRoomTitle] = useState("");
  const [roomDesc, setRoomDesc] = useState("");

  // Broadcast announcement
  const [annTitle, setAnnTitle] = useState("");
  const [annMsg, setAnnMsg] = useState("");
  const [annAudience, setAnnAudience] = useState<"all" | "editorial" | "admins">("all");
  const [sendingAnn, setSendingAnn] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await getAdminChaupalDashboard();
      setReports(data.reports);
      setSupportItems(data.supportItems);
      setRooms(data.rooms);
    } catch {
      toast.error("डैशबोर्ड डेटा लोड नहीं हो सका।");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleReportAction = async (reportId: string, decision: "dismiss" | "hide_post" | "restore_post") => {
    const notes = window.prompt("निर्णय का कारण लिखें (सदस्य सूचना हेतु):", "") || "";
    try {
      await resolveChaupalReport({ reportId, decision, notes });
      toast.success("रिपोर्ट निर्णय सुरक्षित हुआ।");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "कार्रवाई विफल।");
    }
  };

  const handleSupportReply = async (id: string, status: "In Progress" | "Resolved" | "Archived") => {
    const replyMessage = window.prompt("प्रशासनिक उत्तर लिखें:", "") || "";
    if (!replyMessage.trim() && status !== "Archived") return;
    try {
      await respondToSupportRequest({ id, replyMessage, status });
      toast.success("उत्तर भेजा गया और सदस्य को सूचित किया गया।");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "अपडेट विफल।");
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createDiscussionRoom({ title: roomTitle, description: roomDesc });
      toast.success("नया चर्चा कक्ष बनाया गया।");
      setRoomTitle("");
      setRoomDesc("");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "कक्ष निर्माण विफल।");
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingAnn(true);
    try {
      const res = await broadcastPlatformAnnouncement({
        title: annTitle,
        message: annMsg,
        audience: annAudience,
      });
      if (res.success) {
        toast.success(`घोषणा ${res.sent ?? 0} सदस्यों को वितरित की गई।`);
        setAnnTitle("");
        setAnnMsg("");
      } else {
        toast.error(res.error || "प्रसारण विफल।");
      }
    } finally {
      setSendingAnn(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      <div>
        <h1 className="font-serif font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
          चौपाल मॉडरेशन और शासन केंद्र
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          रिपोर्ट समीक्षा, अपील, कक्ष प्रस्ताव, स्थायी चर्चा कक्ष और मंच-व्यापी प्रशासनिक घोषणाएँ।
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
        {[
          { id: "reports" as Tab, label: `रिपोर्ट (${reports.filter((r) => r.status === "pending").length})`, icon: Flag },
          { id: "support" as Tab, label: `सहायता / प्रस्ताव / अपील (${supportItems.length})`, icon: LifeBuoy },
          { id: "rooms" as Tab, label: `चर्चा कक्ष (${rooms.length})`, icon: LayoutGrid },
          { id: "announcements" as Tab, label: "घोषणा प्रसारण", icon: Megaphone },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
              tab === item.id
                ? "bg-[#f97316] text-white"
                : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            }`}
          >
            <item.icon className="w-3.5 h-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="py-12 flex justify-center text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
      ) : tab === "reports" ? (
        <div className="space-y-3">
          {reports.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-10 bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800">
              कोई लंबित रिपोर्ट नहीं है।
            </p>
          ) : (
            reports.map((r) => (
              <div key={r.id} className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2.5">
                <div className="flex flex-wrap justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">
                    {r.content_type} · {String(r.content_id).slice(0, 8)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">{r.status}</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{r.reason}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" onClick={() => handleReportAction(r.id, "dismiss")} className="px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> खारिज करें
                  </button>
                  <button type="button" onClick={() => handleReportAction(r.id, "hide_post")} className="px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/30 text-amber-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer">
                    <EyeOff className="w-3.5 h-3.5" /> पोस्ट छुपाएँ
                  </button>
                  <button type="button" onClick={() => handleReportAction(r.id, "restore_post")} className="px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 text-xs font-bold cursor-pointer">
                    बहाल करें
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : tab === "support" ? (
        <div className="space-y-3">
          {supportItems.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-10 bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800">
              कोई सहायता अनुरोध, प्रस्ताव या अपील नहीं।
            </p>
          ) : (
            supportItems.map((s) => (
              <div key={s.id} className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-2">
                <div className="flex flex-wrap justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-900 dark:text-white">{s.subject}</span>
                  <span className="text-slate-500">{String(s.category).replace("chaupal:", "")} · {s.status}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-line">{s.content}</p>
                <p className="text-[11px] text-slate-400">{s.name} · {formatRelativeTimeHi(s.created_at)}</p>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" onClick={() => handleSupportReply(s.id, "In Progress")} className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold cursor-pointer">
                    उत्तर दें
                  </button>
                  <button type="button" onClick={() => handleSupportReply(s.id, "Resolved")} className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold cursor-pointer">
                    सुलझाया गया
                  </button>
                  <button type="button" onClick={() => handleSupportReply(s.id, "Archived")} className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer">
                    बंद करें
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      ) : tab === "rooms" ? (
        <div className="space-y-4">
          <form onSubmit={handleCreateRoom} className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <h2 className="font-bold text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-[#f97316]" /> नया स्थायी चर्चा कक्ष बनाएँ
            </h2>
            <input
              type="text"
              required
              value={roomTitle}
              onChange={(e) => setRoomTitle(e.target.value)}
              placeholder="कक्ष का शीर्षक"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <textarea
              value={roomDesc}
              onChange={(e) => setRoomDesc(e.target.value)}
              rows={2}
              placeholder="कक्ष का संक्षिप्त विवरण"
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
            />
            <button type="submit" className="px-5 py-2 rounded-full bg-[#f97316] text-white text-xs font-bold cursor-pointer">
              कक्ष बनाएँ
            </button>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rooms.map((rm) => (
              <div key={rm.id} className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">{rm.title}</h3>
                <p className="text-xs text-slate-500 mt-1">{rm.description}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <form onSubmit={handleBroadcast} className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4">
          <h2 className="font-bold text-base">मंच-व्यापी प्रशासनिक घोषणा प्रसारित करें</h2>
          <select
            value={annAudience}
            onChange={(e) => setAnnAudience(e.target.value as "all" | "editorial" | "admins")}
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
          >
            <option value="all">सभी सक्रिय सदस्य</option>
            <option value="editorial">संपादकीय टीम</option>
            <option value="admins">केवल व्यवस्थापक</option>
          </select>
          <input
            type="text"
            required
            value={annTitle}
            onChange={(e) => setAnnTitle(e.target.value)}
            placeholder="घोषणा का शीर्षक"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm"
          />
          <textarea
            required
            rows={4}
            value={annMsg}
            onChange={(e) => setAnnMsg(e.target.value)}
            placeholder="महत्वपूर्ण घोषणा का संदेश..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-sm"
          />
          <button
            type="submit"
            disabled={sendingAnn}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#f97316] text-white text-sm font-bold disabled:opacity-50 cursor-pointer"
          >
            {sendingAnn ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            घोषणा भेजें
          </button>
        </form>
      )}
    </div>
  );
}
