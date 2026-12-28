import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicPublicationBySlug } from "@/lib/actions/publicationActions";
import { PUBLICATION_TYPE_LABELS } from "@/lib/publications/publicationsCore";
import { safeUrl } from "@/lib/security/safe";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicPublicationBySlug(slug);
  if (!data) {
    return { title: "रीडर", robots: { index: false, follow: false } };
  }
  return {
    title: `${data.publication.title} — रीडर`,
    description: data.publication.summary || `${PUBLICATION_TYPE_LABELS[data.publication.publication_type].hi} — युवाक्षर प्रकाशन`,
    alternates: { canonical: `https://www.yuvakshar.tech/publications/${encodeURIComponent(data.publication.slug)}` },
  };
}

export default async function PublicationReaderPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getPublicPublicationBySlug(slug);
  const safePdfUrl = data?.publication.pdf_url ? safeUrl(data.publication.pdf_url, "") : "";
  if (!data || !safePdfUrl) notFound();

  const p = data.publication;
  const canDownload = p.download_policy === "allow_download";
  const viewerUrl = canDownload ? safePdfUrl : `${safePdfUrl}#toolbar=0&navpanes=0`;

  return (
    <div className="min-h-screen flex flex-col bg-stone-950 text-stone-100">
      <header className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 border-b border-stone-800 bg-stone-900">
        <div className="min-w-0">
          <Link
            href={`/publications/${encodeURIComponent(p.slug)}`}
            className="text-xs text-stone-400 hover:text-white underline underline-offset-4"
          >
            ← प्रकाशन विवरण
          </Link>
          <h1 className="text-sm sm:text-base font-bold truncate">{p.title}</h1>
        </div>
        {canDownload && (
          <a
            href={safePdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold border border-stone-600 px-3 py-1.5 hover:bg-stone-800"
          >
            PDF डाउनलोड
          </a>
        )}
      </header>
      <main className="flex-1 flex flex-col">
        <iframe
          src={viewerUrl}
          title={p.title}
          sandbox="allow-same-origin allow-scripts allow-downloads"
          className="w-full flex-1 min-h-[calc(100vh-64px)] border-0 bg-stone-900"
        />
      </main>
    </div>
  );
}
