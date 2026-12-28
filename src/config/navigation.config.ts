import { 
  Home, 
  Newspaper, 
  BookOpen, 
  MessageSquare, 
  Info, 
  Bookmark,
  Bell,
  Settings,
  LogOut,
  User,
  Handshake,
  LayoutDashboard,
} from "lucide-react";

export interface NavigationLink {
  labelHi: string;
  labelEn: string;
  href: string;
  icon: any;
  subLinks?: {
    labelHi: string;
    labelEn: string;
    href: string;
  }[];
}

export const primaryLinks: NavigationLink[] = [
  { labelHi: "मुख्य पृष्ठ", labelEn: "Home", href: "/", icon: Home },
  { 
    labelHi: "समाचार", 
    labelEn: "News", 
    href: "/current-affairs", 
    icon: Newspaper,
    // Note: The categories from DB will be injected into this array in the layout
    subLinks: [
      { labelHi: "सभी समाचार", labelEn: "All News", href: "/current-affairs" }
    ]
  },
  { 
    labelHi: "प्रकाशन", 
    labelEn: "Publications", 
    href: "/publications", 
    icon: BookOpen,
    subLinks: [
      { labelHi: "सभी प्रकाशन", labelEn: "All Publications", href: "/publications" },
      { labelHi: "पत्रिका", labelEn: "Magazines", href: "/publications?category=magazine" },
      { labelHi: "विशेषांक", labelEn: "Special Issues", href: "/publications?category=special_issue" }
    ]
  },
  { 
    labelHi: "चौपाल", 
    labelEn: "Chaupal", 
    href: "/community", 
    icon: MessageSquare,
    subLinks: [
      { labelHi: "मुख्य चौपाल", labelEn: "Main Chaupal", href: "/community" },
      { labelHi: "चर्चा कक्ष", labelEn: "Discussion Rooms", href: "/community/discussion" },
      { labelHi: "मेरी पोस्ट और ड्राफ्ट", labelEn: "My Posts & Drafts", href: "/community/my-posts" },
      { labelHi: "बुकमार्क", labelEn: "Bookmarks", href: "/community/bookmarks" },
      { labelHi: "प्रशासनिक सहायता", labelEn: "Support", href: "/community/support" }
    ]
  },
  { labelHi: "हमारे बारे में", labelEn: "About", href: "/about", icon: Info },
  { labelHi: "हमारे सहयोगी", labelEn: "Partners", href: "/partners", icon: Handshake },
  // { labelHi: "संपर्क करें", labelEn: "Contact", href: "/contact", icon: Mail } // Usually moved to footer
];

export const profileActions = [
  { labelHi: "न्यूज़रूम प्रबंधन", labelEn: "Newsroom CMS", href: "/admin", icon: LayoutDashboard, staffOnly: true },
  { labelHi: "मेरी प्रोफ़ाइल", labelEn: "My Profile", href: "/u", icon: User },
  { labelHi: "बुकमार्क", labelEn: "Bookmarks", href: "/bookmarks", icon: Bookmark },
  { labelHi: "सूचनाएँ", labelEn: "Notifications", href: "/notifications", icon: Bell },
  { labelHi: "सेटिंग्स", labelEn: "Settings", href: "/settings", icon: Settings },
  { labelHi: "लॉग आउट", labelEn: "Logout", href: "#logout", icon: LogOut, isDanger: true }
];

export const bottomNavLinks = [
  { labelHi: "मुख्य", labelEn: "Home", href: "/", icon: Home },
  { labelHi: "समाचार", labelEn: "Samachar", href: "/current-affairs", icon: Newspaper },
  { labelHi: "प्रकाशन", labelEn: "Publications", href: "/publications", icon: BookOpen },
  { labelHi: "चौपाल", labelEn: "Chaupaal", href: "/community", icon: MessageSquare }
];
