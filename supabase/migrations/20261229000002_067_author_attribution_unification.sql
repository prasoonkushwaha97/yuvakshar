-- Migration 067: Author Attribution and Official Profile Unification
-- Date: 2026-12-29
-- Purpose:
--   1. Normalize the existing official Yuvakshar profile (2ffe02cb-b76e-4b4b-a1ba-65b5f3529c46):
--      fix trailing dot in username/slug ('yuvakshar.' -> 'yuvakshar').
--      Leaves role, status, verified, display name, and created_at untouched.
--   2. Link the 99 confirmed institutional/editorial authorless articles
--      (author_id IS NULL) to the official Yuvakshar profile.
--   3. Preserve original updated_at timestamps by temporarily disabling
--      set_articles_updated_at / set_profiles_updated_at within this transaction.
--   4. Excludes:
--      - Individual author प्रसून कुशवाहा (159aabd0-1087-49c3-a2e7-4bb85924d230): 4 articles untouched.
--      - Already-linked official Yuvakshar article (c3ba9f7a-375c-4b72-991b-978823f0c662): 1 article untouched.
--      - Flagged uncertain authorship (b9762b41-8821-4b3e-a4f2-ba70265c7812, slug: contrib-1783721851330-91): left NULL for manual review.
-- Rollback: supabase/rollbacks/20261229000002_067_rollback.sql

BEGIN;

-- Safety check: ensure canonical username/slug is not taken by another profile
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.profiles
    WHERE (lower(username) = 'yuvakshar' OR lower(slug) = 'yuvakshar')
      AND id <> '2ffe02cb-b76e-4b4b-a1ba-65b5f3529c46'::uuid
  ) THEN
    RAISE EXCEPTION 'Canonical handle yuvakshar is already owned by another profile';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = '2ffe02cb-b76e-4b4b-a1ba-65b5f3529c46'::uuid
  ) THEN
    RAISE EXCEPTION 'Official Yuvakshar profile 2ffe02cb-b76e-4b4b-a1ba-65b5f3529c46 not found';
  END IF;
END $$;

-- 1. Normalize official Yuvakshar profile handle while preserving updated_at
ALTER TABLE public.profiles DISABLE TRIGGER set_profiles_updated_at;

UPDATE public.profiles
SET
  username = 'yuvakshar',
  slug = 'yuvakshar'
WHERE id = '2ffe02cb-b76e-4b4b-a1ba-65b5f3529c46'::uuid
  AND (username = 'yuvakshar.' OR slug = 'yuvakshar.');

ALTER TABLE public.profiles ENABLE TRIGGER set_profiles_updated_at;

-- 2. Link 99 confirmed institutional authorless articles while preserving updated_at
ALTER TABLE public.articles DISABLE TRIGGER set_articles_updated_at;

UPDATE public.articles
SET author_id = '2ffe02cb-b76e-4b4b-a1ba-65b5f3529c46'::uuid
WHERE author_id IS NULL
  AND id <> 'b9762b41-8821-4b3e-a4f2-ba70265c7812'::uuid
  AND id IN (
  'e9fa2e13-51f1-4360-aecf-191a42f89503',
  'a78c9564-d5f8-49ca-a430-e8202e4ef602',
  '0ced6815-9262-4f91-b993-098290e144fb',
  '61ac8bc1-b869-4d0d-bd08-cd6c23572bfb',
  'a0bc0b65-5a82-431f-a848-430bac47c4c9',
  '9e3f26ec-fa85-40bb-b814-b564fa6f018a',
  '9a818eff-a8fc-4bcd-9028-90af5dd88bbf',
  '1223fbb8-0f8f-48a8-9e62-766745b23c72',
  'da160c54-47df-43ff-a773-f29710bfdcc4',
  'a9571d0a-1a9d-47c3-be69-26f5bc2aa1bc',
  'c72b114a-bb6f-451a-ab9f-de9220224fa3',
  'd3eee1ff-21e6-4c4b-9e5f-b3655abf03ad',
  'b2cb75b5-1e63-4f3f-abba-8be23fcbbf58',
  '99b6a0a0-9cd6-4fe9-972d-2e6607cd4e81',
  '2515715b-f4bc-4308-b1d7-5c36e921e301',
  '4006b2e5-3482-4ce8-8062-49e664c28ae8',
  '6311300f-7d5f-49c5-84d4-bb223e19b9f9',
  '1b994ce1-6254-497a-b8b4-2132f24ad341',
  '105615f0-45a7-445f-b473-807719337aee',
  '31500718-f88e-4bc5-ae5c-4e23a4e002c4',
  'ede221ba-3dcd-4c06-b2bb-b770f2209470',
  'c9c5f1dd-02c8-4927-9141-85d8e8f2fadf',
  '05604573-f71e-462f-9677-98c9923475b4',
  '6bc1bdc4-575c-4b07-8f59-2b2cf685f755',
  '01490080-ec5f-440c-994f-a7733fc34e7b',
  '4cc384e9-3850-4e80-94b2-bb127d43ecd6',
  'fe1b2e9d-40a1-45e0-9420-bad7df3ab128',
  '92badd3f-a05f-4ad6-8290-d681475bbc5b',
  'f29324d3-d2e6-4bce-93cb-90bae6925da9',
  'b444876b-5194-4fd6-b954-afcf4bef357b',
  '358aadc3-d19f-4dd9-951a-55bfb8e586b3',
  '5adf27a8-e0ba-4cab-9e5c-df602d06f5ef',
  'd479df36-36b0-414e-8011-da1b6e2af892',
  'b28f256b-41e8-46bd-9366-7d5f190262ca',
  '39c0b4df-8a14-4755-af63-a8a0e002093a',
  '78eea6b6-0dde-4146-990c-7d074bc65f20',
  '8040794e-2f0e-437b-8dae-1beea194f6ab',
  'e94b3caf-d694-4d01-af37-8a7aecefddf6',
  'b644d82d-595f-4f1c-a267-6d3cce7eac89',
  '8dc45eee-1ffe-4c9a-a303-66a5c4260af5',
  '5a5f5917-73d1-4c17-90a3-3b8cec0f1ab9',
  'cebca27b-7d1a-4e14-bd12-f30859fa820c',
  '7c2a6a36-c767-4d1e-a923-42df4b8f45b2',
  '61002c2a-1894-45d5-a491-e4450eeb5148',
  '386dc805-13f3-4c3c-b4cc-d58c7dc89866',
  'b15fcc57-f612-434d-9294-72dd6885e66d',
  'd4c5fc55-aacd-4c1f-a34f-3c0dcdc750f3',
  '7eb57c97-0ebd-4ffc-9825-9e58686c383f',
  '39c791cb-5a00-4c2d-af5b-0eb695fde673',
  '452d9def-5e4e-4691-abde-ba7e33bb3251',
  '51c684ce-6950-4af4-ac20-4b60b0b17401',
  '29591b00-4629-4dfa-bbcf-d7a3fefe38fa',
  '6225a1e1-fc81-479f-8114-d84d34749c05',
  '8017e9a4-e3e2-4798-b997-9b6d2fa1178d',
  '00d20642-3630-4d12-9dcc-73d10ea2d61c',
  '0f889807-0ec4-471d-a753-bc61779c31d4',
  'f8f90920-b299-4936-afa9-28f9ac73ae7e',
  'f1f0e5f8-e337-4007-af5f-93b31fcf6847',
  '87b6950e-a054-45e4-bcfa-f8682f4e8965',
  '216997e6-ec86-49e0-a68e-71cb277eeeee',
  '3eb6c6b2-5019-4db2-afc7-bd28f4dcc249',
  '01facc25-7ee3-4ba2-b0e7-7994315f24dc',
  '9a7a7c94-8706-46a4-9984-504d32e8ea3f',
  '819752a8-f760-4250-8341-10f9675f640a',
  'c7710803-451a-48bb-b4a2-7295fa1d52e9',
  'ba281f6e-053f-437c-8e92-f3d7154eb0fb',
  '8b3b7302-f669-47f9-9513-2cc1ddd9d4aa',
  '74366959-dc0e-46b9-8d69-36c4da3a4470',
  'a4e03739-46ad-4603-ad3a-5910e18f2dfb',
  'e52ca9ca-c35b-4b87-bc58-57db6a4ac2cf',
  '5ca13c10-c4b7-407f-adb3-07e214c18daa',
  'aa22a0d2-137a-42be-931f-309d70b3157b',
  'a91148ad-6045-4f62-9e53-18838111a728',
  '8bb627b0-54da-45c5-ab3a-b7463dc73a8f',
  'af56c526-5510-4e79-a559-ca7346f8c823',
  '9dea4e22-3731-4613-ace7-671f9b4936fa',
  '7467bc1b-7fb2-4073-9856-5a0c08c17bd8',
  'c9c9a69f-092d-4020-9b7f-97dfdcf2062b',
  '87313494-cf90-4536-80b9-f3eab645bc00',
  '544c622a-398b-4998-8a48-90d3679feea3',
  '6878a324-dab4-4cc4-aa59-53e0019cab3d',
  'd0b0d4db-ea31-4b77-b34c-d6c9a8a0fb38',
  '4cc50311-37c0-4e15-8a27-7c27dff4d2f2',
  '56ecee2b-e809-4f51-a353-412cd6172f8a',
  '10a36b20-4929-493c-a923-61fb791b0bdf',
  '573d7391-bd6e-438a-bc5a-d2a474fa7e58',
  'e439cbd5-3eed-4fda-8532-c351ec227fb4',
  'e0b919a7-3874-4226-a223-a03fc1592589',
  'd3331d32-961f-4cc2-b2af-e307d4a80eef',
  '9b00eaa8-6baf-4a20-8691-d598853a1cc6',
  '6ba4b44d-b916-43b2-bd7b-faa3908b51aa',
  'afe917fc-95ca-45a9-acd3-7d22379d8faf',
  'ef139ca5-ebc6-47c6-9b85-fc9bfa1c9be4',
  '6897b93f-499b-40a2-8d44-07dec20f83c5',
  '4e742b85-5bd5-4159-8b02-14a709668c2f',
  'd7346733-b797-4e64-ad1b-65a7d9c18383',
  '1ac8db67-f779-4b0f-a6be-fb15d35081a9',
  'bad45498-1a5d-4b59-9af8-faaf42798cfb',
  '022d5e02-0b8c-4597-b55d-4a4f19428dfb'
  );

ALTER TABLE public.articles ENABLE TRIGGER set_articles_updated_at;

COMMIT;
