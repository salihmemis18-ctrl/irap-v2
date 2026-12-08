'use client';
import { where } from 'firebase/firestore';
import { useKoleksiyon } from './veri';
import type { Atama, Cevap } from './tipler';

/** İl tarafı: tüm atamalar ve cevaplar. */
export function useIlVeri() {
  const a = useKoleksiyon<Atama>('atamalar', []);
  const c = useKoleksiyon<Cevap>('cevaplar', []);
  return { atamalar: a.veri, cevaplar: c.veri, yukleniyor: a.yukleniyor || c.yukleniyor };
}

/** Birim tarafı: yalnız kendi atamaları ve cevapları (güvenlik kuralları da bunu zorunlu kılar). */
export function useBirimVeri(birimId: string | null | undefined) {
  const a = useKoleksiyon<Atama>('atamalar', birimId ? [where('birimId', '==', birimId)] : null, [birimId]);
  const c = useKoleksiyon<Cevap>('cevaplar', birimId ? [where('birimId', '==', birimId)] : null, [birimId]);
  return { atamalar: a.veri, cevaplar: c.veri, yukleniyor: a.yukleniyor || c.yukleniyor };
}
