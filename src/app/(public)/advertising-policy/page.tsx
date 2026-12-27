import React from "react";
import type { Metadata } from "next";
import { buildSocialMetadata } from "@/lib/seo/socialMetadata";

export function generateMetadata(): Metadata {
  return buildSocialMetadata({
    title: "विज्ञापन नीति — Advertising Policy",
    description:
      "युवाक्षर की स्वतंत्र प्रथम-पक्ष विज्ञापन नीति, संपादकीय स्वायत्तता और पाठक गोपनीयता मानक।",
    canonicalPath: "/advertising-policy",
    type: "website",
  });
}

const SECTIONS = [
  {
    title: "1. संपादकीय स्वतंत्रता (Editorial Independence)",
    body: "युवाक्षर की पत्रकारिता और साहित्यिक सामग्री विज्ञापनदाताओं के प्रभाव से पूर्णतः स्वतंत्र है। कोई भी प्रायोजन या विज्ञापन समाचार निर्णय, शीर्षक या संपादकीय दृष्टिकोण को प्रभावित नहीं कर सकता।",
  },
  {
    title: "2. स्पष्ट विज्ञापन पहचान (Clear Labeling)",
    body: "प्रत्येक भुगतान किए गए या प्रायोजित स्थान पर स्पष्ट रूप से 'विज्ञापन' लेबल प्रदर्शित किया जाता है तथा सभी आउटबाउंड लिंक rel='sponsored noopener noreferrer' के साथ चिह्नित होते हैं।",
  },
  {
    title: "3. विज्ञापन-मुक्त क्षेत्र (Ad-Free Zones)",
    body: "पाठकों के ध्यान और सुरक्षा के सम्मान में डिजिटल पत्रिका रीडर, चौपाल समुदाय, लॉगिन/साइनअप पृष्ठ, खाता सेटिंग्स और संपादकीय प्रबंधन पैनल हमेशा विज्ञापन-मुक्त रहते हैं।",
  },
  {
    title: "4. प्रथम-पक्ष गोपनीयता (First-Party Privacy)",
    body: "युवाक्षर तृतीय-पक्ष व्यवहार ट्रैकिंग स्क्रिप्ट या क्रॉस-साइट विज्ञापन नेटवर्क पर निर्भर नहीं करता। रिपोर्टिंग केवल समग्र प्रथम-पक्ष इंप्रेशन और क्लिक गणना तक सीमित है।",
  },
  {
    title: "5. प्रतिबंधित सामग्री (Prohibited Content)",
    body: "भ्रामक दावे, अवैध उत्पाद, घृणास्पद सामग्री, मालवेयर, पॉप-अप, ऑटो-रीडायरेक्ट और छिपे हुए स्क्रिप्ट वाले विज्ञापन पूर्णतः वर्जित हैं।",
  },
  {
    title: "6. संपर्क एवं समीक्षा (Owner & Legal Review Notice)",
    body: "यह नीति मसौदा स्वामी एवं कानूनी समीक्षा के अधीन है। विज्ञापन संबंधी प्रश्नों या शिकायतों के लिए कृपया हमारे आधिकारिक संपर्क पृष्ठ के माध्यम से संपर्क करें।",
  },
];

export default function AdvertisingPolicyPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-12 md:py-16">
      <header className="mb-10 border-b border-stone-200 dark:border-stone-800 pb-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#c2410c]">
          Yuvakshar Governance
        </p>
        <h1 className="mt-2 font-serif text-3xl md:text-4xl font-bold text-stone-900 dark:text-stone-100">
          विज्ञापन नीति
        </h1>
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">
          Advertising Policy — पारदर्शिता, संपादकीय स्वतंत्रता और पाठक सुरक्षा
        </p>
      </header>

      <div className="space-y-8">
        {SECTIONS.map((s) => (
          <section key={s.title} className="space-y-2">
            <h2 className="font-serif text-xl font-semibold text-stone-900 dark:text-stone-100">
              {s.title}
            </h2>
            <p className="text-[15px] leading-relaxed text-stone-700 dark:text-stone-300">
              {s.body}
            </p>
          </section>
        ))}
      </div>
    </main>
  );
}
