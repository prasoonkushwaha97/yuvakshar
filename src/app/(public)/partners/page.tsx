import React from "react";
import type { Metadata } from "next";
import { getPublicPartners } from "@/lib/actions/partnerActions";
import PartnerShowcase from "@/components/partners/PartnerShowcase";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "हमारे सहयोगी | Yuvakshar Partners",
  description:
    "युवाक्षर उन संस्थानों और संगठनों के साथ कार्य करता है जो स्वतंत्र पत्रकारिता, ज्ञान और सामाजिक उत्तरदायित्व के मूल्यों को आगे बढ़ाने के लिए प्रतिबद्ध हैं।",
  alternates: {
    canonical: "https://www.yuvakshar.tech/partners",
  },
  openGraph: {
    title: "हमारे सहयोगी | युवाक्षर",
    description:
      "युवाक्षर के सहयोगी संस्थानों और संस्थागत साझेदारी के अवसरों के बारे में जानें।",
    url: "https://www.yuvakshar.tech/partners",
    siteName: "युवाक्षर",
    locale: "hi_IN",
    type: "website",
  },
};

export default async function PartnersPage() {
  const partners = await getPublicPartners();
  return <PartnerShowcase partners={partners} />;
}
