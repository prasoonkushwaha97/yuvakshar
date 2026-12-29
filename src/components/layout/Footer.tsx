"use client";
import Image from "next/image";
import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCms } from "@/store/CmsContext";
import { ROUTES } from "@/utils/routes";

export default function Footer() {
  const pathname = usePathname();
  const { settings } = useCms();

  if (
    pathname &&
    (pathname.startsWith("/admin") ||
      pathname.startsWith("/workspace") ||
      pathname.startsWith("/magazine/read/"))
  ) {
    return null;
  }

  const resolvedLogoUrl =
    !settings.appearance.logo_url || settings.appearance.logo_url === "/yuvakshar_logo_official.png"
      ? "/yuvakshar_logo_header.webp"
      : settings.appearance.logo_url;

  const rawSocial = ((settings as unknown as Record<string, unknown>)?.social || {}) as Record<string, unknown>;
  const safeSocialUrl = (v: unknown): string | null => {
    if (typeof v !== "string") return null;
    const t = v.trim();
    if (!t || t === "#") return null;
    try {
      const u = new URL(t);
      return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
    } catch {
      return null;
    }
  };
  const socialLinks = [
    { key: "facebook", label: "Facebook", url: safeSocialUrl(rawSocial.facebook), hover: "hover:text-[#1877F2]", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg> },
    { key: "instagram", label: "Instagram", url: safeSocialUrl(rawSocial.instagram), hover: "hover:text-[#E4405F]", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg> },
    { key: "x", label: "X (Twitter)", url: safeSocialUrl(rawSocial.x ?? rawSocial.twitter), hover: "hover:text-black dark:hover:text-white", icon: <svg viewBox="0 0 24 24" fill="currentColor" className="w-[15px] h-[15px] mt-0.5"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg> },
    { key: "youtube", label: "YouTube", url: safeSocialUrl(rawSocial.youtube), hover: "hover:text-[#FF0000]", icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-[18px] h-[18px]"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z"></path><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"></polygon></svg> },
  ].filter((item): item is typeof item & { url: string } => Boolean(item.url));

  return (
    <footer className="w-full bg-[#FAF8F3] dark:bg-[#151619] text-[#1E1E1E] dark:text-[#F5F5F5] border-t border-[#E7E2D8] dark:border-[#303238] pt-8 pb-6 lg:pt-12 lg:pb-8 relative z-30">
      <div className="max-w-6xl mx-auto px-4 md:px-8">
        
        {/* Mobile & Tablet Layout (< 1024px) */}
        <div className="flex flex-col lg:hidden text-center -mt-2">
          {/* Brand Block */}
          <div className="flex flex-col items-center space-y-1 mb-3">
            <Image 
              src={resolvedLogoUrl} 
              alt="युवाक्षर लोगो" 
              loading="lazy"
              className="h-[36px] w-auto object-contain dark:hidden" 
              style={{ width: 'auto' }}
              onError={(e) => {
                (e.target as HTMLImageElement).src = "/yuvakshar_logo_header.webp";
              }} 
              width={80} 
              height={36} 
            />
            <Image 
              src="/yuvakshar_logo_header_dark.webp"
              alt="युवाक्षर लोगो" 
              loading="lazy"
              className="hidden dark:block h-[36px] w-auto object-contain" 
              style={{ width: 'auto' }}
              width={80} 
              height={36} 
            />
            <p className="text-slate-600 dark:text-[#A1A1AA] font-serif text-[11px]">
              लेखन, चिंतन और परिवर्तन
            </p>
          </div>

          <hr className="border-[#E7E2D8] dark:border-[#303238] w-12 mx-auto mb-3" />

          {/* Vertical Links */}
          <nav className="flex flex-col space-y-2 mb-3 text-[13px] text-slate-600 dark:text-[#A1A1AA] font-medium">
            <Link href="/publications" className="hover:text-primary transition-colors">प्रकाशन</Link>
            <Link href="/about" className="hover:text-primary transition-colors">हमारे बारे में</Link>
            <Link href="/advertising-policy" className="hover:text-primary transition-colors">विज्ञापन नीति</Link>
            <Link href="/privacy-policy" className="hover:text-primary transition-colors">गोपनीयता नीति</Link>
            <Link href="/terms-and-conditions" className="hover:text-primary transition-colors">नियम एवं शर्तें</Link>
            <Link href="/contact" className="hover:text-primary transition-colors">संपर्क करें</Link>
          </nav>

          {/* Social Icons (rendered ONLY when valid URL is configured — never '#') */}
          {socialLinks.length > 0 && (
            <div className="flex justify-center space-x-6 mb-3">
              {socialLinks.map((s) => (
                <a key={s.key} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.label} className={`text-slate-600 dark:text-[#A1A1AA] ${s.hover} transition-colors`}>
                  {s.icon}
                </a>
              ))}
            </div>
          )}

          <hr className="border-[#E7E2D8] dark:border-[#303238] w-12 mx-auto mb-3" />

          {/* Copyright */}
          <div className="text-slate-600 dark:text-[#A1A1AA] text-[11px] font-medium">
            <p>© 2026 युवाक्षर। भारत के युवाओं के लिए समर्पित।</p>
          </div>
        </div>

        {/* Desktop Layout (>= 1024px) */}
        <div className="hidden lg:flex flex-col">
          <div className="grid grid-cols-4 gap-12">
            
            {/* Column 1: Brand */}
            <div className="flex flex-col items-start col-span-1">
              <Image 
                src={resolvedLogoUrl} 
                alt="युवाक्षर लोगो" 
                loading="lazy"
                className="h-[48px] w-auto object-contain mb-3 dark:hidden" 
                style={{ width: 'auto' }}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = "/yuvakshar_logo_header.webp";
                }} 
                width={107} 
                height={48} 
              />
              <Image 
                src="/yuvakshar_logo_header_dark.webp"
                alt="युवाक्षर लोगो" 
                loading="lazy"
                className="hidden dark:block h-[48px] w-auto object-contain mb-3" 
                style={{ width: 'auto' }}
                width={107} 
                height={48} 
              />
              <p className="text-slate-600 dark:text-[#A1A1AA] font-serif text-sm">
                लेखन, चिंतन और परिवर्तन
              </p>
            </div>

            {/* Column 2: About / Policies */}
            <div className="flex flex-col col-span-1">
              <nav className="flex flex-col space-y-3 text-[14px] text-slate-600 dark:text-[#A1A1AA] font-medium pt-2">
                <Link href="/about" className="hover:text-primary transition-colors w-fit">हमारे बारे में</Link>
                <Link href="/editorial-policy" className="hover:text-primary transition-colors w-fit">संपादकीय नीति</Link>
                <Link href="/advertising-policy" className="hover:text-primary transition-colors w-fit">विज्ञापन नीति</Link>
                <Link href="/privacy-policy" className="hover:text-primary transition-colors w-fit">गोपनीयता नीति</Link>
                <Link href="/terms-and-conditions" className="hover:text-primary transition-colors w-fit">नियम एवं शर्तें</Link>
              </nav>
            </div>

            {/* Column 3: Resources */}
            <div className="flex flex-col col-span-1">
              <nav className="flex flex-col space-y-3 text-[14px] text-slate-600 dark:text-[#A1A1AA] font-medium pt-2">
                <Link href="/" className="hover:text-primary transition-colors w-fit">समाचार</Link>
                <Link href="/current-affairs" className="hover:text-primary transition-colors w-fit">समसामयिकी</Link>
                <Link href="/publications" className="hover:text-primary transition-colors w-fit">प्रकाशन</Link>
                <Link href="/community" className="hover:text-primary transition-colors w-fit">चौपाल</Link>
              </nav>
            </div>

            {/* Column 4: Contact & Socials */}
            <div className="flex flex-col col-span-1">
              <nav className="flex flex-col space-y-3 text-[14px] text-slate-600 dark:text-[#A1A1AA] font-medium pt-2">
                <Link href="/contact" className="hover:text-primary transition-colors w-fit">संपर्क करें</Link>
                
                {socialLinks.length > 0 && (
                  <div className="flex space-x-4 pt-1">
                    {socialLinks.map((s) => (
                      <a key={s.key} href={s.url} target="_blank" rel="noopener noreferrer" aria-label={s.label} className={`text-slate-600 dark:text-[#A1A1AA] ${s.hover} transition-colors hover:scale-110 transform`}>
                        {s.icon}
                      </a>
                    ))}
                  </div>
                )}
              </nav>
            </div>
          </div>

          {/* Desktop Copyright */}
          <div className="mt-8 pt-6 border-t border-[#E7E2D8] dark:border-[#303238] text-center text-slate-600 dark:text-[#A1A1AA] text-[13px] font-medium">
            <p>© 2026 युवाक्षर। भारत के युवाओं के लिए समर्पित।</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
