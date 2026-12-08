import type { Metadata } from 'next';
import './globals.css';
import { Saglayicilar } from './saglayicilar';

export const metadata: Metadata = {
  title: 'İRAP Risk Yönetim Paneli · İstanbul',
  description: 'İstanbul İl Afet Risk Azaltma Planı izleme paneli · 2027–2031',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="tr">
      <body><Saglayicilar>{children}</Saglayicilar></body>
    </html>
  );
}
