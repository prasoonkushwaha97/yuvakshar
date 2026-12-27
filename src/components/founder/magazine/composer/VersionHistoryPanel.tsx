"use client";

import React, { useState } from "react";
import { MagazineRevision } from "@/types/magazineComposer";
import { History, RotateCcw, Plus } from "lucide-react";
import { createComposerRevision } from "@/lib/actions/magazineComposerActions";

interface VersionHistoryPanelProps {
  issueId: string;
  revisions: MagazineRevision[];
  currentSnapshot: any;
  onRefreshRevisions: () => void;
  onRestoreSnapshot: (snapshot: any) => void;
}

export default function VersionHistoryPanel({
  issueId,
  revisions,
  currentSnapshot,
  onRefreshRevisions,
  onRestoreSnapshot,
}: VersionHistoryPanelProps) {
  const [revisionTitle, setRevisionTitle] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisionTitle.trim()) return;
    setIsCreating(true);
    try {
      await createComposerRevision(issueId, revisionTitle.trim(), currentSnapshot);
      setRevisionTitle("");
      onRefreshRevisions();
    } catch (e: any) {
      alert("Failed to save version: " + e.message);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="space-y-4 text-xs select-none">
      <div className="flex items-center justify-between">
        <h4 className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
          <History className="w-3.5 h-3.5 text-primary" />
          Version History ({revisions.length})
        </h4>
      </div>

      {/* Create Manual Revision Point */}
      <form onSubmit={handleCreateRevision} className="flex gap-2">
        <input
          type="text"
          value={revisionTitle}
          onChange={(e) => setRevisionTitle(e.target.value)}
          placeholder="Snapshot label (e.g. Pre-proofreading)..."
          className="flex-1 px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border rounded-lg"
        />
        <button
          type="submit"
          disabled={!revisionTitle.trim() || isCreating}
          className="px-3 py-1.5 bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 font-bold rounded-lg disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </form>

      {/* Revision List */}
      <div className="space-y-2">
        {revisions.length === 0 ? (
          <p className="text-center text-slate-400 italic text-[11px] py-4 border border-dashed rounded-xl">
            No saved versions yet. Save a version snapshot above.
          </p>
        ) : (
          revisions.map((rev) => (
            <div
              key={rev.id}
              className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shadow-sm"
            >
              <div>
                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px]">
                    v{rev.version_number}
                  </span>
                  <span>{rev.title}</span>
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {new Date(rev.created_at).toLocaleString()}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onRestoreSnapshot(rev.snapshot_data)}
                className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold rounded-lg transition flex items-center gap-1"
                title="Restore this version"
              >
                <RotateCcw className="w-3 h-3" /> Restore
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
