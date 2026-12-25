"use client";

import React, { useState } from "react";
import { CheckCircle2, Clock, Loader2, Lock } from "lucide-react";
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
 * Minimalist neutral poll widget with orange accent progress fill.
 * Preserves server-enforced one-vote-per-member privacy guarantees.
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
    <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/30 p-3.5 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium text-sm text-slate-900 dark:text-slate-100 leading-snug">
          {poll.question}
        </p>
        <span className="shrink-0 inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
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

      <div className="space-y-1.5">
        {poll.options.map((opt) => {
          const pct = poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;
          const isSelected = poll.userVotedOptionId === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={closed || hasVoted || Boolean(votingId)}
              onClick={() => handleVote(opt.id)}
              className={`relative w-full text-left rounded-lg border overflow-hidden transition-colors px-3 py-2 text-[13px] ${
                isSelected
                  ? "border-[#f97316] bg-white dark:bg-slate-900"
                  : closed || hasVoted
                    ? "border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#f97316]/60 cursor-pointer"
              }`}
            >
              {showResults && (
                <span
                  aria-hidden="true"
                  style={{ width: `${pct}%` }}
                  className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                    isSelected
                      ? "bg-[#f97316]/15 dark:bg-[#f97316]/25"
                      : "bg-slate-200/50 dark:bg-slate-800/60"
                  }`}
                />
              )}
              <span className="relative flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-100">
                  {votingId === opt.id && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#f97316]" />}
                  {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[#f97316] shrink-0" />}
                  <span>{opt.text}</span>
                </span>
                {showResults && (
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
                    {pct}%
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

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span>कुल मत: {poll.totalVotes} · गोपनीय मतदान</span>
        <span>
          {closed
            ? "मतदान बंद"
            : `समाप्ति: ${new Date(poll.closesAt).toLocaleString("hi-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`}
        </span>
      </div>
    </div>
  );
}
