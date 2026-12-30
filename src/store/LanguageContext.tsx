"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  PREFERENCE_KEYS,
  applyLocaleToDocument,
  normalizeLocale,
  readStoredLocale,
  type AppLocale,
} from "@/lib/preferences/userPreferences";
import {
  CATEGORY_TRANSLATIONS_EN,
  CATEGORY_TRANSLATIONS_HI,
  getLocalizedCategoryLabel,
  type CategoryLike,
} from "@/lib/i18n/categories";

type Locale = AppLocale;

interface LanguageContextProps {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string) => string;
  getCategoryLabel: (input: string | CategoryLike | null | undefined, fallback?: string) => string;
  hydrated: boolean;
}

const translations: Record<Locale, Record<string, string>> = {
  hi: {
    ...CATEGORY_TRANSLATIONS_HI,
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

    // Header, Mobile Nav & Footer
    "header.write": "लिखें",
    "header.searchAria": "खोज खोलें",
    "header.themeAria": "थीम बदलें",
    "header.profileAria": "प्रोफ़ाइल विकल्प खोलें",
    "header.homeAria": "युवाक्षर मुख्य पृष्ठ",
    "mobileNav.aria": "मोबाइल मुख्य नेविगेशन",
    "mobileNav.createChaupal": "चौपाल में नई प्रस्तुति बनाएँ",
    "mobileNav.create": "नई सामग्री बनाएँ",
    "footer.tagline": "लेखन, चिंतन और परिवर्तन",
    "footer.about": "परिचय",
    "footer.partners": "सहयोगी",
    "footer.contact": "संपर्क करें",
    "footer.news": "समाचार",
    "footer.currentAffairs": "समसामयिकी",
    "footer.publications": "प्रकाशन",
    "footer.chaupal": "चौपाल",
    "footer.editorialPolicy": "संपादकीय नीति",
    "footer.advertisingPolicy": "विज्ञापन नीति",
    "footer.privacyPolicy": "गोपनीयता नीति",
    "footer.terms": "नियम एवं शर्तें",
    "footer.copyright": "युवाक्षर। भारत के युवाओं के लिए समर्पित।",
    "footer.nav1": "संस्थान लिंक",
    "footer.nav2": "मुख्य अनुभाग",
    "footer.nav3": "नीतियाँ",

    // Profile Tabs
    "profile.tab.articles": "लेख",
    "profile.tab.drafts": "प्रारूप",
    "profile.tab.bookmarks": "बुकमार्क",
    "profile.tab.about": "परिचय",

    // Notifications Settings
    "settings.notif.title": "सूचना प्राथमिकताएँ",
    "settings.notif.subtitle": "मोबाइल, ब्राउज़र पुश और इन-ऐप सूचनाओं को अपनी पसंद के अनुसार नियंत्रित करें।",
    "settings.notif.pushTitle": "मोबाइल एवं ब्राउज़र पुश सूचनाएँ",
    "settings.notif.pushDesc": "वेबसाइट बंद रहने पर भी महत्वपूर्ण समाचार, प्रकाशन और चयनित अपडेट सीधे अपने डिवाइस पर पाएँ।",
    "settings.notif.pushEnable": "चालू करें",
    "settings.notif.pushDisable": "बंद करें",
    "settings.notif.pushEnabledMsg": "इस डिवाइस पर पुश सूचनाएँ सफलतापूर्वक चालू हो गईं।",
    "settings.notif.pushDisabledMsg": "इस डिवाइस पर पुश सूचनाएँ बंद कर दी गई हैं।",
    "settings.notif.pushErrorMsg": "पुश सूचनाएँ चालू नहीं हो सकीं।",
    "settings.notif.pushBlocked": "आपके ब्राउज़र में सूचनाएँ अवरुद्ध हैं। चालू करने के लिए ब्राउज़र के एड्रेस बार में ताला आइकन → Permissions → Notifications को Allow करें।",
    "settings.notif.coreControls": "मुख्य नियंत्रण",
    "settings.notif.inApp": "इन-ऐप सूचनाएँ",
    "settings.notif.inAppDesc": "वेबसाइट के सूचना बेल और सूचना केंद्र में ऐच्छिक अपडेट दिखाएँ।",
    "settings.notif.categories": "ऐच्छिक सूचना श्रेणियाँ",
    "settings.notif.news": "समाचार एवं ब्रेकिंग न्यूज़",
    "settings.notif.newsDesc": "महत्वपूर्ण समाचार घोषणाएँ, विशेष रिपोर्ट और प्रकाशित सुधार।",
    "settings.notif.magazine": "नए प्रकाशन",
    "settings.notif.magazineDesc": "नए प्रकाशित ई-पत्रिका अंक और विशेष संस्करण।",
    "settings.notif.chaupal": "चौपाल गतिविधियाँ, टिप्पणियाँ एवं चर्चाएँ",
    "settings.notif.chaupalDesc": "आपकी चर्चाओं पर नई टिप्पणियाँ, उत्तर और सक्रिय चर्चाएँ।",
    "settings.notif.mentions": "उल्लेख",
    "settings.notif.mentionsDesc": "जब कोई सदस्य किसी चर्चा या टिप्पणी में आपका उल्लेख करे।",
    "settings.notif.bookmarks": "बुकमार्क सामग्री गतिविधि",
    "settings.notif.bookmarksDesc": "आपके द्वारा बुकमार्क की गई चर्चाओं, लेखों या प्रकाशनों पर नई गतिविधि।",
    "settings.notif.reposts": "रीपोस्ट और संबद्ध चर्चाएँ",
    "settings.notif.repostsDesc": "आपके लेखों या बुकमार्क किए गए समाचारों पर शुरू हुई चौपाल चर्चाएँ।",
    "settings.notif.editorial": "संपादकीय सूचनाएँ",
    "settings.notif.editorialDesc": "आपके प्रस्तुत लेखों की समीक्षा, संशोधन और प्रकाशन संबंधी अपडेट।",
    "settings.notif.announcements": "महत्वपूर्ण घोषणाएँ",
    "settings.notif.announcementsDesc": "मंच की महत्वपूर्ण सामुदायिक एवं नीति संबंधी घोषणाएँ।",
    "settings.notif.quietTitle": "शांत समय व आवृत्ति",
    "settings.notif.quietStart": "शांत समय प्रारंभ",
    "settings.notif.quietEnd": "शांत समय समाप्ति",
    "settings.notif.freqImmediate": "तत्काल वितरण",
    "settings.notif.freqDigest": "समेकित सारांश",
    "settings.notif.essentialTitle": "आवश्यक सूचनाएँ:",
    "settings.notif.essentialDesc": "खाता सुरक्षा, मॉडरेशन निर्णय, चर्चा कक्ष प्रस्ताव स्थिति, अपील और प्रशासनिक सहायता संदेश हमेशा वितरित किए जाते हैं।",
    "settings.notif.saved": "प्राथमिकताएँ सुरक्षित हो गईं",

    // Privacy & Data Rights Settings
    "settings.privacy.title": "गोपनीयता एवं डेटा अधिकार",
    "settings.privacy.subtitle": "अपनी दृश्यता, सहमति, डेटा निर्यात और गोपनीयता अनुरोध प्रबंधित करें।",
    "settings.privacy.tab.visibility": "दृश्यता",
    "settings.privacy.tab.consent": "सहमति",
    "settings.privacy.tab.export": "डेटा निर्यात",
    "settings.privacy.tab.newRequest": "नया अनुरोध",
    "settings.privacy.tab.myRequests": "मेरे अनुरोध",
    "settings.privacy.profileVis": "प्रोफ़ाइल दृश्यता",
    "settings.privacy.activityVis": "गतिविधि दृश्यता",
    "settings.privacy.searchable": "खोज परिणामों में प्रोफ़ाइल दिखाएँ",
    "settings.privacy.searchableDesc": "अन्य उपयोगकर्ता आपकी सार्वजनिक प्रोफ़ाइल को खोज पाएँगे।",
    "settings.privacy.optPublic": "सार्वजनिक",
    "settings.privacy.optMembers": "केवल सदस्य",
    "settings.privacy.optPrivate": "निजी",
    "settings.privacy.saveVis": "दृश्यता सहेजें",
    "settings.privacy.exportTitle": "व्यक्तिगत डेटा डाउनलोड करें",
    "settings.privacy.exportDesc": "अपने खाते और गतिविधि की एक प्रति JSON या CSV फ़ॉर्मेट में तैयार करें।",
    "settings.privacy.exportJson": "JSON निर्यात करें",
    "settings.privacy.exportCsv": "CSV निर्यात करें",
    "settings.privacy.exportHistory": "पिछले निर्यात",
    "settings.privacy.download": "डाउनलोड करें",
    "settings.privacy.noExports": "अभी कोई डेटा निर्यात उपलब्ध नहीं है।",
    "settings.privacy.submitRequest": "अनुरोध भेजें",
    "settings.privacy.noRequests": "आपने अभी कोई गोपनीयता अनुरोध नहीं भेजा है।",
    "settings.privacy.cancel": "रद्द करें",
    "settings.privacy.contactLabel": "गोपनीयता संपर्क",
    "settings.privacy.migrationPending": "उन्नत गोपनीयता वर्कफ़्लो डेटाबेस माइग्रेशन की प्रतीक्षा में है।",

    // Security Settings
    "settings.security.title": "सुरक्षा",
    "settings.security.subtitle": "पासवर्ड, दो-चरणीय सत्यापन और सक्रिय सत्र सुरक्षित रूप से प्रबंधित करें।",
    "settings.security.passwordTitle": "पासवर्ड बदलें",
    "settings.security.newPassword": "नया पासवर्ड",
    "settings.security.confirmPassword": "पासवर्ड की पुष्टि करें",
    "settings.security.updatePassword": "पासवर्ड अपडेट करें",
    "settings.security.passwordUpdated": "पासवर्ड सफलतापूर्वक अपडेट हो गया।",
    "settings.security.passwordMismatch": "दोनों पासवर्ड मेल नहीं खाते।",
    "settings.security.mfaTitle": "दो-चरणीय सत्यापन",
    "settings.security.mfaDesc": "प्रमाणीकरण ऐप से अपने खाते के लिए अतिरिक्त सुरक्षा जोड़ें।",
    "settings.security.mfaSetup": "सत्यापन चालू करें",
    "settings.security.mfaActive": "सक्रिय",
    "settings.security.sessionsTitle": "लॉगआउट एवं सत्र नियंत्रण",
    "settings.security.logoutCurrent": "इस डिवाइस से लॉगआउट करें",
    "settings.security.logoutAll": "सभी डिवाइस से लॉगआउट करें",
    "settings.security.roleLabel": "वर्तमान भूमिका",

    // Advertising
    "ad.disclosure": "विज्ञापन",
  },
  en: {
    ...CATEGORY_TRANSLATIONS_EN,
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

    // Header, Mobile Nav & Footer
    "header.write": "Write",
    "header.searchAria": "Open search",
    "header.themeAria": "Toggle theme",
    "header.profileAria": "Open profile menu",
    "header.homeAria": "Yuvakshar home",
    "mobileNav.aria": "Mobile primary navigation",
    "mobileNav.createChaupal": "Create new Chaupal post",
    "mobileNav.create": "Create new content",
    "footer.tagline": "Writing, Reflection, and Change",
    "footer.about": "About",
    "footer.partners": "Partners",
    "footer.contact": "Contact",
    "footer.news": "News",
    "footer.currentAffairs": "Current Affairs",
    "footer.publications": "Publications",
    "footer.chaupal": "Chaupal",
    "footer.editorialPolicy": "Editorial Policy",
    "footer.advertisingPolicy": "Advertising Policy",
    "footer.privacyPolicy": "Privacy Policy",
    "footer.terms": "Terms & Conditions",
    "footer.copyright": "Yuvakshar. Dedicated to the youth of India.",
    "footer.nav1": "Organization links",
    "footer.nav2": "Primary sections",
    "footer.nav3": "Policies",

    // Profile Tabs
    "profile.tab.articles": "Articles",
    "profile.tab.drafts": "Drafts",
    "profile.tab.bookmarks": "Bookmarks",
    "profile.tab.about": "About",

    // Notifications Settings
    "settings.notif.title": "Notification Preferences",
    "settings.notif.subtitle": "Control mobile, browser push, and in-app notifications according to your preference.",
    "settings.notif.pushTitle": "Mobile & Browser Push Notifications",
    "settings.notif.pushDesc": "Receive important news, publications, and selected updates directly on your device even when the site is closed.",
    "settings.notif.pushEnable": "Enable",
    "settings.notif.pushDisable": "Disable",
    "settings.notif.pushEnabledMsg": "Push notifications have been enabled on this device.",
    "settings.notif.pushDisabledMsg": "Push notifications have been disabled on this device.",
    "settings.notif.pushErrorMsg": "Could not enable push notifications.",
    "settings.notif.pushBlocked": "Notifications are blocked in your browser. Click the lock icon in the address bar → Permissions → Notifications and select Allow.",
    "settings.notif.coreControls": "Core Controls",
    "settings.notif.inApp": "In-App Notifications",
    "settings.notif.inAppDesc": "Show optional updates in the website notification bell and notification centre.",
    "settings.notif.categories": "Optional Notification Categories",
    "settings.notif.news": "News & Breaking Updates",
    "settings.notif.newsDesc": "Important news announcements, special reports, and published corrections.",
    "settings.notif.magazine": "New Publications",
    "settings.notif.magazineDesc": "Newly published e-magazine issues and special editions.",
    "settings.notif.chaupal": "Chaupal Activity, Comments & Discussions",
    "settings.notif.chaupalDesc": "New comments, replies, and active discussions on your posts.",
    "settings.notif.mentions": "Mentions",
    "settings.notif.mentionsDesc": "When another member mentions you in a discussion or reply.",
    "settings.notif.bookmarks": "Bookmarked Content Activity",
    "settings.notif.bookmarksDesc": "New activity on discussions, articles, or publications you bookmarked.",
    "settings.notif.reposts": "Reposts & Linked Discussions",
    "settings.notif.repostsDesc": "Chaupal discussions started from your articles or bookmarked news.",
    "settings.notif.editorial": "Editorial Updates",
    "settings.notif.editorialDesc": "Review, revision, and publication updates for your submitted articles.",
    "settings.notif.announcements": "Important Announcements",
    "settings.notif.announcementsDesc": "Key platform, community, and policy announcements.",
    "settings.notif.quietTitle": "Quiet Hours & Frequency",
    "settings.notif.quietStart": "Quiet Hours Start",
    "settings.notif.quietEnd": "Quiet Hours End",
    "settings.notif.freqImmediate": "Immediate Delivery",
    "settings.notif.freqDigest": "Digest Summary",
    "settings.notif.essentialTitle": "Essential notifications:",
    "settings.notif.essentialDesc": "Account security, moderation decisions, discussion-room proposals, appeals, and administrative support messages are always delivered.",
    "settings.notif.saved": "Preferences saved",

    // Privacy & Data Rights Settings
    "settings.privacy.title": "Privacy & Data Rights",
    "settings.privacy.subtitle": "Manage your visibility, consent, data exports, and privacy requests.",
    "settings.privacy.tab.visibility": "Visibility",
    "settings.privacy.tab.consent": "Consent",
    "settings.privacy.tab.export": "Data Export",
    "settings.privacy.tab.newRequest": "New Request",
    "settings.privacy.tab.myRequests": "My Requests",
    "settings.privacy.profileVis": "Profile Visibility",
    "settings.privacy.activityVis": "Activity Visibility",
    "settings.privacy.searchable": "Show profile in search results",
    "settings.privacy.searchableDesc": "Other users will be able to find your public profile.",
    "settings.privacy.optPublic": "Public",
    "settings.privacy.optMembers": "Members Only",
    "settings.privacy.optPrivate": "Private",
    "settings.privacy.saveVis": "Save Visibility",
    "settings.privacy.exportTitle": "Download Personal Data",
    "settings.privacy.exportDesc": "Generate a copy of your account and activity in JSON or CSV format.",
    "settings.privacy.exportJson": "Export JSON",
    "settings.privacy.exportCsv": "Export CSV",
    "settings.privacy.exportHistory": "Previous Exports",
    "settings.privacy.download": "Download",
    "settings.privacy.noExports": "No data exports are available yet.",
    "settings.privacy.submitRequest": "Submit Request",
    "settings.privacy.noRequests": "You have not submitted any privacy requests yet.",
    "settings.privacy.cancel": "Cancel",
    "settings.privacy.contactLabel": "Privacy Contact",
    "settings.privacy.migrationPending": "Enhanced privacy workflows are awaiting database migration.",

    // Security Settings
    "settings.security.title": "Security",
    "settings.security.subtitle": "Securely manage your password, two-factor authentication, and active sessions.",
    "settings.security.passwordTitle": "Change Password",
    "settings.security.newPassword": "New Password",
    "settings.security.confirmPassword": "Confirm Password",
    "settings.security.updatePassword": "Update Password",
    "settings.security.passwordUpdated": "Password updated successfully.",
    "settings.security.passwordMismatch": "Passwords do not match.",
    "settings.security.mfaTitle": "Two-Factor Authentication",
    "settings.security.mfaDesc": "Add extra security to your account with an authenticator app.",
    "settings.security.mfaSetup": "Enable Verification",
    "settings.security.mfaActive": "Active",
    "settings.security.sessionsTitle": "Logout & Session Controls",
    "settings.security.logoutCurrent": "Sign Out This Device",
    "settings.security.logoutAll": "Sign Out All Devices",
    "settings.security.roleLabel": "Current Role",

    // Advertising
    "ad.disclosure": "Advertisement",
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

  const getCategoryLabel = useCallback(
    (input: string | CategoryLike | null | undefined, fallback = ""): string => {
      return getLocalizedCategoryLabel(input, locale, fallback);
    },
    [locale]
  );

  return (
    <LanguageContext.Provider
      value={{ locale, setLocale: changeLocale, t: translate, getCategoryLabel, hydrated }}
    >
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
