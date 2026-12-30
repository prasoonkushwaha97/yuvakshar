import React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "समसामयिकी | युवाक्षर",
  description:
    "युवाक्षर पर समसामयिकी, विश्लेषण, विशेष लेख और देश-दुनिया के महत्वपूर्ण विषयों पर संपादकीय सामग्री पढ़ें।",
  alternates: {
    canonical: "https://www.yuvakshar.tech/current-affairs",
  },
  openGraph: {
    title: "समसामयिकी | युवाक्षर",
    description:
      "समसामयिकी, विश्लेषण, विशेष लेख और विचारपरक पत्रकारिता।",
    url: "https://www.yuvakshar.tech/current-affairs",
    siteName: "युवाक्षर",
    locale: "hi_IN",
    type: "website",
  },
};

export default function CurrentAffairsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
