import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  COLLABORATION_TYPE_OPTIONS,
  KAALCHAKRA_PARTNER_FALLBACK,
  getCollaborationLabel,
  normalizePartnerStatus,
  sanitizeSvgContent,
  slugifyPartnerName,
  validatePartnerLogoUrl,
  validatePartnerWebsiteUrl,
} from "../src/lib/partners/types.ts";

const read = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");

test("Kaalchakra authentic identity and 4 collaboration areas are preserved", () => {
  assert.equal(KAALCHAKRA_PARTNER_FALLBACK.name, "कालचक्र");
  assert.equal(KAALCHAKRA_PARTNER_FALLBACK.slug, "kaalchakra");
  assert.equal(KAALCHAKRA_PARTNER_FALLBACK.tagline, "खबर नहीं, हकीकत");
  assert.equal(KAALCHAKRA_PARTNER_FALLBACK.logoUrl, "/images/partners/kaalchakra-logo.svg");
  assert.equal(KAALCHAKRA_PARTNER_FALLBACK.websiteUrl, "https://www.thekaalchakra.com/hindi");
  assert.equal(KAALCHAKRA_PARTNER_FALLBACK.collaborationTypes.length, 4);
  assert.deepEqual(
    KAALCHAKRA_PARTNER_FALLBACK.collaborationTypes.map((id) => getCollaborationLabel(id, "hi")),
    [
      "मीडिया सहयोग",
      "सामग्री सहयोग",
      "संयुक्त संपादकीय परियोजनाएँ",
      "जनहित संवाद",
    ]
  );
  assert.ok(COLLABORATION_TYPE_OPTIONS.length >= 4);
});

test("Partner URL validators accept safe links and reject dangerous protocols", () => {
  assert.equal(validatePartnerWebsiteUrl("https://www.thekaalchakra.com/hindi").valid, true);
  assert.equal(validatePartnerWebsiteUrl("").valid, true);
  assert.equal(validatePartnerWebsiteUrl("javascript:alert(1)").valid, false);
  assert.equal(validatePartnerWebsiteUrl("data:text/html,xss").valid, false);

  assert.equal(validatePartnerLogoUrl("/images/partners/kaalchakra-logo.svg").valid, true);
  assert.equal(validatePartnerLogoUrl("//evil.com/x.svg").valid, false);
  assert.equal(validatePartnerLogoUrl("javascript:alert(1)").valid, false);
});

test("SVG sanitizer rejects DOCTYPE/ENTITY and strips scripts, foreignObject, event handlers, and unsafe URIs", () => {
  const safe = sanitizeSvgContent('<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#f97316"/></svg>');
  assert.equal(safe.ok, true);
  assert.match(safe.svg, /<circle/);

  const xxe = sanitizeSvgContent('<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg></svg>');
  assert.equal(xxe.ok, false);

  const xss = sanitizeSvgContent(
    '<svg onload="alert(1)"><script>alert(2)</script><foreignObject>hi</foreignObject><a href="javascript:alert(3)"><rect width="10" height="10" onclick="bad()"/></a></svg>'
  );
  assert.equal(xss.ok, true);
  assert.equal(/script|onload|onclick|foreignObject|javascript:/i.test(xss.svg), false);
});

test("slugifyPartnerName and normalizePartnerStatus work cleanly", () => {
  assert.equal(slugifyPartnerName("  Kaalchakra Media!  "), "kaalchakra-media");
  assert.ok(slugifyPartnerName("कालचक्र").startsWith("partner-"));
  assert.equal(normalizePartnerStatus("draft"), "draft");
  assert.equal(normalizePartnerStatus("archived"), "archived");
  assert.equal(normalizePartnerStatus("invalid"), "published");
});

test("Public /partners showcase uses minimal unified logo-first surface, Poppins ExtraBold, full-card link, and compact invitation", () => {
  const showcase = read("src/components/partners/PartnerShowcase.tsx");
  const page = read("src/app/(public)/partners/page.tsx");
  // No legacy navy, emoji, checkmarks, mailto, descriptions, collaboration rows, or domain CTA text
  assert.equal(showcase.includes("#151B2B"), false);
  assert.equal(showcase.includes("🌐"), false);
  assert.equal(showcase.includes("mailto:"), false);
  assert.equal(showcase.includes("<Check"), false);
  assert.equal(showcase.includes("getCollaborationLabel"), false);
  assert.equal(showcase.includes("partner.descriptionHi"), false);
  assert.equal(showcase.includes("partner.descriptionEn"), false);
  assert.equal(showcase.includes("<span>{isEn ? \"Official Website\" : \"आधिकारिक वेबसाइट\"}</span>"), false);
  assert.equal(showcase.includes("आधिकारिक वेबसाइट देखें"), false);
  assert.equal(showcase.includes("thekaalchakra.com"), false);
  assert.match(showcase, /aria-label=\{ariaLabel\}/);
  // Required logo-first unified composition
  assert.match(showcase, /Poppins\(/);
  assert.match(showcase, /subsets:\s*\["latin",\s*"devanagari"\]/);
  assert.match(showcase, /weight:\s*\["800"\]/);
  assert.match(showcase, /object-contain/);
  assert.match(showcase, /target="_blank"/);
  assert.match(showcase, /rel="noopener noreferrer"/);
  assert.match(showcase, /ArrowUpRight/);
  assert.match(showcase, /href="\/contact\?category=advertising_collaboration"/);
  assert.match(showcase, /क्या आपका संस्थान युवाक्षर के साथ सहयोग करना चाहता है\?/);
  assert.match(showcase, /सहयोग के लिए संपर्क करें/);
  assert.match(showcase, /max-w-\[580px\]/);
  assert.match(showcase, /lg:w-\[240px\] lg:h-\[240px\]/);
  assert.match(showcase, /lg:text-\[68px\]/);
  assert.match(showcase, /motion-reduce:transition-none/);
  assert.match(page, /getPublicPartners/);
  assert.match(page, /canonical: "https:\/\/www\.yuvakshar\.tech\/partners"/);
});

test("/contact honors ?category= deep-link and PushPermissionPrompt excludes /partners", () => {
  const contact = read("src/app/(public)/contact/page.tsx");
  const prompt = read("src/components/notifications/PushPermissionPrompt.tsx");
  assert.match(contact, /new URLSearchParams\(window\.location\.search\)\.get\("category"\)/);
  assert.match(prompt, /pathname === "\/partners"/);
});

test("partnerActions enforces founder/admin RBAC, published-only public reads, and SVG sanitization", () => {
  const actions = read("src/lib/actions/partnerActions.ts");
  assert.match(actions, /\.eq\("is_active", true\)\s*\.eq\("status", "published"\)/);
  assert.match(actions, /hasAnyRole\(\["founder", "admin"\]\)/);
  assert.match(actions, /sanitizeSvgContent/);
  assert.match(actions, /PARTNER_LOGO_BUCKET = "yuvakshar-media"/);
  assert.match(actions, /logGovernanceAction/);
});

test("Migration 071 extends existing public.partners additively with RLS and rollback SQL", () => {
  const sql = read("supabase/migrations/20261230000003_071_partners_editorial_schema.sql");
  assert.match(sql, /ALTER TABLE public\.partners/);
  assert.match(sql, /partners_status_check/);
  assert.match(sql, /is_active = true AND status = 'published'/);
  assert.match(sql, /auth_has_any_role\(ARRAY\['founder'::text, 'admin'::text\]\)/);
  assert.match(sql, /ON CONFLICT \(slug\)/);
  assert.match(sql, /ROLLBACK SQL/);
});
