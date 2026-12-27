export interface ContactMessagePayload {
  type?: string;
  category: string;
  name: string;
  email: string;
  mobile?: string | null;
  subject?: string;
  content: string;
}

export interface ContactMessageRecord {
  id: string;
  type?: string | null;
  category?: string | null;
  name: string;
  email: string;
  mobile?: string | null;
  subject?: string | null;
  content: string;
  status: "NEW" | "READ" | "ARCHIVED" | "New" | "Read" | "Archived" | string;
  replies?: any;
  created_at: string;
}

export interface ContactMessageStats {
  total: number;
  newCount: number;
  todayCount: number;
  archivedCount?: number;
}
