import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buildSocialMetadata } from "@/lib/seo/socialMetadata";
import { getPublicPublicationBySlug } from "@/lib/actions/publicationActions";
import {
  DOCUMENT_ROLE_LABELS,
  PUBLICATION_FORMAT_LABELS,
  PUBLICATION_TYPE_LABELS,
} from "@/lib/publications/publicationsCore";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const data = await getPublicPublicationBySlug(slug);
  if (!data) {
    return { title: "प्रकाशन नहीं मिला", robots: { index: false, follow: false } };
  }
  const p = data.publication;
  return buildSocialMetadata({
    title: p.seo_title || p.title,
    description: p.seo_description || p.summary || `${PUBLICATION_TYPE_LABELS[p.publication_type].hi} — युवाक्षर प्रकाशन`,
    canonicalPath: `/publications/${encodeURIComponent(p.slug)}`,
    imageUrl: p.cover_url || undefined,
    imageAlt: p.title,
    type: "article",
    publishedTime: p.published_at || undefined,
    modifiedTime: p.last_revised_at || p.updated_at || undefined,
  });
}

function formatHindiDate(raw: string | null): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("hi-IN", { year: "numeric", month: "long", day: "numeric" });
}

export default async function PublicationDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = await getPublicPublicationBySlug(slug);
  if (!data) notFound();

  const { publication: p, documents, contributors, revisions } = data;
  const hasPdf = Boolean(p.pdf_url || p.pdf_storage_path);
  const canDownload = p.download_policy === "allow_download" && Boolean(p.pdf_url);

  return (
    <main className="mx-auto max-w-4xl px-5 sm:px-8 py-12 md:py-16 font-serif">
      <article className="space-y-8 text-stone-800 dark:text-stone-200">
        <div className="text-xs text-stone-500 dark:text-stone-400">
          <Link href="/publications" className="hover:text-[#c2410c] underline underline-offset-4">
            युवाक्षर प्रकाशन
          </Link>
          <span className="mx-2">/</span>
          <span>{PUBLICATION_TYPE_LABELS[p.publication_type].hi}</span>
        </div>

        <header className="border-b border-stone-200 dark:border-stone-800 pb-8 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
            <span className="text-[#c2410c] dark:text-[#fb923c] font-semibold">
              {PUBLICATION_TYPE_LABELS[p.publication_type].hi}
            </span>
            <span>•</span>
            <span>{PUBLICATION_FORMAT_LABELS[p.format].hi}</span>
            {p.subject && (
              <>
                <span>•</span>
                <span>{p.subject}</span>
              </>
            )}
          </div>

          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-stone-900 dark:text-stone-100 leading-tight">
            {p.title}
          </h1>
          {p.subtitle && (
            <p className="text-lg text-stone-600 dark:text-stone-300 leading-relaxed">
              {p.subtitle}
            </p>
          )}

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-stone-600 dark:text-stone-400 pt-2">
            {p.institutional_credit && <span>प्रकाशन श्रेय: {p.institutional_credit}</span>}
            {p.published_at && <span>प्रकाशन तिथि: {formatHindiDate(p.published_at)}</span>}
            {p.last_revised_at && <span>अंतिम संशोधन: {formatHindiDate(p.last_revised_at)}</span>}
          </div>

          {/* Reading Format Actions */}
          {hasPdf && (
            <div className="flex flex-wrap items-center gap-3 pt-4">
              <Link
                href={`/publications/${encodeURIComponent(p.slug)}/read`}
                className="bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-900 px-5 py-2.5 text-sm font-semibold hover:opacity-90"
              >
                PDF पढ़ें
              </Link>
              {canDownload && p.pdf_url && (
                <a
                  href={p.pdf_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border border-stone-300 dark:border-stone-700 px-5 py-2.5 text-sm font-semibold hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  PDF डाउनलोड करें
                </a>
              )}
            </div>
          )}
        </header>

        {/* Cover & Summary */}
        {(p.cover_url || p.summary) && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
            {p.cover_url && (
              <div className="md:col-span-1 border border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-900">
                <img src={p.cover_url} alt={p.title} className="w-full h-auto object-cover" />
              </div>
            )}
            {p.summary && (
              <div className={p.cover_url ? "md:col-span-2" : "md:col-span-3"}>
                <p className="text-[17px] leading-[1.85] text-stone-700 dark:text-stone-300">
                  {p.summary}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Issuing authority / official document metadata (shown only when present) */}
        {(p.issuing_authority || p.document_date || p.reference_number || p.source_url) && (
          <section className="border-t border-b border-stone-200 dark:border-stone-800 py-5 text-sm space-y-1.5">
            <h2 className="font-bold text-stone-900 dark:text-stone-100 mb-2">दस्तावेज विवरण</h2>
            {p.issuing_authority && <p>जारीकर्ता संस्था: {p.issuing_authority}</p>}
            {p.document_date && <p>दस्तावेज तिथि: {formatHindiDate(p.document_date)}</p>}
            {p.reference_number && <p>संदर्भ संख्या: {p.reference_number}</p>}
            {p.source_url && (
              <p>
                मूल स्रोत:{" "}
                <a
                  href={p.source_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#c2410c] underline underline-offset-4"
                >
                  स्रोत लिंक खोलें
                </a>
              </p>
            )}
          </section>
        )}

        {/* Contributors */}
        {contributors.length > 0 && (
          <section className="space-y-2 text-sm">
            <h2 className="font-bold text-stone-900 dark:text-stone-100">योगदानकर्ता</h2>
            <ul className="space-y-1 text-stone-700 dark:text-stone-300">
              {contributors.map((c) => (
                <li key={c.id}>
                  {c.display_name} — <span className="text-stone-500">{c.role_label}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Web Content (rendered safely as structured text paragraphs) */}
        {p.web_content && (
          <section className="space-y-5 text-[17px] md:text-[18px] leading-[1.9] pt-2">
            {p.web_content
              .split(/\n{2,}/)
              .map((block) => block.trim())
              .filter(Boolean)
              .map((block, idx) =>
                block.startsWith("## ") ? (
                  <h2 key={idx} className="text-2xl font-bold text-stone-900 dark:text-stone-100 pt-4">
                    {block.slice(3)}
                  </h2>
                ) : (
                  <p key={idx}>{block}</p>
                )
              )}
          </section>
        )}

        {/* Approved Public Supporting Documents */}
        {documents.length > 0 && (
          <section className="border-t border-stone-200 dark:border-stone-800 pt-8 space-y-4">
            <h2 className="text-xl font-bold text-stone-900 dark:text-stone-100">संबंधित दस्तावेज</h2>
            <div className="divide-y divide-stone-200 dark:divide-stone-800 border-t border-b border-stone-200 dark:border-stone-800">
              {documents.map((doc) => (
                <div key={doc.id} className="py-4 flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 max-w-2xl">
                    <p className="text-xs text-[#c2410c] dark:text-[#fb923c] font-semibold">
                      {DOCUMENT_ROLE_LABELS[doc.document_role]?.hi || doc.document_role}
                      {doc.document_version ? ` • संस्करण ${doc.document_version}` : ""}
                    </p>
                    <h3 className="font-bold text-base text-stone-900 dark:text-stone-100">{doc.title}</h3>
                    {doc.description && <p className="text-sm text-stone-600 dark:text-stone-400">{doc.description}</p>}
                    <p className="text-xs text-stone-500">
                      {[doc.issuing_authority, doc.reference_number, doc.document_date ? formatHindiDate(doc.document_date) : null]
                        .filter(Boolean)
                        .join(" • ")}
                    </p>
                  </div>
                  {doc.public_url && (
                    <a
                      href={doc.public_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-[#c2410c] underline underline-offset-4"
                    >
                      {doc.download_policy === "allow_download" ? "दस्तावेज खोलें" : "रीडर में देखें"}
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Citation & Revision Notices */}
        {(p.citation_text || p.revision_note || revisions.length > 0) && (
          <section className="border-t border-stone-200 dark:border-stone-800 pt-8 space-y-4 text-sm text-stone-600 dark:text-stone-400">
            {p.citation_text && (
              <div>
                <h2 className="font-bold text-stone-900 dark:text-stone-100 mb-1">उद्धरण (Citation)</h2>
                <p className="leading-relaxed">{p.citation_text}</p>
              </div>
            )}
            {p.revision_note && (
              <div>
                <h2 className="font-bold text-stone-900 dark:text-stone-100 mb-1">संशोधन सूचना</h2>
                <p className="leading-relaxed">{p.revision_note}</p>
              </div>
            )}
            {revisions.length > 0 && (
              <div>
                <h2 className="font-bold text-stone-900 dark:text-stone-100 mb-1">संस्करण इतिहास</h2>
                <ul className="space-y-1">
                  {revisions.map((r) => (
                    <li key={r.id}>
                      संस्करण {r.version_number} ({formatHindiDate(r.created_at)}): {r.public_note || r.revision_type}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}
      </article>
    </main>
  );
}
