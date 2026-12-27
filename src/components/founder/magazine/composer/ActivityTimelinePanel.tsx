"use client";

import React from "react";
import { MagazineActivity } from "@/types/magazineComposer";
import { Clock, User } from "lucide-react";

interface ActivityTimelinePanelProps {
  activity: MagazineActivity[];
}

export default function ActivityTimelinePanel({ activity }: ActivityTimelinePanelProps) {
  return (
    <div className="space-y-4 text-xs select-none">
      <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
        <Clock className="w-3.5 h-3.5 text-primary" />
        Activity Timeline ({activity.length})
      </h4>

      <div className="space-y-2 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
        {activity.length === 0 ? (
          <p className="text-center text-slate-400 italic text-[11px] py-4 pl-4">No recent activity recorded.</p>
        ) : (
          activity.map((act) => (
            <div key={act.id} className="relative pl-7 space-y-0.5">
              <div className="absolute left-1.5 top-1.5 w-3 h-3 rounded-full bg-primary border-2 border-white dark:border-slate-900" />
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>{act.action_type.replace(/_/g, " ")}</span>
                <span className="text-[10px] text-slate-400 font-mono">
                  {new Date(act.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                <User className="w-3 h-3" /> {act.user_name || "Editor"}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
