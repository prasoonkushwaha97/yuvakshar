# YUVAKSHAR — Apex Domain SSL Remediation Plan (`yuvakshar.tech`)

- **Inspection Date**: 2026-12-25 (UTC)
- **Vercel Project**: `yuvakshar` (`prj_wfJg2X9cBdzNqS8u5TkIvNXAdCob`)
- **Primary Canonical Domain**: `https://www.yuvakshar.tech`
- **Apex Domain**: `yuvakshar.tech` (configured to `308` redirect to `www.yuvakshar.tech`)

## Proven Root Cause (Live Read-Only Evidence)

1. **Vercel `get_domain_config` returned `misconfigured: true`**:
   - External DNS nameservers (Orderbox / registrar DNS):
     - `cont603385.venus.orderbox-dns.com`
     - `cont603385.mercury.orderbox-dns.com`
     - `cont603385.mars.orderbox-dns.com`
     - `cont603385.earth.orderbox-dns.com`
   - Current live `dig` DNS records:
     - `yuvakshar.tech. IN A 76.76.21.21` (Vercel legacy rank-2 IP)
     - **`yuvakshar.tech. IN AAAA 2400:6180:0:d0::e08:a001`** ← **CONFLICT (`type: "AAAA"`)!** Not a Vercel IPv6 address (connection to port 443 fails over IPv6).
     - `www.yuvakshar.tech. IN CNAME cname.vercel-dns.com.` (healthy; resolves to `76.76.21.61` / `66.33.60.130`).
2. **Vercel `list_certs` confirmed ZERO cert for `yuvakshar.tech`**:
   - Only 2 certificates exist (`cert_YTBfLNL0krzm038ZHFdka9Yi` valid Dec 15, 2026 – Mar 15, 2027, and older `cert_Ou2FRkv5dC2H6DPkG7UhOlsT`), **both covering ONLY `CN/SAN = www.yuvakshar.tech`**.
3. **Live TLS & HTTP probes**:
   - `http://yuvakshar.tech/` → `308 Permanent Redirect` to `https://yuvakshar.tech/`.
   - `curl -4 -I https://yuvakshar.tech/` → `curl: (60) SSL: no alternative certificate subject name matches target host name 'yuvakshar.tech'`.
   - `curl -6 -I https://yuvakshar.tech/` → `curl: (7) Failed to connect to yuvakshar.tech port 443`.
   - Result: Any visitor typing `yuvakshar.tech` or clicking `http://yuvakshar.tech` hits a **browser TLS certificate error**.

## Exact Remediation Steps (Requires Owner Approval — External DNS Change)

1. **Back up current DNS zone records** in Orderbox / registrar DNS panel (export or screenshot all `A`, `AAAA`, `CNAME`, `MX`, `TXT` records).
2. **Delete the conflicting IPv6 record** at the registrar DNS (`orderbox-dns.com`):
   - Remove: `Host: @` (or `yuvakshar.tech`), `Type: AAAA`, `Value: 2400:6180:0:d0::e08:a001`.
3. **(Recommended while editing DNS) Update the apex `A` record** from legacy rank-2 `76.76.21.21` to Vercel's rank-1 IP:
   - `Host: @`, `Type: A`, `Value: 216.198.79.1` (keep TTL `300`–`3600s` for quick rollback; `76.76.21.21` still works temporarily if you prefer minimal change).
4. **Do NOT modify `www` `CNAME`** (`cname.vercel-dns.com.`), `MX`, or email `TXT` records (SPF/DKIM/DMARC).
5. **Verify DNS propagation** (usually 5–30 minutes):
   ```bash
   dig +short yuvakshar.tech A       # Expect 216.198.79.1 (or 76.76.21.21)
   dig +short yuvakshar.tech AAAA    # Expect EMPTY output
   ```
6. **Trigger/Verify Vercel Certificate Issuance**:
   - In Vercel Dashboard → Project `yuvakshar` → Settings → Domains → click **Refresh** next to `yuvakshar.tech`.
   - Confirm `misconfigured: false` and valid Let's Encrypt certificate covering `yuvakshar.tech`.
7. **Post-Fix Verification**:
   ```bash
   curl -sS -I https://yuvakshar.tech/
   # Expect: HTTP/2 308 -> Location: https://www.yuvakshar.tech/
   curl -sS -I https://www.yuvakshar.tech/
   # Expect: HTTP/2 200
   openssl s_client -servername yuvakshar.tech -connect yuvakshar.tech:443 </dev/null 2>/dev/null | openssl x509 -noout -ext subjectAltName
   # Expect: DNS:yuvakshar.tech
   ```

## Rollback
If anything unexpected occurs, re-add the previous DNS record snapshot in Orderbox DNS. Note that re-adding `2400:6180:0:d0::e08:a001` only restores the broken pre-fix state (it refuses TCP/443).
