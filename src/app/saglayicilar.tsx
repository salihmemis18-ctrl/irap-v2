'use client';
import type { ReactNode } from 'react';
import { OturumSaglayici } from '@/lib/oturum';
import { BildirimSaglayici } from '@/components/ui';
import { yapilandirildi } from '@/lib/firebase';

export function Saglayicilar({ children }: { children: ReactNode }) {
  if (!yapilandirildi) return <div className="yukleniyor">Firebase yapılandırması eksik. NEXT_PUBLIC_FIREBASE_* ortam değişkenlerini tanımlayın.</div>;
  return <OturumSaglayici><BildirimSaglayici>{children}</BildirimSaglayici></OturumSaglayici>;
}
