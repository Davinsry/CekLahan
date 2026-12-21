import type { Metadata, Viewport } from 'next';
import '@fontsource/plus-jakarta-sans/latin-400.css';
import '@fontsource/plus-jakarta-sans/latin-500.css';
import '@fontsource/plus-jakarta-sans/latin-600.css';
import '@fontsource/plus-jakarta-sans/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-600.css';
import './globals.css';

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://ceklahan.web.id').replace(/\/+$/, '');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'CekLahan: Peta Kondisi Lahan, Risiko Bencana & Pajak Daerah Indonesia',
    template: '%s | CekLahan',
  },
  description:
    'Platform WebGIS open-source untuk memeriksa risiko bencana InaRISK, geologi ESDM, elevasi, kualitas udara, jarak stasiun kereta, lingkungan sekitar, dan estimasi BPHTB di seluruh Indonesia.',
  keywords: [
    'cek kondisi lahan',
    'peta banjir indonesia',
    'risiko bencana tanah',
    'kalkulator bphtb',
    'inarisk bnpb peta',
    'cek tanah sebelum beli',
    'webgis indonesia',
    'ceklahan',
  ],
  alternates: {
    canonical: `${siteUrl}/`,
  },
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    url: `${siteUrl}/`,
    siteName: 'CekLahan',
    title: 'CekLahan: Peta Kondisi Lahan, Risiko Bencana & Pajak Daerah Indonesia',
    description:
      'Cek banjir, gempa, longsor, geologi, fasilitas, stasiun kereta, kualitas udara, dan estimasi BPHTB di satu peta interaktif Indonesia.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CekLahan: WebGIS Cek Kondisi Lahan Indonesia',
    description:
      'Periksa risiko bencana, elevasi, lingkungan sekitar, dan estimasi BPHTB di titik mana saja di Indonesia.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-snippet': -1,
      'max-image-preview': 'large',
    },
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#17594A',
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'CekLahan',
  url: `${siteUrl}/`,
  applicationCategory: 'UtilitiesApplication',
  operatingSystem: 'Web',
  inLanguage: 'id-ID',
  isAccessibleForFree: true,
  description:
    'Platform WebGIS open-source Indonesia untuk memeriksa kondisi lahan, risiko bencana InaRISK BNPB, geologi ESDM, fasilitas umum, dan estimasi pajak BPHTB.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" suppressHydrationWarning>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        {children}
      </body>
    </html>
  );
}
