-- ============================================================================
-- PROPOSAL ONLY — DO NOT RUN UNTIL MIGRATION 070 IS APPROVED AND APPLIED
-- Backfills slug, display_order, cover_image_url, cover_alt, cover_credit,
-- and cover_source for the 12 existing production public.chaupal_rooms rows.
-- ============================================================================

UPDATE public.chaupal_rooms
SET
  slug = 'environment',
  display_order = 1,
  cover_image_url = '/images/chaupal-rooms/environment/640w.webp',
  cover_alt = 'तमिलनाडु के कोर्टल्लम में कोहरे से ढकी पश्चिमी घाट की हरियाली भरी पहाड़ियाँ',
  cover_credit = 'Timothy A. Gonsalves (CC BY-SA 4.0)',
  cover_source = 'Wikimedia Commons'
WHERE id = '4f5721c3-cb22-42b0-b17d-156e04512af8';

UPDATE public.chaupal_rooms
SET
  slug = 'science-technology',
  display_order = 2,
  cover_image_url = '/images/chaupal-rooms/science-technology/640w.webp',
  cover_alt = 'भारतीय विज्ञान संस्थान (IISc), बेंगलुरु का मुख्य शोध भवन',
  cover_credit = 'Sayantan Mondal (CC BY-SA 4.0)',
  cover_source = 'Wikimedia Commons'
WHERE id = '409e257d-1d28-406a-ab9c-890684fcb31f';

UPDATE public.chaupal_rooms
SET
  slug = 'history-philosophy',
  display_order = 3,
  cover_image_url = '/images/chaupal-rooms/history-philosophy/640w.webp',
  cover_alt = 'नालंदा महाविहार, बिहार के प्राचीन ईंट मंदिर और स्थापत्य अवशेष',
  cover_credit = 'Sumitsurai (CC BY-SA 4.0)',
  cover_source = 'Wikimedia Commons'
WHERE id = '895593a4-a73b-4cec-88cb-13bd9afe55ed';

UPDATE public.chaupal_rooms
SET
  slug = 'journalism-media',
  display_order = 4,
  cover_image_url = '/images/chaupal-rooms/journalism-media/640w.webp',
  cover_alt = 'भुवनेश्वर, ओडिशा के संवाद प्रेस में समाचार-पत्र छपाई की ऑफसेट मशीनें',
  cover_credit = 'Subhashish Panigrahi (CC BY-SA 4.0)',
  cover_source = 'Wikimedia Commons'
WHERE id = '757edc29-3c2f-4a91-937f-a55a912e576e';

UPDATE public.chaupal_rooms
SET
  slug = 'local-rural',
  display_order = 5,
  cover_image_url = '/images/chaupal-rooms/local-rural/640w.webp',
  cover_alt = 'उमरिया, मध्य प्रदेश में बैलों से धान के खेत जोतता किसान',
  cover_credit = 'Yann (CC BY-SA 4.0)',
  cover_source = 'Wikimedia Commons'
WHERE id = '731901f8-9f92-4e83-b5a2-1d9aa803e489';

UPDATE public.chaupal_rooms
SET
  slug = 'economy',
  display_order = 6,
  cover_image_url = '/images/chaupal-rooms/economy/640w.webp',
  cover_alt = 'दलाल स्ट्रीट, मुंबई स्थित बॉम्बे स्टॉक एक्सचेंज (BSE) का भवन',
  cover_credit = 'BSEINDIA (CC BY-SA 3.0)',
  cover_source = 'Wikimedia Commons'
WHERE id = '929b7272-a30d-4a0d-8e4a-198a997d659c';

UPDATE public.chaupal_rooms
SET
  slug = 'education-research',
  display_order = 7,
  cover_image_url = '/images/chaupal-rooms/education-research/640w.webp',
  cover_alt = 'भारत के राष्ट्रीय पुस्तकालय, कोलकाता का ऐतिहासिक परिसर',
  cover_credit = 'CaptainSI (CC BY-SA 4.0)',
  cover_source = 'Wikimedia Commons'
WHERE id = 'e8527b24-6d58-49d3-a2ff-60df87307495';

UPDATE public.chaupal_rooms
SET
  slug = 'society-development',
  display_order = 8,
  cover_image_url = '/images/chaupal-rooms/society-development/640w.webp',
  cover_alt = 'मुंबई का बांद्रा-वर्ली सी लिंक पुल और शहरी सार्वजनिक अवसंरचना',
  cover_credit = 'Rutiknatekar (CC BY-SA 4.0)',
  cover_source = 'Wikimedia Commons'
WHERE id = '03cfa7a4-6ce5-4ff4-bec5-159143af046f';

UPDATE public.chaupal_rooms
SET
  slug = 'international-relations',
  display_order = 9,
  cover_image_url = '/images/chaupal-rooms/international-relations/640w.webp',
  cover_alt = 'संयुक्त राष्ट्र महासभा सभागार का कूटनीतिक दृश्य',
  cover_credit = 'Mojnsen (CC BY-SA 4.0)',
  cover_source = 'Wikimedia Commons'
WHERE id = '494391d0-3eff-4f5d-946c-7498be2d0a01';

UPDATE public.chaupal_rooms
SET
  slug = 'literature-culture',
  display_order = 10,
  cover_image_url = '/images/chaupal-rooms/literature-culture/640w.webp',
  cover_alt = 'कला संकाय पुस्तकालय में पुस्तकों से सजी लकड़ी की अलमारियाँ',
  cover_credit = 'Geonuch (CC BY-SA 4.0)',
  cover_source = 'Wikimedia Commons'
WHERE id = '567e38ce-f289-410f-bf35-840b566f9612';

UPDATE public.chaupal_rooms
SET
  slug = 'constitution-law',
  display_order = 11,
  cover_image_url = '/images/chaupal-rooms/constitution-law/640w.webp',
  cover_alt = 'चेन्नई स्थित मद्रास उच्च न्यायालय की ऐतिहासिक स्थापत्य इमारत',
  cover_credit = 'Yercaud-elango (CC BY 4.0)',
  cover_source = 'Wikimedia Commons'
WHERE id = '04393601-d6b2-4636-a7d5-7a28feea7739';

UPDATE public.chaupal_rooms
SET
  slug = 'politics-governance',
  display_order = 12,
  cover_image_url = '/images/chaupal-rooms/politics-governance/640w.webp',
  cover_alt = 'नई दिल्ली स्थित संसद भवन (लोकतांत्रिक संस्थान का स्थापत्य दृश्य)',
  cover_credit = 'Nikhilb239 (CC BY-SA 4.0)',
  cover_source = 'Wikimedia Commons'
WHERE id = '4cca221a-88d9-4adf-bf03-54256a2894a7';
