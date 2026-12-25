import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";

export const runtime = "edge";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "edition";
  const label = (searchParams.get("label") || "युवाक्षर पत्रिका").slice(0, 80);
  const page = (searchParams.get("page") || "1").replace(/[^0-9]/g, "").slice(0, 4) || "1";
  const quote = (searchParams.get("q") || "").replace(/\s+/g, " ").trim().slice(0, 260);

  if (type === "quote" && quote) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "1200px",
            height: "630px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            backgroundColor: "#FAF6EE",
            padding: "64px 72px",
            border: "14px solid #EDE3D0",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ fontSize: 28, fontWeight: 700, color: "#C2410C", letterSpacing: "0.08em" }}>
              युवाक्षर पत्रिका
            </div>
            <div style={{ fontSize: 22, color: "#78716C" }}>{label}</div>
          </div>

          <div
            style={{
              fontSize: quote.length > 150 ? 32 : 40,
              lineHeight: 1.5,
              color: "#1C1917",
              fontWeight: 600,
              display: "flex",
              borderLeft: "6px solid #C2410C",
              paddingLeft: "28px",
            }}
          >
            “{quote}”
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 22, color: "#57534E" }}>
            <span>पृष्ठ {page}</span>
            <span>yuvakshar.tech</span>
          </div>
        </div>
      ),
      { width: 1200, height: 630 }
    );
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: "#FAF6EE",
          border: "14px solid #EDE3D0",
          padding: "60px",
        }}
      >
        <div style={{ fontSize: 32, fontWeight: 700, color: "#C2410C", marginBottom: 24 }}>
          युवाक्षर डिजिटल पत्रिका
        </div>
        <div style={{ fontSize: 64, fontWeight: 800, color: "#1C1917", textAlign: "center", marginBottom: 20 }}>
          {label}
        </div>
        <div style={{ fontSize: 26, color: "#57534E" }}>
          www.yuvakshar.tech/magazine
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
