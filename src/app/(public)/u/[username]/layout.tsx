import { Metadata } from 'next';
import React from 'react';
import { getCanonicalProfileUrl } from '@/utils/username';
import { SITE_URL } from '@/utils/routes';
import { safeJsonLd } from '@/lib/security/safe';

type Props = {
  params: Promise<{ username: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const resolvedParams = await params;
  const username = decodeURIComponent(resolvedParams.username || "");
  const cleanUsername = username.replace(/^@/, "");
  const name = cleanUsername
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  const bio = `युवाक्षर पर ${name} की आधिकारिक प्रोफ़ाइल।`;
  const url = `${SITE_URL}${getCanonicalProfileUrl({ username: cleanUsername }) ?? `/u/${encodeURIComponent(cleanUsername)}`}`;

  return {
    title: `${name} - युवाक्षर (Yuvakshar)`,
    description: bio,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: `${name} - युवाक्षर`,
      description: bio,
      url: url,
      type: 'profile',
      siteName: 'युवाक्षर',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${name} - युवाक्षर`,
      description: bio,
    },
  };
}

export default async function ProfileLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ username: string }>;
}) {
  const resolvedParams = await params;
  const username = decodeURIComponent(resolvedParams.username || "");
  const cleanUsername = username.replace(/^@/, "");
  const url = `${SITE_URL}${getCanonicalProfileUrl({ username: cleanUsername }) ?? `/u/${encodeURIComponent(cleanUsername)}`}`;
  const name = cleanUsername
    .split('-')
    .map((word: string) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: name,
    url: url,
    mainEntityOfPage: {
      '@type': 'ProfilePage',
      '@id': url,
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      {children}
    </>
  );
}
