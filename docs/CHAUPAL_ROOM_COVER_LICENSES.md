# Chaupal Discussion Room Cover Photography — Licensing & Asset Register

All 12 active discussion rooms in `public.chaupal_rooms` now have unique, authentic editorial photographs sourced from **Wikimedia Commons**, verified for open reuse licensing, downloaded into `public/images/chaupal-rooms/<slug>/`, cropped cleanly to **16:9**, and optimized into responsive WebP variants (`320w`, `480w`, `640w`, `960w`).

Zero AI-generated images, zero abstract graphical placeholders, zero hotlinked third-party URLs, and zero duplicate covers are used.

## Source & License Register

| # | Room Title (HI) | Slug | Production Room UUID | Photographer / Creator | License | Attribution Required | Source URL |
|---|---|---|---|---|---|---|---|
| 1 | पर्यावरण | `environment` | `4f5721c3-cb22-42b0-b17d-156e04512af8` | Timothy A. Gonsalves | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (author + license + link; share-alike for derivatives) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Mist_Mountains_Courtallam_TN_Jan22_R16_05490.jpg) |
| 2 | विज्ञान और तकनीक | `science-technology` | `409e257d-1d28-406a-ab9c-890684fcb31f` | Sayantan Mondal | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (author + license + link; share-alike for derivatives) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Main_Building,_Indian_Institute_of_Science,_Bangalore,_Karnataka,_India_(2017).jpg) |
| 3 | इतिहास और दर्शन | `history-philosophy` | `895593a4-a73b-4cec-88cb-13bd9afe55ed` | Sumitsurai | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (author + license + link; share-alike for derivatives) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Temple_12_-_Nalanda_Mahavihara_(21).jpg) |
| 4 | पत्रकारिता और मीडिया | `journalism-media` | `757edc29-3c2f-4a91-937f-a55a912e576e` | Subhashish Panigrahi | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (author + license + link; share-alike for derivatives) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Offset_printers_in_Sambad_Press_in_Bhubaneswar,_Odisha,_India.jpg) |
| 5 | स्थानीय और ग्रामीण मुद्दे | `local-rural` | `731901f8-9f92-4e83-b5a2-1d9aa803e489` | Yann | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (author + license + link; share-alike for derivatives) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Ploughing_paddy_field_with_oxen,_Umaria_district,_MP,_India.jpg) |
| 6 | अर्थव्यवस्था | `economy` | `929b7272-a30d-4a0d-8e4a-198a997d659c` | BSEINDIA | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | Yes (author + license + link; share-alike for derivatives) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:BSE_building_at_Dalal_Street.JPG) |
| 7 | शिक्षा और शोध | `education-research` | `e8527b24-6d58-49d3-a2ff-60df87307495` | CaptainSI | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (author + license + link; share-alike for derivatives) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:National_Library_Kolkata_2017.jpg) |
| 8 | समाज और विकास | `society-development` | `03cfa7a4-6ce5-4ff4-bec5-159143af046f` | Rutiknatekar | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (author + license + link; share-alike for derivatives) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Mumbai_Bandra-Worli_Sea_Link.jpg) |
| 9 | अंतर्राष्ट्रीय संबंध | `international-relations` | `494391d0-3eff-4f5d-946c-7498be2d0a01` | Mojnsen | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (author + license + link; share-alike for derivatives) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:United_Nations_General_Assembly_2024.jpg) |
| 10 | साहित्य और संस्कृति | `literature-culture` | `567e38ce-f289-410f-bf35-840b566f9612` | Geonuch | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (author + license + link; share-alike for derivatives) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Bookshelves_in_Faculty_of_Arts_Library,_Chulalongkorn_University.jpg) |
| 11 | संविधान और विधि | `constitution-law` | `04393601-d6b2-4636-a7d5-7a28feea7739` | Yercaud-elango | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | Yes (author + license + link) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Madras_High_Court-3-North_fort_road-chennai-India.jpg) |
| 12 | राजनीति और शासन | `politics-governance` | `4cca221a-88d9-4adf-bf03-54256a2894a7` | Nikhilb239 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (author + license + link; share-alike for derivatives) | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Sansad_Bhavan,_Delhi,_BNK.jpg) |

## Responsive WebP Optimization Summary

Every asset is cropped to exact **16:9** (`320×180`, `480×270`, `640×360`, `960×540`) and served from `/images/chaupal-rooms/<slug>/<width>w.webp` with immutable CDN caching (`public, max-age=31536000, immutable` from `next.config.ts`).

| Slug | 320w | 480w | 640w | 960w |
|---|---|---|---|---|
| `environment` | 6.5 KB | 13.4 KB | 26.3 KB | 58.8 KB |
| `science-technology` | 9.6 KB | 19.5 KB | 37.0 KB | 83.3 KB |
| `history-philosophy` | 17.4 KB | 39.5 KB | 78.4 KB | 176.7 KB |
| `journalism-media` | 14.6 KB | 28.4 KB | 51.4 KB | 106.5 KB |
| `local-rural` | 16.2 KB | 36.8 KB | 71.3 KB | 161.9 KB |
| `economy` | 13.2 KB | 27.2 KB | 49.5 KB | 102.2 KB |
| `education-research` | 10.3 KB | 23.4 KB | 45.8 KB | 101.6 KB |
| `society-development` | 10.1 KB | 21.9 KB | 43.0 KB | 98.9 KB |
| `international-relations` | 14.1 KB | 27.1 KB | 47.7 KB | 101.2 KB |
| `literature-culture` | 13.3 KB | 25.9 KB | 45.5 KB | 91.2 KB |
| `constitution-law` | 9.2 KB | 18.7 KB | 34.7 KB | 75.1 KB |
| `politics-governance` | 9.8 KB | 19.7 KB | 37.2 KB | 80.4 KB |

## Migration 070 Status (Owner Action Required)

- **Not applied to production** (`fbvffiotmlxypxmtlrsz`), per policy.
- `public.chaupal_rooms` currently stores `id, title, description, type, created_at, updated_at`.
- Until Migration 070 (`supabase/migrations/20261230000002_070_chaupal_room_metadata.sql`) is explicitly approved and applied, `getDiscussionRooms()` transparently serves the verified editorial photos from `ROOM_PHOTO_COVERS` in `src/lib/chaupal/roomVisuals.ts`.
- Once Migration 070 is applied, run `docs/sql/migration_070_room_covers_backfill.sql` to persist the metadata into `public.chaupal_rooms` so authorized admins can replace any cover via CMS. Any future non-null `cover_image_url` in the database automatically takes precedence over the bundled photo.
