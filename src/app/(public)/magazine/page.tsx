import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { BookOpen } from "lucide-react";
import { getPublicMagazineLibrary } from "@/lib/actions/magazineActions";
import {
  formatEditionMonthYear,
  getEditionReaderUrl,
  type MagazinePublicEdition,
} from "@/lib/magazine/types";
import { CANONICAL_SITE_URL } from "@/lib/security/safe";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "पत्रिका | युवाक्षर डिजिटल मासिक पत्रिका",
  description:
    "युवाक्षर की मासिक डिजिटल साहित्यिक पत्रिका। नवीनतम और पिछले सभी अंक निःशुल्क ऑनलाइन पढ़ें।",
  alternates: {
    canonical: `${CANONICAL_SITE_URL}/magazine`,
  },
  openGraph: {
    title: "युवाक्षर पत्रिका — डिजिटल मासिक संस्करण",
    description: "युवाक्षर की मासिक डिजिटल पत्रिका के सभी प्रकाशित अंक।",
    url: `${CANONICAL_SITE_URL}/magazine`,
    siteName: "युवाक्षर",
    type: "website",
  },
};

function EditionCover({
  edition,
  priority = false,
  size = "grid",
}: {
  edition: MagazinePublicEdition;
  priority?: boolean;
  size?: "prominent" | "grid";
}) {
  const label = formatEditionMonthYear(
    edition.month,
    edition.year,
    edition.title,
    edition.edition_label
  );

  return (
    <div
      className={`relative w-full aspect-[3/4] overflow-hidden rounded-sm bg-[#EFE9DD] dark:bg-stone-900 border border-[#E5DEC9] dark:border-stone-800 ${
        size === "prominent"
          ? "shadow-[0_14px_38px_-14px_rgba(28,25,23,0.28)] dark:shadow-[0_16px_42px_-12px_rgba(0,0,0,0.65)]"
          : "shadow-[0_6px_20px_-8px_rgba(28,25,23,0.18)] dark:shadow-[0_8px_24px_-8px_rgba(0,0,0,0.5)]"
      }`}
    >
      {edition.cover_image ? (
        <Image
          src={edition.cover_image}
          alt={`युवाक्षर पत्रिका ${label}`}
          fill
          priority={priority}
          sizes={
            size === "prominent"
              ? "(max-width: 768px) 78vw, 340px"
              : "(max-width: 640px) 46vw, (max-width: 1024px) 28vw, 220px"
          }
          className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center bg-gradient-to-b from-[#FAF5EA] to-[#EDE3CE] dark:from-stone-900 dark:to-stone-950">
          <span className="font-serif font-bold text-[#C2410C] text-xs tracking-[0.18em] mb-3">
            युवाक्षर
          </span>
          <BookOpen
            className="w-8 h-8 text-[#9A8F7C] dark:text-stone-600 mb-3"
            strokeWidth={1.5}
          />
          <span className="font-serif font-semibold text-stone-800 dark:text-stone-200 text-sm leading-snug">
            {label}
          </span>
        </div>
      )}
    </div>
  );
}

export default async function MagazineLibraryPage() {
  const { prominent, prominentKind, previous } = await getPublicMagazineLibrary();

  return (
    <main className="min-h-screen bg-[#FAF7F2] dark:bg-[#0B0F17] text-[#1C1917] dark:text-stone-100 pt-20 sm:pt-24 pb-24">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <header className="mb-8 sm:mb-10 pb-4 border-b border-[#E7E0D2] dark:border-stone-800">
          <h1 className="font-serif font-bold text-2xl sm:text-3xl tracking-tight text-[#1C1917] dark:text-stone-50">
            पत्रिका
          </h1>
        </header>

        {!prominent ? (
          <div className="py-20 text-center">
            <BookOpen className="w-10 h-10 mx-auto text-[#B5A996] dark:text-stone-600 mb-3" strokeWidth={1.5} />
            <p className="font-serif text-base text-stone-600 dark:text-stone-400">
              अभी कोई प्रकाशित पत्रिका अंक उपलब्ध नहीं है।
            </p>
          </div>
        ) : (
          <div className="space-y-14 sm:space-y-16">
            {/* Section 1: Latest or Featured Magazine Edition */}
            <section aria-labelledby="prominent-edition-heading">
              <h2
                id="prominent-edition-heading"
                className="text-xs font-semibold tracking-[0.12em] uppercase text-[#78716C] dark:text-stone-400 mb-5"
              >
                {prominentKind === "featured" ? "विशेष अंक" : "नवीनतम अंक"}
              </h2>

              <Link
                href={getEditionReaderUrl(prominent.slug || prominent.id)}
                className="group block max-w-[300px] sm:max-w-[320px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] rounded-sm"
                aria-label={`युवाक्षर पत्रिका ${formatEditionMonthYear(
                  prominent.month,
                  prominent.year,
                  prominent.title,
                  prominent.edition_label
                )} पढ़ें`}
              >
                <EditionCover edition={prominent} priority size="prominent" />
                <p className="mt-3.5 font-serif font-semibold text-base sm:text-lg text-[#1C1917] dark:text-stone-100 group-hover:text-[#C2410C] transition-colors">
                  {formatEditionMonthYear(
                    prominent.month,
                    prominent.year,
                    prominent.title,
                    prominent.edition_label
                  )}
                </p>
              </Link>
            </section>

            {/* Section 2: Previous Magazine Editions (Reverse Chronological) */}
            {previous.length > 0 && (
              <section aria-labelledby="previous-editions-heading">
                <h2
                  id="previous-editions-heading"
                  className="text-xs font-semibold tracking-[0.12em] uppercase text-[#78716C] dark:text-stone-400 mb-5 pb-2 border-b border-[#E7E0D2] dark:border-stone-800"
                >
                  पिछले अंक
                </h2>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-x-4 gap-y-8 sm:gap-x-6 sm:gap-y-10">
                  {previous.map((edition) => {
                    const label = formatEditionMonthYear(
                      edition.month,
                      edition.year,
                      edition.title,
                      edition.edition_label
                    );
                    return (
                      <Link
                        key={edition.id}
                        href={getEditionReaderUrl(edition.slug || edition.id)}
                        className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] rounded-sm"
                        aria-label={`युवाक्षर पत्रिका ${label} पढ़ें`}
                      >
                        <EditionCover edition={edition} size="grid" />
                        <p className="mt-2.5 font-serif font-medium text-sm sm:text-[15px] text-[#1C1917] dark:text-stone-100 group-hover:text-[#C2410C] transition-colors leading-snug">
                          {label}
                        </p>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
