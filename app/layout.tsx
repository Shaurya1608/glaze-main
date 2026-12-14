import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Kinetra — Direct the Frame',
  description: 'Kinetra, the programmable cinema studio built for teams.',
  icons: {
    icon: 'data:,',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://images.higgs.ai" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
