# Yuvakshar Transformation 2.0 — Canonical RBAC Permission Matrix

Aligned with database role hierarchy (`Founder`, `Admin`, `Editor`, `Member`, `Subscriber`).

| Capability | Founder | Admin | Editor | Member | Subscriber |
| --- | :---: | :---: | :---: | :---: | :---: |
| Read published public content | ✅ | ✅ | ✅ | ✅ | ✅ |
| Access `/admin` Newsroom CMS | ✅ | ✅ | ✅ | ❌ | ❌ |
| Create / edit / submit articles | ✅ | ✅ | ✅ | ❌ | ❌ |
| Publish articles (per CMS 2.0 matrix) | ✅ | ✅ | ✅ | ❌ | ❌ |
| Publish final Magazine issue | ✅ | ❌ | Delegated only | ❌ | ❌ |
| Delegate Magazine publisher | ✅ | ❌ | ❌ | ❌ | ❌ |
| Manage Users & Roles | ✅ | ✅ | ❌ | ❌ | ❌ |
| Read Contact Messages / Moderation Reports | ✅ | ✅ | ❌ | ❌ | ❌ |
| Manage Yuvakshar Ad Center (`/admin/cms/ads`) | ✅ | ✅ | ❌ | ❌ | ❌ |
| Read private advertiser CRM | ✅ | ✅ | ❌ | ❌ | ❌ |
| Read Governance Audit Logs | ✅ | Limited | ❌ | ❌ | ❌ |
| Record public ad impression/click (`POST /api/ads/event`) | Rate-limited RPC | Rate-limited RPC | Rate-limited RPC | Rate-limited RPC | Rate-limited RPC |
