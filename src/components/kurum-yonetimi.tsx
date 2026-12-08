'use client';
import { useState } from 'react';
import { doc, getDoc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { TOHUM_BIRIMLER } from '@/lib/tohum';
import type { Atama, Birim, Kullanici } from '@/lib/tipler';
import { gecmiseYaz } from '@/lib/veri';
import { Alan, Onay, Pencere, useBildirim } from './ui';

const TR: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
export const kimlikUret = (ad: string) => 'kurum-' + ad.toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, c => TR[c]).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);

/** Kurum ekle / düzenle penceresi. */
export function KurumPenceresi({ kurum, onKapat }: { kurum: Birim | null; onKapat: () => void }) {
  const [ad, setAd] = useState(kurum?.ad ?? ''); const [kisa, setKisa] = useState(kurum?.kisaAd ?? '');
  const [mesgul, setM] = useState(false); const bildir = useBildirim();
  async function kaydet() {
    if (ad.trim().length < 3) return bildir('Kurumun resmi adını yazın.', true);
    if (kisa.trim().length < 2) return bildir('Ekranlarda görünecek kısa adı yazın.', true);
    setM(true);
    try {
      if (kurum) { await updateDoc(doc(db, 'birimler', kurum.id), { ad: ad.trim(), kisaAd: kisa.trim() }); await gecmiseYaz('Kurum düzenlendi', { id: kurum.id }); bildir('Kurum güncellendi.'); }
      else {
        let id = kimlikUret(ad); if ((await getDoc(doc(db, 'birimler', id))).exists()) id += '-' + Math.random().toString(36).slice(2, 6);
        await setDoc(doc(db, 'birimler', id), { tur: 'kurum', ad: ad.trim(), kisaAd: kisa.trim() }); await gecmiseYaz('Kurum eklendi', { id, ad: ad.trim() });
        bildir(`${kisa.trim()} eklendi. Şimdi yöneticisini tanımlayın.`);
      }
      onKapat();
    } catch (x) { bildir('Kaydedilemedi: ' + ((x as { code?: string }).code ?? ''), true); setM(false); }
  }
  return <Pencere baslik={kurum ? 'Kurumu düzenle' : 'Kurum ekle'} onKapat={onKapat} not="Kısa ad tablolarda ve haritada görünür."
    alt={<><button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn ana" disabled={mesgul} onClick={kaydet}>{kurum ? 'Kaydet' : 'Kurumu ekle'}</button></>}>
    <Alan et="Resmi adı" tam><input className="girdi" value={ad} onChange={e => setAd(e.target.value)} placeholder="Ör. İstanbul İl Sağlık Müdürlüğü" autoFocus /></Alan>
    <Alan et="Kısa adı"><input className="girdi" value={kisa} onChange={e => setKisa(e.target.value)} placeholder="Ör. İl Sağlık Md." /></Alan>
  </Pencere>;
}

/** Kurum kaldırma: eylemi ya da kullanıcısı olan kurum kaldırılmaz. */
export function KurumKaldir({ kurum, atamaSayisi, kullaniciSayisi, onKapat }: { kurum: Birim; atamaSayisi: number; kullaniciSayisi: number; onKapat: () => void }) {
  const bildir = useBildirim();
  if (atamaSayisi || kullaniciSayisi) return <Pencere baslik="Kurum kaldırılamaz" onKapat={onKapat} alt={<button className="btn" onClick={onKapat}>Tamam</button>}>
    <div className="tam" style={{ lineHeight: 1.6 }}><b>{kurum.kisaAd}</b> için {atamaSayisi ? `${atamaSayisi} eylem ataması` : ''}{atamaSayisi && kullaniciSayisi ? ' ve ' : ''}{kullaniciSayisi ? `${kullaniciSayisi} kullanıcı` : ''} var. Geçmiş veriler korunsun diye kaldırılamaz. Önce atamaları eylem sayfasından kaldırın ya da kapatın, kullanıcıları pasife alın.</div>
  </Pencere>;
  return <Onay baslik="Kurumu kaldır" tehlike ok="Kaldır" onKapat={onKapat} metin={<><b>{kurum.ad}</b> listeden kaldırılacak. Eylemi ve kullanıcısı olmadığı için veri kaybı olmaz.</>}
    onOk={async () => { const b = writeBatch(db); b.delete(doc(db, 'birimler', kurum.id)); await b.commit(); await gecmiseYaz('Kurum kaldırıldı', { id: kurum.id, ad: kurum.ad }); bildir(`${kurum.kisaAd} kaldırıldı.`); }} />;
}

/** Mevcut kurum listesini İl AFAD resmi listesiyle karşılaştırır. */
export function resmiListeFarki(birimler: Birim[], atamalar: Atama[], kullanicilar: Kullanici[]) {
  const resmi = TOHUM_BIRIMLER.filter(b => b.tur === 'kurum');
  const mevcut = new Map(birimler.filter(b => b.tur === 'kurum').map(b => [b.id, b]));
  const kullaniliyor = (id: string) => atamalar.some(a => a.birimId === id) || kullanicilar.some(k => k.birimId === id);
  const eklenecek = resmi.filter(r => !mevcut.has(r.id));
  const guncellenecek = resmi.filter(r => { const m = mevcut.get(r.id); return m && (m.ad !== r.ad || m.kisaAd !== r.kisaAd); });
  const fazla = [...mevcut.values()].filter(m => !resmi.some(r => r.id === m.id));
  return { eklenecek, guncellenecek, silinecek: fazla.filter(m => !kullaniliyor(m.id)), kalacak: fazla.filter(m => kullaniliyor(m.id)) };
}

export function ResmiListeyeGec({ fark, onKapat }: { fark: ReturnType<typeof resmiListeFarki>; onKapat: () => void }) {
  const bildir = useBildirim();
  return <Onay baslik="Resmi kurum listesine geç" ok="Listeyi güncelle" onKapat={onKapat}
    metin={<div style={{ lineHeight: 1.6 }}>İRAP eylemi bulunan 47 kurumluk İl AFAD listesi uygulanacak:<ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
      <li><b>{fark.eklenecek.length}</b> kurum eklenecek</li>
      <li><b>{fark.guncellenecek.length}</b> kurumun adı güncellenecek</li>
      <li><b>{fark.silinecek.length}</b> listede olmayan kurum kaldırılacak (eylemi ve kullanıcısı yok)</li>
      {fark.kalacak.length > 0 && <li><b>{fark.kalacak.length}</b> kurum listede yok ama eylemi ya da kullanıcısı olduğu için korunacak: {fark.kalacak.map(k => k.kisaAd).join(', ')}</li>}
    </ul></div>}
    onOk={async () => {
      const b = writeBatch(db);
      [...fark.eklenecek, ...fark.guncellenecek].forEach(r => b.set(doc(db, 'birimler', r.id), { tur: 'kurum', ad: r.ad, kisaAd: r.kisaAd }));
      fark.silinecek.forEach(m => b.delete(doc(db, 'birimler', m.id)));
      await b.commit(); await gecmiseYaz('Resmi kurum listesine geçildi', { ekle: fark.eklenecek.length, sil: fark.silinecek.length });
      bildir('Kurum listesi güncellendi.');
    }} />;
}
