"use server";

import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { hasAnyRole } from "@/lib/rbacService";

export type AuditSource =
  | "all"
  | "governance"
  | "security"
  | "workflow"
  | "delegation"
  | "system";

export interface UnifiedAuditEntry {
  id: string;
  source: Exclude<AuditSource, "all">;
  action: string;
  entityType: string;
  entityId: string | null;
  actorId: string | null;
  actorName: string;
  severity: "info" | "warning" | "critical";
  summary: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

const SENSITIVE_KEY_RE = /password|token|secret|cookie|authorization|api_?key|email|phone|mobile|address/i;

function sanitizeMeta(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (SENSITIVE_KEY_RE.test(k)) {
      out[k] = "[redacted]";
    } else if (v !== null && typeof v === "object") {
      out[k] = Array.isArray(v) ? `[${v.length} items]` : "[object]";
    } else {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Authorized read-only unified audit viewer (Founder & Admin only).
 * Aggregates governance_audit_logs, audit_logs, security_events, workflow_history,
 * and magazine_publisher_delegation_audit without exposing secrets or raw PII.
 */
export async function getUnifiedAuditLogs(options?: {
  source?: AuditSource;
  search?: string;
  days?: number;
  page?: number;
  pageSize?: number;
}): Promise<{ entries: UnifiedAuditEntry[]; total: number; countsBySource: Record<string, number> }> {
  const isAuthorized = await hasAnyRole(["founder", "admin"]);
  if (!isAuthorized) {
    throw new Error("Unauthorized");
  }

  const source: AuditSource = options?.source || "all";
  const page = Math.max(1, Math.floor(Number(options?.page) || 1));
  const pageSize = Math.min(100, Math.max(10, Math.floor(Number(options?.pageSize) || 25)));
  const search = (options?.search || "").trim().toLowerCase();
  const days = options?.days && options.days > 0 ? options.days : 0;
  const sinceIso = days > 0 ? new Date(Date.now() - days * 86_400_000).toISOString() : null;

  const limitPerTable = 200;

  const [govRes, sysRes, secRes, wfRes, delRes] = await Promise.all([
    source === "all" || source === "governance"
      ? (() => {
          let q = supabaseAdmin
            .from("governance_audit_logs")
            .select("id, actor_id, action_type, entity_type, entity_id, details, created_at")
            .order("created_at", { ascending: false })
            .limit(limitPerTable);
          if (sinceIso) q = q.gte("created_at", sinceIso);
          return q;
        })()
      : Promise.resolve({ data: [] }),
    source === "all" || source === "system"
      ? (() => {
          let q = supabaseAdmin
            .from("audit_logs")
            .select("id, event_type, entity_type, entity_id, actor_id, actor_name, action, timestamp, metadata")
            .order("timestamp", { ascending: false })
            .limit(limitPerTable);
          if (sinceIso) q = q.gte("timestamp", sinceIso);
          return q;
        })()
      : Promise.resolve({ data: [] }),
    source === "all" || source === "security"
      ? (() => {
          let q = supabaseAdmin
            .from("security_events")
            .select("id, user_id, event_type, severity, metadata, created_at")
            .order("created_at", { ascending: false })
            .limit(limitPerTable);
          if (sinceIso) q = q.gte("created_at", sinceIso);
          return q;
        })()
      : Promise.resolve({ data: [] }),
    source === "all" || source === "workflow"
      ? (() => {
          let q = supabaseAdmin
            .from("workflow_history")
            .select("id, article_id, old_status, new_status, actor_id, notes, created_at")
            .order("created_at", { ascending: false })
            .limit(limitPerTable);
          if (sinceIso) q = q.gte("created_at", sinceIso);
          return q;
        })()
      : Promise.resolve({ data: [] }),
    source === "all" || source === "delegation"
      ? (() => {
          let q = supabaseAdmin
            .from("magazine_publisher_delegation_audit")
            .select("id, action, actor_id, previous_editor_id, new_editor_id, reason, created_at")
            .order("created_at", { ascending: false })
            .limit(limitPerTable);
          if (sinceIso) q = q.gte("created_at", sinceIso);
          return q;
        })()
      : Promise.resolve({ data: [] }),
  ]);

  const rawRows: Array<Omit<UnifiedAuditEntry, "actorName"> & { actorNameHint?: string }> = [];

  for (const r of (govRes.data || []) as Array<Record<string, unknown>>) {
    const details = sanitizeMeta(r.details);
    rawRows.push({
      id: `gov-${r.id}`,
      source: "governance",
      action: String(r.action_type || "event"),
      entityType: String(r.entity_type || "system"),
      entityId: r.entity_id ? String(r.entity_id) : null,
      actorId: r.actor_id ? String(r.actor_id) : null,
      actorNameHint: typeof details.actor_name === "string" ? details.actor_name : undefined,
      severity: "info",
      summary: `${String(r.action_type || "")} · ${String(r.entity_type || "")}`,
      metadata: details,
      createdAt: String(r.created_at || ""),
    });
  }

  for (const r of (sysRes.data || []) as Array<Record<string, unknown>>) {
    rawRows.push({
      id: `sys-${r.id}`,
      source: "system",
      action: String(r.action || r.event_type || "event"),
      entityType: String(r.entity_type || "system"),
      entityId: r.entity_id ? String(r.entity_id) : null,
      actorId: r.actor_id ? String(r.actor_id) : null,
      actorNameHint: r.actor_name ? String(r.actor_name) : undefined,
      severity: "info",
      summary: `${String(r.action || r.event_type || "")} · ${String(r.entity_type || "")}`,
      metadata: sanitizeMeta(r.metadata),
      createdAt: String(r.timestamp || ""),
    });
  }

  for (const r of (secRes.data || []) as Array<Record<string, unknown>>) {
    const sev = String(r.severity || "info").toLowerCase();
    rawRows.push({
      id: `sec-${r.id}`,
      source: "security",
      action: String(r.event_type || "security_event"),
      entityType: "security",
      entityId: r.user_id ? String(r.user_id) : null,
      actorId: r.user_id ? String(r.user_id) : null,
      severity: sev === "critical" || sev === "high" ? "critical" : sev === "warning" || sev === "medium" ? "warning" : "info",
      summary: String(r.event_type || "security_event"),
      metadata: sanitizeMeta(r.metadata),
      createdAt: String(r.created_at || ""),
    });
  }

  for (const r of (wfRes.data || []) as Array<Record<string, unknown>>) {
    rawRows.push({
      id: `wf-${r.id}`,
      source: "workflow",
      action: "article_status_change",
      entityType: "article",
      entityId: r.article_id ? String(r.article_id) : null,
      actorId: r.actor_id ? String(r.actor_id) : null,
      severity: "info",
      summary: `${String(r.old_status || "—")} → ${String(r.new_status || "—")}`,
      metadata: sanitizeMeta({ old_status: r.old_status, new_status: r.new_status, notes: r.notes }),
      createdAt: String(r.created_at || ""),
    });
  }

  for (const r of (delRes.data || []) as Array<Record<string, unknown>>) {
    rawRows.push({
      id: `del-${r.id}`,
      source: "delegation",
      action: `magazine_delegation_${String(r.action || "change")}`,
      entityType: "magazine_publisher_delegation",
      entityId: r.new_editor_id ? String(r.new_editor_id) : r.previous_editor_id ? String(r.previous_editor_id) : null,
      actorId: r.actor_id ? String(r.actor_id) : null,
      severity: "warning",
      summary: `${String(r.action || "change")} · ${String(r.reason || "")}`.trim(),
      metadata: sanitizeMeta({
        action: r.action,
        previous_editor_id: r.previous_editor_id,
        new_editor_id: r.new_editor_id,
        reason: r.reason,
      }),
      createdAt: String(r.created_at || ""),
    });
  }

  const actorIds = Array.from(new Set(rawRows.map((r) => r.actorId).filter((id): id is string => Boolean(id))));
  const actorMap = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: profiles } = await supabaseAdmin
      .from("profiles")
      .select("id, name, username")
      .in("id", actorIds);
    for (const p of profiles || []) {
      actorMap.set(p.id, p.name || p.username || "User");
    }
  }

  const countsBySource: Record<string, number> = {
    all: 0,
    governance: 0,
    security: 0,
    workflow: 0,
    delegation: 0,
    system: 0,
  };

  let normalized: UnifiedAuditEntry[] = rawRows
    .map((row) => ({
      id: row.id,
      source: row.source,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      actorId: row.actorId,
      actorName: (row.actorId && actorMap.get(row.actorId)) || row.actorNameHint || "System",
      severity: row.severity,
      summary: row.summary,
      metadata: row.metadata,
      createdAt: row.createdAt,
    }))
    .sort((a, b) => Date.parse(b.createdAt || "0") - Date.parse(a.createdAt || "0"));

  for (const item of normalized) {
    countsBySource.all += 1;
    countsBySource[item.source] = (countsBySource[item.source] || 0) + 1;
  }

  if (search) {
    normalized = normalized.filter(
      (item) =>
        item.action.toLowerCase().includes(search) ||
        item.entityType.toLowerCase().includes(search) ||
        item.actorName.toLowerCase().includes(search) ||
        item.summary.toLowerCase().includes(search) ||
        (item.entityId || "").toLowerCase().includes(search)
    );
  }

  const total = normalized.length;
  const start = (page - 1) * pageSize;
  const entries = normalized.slice(start, start + pageSize);

  return { entries, total, countsBySource };
}
