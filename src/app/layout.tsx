import type { Metadata } from "next";
import "./globals.css";
import { LanguageProvider } from "@/store/LanguageContext";
import { AppearanceProvider } from "@/store/AppearanceContext";
import { CmsProvider } from "@/store/CmsContext";
import AuthModalLoader from "@/components/yuvakshar/AuthModalLoader";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { Noto_Sans_Devanagari, Noto_Serif_Devanagari, Inter } from "next/font/google";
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
import {
  DEFAULT_SITE_DESCRIPTION,
  DEFAULT_SITE_TITLE,
  DEFAULT_SOCIAL_IMAGE_ALT,
  DEFAULT_SOCIAL_IMAGE_HEIGHT,
  DEFAULT_SOCIAL_IMAGE_TYPE,
  DEFAULT_SOCIAL_IMAGE_URL,
  DEFAULT_SOCIAL_IMAGE_WIDTH,
  SITE_NAME_HI,
} from "@/lib/seo/socialMetadata";

// Variable fonts for primary Devanagari & Latin families (minimal preload, zero duplicate external CSS @import)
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
      default: DEFAULT_SITE_TITLE,
      template: `%s | ${SITE_NAME_HI}`,
    },
    description: DEFAULT_SITE_DESCRIPTION,
    keywords:
      "युवाक्षर, Hindi पत्रिका, Youth Expression Hub, Hindi Articles, Career Hub, Indian current affairs, Hindi News",
    alternates: {
      canonical: CANONICAL_SITE_URL,
    },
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
      title: DEFAULT_SITE_TITLE,
      description: DEFAULT_SITE_DESCRIPTION,
      url: CANONICAL_SITE_URL,
      siteName: SITE_NAME_HI,
      locale: "hi_IN",
      alternateLocale: ["en_US"],
      type: "website",
      images: [
        {
          url: DEFAULT_SOCIAL_IMAGE_URL,
          secureUrl: DEFAULT_SOCIAL_IMAGE_URL,
          width: DEFAULT_SOCIAL_IMAGE_WIDTH,
          height: DEFAULT_SOCIAL_IMAGE_HEIGHT,
          type: DEFAULT_SOCIAL_IMAGE_TYPE,
          alt: DEFAULT_SOCIAL_IMAGE_ALT,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: DEFAULT_SITE_TITLE,
      description: DEFAULT_SITE_DESCRIPTION,
      images: [
        {
          url: DEFAULT_SOCIAL_IMAGE_URL,
          alt: DEFAULT_SOCIAL_IMAGE_ALT,
        },
      ],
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
      className={`h-full scroll-smooth ${notoSansDeva.variable} ${notoSerifDeva.variable} ${interFont.variable}`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var r=document.documentElement;var v=function(x){return x==='light'||x==='dark'||x==='system'?x:null;};var p=null;var u=localStorage.getItem('yuvakshar:theme:active_user');var sk=u?('yuvakshar:theme:user:'+u):'yuvakshar:theme:guest';var sr=localStorage.getItem(sk);if(sr){try{var sp=JSON.parse(sr);p=v(sp&&sp.theme);}catch(e){p=v(sr);}}if(!p){var cm=document.cookie.match(/(?:^|;\\s*)yuvakshar_theme=(light|dark|system)(?:;|$)/);if(cm)p=cm[1];}var raw=localStorage.getItem('yuvakshar_appearance');var a=raw?JSON.parse(raw):{};if(!p)p=v(a.theme)||v(localStorage.getItem('theme_preference'))||'system';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme:dark)').matches);var res=d?'dark':'light';r.classList.toggle('dark',d);r.setAttribute('data-theme-pref',p);r.setAttribute('data-theme-resolved',res);r.setAttribute('data-theme-mode',p);r.style.colorScheme=res;r.setAttribute('data-font-size',a.fontSize||'medium');r.setAttribute('data-reading-width',a.readingWidth||'standard');r.setAttribute('data-reduced-motion',a.reducedMotion?'true':'false');r.setAttribute('data-high-contrast',a.highContrast?'true':'false');var l=localStorage.getItem('yuvakshar_locale');if(l==='en'||l==='hi')r.lang=l;}catch(e){}})();`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(orgJsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-white text-[#0F172A] dark:bg-[#101114] dark:text-[#F5F5F5] font-sans antialiased pb-16 lg:pb-0">
        <CmsProvider
          initialSettings={mergedSettings}
          initialNavigation={navigationMenus}
          initialHomepageSections={homepageSections}
          initialAds={advertisements}
        >
          <AppearanceProvider>
            <LanguageProvider>
              <AuthModalLoader />
              <main className="flex-grow pt-0">{children}</main>
              <ToastProvider />
            </LanguageProvider>
          </AppearanceProvider>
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