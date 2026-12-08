'use client';
import { useEffect, useState } from 'react';
import { addDoc, collection, onSnapshot, query, serverTimestamp, type QueryConstraint } from 'firebase/firestore';
import { db, auth } from './firebase';
import type { Kullanici } from './tipler';

/** Bir koleksiyonu canlı dinler. `kosullar` null ise dinlemez (henüz hazır değil). */
export function useKoleksiyon<T>(ad: string, kosullar: QueryConstraint[] | null, bagimlilik: unknown[] = []) {
  const anahtar = ad + '|' + (kosullar === null ? '-' : JSON.stringify(bagimlilik));
  const [durum, setDurum] = useState<{ anahtar: string; veri: T[]; hata: string | null }>({ anahtar: '', veri: [], hata: null });
  useEffect(() => {
    if (kosullar === null) return;
    return onSnapshot(query(collection(db, ad), ...kosullar),
      s => setDurum({ anahtar, veri: s.docs.map(d => ({ id: d.id, ...d.data() }) as T), hata: null }),
      e => setDurum({ anahtar, veri: [], hata: e.message }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anahtar]);
  const guncel = durum.anahtar === anahtar;
  return { veri: guncel ? durum.veri : [], yukleniyor: !guncel, hata: guncel ? durum.hata : null };
}

/** Değişiklik geçmişine kayıt (yalnız eklenir, silinmez). */
export async function gecmiseYaz(islem: string, ayrinti: Record<string, unknown> = {}, birimId: string | null = null) {
  const kim = auth.currentUser?.uid; if (!kim) return;
  try { await addDoc(collection(db, 'gecmis'), { kim, islem, ayrinti, birimId, zaman: serverTimestamp() }); } catch { /* geçmiş yazılamazsa işlem durmaz */ }
}

export const tarihYaz = (iso?: string) => (iso ? iso.split('-').reverse().join('.') : '—');
export const bugunIso = () => new Date().toISOString().slice(0, 10);
/** Son güne kalan gün. `simdi` render dışında alınır (useSimdi). */
export const kalanGun = (son: string, simdi: number) => Math.ceil((new Date(son + 'T23:59:59').getTime() - simdi) / 864e5);
export function useSimdi() { const [s] = useState(() => Date.now()); return s; }

/** Kullanıcılar; belge kimliği uid olarak döner. */
export function useKullanicilar(kosullar: QueryConstraint[] | null, bagimlilik: unknown[] = []) {
  const k = useKoleksiyon<Kullanici & { id: string }>('users', kosullar, bagimlilik);
  return { ...k, veri: k.veri.map(x => ({ ...x, uid: x.id })).sort((a, b) => a.ad.localeCompare(b.ad, 'tr')) };
}
