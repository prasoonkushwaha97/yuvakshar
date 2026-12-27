import React from "react";
import type { Metadata } from "next";
import { getPublicMagazineLibrary } from "@/lib/actions/magazineActions";
import { CANONICAL_SITE_URL } from "@/lib/security/safe";
import MagazineLibraryClient from "@/components/magazine/MagazineLibraryClient";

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

export default async function MagazineLibraryPage() {
  const { prominent, prominentKind, previous } = await getPublicMagazineLibrary();

  return (
    <MagazineLibraryClient
      prominent={prominent}
      prominentKind={prominentKind}
      previous={previous}
    />
  );
}
