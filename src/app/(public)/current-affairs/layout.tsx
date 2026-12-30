import React from "react";
import type { Metadata } from "next";
import { buildSocialMetadata } from "@/lib/seo/socialMetadata";

export const metadata: Metadata = buildSocialMetadata({
  title: "समसामयिकी",
  description:
    "युवाक्षर पर समसामयिकी, विश्लेषण, विशेष लेख और देश-दुनिया के महत्वपूर्ण विषयों पर संपादकीय सामग्री पढ़ें।",
  canonicalPath: "/current-affairs",
});

export default function CurrentAffairsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
