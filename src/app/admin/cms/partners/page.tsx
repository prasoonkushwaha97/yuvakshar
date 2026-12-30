import React from "react";
import { getAdminPartners, listUploadedPartnerLogos } from "@/lib/actions/partnerActions";
import PartnersCmsClient from "@/components/admin/cms/PartnersCmsClient";

export const dynamic = "force-dynamic";

export default async function AdminPartnersCmsPage() {
  const [{ partners, hasExtendedSchema }, uploadedLogos] = await Promise.all([
    getAdminPartners(),
    listUploadedPartnerLogos(),
  ]);

  return (
    <PartnersCmsClient
      initialPartners={partners}
      initialHasExtendedSchema={hasExtendedSchema}
      initialLogos={uploadedLogos}
    />
  );
}
