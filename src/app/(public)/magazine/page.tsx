import React from "react";
import type { Metadata } from "next";
import { getPublicMagazineLibrary } from "@/lib/actions/magazineActions";
import { buildSocialMetadata } from "@/lib/seo/socialMetadata";
import MagazineLibraryClient from "@/components/magazine/MagazineLibraryClient";
import PublicAdSlot from "@/components/ads/PublicAdSlot";
import { getPublicEligibleAdVariants } from "@/lib/actions/adCenterActions";

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const { prominent } = await getPublicMagazineLibrary();
  return buildSocialMetadata({
    title: "पत्रिका — डिजिटल मासिक संस्करण",
    description:
      "युवाक्षर की मासिक डिजिटल साहित्यिक पत्रिका। नवीनतम और पिछले सभी अंक निःशुल्क ऑनलाइन पढ़ें।",
    canonicalPath: "/magazine",
    imageUrl: prominent?.cover_image || undefined,
    imageAlt: "युवाक्षर डिजिटल पत्रिका",
    imageWidth: prominent?.cover_image ? 900 : 1200,
    imageHeight: prominent?.cover_image ? 1200 : 630,
    type: "website",
  });
}

export default async function MagazineLibraryPage() {
  const [{ prominent, prominentKind, previous }, magAds] = await Promise.all([
    getPublicMagazineLibrary(),
    getPublicEligibleAdVariants("magazine_listing"),
  ]);
  const adBySlot = new Map(magAds.map((a) => [a.slotId, a]));

  return (
    <>
      <PublicAdSlot variant={adBySlot.get("AD07")} className="max-w-[1200px] mx-auto px-4 md:px-8" />
      <MagazineLibraryClient
        prominent={prominent}
        prominentKind={prominentKind}
        previous={previous}
      />
      <PublicAdSlot variant={adBySlot.get("AD08")} className="max-w-[1200px] mx-auto px-4 md:px-8" />
    </>
  );
}
