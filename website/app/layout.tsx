import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import './globals.css';

const sans = localFont({
  src: './fonts/zeus-sans-wide.woff2',
  variable: '--font-sans',
  weight: '200 900',
  declarations: [{ prop: 'font-stretch', value: '75% 125%' }],
});
const mono = localFont({ src: './fonts/jetbrains-mono.woff2', variable: '--font-mono', weight: '100 800' });

const title = 'Zeus, extensions for the Calagopus Panel';
const description =
  'A dark theme with a pixel island for every game, tools for 285 games, an AI that manages servers, and more. Free and open source.';

export const metadata: Metadata = {
  metadataBase: new URL('https://zeus.skeptic-systems.de'),
  title: { default: title, template: '%s · Zeus' },
  description,
  openGraph: { title, description, type: 'website', siteName: 'Zeus' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#05070F', colorScheme: 'dark' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang='en' className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
