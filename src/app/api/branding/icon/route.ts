import { createClient } from "@/utils/supabase/server";
import fs from "fs";
import path from "path";

export const revalidate = 3600;

const ALLOWED_ICON_SIZES = new Set([
  "16", "32", "48", "64", "72", "96", "120", "128", "144", "152", "180", "192", "256", "384", "512",
]);

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawSize = (searchParams.get("size") || "32").trim();
  const size = ALLOWED_ICON_SIZES.has(rawSize) ? rawSize : "32";

  try {
    const supabase = await createClient();
    const { data: iconsData } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "site_icons")
      .eq("is_public", true)
      .maybeSingle();

    const base64Data = iconsData?.value?.[size];
    if (typeof base64Data === "string" && base64Data.length < 2_000_000) {
      const base64Content = base64Data.includes(",") ? base64Data.split(",")[1] : base64Data;
      const buffer = Buffer.from(base64Content, "base64");
      // Validate PNG magic signature (89 50 4E 47)
      if (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      ) {
        return new Response(buffer, {
          headers: {
            "Content-Type": "image/png",
            "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
          },
        });
      }
    }
  } catch {
    // Fall back to static asset below
  }

  try {
    const publicDir = path.resolve(process.cwd(), "public");
    let targetPath = path.resolve(publicDir, `favicon-${size}x${size}.png`);
    let contentType = "image/png";

    if (!targetPath.startsWith(publicDir + path.sep) || !fs.existsSync(targetPath)) {
      targetPath = path.resolve(publicDir, "favicon.ico");
      contentType = "image/x-icon";
    }

    const buffer = fs.readFileSync(targetPath);
    return new Response(buffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
      },
    });
  } catch {
    const transparentPixel = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
      "base64"
    );
    return new Response(transparentPixel, {
      headers: { "Content-Type": "image/png" },
    });
  }
}
