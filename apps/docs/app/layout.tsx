import type { Metadata } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import { RootProvider } from 'fumadocs-ui/provider/next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Vibe Documentation',
    template: '%s | Vibe Docs',
  },
  description:
    'Build production-ready applications with AI-powered coding. Vibe is an open-source platform that generates complete Next.js and React Native apps from natural language.',
  metadataBase: new URL('https://docs.vibe.dev'),
  openGraph: {
    title: 'Vibe Documentation',
    description: 'AI-powered coding platform documentation',
    siteName: 'Vibe Docs',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Vibe Documentation',
    description: 'AI-powered coding platform documentation',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased">
        <RootProvider
          theme={{
            defaultTheme: 'dark',
            attribute: 'class',
            enableSystem: true,
            disableTransitionOnChange: true,
          }}
        >
          {children}
        </RootProvider>
      </body>
    </html>
  );
}
