// Business records & exact integer-paise currency helpers for Yuvakshar Ad Manager 2.0.
// Free of Next.js/server imports so unit tests can import directly.

import type { AdDeviceTarget, AdSlotId } from "./adEngine.ts";

export type RateUnit = "daily" | "weekly" | "monthly" | "fixed" | "complimentary" | "house";

export interface AdRateCard {
  id: string;
  slotId: AdSlotId;
  device: AdDeviceTarget;
  unit: RateUnit;
  /** Exact integer paise (INR * 100) to avoid floating-point rounding drift. */
  amountPaise: number;
  currency: "INR";
  version: number;
  effectiveFrom: string;
  active: boolean;
  notes?: string;
  updatedAt: string;
}

export interface AdPackage {
  id: string;
  name: string;
  slotIds: AdSlotId[];
  durationDays: number;
  device: AdDeviceTarget;
  pricePaise: number;
  currency: "INR";
  description?: string;
  active: boolean;
  createdAt: string;
}

export type ProposalStatus = "draft" | "sent" | "accepted" | "rejected" | "expired";

export interface AdBookingRecord {
  id: string;
  campaignId?: string | null;
  advertiserId?: string | null;
  title: string;
  slotId: AdSlotId;
  device: AdDeviceTarget;
  startAt: string;
  endAt: string;
  isExclusive: boolean;
  status: "tentative" | "confirmed" | "active" | "completed" | "cancelled";
  proposalStatus?: ProposalStatus;
  agreedPricePaise?: number;
  notes?: string;
  createdAt: string;
}

export type PaymentStatus = "paid" | "partially_paid" | "unpaid" | "overdue" | "void" | "refunded";

export interface AdPaymentEntry {
  id: string;
  amountPaise: number;
  type: "advance" | "partial" | "final" | "discount" | "refund" | "adjustment";
  method: "upi" | "bank_transfer" | "cash" | "cheque" | "other";
  reference?: string;
  paidAt: string;
  notes?: string;
}

export interface AdBillingRecord {
  id: string;
  advertiserId?: string | null;
  campaignId?: string | null;
  invoiceNumber: string;
  description: string;
  agreedAmountPaise: number;
  billedAmountPaise: number;
  dueDate?: string | null;
  status: PaymentStatus;
  payments: AdPaymentEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface AdCrmActivity {
  id: string;
  advertiserId: string;
  type: "note" | "call" | "email" | "meeting" | "proposal" | "booking" | "payment";
  summary: string;
  createdAt: string;
  actorName?: string;
}

export function inrToPaise(inr: number): number {
  if (!Number.isFinite(inr)) return 0;
  return Math.round(inr * 100);
}

export function paiseToInrFormatted(paise: number): string {
  const safe = Number.isFinite(paise) ? paise : 0;
  const rupees = safe / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: safe % 100 === 0 ? 0 : 2,
  }).format(rupees);
}

export interface BillingTotals {
  receivedPaise: number;
  refundedPaise: number;
  discountPaise: number;
  netReceivedPaise: number;
  outstandingPaise: number;
  computedStatus: PaymentStatus;
}

export function computeBillingTotals(record: AdBillingRecord, nowMs: number = Date.now()): BillingTotals {
  if (record.status === "void") {
    return {
      receivedPaise: 0,
      refundedPaise: 0,
      discountPaise: 0,
      netReceivedPaise: 0,
      outstandingPaise: 0,
      computedStatus: "void",
    };
  }

  let receivedPaise = 0;
  let refundedPaise = 0;
  let discountPaise = 0;

  for (const p of record.payments || []) {
    const amt = Math.max(0, Math.round(Number(p.amountPaise || 0)));
    if (p.type === "advance" || p.type === "partial" || p.type === "final") {
      receivedPaise += amt;
    } else if (p.type === "refund") {
      refundedPaise += amt;
    } else if (p.type === "discount" || p.type === "adjustment") {
      discountPaise += amt;
    }
  }

  const netReceivedPaise = Math.max(0, receivedPaise - refundedPaise);
  const netDuePaise = Math.max(0, Math.round(record.billedAmountPaise || 0) - discountPaise);
  const outstandingPaise = Math.max(0, netDuePaise - netReceivedPaise);

  let computedStatus: PaymentStatus = "unpaid";
  if (refundedPaise > 0 && refundedPaise >= receivedPaise) {
    computedStatus = "refunded";
  } else if (netDuePaise === 0 || outstandingPaise === 0) {
    computedStatus = "paid";
  } else if (record.dueDate && Date.parse(record.dueDate) < nowMs) {
    computedStatus = "overdue";
  } else if (netReceivedPaise > 0) {
    computedStatus = "partially_paid";
  }

  return {
    receivedPaise,
    refundedPaise,
    discountPaise,
    netReceivedPaise,
    outstandingPaise,
    computedStatus,
  };
}

export function detectExclusiveBookingConflict(
  existing: AdBookingRecord[],
  candidate: { id?: string; slotId: AdSlotId; device: AdDeviceTarget; startAt: string; endAt: string; isExclusive: boolean }
): AdBookingRecord | null {
  const cStart = Date.parse(candidate.startAt);
  const cEnd = Date.parse(candidate.endAt);
  if (Number.isNaN(cStart) || Number.isNaN(cEnd) || cEnd <= cStart) return null;

  for (const b of existing) {
    if (b.status === "cancelled" || (candidate.id && b.id === candidate.id)) continue;
    if (b.slotId !== candidate.slotId) continue;
    const deviceOverlap = b.device === "all" || candidate.device === "all" || b.device === candidate.device;
    if (!deviceOverlap) continue;
    if (!b.isExclusive && !candidate.isExclusive) continue;
    const bStart = Date.parse(b.startAt);
    const bEnd = Date.parse(b.endAt);
    if (Number.isNaN(bStart) || Number.isNaN(bEnd)) continue;
    if (cStart < bEnd && cEnd > bStart) {
      return b;
    }
  }
  return null;
}

export function formatDateIst(iso: string | null | undefined): string {
  if (!iso) return "—";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "—";
  return dt.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
