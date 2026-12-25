import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/store/LanguageContext";
import { CmsProvider } from "@/store/CmsContext";
import AuthModalLoader from "@/components/yuvakshar/AuthModalLoader";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { Noto_Sans_Devanagari, Noto_Serif_Devanagari, Hind, Mukta, Inter } from "next/font/google";
import fs from "fs";
import path from "path";
import Script from "next/script";
import {
  getCachedAdvertisements,
  getCachedHomepageSections,
  getCachedNavigationMenus,
  getCachedSiteSettings,
} from "@/lib/queries/publicContent";
import { CANONICAL_SITE_URL, safeJsonLd } from "@/lib/security/safe";

// Use variable fonts for primary Devanagari & Latin families (cuts 27 preloads to ~2-4 files and fixes Turbopack query deduplication)
const notoSansDeva = Noto_Sans_Devanagari({
  subsets: ["devanagari", "latin"],
  variable: "--font-noto-sans-deva",
  display: "swap",
  preload: true,
});

const notoSerifDeva = Noto_Serif_Devanagari({
  subsets: ["devanagari", "latin"],
  variable: "--font-noto-serif-deva",
  display: "swap",
  preload: true,
});

// Secondary fonts preserved as CSS variables without aggressive preload storms
const hindFont = Hind({
  subsets: ["devanagari", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-hind",
  display: "swap",
  preload: false,
});

const muktaFont = Mukta({
  subsets: ["devanagari", "latin"],
  weight: ["400", "600", "700"],
  variable: "--font-mukta",
  display: "swap",
  preload: false,
});

const interFont = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  preload: false,
});

function extractBrandingVersion(siteSettings: Array<{ key: string; value: any }>): string {
  const iconsEntry = siteSettings.find((s) => s.key === "site_icons");
  if (iconsEntry?.value?.updated_at) {
    const ts = new Date(iconsEntry.value.updated_at).getTime();
    if (Number.isFinite(ts)) return String(ts);
  }
  try {
    const defaultPath = path.join(process.cwd(), "public", "favicon.ico");
    return String(Math.floor(fs.statSync(defaultPath).mtimeMs));
  } catch {
    return "default";
  }
}

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

export async function generateMetadata(): Promise<Metadata> {
  const siteSettings = await getCachedSiteSettings();
  const version = extractBrandingVersion(siteSettings);
  const iconBaseUrl = `/api/branding/icon`;
  const manifestUrl = `/api/branding/manifest?v=${encodeURIComponent(version)}`;

  return {
    metadataBase: new URL(CANONICAL_SITE_URL),
    title: {
      default: "युवाक्षर | लेख, समाचार, विश्लेषण, संस्कृति और समाज",
      template: "%s | युवाक्षर",
    },
    description:
      "युवाक्षर पर पढ़ें लेख, समाचार, विश्लेषण, संस्कृति, समाज और समसामयिक विषयों पर प्रामाणिक एवं विश्वसनीय हिंदी सामग्री।",
    keywords:
      "युवाक्षर, Hindi पत्रिका, Youth Expression Hub, Hindi Articles, Career Hub, Indian current affairs, Hindi News",
    manifest: manifestUrl,
    icons: {
      icon: [
        { url: `${iconBaseUrl}?size=32&v=${version}`, sizes: "32x32", type: "image/png" },
        { url: `${iconBaseUrl}?size=16&v=${version}`, sizes: "16x16", type: "image/png" },
        { url: `${iconBaseUrl}?size=192&v=${version}`, sizes: "192x192", type: "image/png" },
        { url: `${iconBaseUrl}?size=512&v=${version}`, sizes: "512x512", type: "image/png" },
      ],
      shortcut: [`${iconBaseUrl}?size=32&v=${version}`],
      apple: [
        { url: `${iconBaseUrl}?size=180&v=${version}`, sizes: "180x180", type: "image/png" },
        { url: `${iconBaseUrl}?size=152&v=${version}`, sizes: "152x152", type: "image/png" },
      ],
    },
    openGraph: {
      title: "युवाक्षर | लेख, समाचार, विश्लेषण, संस्कृति और समाज",
      description:
        "युवाक्षर पर पढ़ें लेख, समाचार, विश्लेषण, संस्कृति, समाज और समसामयिक विषयों पर प्रामाणिक एवं विश्वसनीय हिंदी सामग्री।",
      url: CANONICAL_SITE_URL,
      siteName: "युवाक्षर",
      locale: "hi_IN",
      type: "website",
      images: [
        {
          url: `${CANONICAL_SITE_URL}/favicon-512x512.png`,
          width: 512,
          height: 512,
          alt: "युवाक्षर",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: "युवाक्षर | लेख, समाचार, विश्लेषण, संस्कृति और समाज",
      description:
        "युवाक्षर पर पढ़ें लेख, समाचार, विश्लेषण, संस्कृति, समाज और समसामयिक विषयों पर प्रामाणिक एवं विश्वसनीय हिंदी सामग्री।",
      images: [`${CANONICAL_SITE_URL}/favicon-512x512.png`],
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Fetch all public layout configuration in parallel from cookieless unstable_cache
  const [siteSettings, navigationMenus, homepageSections, advertisements] = await Promise.all([
    getCachedSiteSettings(),
    getCachedNavigationMenus(),
    getCachedHomepageSections(),
    getCachedAdvertisements(),
  ]);

  const SETTINGS_DEFAULTS = {
    general: {
      site_name: "युवाक्षर",
      tagline: "लेखन, चिंतन और परिवर्तन",
      primary_email: "yuvakshar.editor@gmail.com",
      editorial_email: "yuvakshar.editor@gmail.com",
      support_email: "yuvakshar.editor@gmail.com",
      newsletter_email: "yuvakshar.editor@gmail.com",
      notification_email: "yuvakshar.editor@gmail.com",
    },
    appearance: {
      primary_color: "#EA580C",
      secondary_color: "#0F172A",
      background_color: "#FFFFFF",
      logo_url: "/yuvakshar_logo_official.png",
      favicon_url: "/favicon.ico",
      font_headlines: "Noto Serif Devanagari",
      font_body: "Noto Sans Devanagari",
    },
    footer: {
      copyright_text: "© 2026 युवाक्षर। भारत के युवाओं के लिए समर्पित।",
      links: [
        { name: "हमारे बारे में", href: "/about" },
        { name: "संपर्क", href: "/contact" },
        { name: "गोपनीयता नीति", href: "/privacy-policy" },
        { name: "नियम और शर्तें", href: "/terms-and-conditions" },
        { name: "संपादकीय नीति", href: "/editorial-policy" },
      ],
    },
  };

  const settingsObj = siteSettings.reduce((acc: Record<string, any>, curr: any) => {
    acc[curr.key] = curr.value;
    return acc;
  }, {});

  const mergedSettings = {
    general: { ...SETTINGS_DEFAULTS.general, ...(settingsObj.general_settings || settingsObj.general || {}) },
    appearance: { ...SETTINGS_DEFAULTS.appearance, ...(settingsObj.appearance_settings || settingsObj.appearance || {}) },
    footer: { ...SETTINGS_DEFAULTS.footer, ...(settingsObj.footer_settings || settingsObj.footer || {}) },
  };

  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    name: "युवाक्षर",
    alternateName: "Yuvakshar",
    url: CANONICAL_SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: `${CANONICAL_SITE_URL}/favicon-512x512.png`,
      width: 512,
      height: 512,
    },
  };

  return (
    <html
      lang="hi"
      suppressHydrationWarning
      className={`h-full scroll-smooth ${notoSansDeva.variable} ${notoSerifDeva.variable} ${hindFont.variable} ${muktaFont.variable} ${interFont.variable}`}
    >
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(orgJsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-white text-[#0F172A] dark:bg-[#0A0F1D] dark:text-slate-200 font-sans antialiased pb-16 lg:pb-0">
        <CmsProvider
          initialSettings={mergedSettings}
          initialNavigation={navigationMenus}
          initialHomepageSections={homepageSections}
          initialAds={advertisements}
        >
          <LanguageProvider>
            <AuthModalLoader />
            <main className="flex-grow pt-0">{children}</main>
            <ToastProvider />
          </LanguageProvider>
        </CmsProvider>

        <Script
          id="service-worker-registration"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js').catch(function() {});
                });
              }
            `,
          }}
        />
      </body>
    </html>
  );
}