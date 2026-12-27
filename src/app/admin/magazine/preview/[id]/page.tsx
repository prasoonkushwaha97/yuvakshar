import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";
import { getMagazineDraftPreviewData } from "@/lib/actions/magazineActions";
import { formatEditionMonthYear } from "@/lib/magazine/types";
import MagazinePdfReader from "@/components/magazine/MagazinePdfReader";

import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "पत्रिका पूर्वावलोकन | युवाक्षर",
  robots: { index: false, follow: false },
};

export default async function AdminMagazinePreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let data;
  try {
    data = await getMagazineDraftPreviewData(id);
  } catch {
    redirect("/unauthorized");
  }

  const label = formatEditionMonthYear(
    data.edition.month,
    data.edition.year,
    data.edition.title,
    data.edition.edition_label
  );

  if (!data.signedPdfUrl) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] dark:bg-[#0B0F17] flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-4">
          <BookOpen className="w-10 h-10 mx-auto text-stone-400" />
          <h1 className="font-serif font-bold text-xl">{label}</h1>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            पूर्वावलोकन के लिए अभी कोई PDF फ़ाइल अपलोड नहीं हुई है।
          </p>
          <Link
            href="/admin/magazine"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C2410C] text-white text-xs font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> प्रबंधन पर लौटें
          </Link>
        </div>
      </div>
    );
  }

  return (
    <MagazinePdfReader
      issueId={data.edition.id}
      slug={data.edition.slug}
      title={data.edition.title}
      month={data.edition.month}
      year={data.edition.year}
      editionLabel={data.edition.edition_label}
      pdfUrl={data.signedPdfUrl}
      pdfRevision={data.edition.pdf_revision || "draft"}
      coverImage={data.edition.cover_image}
      isPreview
      backHref="/admin/magazine"
    />
  );
}
