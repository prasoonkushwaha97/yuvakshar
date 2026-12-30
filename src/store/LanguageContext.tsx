"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  PREFERENCE_KEYS,
  applyLocaleToDocument,
  normalizeLocale,
  readStoredLocale,
  type AppLocale,
} from "@/lib/preferences/userPreferences";

type Locale = AppLocale;

interface LanguageContextProps {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string) => string;
  hydrated: boolean;
}

const translations: Record<Locale, Record<string, string>> = {
  hi: {
    // Nav Links
    "nav.home": "मुख्य पृष्ठ",
    "nav.news": "समाचार",
    "nav.magazine": "प्रकाशन",
    "nav.expression": "चौपाल",
    "nav.workspace": "कार्यक्षेत्र",
    "nav.dashboard": "डैशबोर्ड",
    "nav.admin": "प्रशासन केंद्र",
    "nav.submit": "लेख भेजें",
    "nav.search": "खोजें",
    "nav.about": "परिचय",
    "nav.partners": "सहयोगी",
    "nav.contact": "संपर्क",

    // Hero Section
    "hero.title": "युवाक्षर",
    "hero.tagline": "युवा शक्ति, ज्ञान और राष्ट्र निर्माण",
    "hero.headline": "विचारों को आवाज़ दीजिए",
    "hero.subheading": "युवाओं, लेखकों और विचारकों का हिंदी डिजिटल मंच",
    "hero.btnReadNews": "समाचार पढ़ें",
    "hero.btnStartLearning": "सीखना शुरू करें",

    // Ticker & Titles
    "ticker.label": "भारत बोल रहा है",
    "title.featured": "विशेष लेख व समाचार",
    "title.magazine": "प्रकाशन अंक",
    "title.trending": "चर्चित विचार",
    "title.career": "करियर और छात्रवृत्ति",
    "title.bento": "ज्ञान संग्रह",

    // Magazine controls
    "mag.latest": "ताज़ा संस्करण",
    "mag.read": "पत्रिका पढ़ें",
    "mag.download": "PDF डाउनलोड",
    "mag.share": "साझा करें",
    "mag.archived": "पुराने संस्करण",

    // Submit Article Form
    "submit.title": "नया लेख प्रस्तुत करें",
    "submit.subtitle": "हिंदी में अपने विचारों, कहानियों या कविताओं को मंच प्रदान करें",
    "submit.labelTitle": "शीर्षक",
    "submit.labelType": "प्रस्तुति प्रकार",
    "submit.labelAuthor": "लेखक का नाम",
    "submit.labelContent": "लेख सामग्री",
    "submit.placeholderTitle": "लेख का शीर्षक लिखें...",
    "submit.placeholderContent": "अपना लेख यहाँ से लिखना शुरू करें...",
    "submit.btnSubmit": "समीक्षा के लिए भेजें",
    "submit.statusDraft": "प्रारूप",
    "submit.statusReview": "समीक्षाधीन",
    "submit.statusPublished": "प्रकाशित",

    // Contact form
    "contact.title": "संपादकीय डेस्क से संपर्क करें",
    "contact.name": "आपका नाम",
    "contact.email": "ईमेल पता",
    "contact.mobile": "मोबाइल नंबर",
    "contact.category": "संपर्क श्रेणी",
    "contact.message": "आपका संदेश",
    "contact.btnSend": "संदेश भेजें",

    // Settings — Unified Monolingual Hindi
    "settings.title": "सेटिंग्स",
    "settings.menuTitle": "सेटिंग्स मेनू",
    "settings.loginRequired": "लॉगिन आवश्यक है",
    "settings.loginDesc": "सेटिंग्स प्रबंधित करने के लिए कृपया लॉगिन करें।",
    "settings.backHome": "मुख्य पृष्ठ पर लौटें",
    "settings.saveChanges": "परिवर्तन सहेजें",
    "settings.saving": "सहेजा जा रहा है...",
    "settings.saved": "सेटिंग्स सुरक्षित कर ली गईं",
    "settings.saveError": "सेटिंग्स सहेजी नहीं जा सकीं। कृपया पुनः प्रयास करें।",

    "settings.nav.account": "खाता",
    "settings.nav.appearance": "स्वरूप",
    "settings.nav.notifications": "सूचनाएँ",
    "settings.nav.privacy": "गोपनीयता एवं डेटा अधिकार",
    "settings.nav.language": "भाषा",
    "settings.nav.security": "सुरक्षा",

    // Account Settings
    "settings.account.title": "खाता",
    "settings.account.subtitle": "अपनी प्रोफ़ाइल जानकारी और पहचान प्रबंधित करें।",
    "settings.account.incompleteTitle": "अधूरी प्रोफ़ाइल",
    "settings.account.incompleteDesc": "सार्वजनिक प्रोफ़ाइल और सभी सुविधाओं का उपयोग जारी रखने के लिए कृपया एक यूज़रनेम चुनें।",
    "settings.account.photo": "प्रोफ़ाइल फ़ोटो",
    "settings.account.displayName": "प्रदर्शन नाम",
    "settings.account.displayNamePlaceholder": "आपका पूरा नाम",
    "settings.account.username": "यूज़रनेम",
    "settings.account.usernameRequired": "यूज़रनेम आवश्यक है।",
    "settings.account.usernameTaken": "यह यूज़रनेम पहले से उपयोग में है।",
    "settings.account.usernameAvailable": "यह यूज़रनेम उपलब्ध है।",
    "settings.account.publicProfile": "आपकी सार्वजनिक प्रोफ़ाइल",
    "settings.account.bio": "परिचय",
    "settings.account.bioPlaceholder": "अपने बारे में संक्षिप्त परिचय लिखें...",
    "settings.account.location": "स्थान",
    "settings.account.country": "देश",
    "settings.account.countryPlaceholder": "उदा. भारत",
    "settings.account.state": "राज्य",
    "settings.account.statePlaceholder": "उदा. मध्य प्रदेश",
    "settings.account.city": "शहर",
    "settings.account.cityPlaceholder": "उदा. भोपाल",
    "settings.account.socialLinks": "सोशल लिंक",

    // Appearance Settings
    "settings.appearance.title": "स्वरूप",
    "settings.appearance.subtitle": "थीम, पठनीयता और सुगमता प्राथमिकताएँ चुनें। बदलाव तुरंत लागू होते हैं।",
    "settings.appearance.theme": "थीम",
    "settings.appearance.themeLight": "लाइट",
    "settings.appearance.themeDark": "डार्क",
    "settings.appearance.themeSystem": "सिस्टम",
    "settings.appearance.themeScope": "यह विकल्प पूरे युवाक्षर प्लेटफ़ॉर्म पर तुरंत लागू होता है।",
    "settings.appearance.fontSize": "पठन फ़ॉन्ट आकार",
    "settings.appearance.fontSmall": "छोटा",
    "settings.appearance.fontMedium": "मध्यम",
    "settings.appearance.fontLarge": "बड़ा",
    "settings.appearance.readingWidth": "पठन चौड़ाई",
    "settings.appearance.widthStandard": "मानक",
    "settings.appearance.widthWide": "विस्तृत",
    "settings.appearance.readingScope": "फ़ॉन्ट आकार और चौड़ाई लेख पढ़ने के पृष्ठों पर लागू होते हैं।",
    "settings.appearance.previewLabel": "पठन पूर्वावलोकन",
    "settings.appearance.previewSample": "युवाक्षर स्वतंत्र हिंदी पत्रकारिता का डिजिटल मंच है। यह पूर्वावलोकन आपके चुने गए फ़ॉन्ट आकार और चौड़ाई को तुरंत दर्शाता है।",
    "settings.appearance.accessibility": "सुगमता",
    "settings.appearance.reducedMotion": "कम मोशन",
    "settings.appearance.reducedMotionDesc": "अनावश्यक एनिमेशन और ट्रांज़िशन सीमित करें।",
    "settings.appearance.highContrast": "उच्च कंट्रास्ट",
    "settings.appearance.highContrastDesc": "टेक्स्ट और बॉर्डर का कंट्रास्ट बढ़ाएँ।",
    "settings.appearance.savedSync": "खाते और इस डिवाइस पर सुरक्षित",

    // Language Settings
    "settings.language.title": "भाषा",
    "settings.language.subtitle": "प्लेटफ़ॉर्म इंटरफ़ेस की भाषा चुनें। प्रकाशित लेख अपनी मूल भाषा में ही दिखेंगे।",
    "settings.language.interfaceLabel": "इंटरफ़ेस भाषा",
    "settings.language.hiLabel": "हिंदी",
    "settings.language.hiDesc": "डिफ़ॉल्ट इंटरफ़ेस भाषा",
    "settings.language.enLabel": "English",
    "settings.language.enDesc": "इंटरफ़ेस अंग्रेज़ी में देखें",
    "settings.language.activeLabel": "सक्रिय भाषा",
    "settings.language.note": "भाषा बदलने से प्रकाशित समाचार, लेख, पत्रिका PDF या उपयोगकर्ता की लिखी सामग्री का अनुवाद नहीं होता।",
  },
  en: {
    // Nav Links
    "nav.home": "Home",
    "nav.news": "News",
    "nav.magazine": "Publications",
    "nav.expression": "Chaupal",
    "nav.workspace": "Workspace",
    "nav.dashboard": "Dashboard",
    "nav.admin": "Admin Console",
    "nav.submit": "Submit Article",
    "nav.search": "Search",
    "nav.about": "About",
    "nav.partners": "Partners",
    "nav.contact": "Contact",

    // Hero Section
    "hero.title": "Yuvakshar",
    "hero.tagline": "Youth Power, Knowledge and Nation Building",
    "hero.headline": "Give Voice to Your Thoughts",
    "hero.subheading": "The Hindi digital platform for youth, writers and thinkers",
    "hero.btnReadNews": "Read News",
    "hero.btnStartLearning": "Start Learning",

    // Ticker & Titles
    "ticker.label": "Bharat is Speaking",
    "title.featured": "Featured News & Articles",
    "title.magazine": "Publication Issues",
    "title.trending": "Trending Discussions",
    "title.career": "Career & Scholarships",
    "title.bento": "Knowledge Collection",

    // Magazine controls
    "mag.latest": "Latest Edition",
    "mag.read": "Read Magazine",
    "mag.download": "Download PDF",
    "mag.share": "Share Issue",
    "mag.archived": "Archived Editions",

    // Submit Article Form
    "submit.title": "Submit New Article",
    "submit.subtitle": "Share your thoughts, stories, or analysis in Hindi",
    "submit.labelTitle": "Title",
    "submit.labelType": "Submission Type",
    "submit.labelAuthor": "Author Name",
    "submit.labelContent": "Article Body",
    "submit.placeholderTitle": "Write your headline...",
    "submit.placeholderContent": "Start writing your article here...",
    "submit.btnSubmit": "Submit for Review",
    "submit.statusDraft": "Draft",
    "submit.statusReview": "Under Review",
    "submit.statusPublished": "Published",

    // Contact form
    "contact.title": "Contact Editorial Desk",
    "contact.name": "Full Name",
    "contact.email": "Email Address",
    "contact.mobile": "Mobile Number",
    "contact.category": "Contact Category",
    "contact.message": "Your Message",
    "contact.btnSend": "Send Message",

    // Settings — Unified Monolingual English
    "settings.title": "Settings",
    "settings.menuTitle": "Settings Menu",
    "settings.loginRequired": "Sign in required",
    "settings.loginDesc": "Please sign in to manage your settings.",
    "settings.backHome": "Back to Home",
    "settings.saveChanges": "Save Changes",
    "settings.saving": "Saving...",
    "settings.saved": "Settings saved",
    "settings.saveError": "Could not save settings. Please try again.",

    "settings.nav.account": "Account",
    "settings.nav.appearance": "Appearance",
    "settings.nav.notifications": "Notifications",
    "settings.nav.privacy": "Privacy & Data Rights",
    "settings.nav.language": "Language",
    "settings.nav.security": "Security",

    // Account Settings
    "settings.account.title": "Account",
    "settings.account.subtitle": "Manage your profile information and public identity.",
    "settings.account.incompleteTitle": "Incomplete Profile",
    "settings.account.incompleteDesc": "Please choose a username to continue using public profile features.",
    "settings.account.photo": "Profile Photo",
    "settings.account.displayName": "Display Name",
    "settings.account.displayNamePlaceholder": "Your full name",
    "settings.account.username": "Username",
    "settings.account.usernameRequired": "Username is required.",
    "settings.account.usernameTaken": "This username is already taken.",
    "settings.account.usernameAvailable": "This username is available.",
    "settings.account.publicProfile": "Your public profile",
    "settings.account.bio": "Biography",
    "settings.account.bioPlaceholder": "Write a short bio about yourself...",
    "settings.account.location": "Location",
    "settings.account.country": "Country",
    "settings.account.countryPlaceholder": "e.g. India",
    "settings.account.state": "State",
    "settings.account.statePlaceholder": "e.g. Madhya Pradesh",
    "settings.account.city": "City",
    "settings.account.cityPlaceholder": "e.g. Bhopal",
    "settings.account.socialLinks": "Social Links",

    // Appearance Settings
    "settings.appearance.title": "Appearance",
    "settings.appearance.subtitle": "Customize theme, reading comfort, and accessibility. Changes apply immediately.",
    "settings.appearance.theme": "Theme",
    "settings.appearance.themeLight": "Light",
    "settings.appearance.themeDark": "Dark",
    "settings.appearance.themeSystem": "System",
    "settings.appearance.themeScope": "Applies immediately across the Yuvakshar platform.",
    "settings.appearance.fontSize": "Reading Font Size",
    "settings.appearance.fontSmall": "Small",
    "settings.appearance.fontMedium": "Medium",
    "settings.appearance.fontLarge": "Large",
    "settings.appearance.readingWidth": "Reading Width",
    "settings.appearance.widthStandard": "Standard",
    "settings.appearance.widthWide": "Wide",
    "settings.appearance.readingScope": "Font size and reading width apply to article reading surfaces.",
    "settings.appearance.previewLabel": "Reading Preview",
    "settings.appearance.previewSample": "Yuvakshar is an independent Hindi digital journalism platform. This preview reflects your selected font size and reading width immediately.",
    "settings.appearance.accessibility": "Accessibility",
    "settings.appearance.reducedMotion": "Reduced Motion",
    "settings.appearance.reducedMotionDesc": "Minimize unnecessary animations and transitions.",
    "settings.appearance.highContrast": "High Contrast",
    "settings.appearance.highContrastDesc": "Increase contrast for text and borders.",
    "settings.appearance.savedSync": "Saved to your account and this device",

    // Language Settings
    "settings.language.title": "Language",
    "settings.language.subtitle": "Choose the interface language. Published content always stays in its original language.",
    "settings.language.interfaceLabel": "Interface Language",
    "settings.language.hiLabel": "हिंदी",
    "settings.language.hiDesc": "Default Hindi interface",
    "settings.language.enLabel": "English",
    "settings.language.enDesc": "Display interface in English",
    "settings.language.activeLabel": "Active language",
    "settings.language.note": "Changing the interface language does not auto-translate published news, articles, publication PDFs, or user-generated content.",
  },
};

const LanguageContext = createContext<LanguageContextProps | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("hi");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const saved = readStoredLocale();
    setLocaleState(saved);
    applyLocaleToDocument(saved);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === PREFERENCE_KEYS.locale && e.newValue) {
        const next = normalizeLocale(e.newValue);
        setLocaleState(next);
        applyLocaleToDocument(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const changeLocale = useCallback((newLocale: Locale) => {
    const next = normalizeLocale(newLocale);
    setLocaleState(next);
    applyLocaleToDocument(next);
  }, []);

  const translate = useCallback(
    (key: string): string => {
      return translations[locale][key] || translations.hi[key] || key;
    },
    [locale]
  );

  return (
    <LanguageContext.Provider value={{ locale, setLocale: changeLocale, t: translate, hydrated }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
