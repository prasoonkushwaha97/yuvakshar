"use client";

import React, { useState } from "react";
import { Loader2, XCircle } from "lucide-react";
import { setMagazinePublisherDelegation } from "@/lib/actions/magazineActions";
import { useAdmin } from "@/components/admin/providers/AdminProviders";
import { useMfaStepUp } from "@/components/admin/security/MfaStepUpProvider";
import { AdminButton, AdminDisclosure, AdminInput, AdminSelect } from "@/components/admin/ui/primitives";
import { toast } from "sonner";

export interface DelegatableEditor {
  id: string;
  name: string;
  username: string;
}

interface Props {
  initialDelegatedEditorId: string | null;
  initialReason: string | null;
  activeEditors: DelegatableEditor[];
}

export default function MagazineDelegationPanel({
  initialDelegatedEditorId,
  initialReason,
  activeEditors,
}: Props) {
  const { locale } = useAdmin();
  const { runWithMfaRetry } = useMfaStepUp();
  const [currentId, setCurrentId] = useState<string>(initialDelegatedEditorId || "");
  const [selectedId, setSelectedId] = useState<string>(initialDelegatedEditorId || "");
  const [reason, setReason] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const currentEditor = activeEditors.find((e) => e.id === currentId);

  const handleSave = async (nextEditorId: string | null) => {
    const nextEditor = nextEditorId ? activeEditors.find((e) => e.id === nextEditorId) : null;
    setSaving(true);
    try {
      const res = await runWithMfaRetry(
        {
          actionLabel: nextEditorId
            ? locale === "hi"
              ? "पत्रिका प्रकाशन अधिकार सौंपें"
              : "Delegate magazine publishing"
            : locale === "hi"
              ? "पत्रिका प्रकाशन अधिकार वापस लें"
              : "Revoke magazine publishing delegation",
          targetName: nextEditor
            ? `${nextEditor.name} (@${nextEditor.username})`
            : currentEditor
              ? `${currentEditor.name} (@${currentEditor.username})`
              : undefined,
        },
        () => setMagazinePublisherDelegation(nextEditorId, reason || undefined)
      );
      if ("cancelled" in res && res.cancelled) return;
      if (!res.ok) {
        const msg =
          locale === "hi"
            ? res.error
            : ("errorEn" in res && typeof res.errorEn === "string" && res.errorEn) || res.error;
        toast.error(msg || (locale === "hi" ? "अधिकार अपडेट नहीं हो सका।" : "Could not update delegation."));
        return;
      }
      setCurrentId(nextEditorId || "");
      setSelectedId(nextEditorId || "");
      setReason("");
      toast.success(
        nextEditorId
          ? locale === "hi"
            ? "प्रकाशन अधिकार चयनित संपादक को सौंपा गया।"
            : "Publishing permission delegated."
          : locale === "hi"
            ? "प्रकाशन अधिकार वापस लिया गया।"
            : "Delegation revoked — Founder only."
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    } finally {
      setSaving(false);
    }
  };

  const summary = currentEditor
    ? locale === "hi"
      ? `सक्रिय संपादक: ${currentEditor.name} (@${currentEditor.username})`
      : `Delegated to ${currentEditor.name} (@${currentEditor.username})`
    : locale === "hi"
      ? "केवल संस्थापक अंतिम अंक प्रकाशित कर सकते हैं"
      : "Founder only for final issue publishing";

  return (
    <AdminDisclosure
      title={locale === "hi" ? "पत्रिका प्रकाशन अधिकार (संस्थापक)" : "Publisher delegation (Founder only)"}
      summary={summary}
    >
      <div className="space-y-3">
        <p className="text-xs text-[var(--admin-text-muted)] leading-relaxed">
          {locale === "hi"
            ? "एक समय में केवल एक सक्रिय संपादक को अंतिम पत्रिका अंक प्रकाशित करने की अनुमति दी जा सकती है। प्रशासक को यह अधिकार स्वतः नहीं मिलता।"
            : "At most one active Editor may hold delegated authority to publish final magazine issues. Admins do not inherit this permission automatically."}
          {initialReason && currentId ? ` (${initialReason})` : ""}
        </p>

        <div className="flex flex-col sm:flex-row gap-2">
          <AdminSelect
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label={locale === "hi" ? "सक्रिय संपादक चुनें" : "Select editor"}
            className="flex-1"
          >
            <option value="">{locale === "hi" ? "कोई नहीं (केवल संस्थापक)" : "None (Founder only)"}</option>
            {activeEditors.map((ed) => (
              <option key={ed.id} value={ed.id}>
                {ed.name} (@{ed.username})
              </option>
            ))}
          </AdminSelect>

          <AdminInput
            value={reason}
            onChange={(e) => setReason(e.target.value.slice(0, 200))}
            placeholder={locale === "hi" ? "कारण (वैकल्पिक)" : "Reason (optional)"}
            className="flex-1"
          />

          <AdminButton
            variant="primary"
            disabled={saving || selectedId === currentId}
            onClick={() => handleSave(selectedId || null)}
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {locale === "hi" ? "सहेजें" : "Save"}
          </AdminButton>

          {currentId && (
            <AdminButton
              variant="secondary"
              disabled={saving}
              onClick={() => handleSave(null)}
            >
              <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {locale === "hi" ? "वापस लें" : "Revoke"}
            </AdminButton>
          )}
        </div>
      </div>
    </AdminDisclosure>
  );
}
