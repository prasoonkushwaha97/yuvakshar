import React from "react";
import NotificationCentre from "@/components/notifications/NotificationCentre";

export const metadata = {
  title: "सूचना केंद्र | युवाक्षर",
  description: "आपकी सभी समाचार, पत्रिका, चौपाल, संपादकीय और खाता सूचनाएँ एक स्थान पर।",
  robots: { index: false, follow: false },
};

export default function NotificationsPage() {
  return (
    <main className="min-h-screen bg-[#FDFCF7] dark:bg-[#0B0F19] pb-20">
      <NotificationCentre />
    </main>
  );
}
