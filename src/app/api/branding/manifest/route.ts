import { NextResponse } from "next/server";
import { getPublicSupabaseClient } from "@/lib/supabasePublic";
import { safeHexColor } from "@/lib/security/safe";
import fs from "fs";
import path from "path";

export const revalidate = 3600;

export async function GET() {
  let version = "default";
  let primaryColor = "#EA580C";
  let backgroundColor = "#FFFFFF";

  const supabase = getPublicSupabaseClient();
  if (!supabase) {
    try {
      const defaultPath = path.join(process.cwd(), "public", "favicon.ico");
      const stat = fs.statSync(defaultPath);
      version = String(Math.floor(stat.mtimeMs));
    } catch {
      version = "default";
    }
  } else {
    try {
      const [iconsRes, appearanceRes] = await Promise.all([
        supabase.from("site_settings").select("value").eq("key", "site_icons").eq("is_public", true).maybeSingle(),
        supabase.from("site_settings").select("value").eq("key", "appearance_settings").eq("is_public", true).maybeSingle(),
      ]);

      const rawUpdatedAt = iconsRes.data?.value?.updated_at;
      if (rawUpdatedAt) {
        const parsedTime = new Date(rawUpdatedAt).getTime();
        if (Number.isFinite(parsedTime)) {
          version = String(parsedTime);
        }
      }

      if (appearanceRes.data?.value) {
        primaryColor = safeHexColor(appearanceRes.data.value.primary_color, primaryColor);
        backgroundColor = safeHexColor(appearanceRes.data.value.background_color, backgroundColor);
      }
    } catch {
      // Serve default manifest safely
    }
  }

  const iconSizes = [72, 96, 128, 144, 152, 192, 256, 384, 512];
  const manifest = {
    name: "युवाक्षर",
    short_name: "युवाक्षर",
    description: "युवाक्षर पर पढ़ें लेख, समाचार, विश्लेषण, संस्कृति, समाज और समसामयिक विषयों पर प्रामाणिक एवं विश्वसनीय हिंदी सामग्री।",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: backgroundColor,
    theme_color: primaryColor,
    icons: iconSizes.map((size) => ({
      src: `/api/branding/icon?size=${size}&v=${encodeURIComponent(version)}`,
      sizes: `${size}x${size}`,
      type: "image/png",
      purpose: "any maskable",
    })),
  };

  return NextResponse.json(manifest, {
    headers: {
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
      "Content-Type": "application/manifest+json",
    },
  });
}
