import React from "react";
import AppHeader from "@/components/layout/AppHeader";
import Footer from "@/components/layout/Footer";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import GlobalCreateSheet from "@/components/layout/GlobalCreateSheet";
import PushPermissionPrompt from "@/components/notifications/PushPermissionPrompt";
import PublicChromeGate from "@/components/layout/PublicChromeGate";
import { GlobalNotificationProvider } from "@/hooks/useGlobalNotifications";
import { getCachedPublicCategories } from "@/lib/queries/publicContent";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const categories = await getCachedPublicCategories();

  return (
    <GlobalNotificationProvider>
      <PublicChromeGate>
        <AppHeader categories={categories} />
      </PublicChromeGate>
      {children}
      <PublicChromeGate>
        <Footer />
        <MobileBottomNav />
        <PushPermissionPrompt />
      </PublicChromeGate>
      <GlobalCreateSheet />
    </GlobalNotificationProvider>
  );
}
