'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useOturum } from '@/lib/oturum';
import { Yukleniyor } from '@/components/ui';

export default function Kok() {
  const { yukleniyor, user, profil, ilMi } = useOturum();
  const router = useRouter();
  useEffect(() => {
    if (yukleniyor) return;
    if (!user || !profil) router.replace('/giris');
    else router.replace(ilMi ? '/il' : '/birim');
  }, [yukleniyor, user, profil, ilMi, router]);
  return <Yukleniyor />;
}
