import "server-only";
import { createClient } from "@/utils/supabase/server";

const ALLOWED_TABLES = new Set([
  "articles",
  "profiles",
  "categories",
  "tags",
  "comments",
  "magazine_issues",
  "contact_messages",
  "guest_submissions",
  "chaupal_posts",
  "chaupal_groups",
  "notifications",
  "governance_audit_logs",
]);

const ALLOWED_SUM_COLUMNS: Record<string, Set<string>> = {
  articles: new Set(["views", "likes"]),
  profiles: new Set(["views_count"]),
};

/**
 * Base Analytics Service for Yuvakshar Admin (server-only, allowlisted tables/columns).
 */
export const analyticsService = {
  async getTableCounts(tableName: string, filters: Record<string, string | number | boolean> = {}) {
    if (!ALLOWED_TABLES.has(tableName)) {
      throw new Error(`Analytics query denied for table: ${tableName}`);
    }
    const supabase = await createClient();
    let query = supabase.from(tableName).select("id", { count: "exact", head: true });

    for (const [key, value] of Object.entries(filters)) {
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)) continue;
      query = query.eq(key, value);
    }

    const { count, error } = await query;
    if (error) {
      console.error(`Error fetching count for ${tableName}:`, error.code || error.message);
      return 0;
    }
    return count || 0;
  },

  async getSum(tableName: string, columnName: string, filters: Record<string, string | number | boolean> = {}) {
    const allowedCols = ALLOWED_SUM_COLUMNS[tableName];
    if (!allowedCols || !allowedCols.has(columnName)) {
      throw new Error(`Analytics sum denied for ${tableName}.${columnName}`);
    }
    const supabase = await createClient();
    let query = supabase.from(tableName).select(columnName);

    for (const [key, value] of Object.entries(filters)) {
      if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)) continue;
      query = query.eq(key, value);
    }

    const { data, error } = await query;
    if (error || !data) {
      console.error(`Error calculating sum for ${tableName}.${columnName}:`, error?.code || error?.message);
      return 0;
    }

    return (data as unknown as Record<string, unknown>[]).reduce(
      (acc: number, row) => acc + (Number(row[columnName]) || 0),
      0
    );
  },
};
