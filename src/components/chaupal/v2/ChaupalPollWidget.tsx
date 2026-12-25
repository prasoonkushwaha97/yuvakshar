"use client";

import React, { useState } from "react";
import { BarChart3, CheckCircle2, Clock, Loader2, Lock } from "lucide-react";
import type { ChaupalPollData } from "@/lib/chaupal/types";
import { isPollClosed } from "@/lib/chaupal/codec";
import { castPollVote } from "@/lib/actions/chaupalFeedActions";
import { useCms } from "@/store/CmsContext";
import { toast } from "sonner";

interface ChaupalPollWidgetProps {
  postId: string;
  initialPoll: ChaupalPollData;
}

/**
 * D-03 Poll Widget:
 * - One immutable counted vote per authorized member (server + DB enforced).
 * - Individual votes remain strictly private.
 * - Aggregate counts and percentages shown per policy.
 */
export default function ChaupalPollWidget({ postId, initialPoll }: ChaupalPollWidgetProps) {
  const { currentUser, openAuthModal } = useCms();
  const [poll, setPoll] = useState<ChaupalPollData>(initialPoll);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const closed = isPollClosed(poll);
  const hasVoted = Boolean(poll.userVotedOptionId);
  const showResults = hasVoted || closed || poll.resultVisibility === "always";

  const handleVote = async (optionId: string) => {
    if (!currentUser) {
      openAuthModal(undefined, "मतदान में भाग लेने के लिए कृपया लॉगिन करें।");
      return;
    }
    if (closed || hasVoted || votingId) return;
    setVotingId(optionId);
    setError(null);
    try {
      const updated = await castPollVote(postId, optionId);
      setPoll(updated);
      toast.success("आपका मत गोपनीय रूप से दर्ज किया गया।");
    } catch (err) {
      setError(err instanceof Error ? err.message : "मत दर्ज करने में त्रुटि हुई।");
    } finally {
      setVotingId(null);
    }
  };

  return (
    <div className="rounded-xl border border-indigo-200/70 dark:border-indigo-900/60 bg-indigo-50/30 dark:bg-indigo-950/20 p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-300 font-bold text-sm">
          <BarChart3 className="w-4 h-4 shrink-0" />
          <span>{poll.question}</span>
        </div>
        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {closed ? (
            <>
              <Lock className="w-3 h-3" /> समाप्त
            </>
          ) : (
            <>
              <Clock className="w-3 h-3" /> सक्रिय
            </>
          )}
        </span>
      </div>

      <div className="space-y-2">
        {poll.options.map((opt) => {
          const pct = poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;
          const isSelected = poll.userVotedOptionId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={closed || hasVoted || Boolean(votingId)}
              onClick={() => handleVote(opt.id)}
              className={`relative w-full text-left rounded-lg border overflow-hidden transition-colors px-3.5 py-2.5 text-sm ${
                isSelected
                  ? "border-indigo-500 bg-white dark:bg-slate-900"
                  : closed || hasVoted
                    ? "border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 cursor-pointer"
              }`}
            >
              {showResults && (
                <span
                  aria-hidden="true"
                  style={{ width: `${pct}%` }}
                  className={`absolute inset-y-0 left-0 transition-all duration-500 ${
                    isSelected ? "bg-indigo-200/60 dark:bg-indigo-800/40" : "bg-slate-200/50 dark:bg-slate-800/60"
                  }`}
                />
              )}
              <span className="relative flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                  {votingId === opt.id && <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />}
                  {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                  <span>{opt.text}</span>
                </span>
                {showResults && (
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0 tabular-nums">
                    {pct}% ({opt.votes})
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <p className="text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-1">
        <span>कुल मत: {poll.totalVotes} · व्यक्तिगत मतदान पूर्णतः गोपनीय रहता है</span>
        <span>
          {closed
            ? "मतदान बंद"
            : `अंतिम समय: ${new Date(poll.closesAt).toLocaleString("hi-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`}
        </span>
      </div>
    </div>
  );
}
