'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createUserWithEmailAndPassword, deleteUser } from 'firebase/auth';
import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { TOHUM_BIRIMLER } from '@/lib/tohum';
import { gecmiseYaz } from '@/lib/veri';

/**
 * İlk kurulum: sistemdeki ilk il yöneticisi hesabı açılır, 39 ilçe ve 47 kurum ile ilk dönem yüklenir.
 * Güvenlik kuralları bu işlemi yalnızca bir kez kabul eder; kurulum yapıldıktan sonra sayfa işe yaramaz.
 */
export default function Kurulum() {
  const [f, setF] = useState({ ad: '', eposta: '', telefon: '', sifre: '', sifre2: '', donemSon: '2027-03-31' });
  const [mesaj, setMesaj] = useState<{ t: string; h: boolean } | null>(null);
  const [mesgul, setM] = useState(false);
  const router = useRouter();
  const g = (k: keyof typeof f) => ({ value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }) });

  async function kur(e: React.FormEvent) {
    e.preventDefault(); setMesaj(null);
    if (f.ad.trim().length < 3) return setMesaj({ t: 'Ad soyad yazın.', h: true });
    if (f.sifre.length < 10) return setMesaj({ t: 'Şifre en az 10 karakter olmalı.', h: true });
    if (f.sifre !== f.sifre2) return setMesaj({ t: 'Şifreler aynı değil.', h: true });
    setM(true);
    let kul = null;
    try {
      kul = (await createUserWithEmailAndPassword(auth, f.eposta.trim(), f.sifre)).user;
      const b1 = writeBatch(db);
      b1.set(doc(db, 'users', kul.uid), { ad: f.ad.trim(), eposta: f.eposta.trim().toLowerCase(), telefon: f.telefon.trim(), rol: 'il_yonetici', birimId: null, aktif: true, olusturma: serverTimestamp() });
      b1.set(doc(db, 'sistem', 'kurulum'), { yonetici: kul.uid, zaman: serverTimestamp() });
      await b1.commit();
    } catch (x) {
      if (kul) await deleteUser(kul).catch(() => {});
      const kod = (x as { code?: string }).code ?? '';
      setM(false);
      return setMesaj({ t: kod === 'permission-denied' ? 'Kurulum daha önce yapılmış. Giriş sayfasını kullanın.' : kod === 'auth/email-already-in-use' ? 'Bu e-posta ile bir hesap zaten var.' : 'Kurulum yapılamadı: ' + kod, h: true });
    }
    try {
      const b2 = writeBatch(db);
      for (const b of TOHUM_BIRIMLER) b2.set(doc(db, 'birimler', b.id), { tur: b.tur, ad: b.ad, kisaAd: b.kisaAd });
      b2.set(doc(db, 'donemler', '2027-1'), { ad: '2027 / 1. Dönem', sira: 1, baslangic: '2027-01-02', son: f.donemSon, durum: 'acik' });
      await b2.commit();
      await gecmiseYaz('İlk kurulum yapıldı', { birim: TOHUM_BIRIMLER.length });
      router.replace('/il');
    } catch (x) {
      setM(false);
      setMesaj({ t: 'Yönetici hesabı açıldı ama ilçe/kurum listesi yüklenemedi: ' + ((x as { code?: string }).code ?? ''), h: true });
    }
  }

  return (
    <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <form onSubmit={kur} className="kart" style={{ width: 'min(560px,100%)' }}>
        <div className="kart-bas"><h1 className="h2">İlk kurulum · İl yöneticisi</h1></div>
        <div className="kart-ic" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
          <div className="not mavi" style={{ gridColumn: '1/-1' }}>Bu sayfa yalnızca bir kez çalışır. Açılan hesap sistemin ilk il yöneticisi olur; 39 ilçe belediyesi, 47 kurum ve 2027 / 1. Dönem yüklenir. Yedek il yöneticisini kurulumdan sonra İl Ekibi ekranından ekleyin.</div>
          <div className="alan" style={{ gridColumn: '1/-1' }}><label>Ad soyad</label><input className="girdi" {...g('ad')} required /></div>
          <div className="alan"><label>Kurumsal e-posta</label><input className="girdi" type="email" {...g('eposta')} required /></div>
          <div className="alan"><label>Telefon</label><input className="girdi" {...g('telefon')} /></div>
          <div className="alan"><label>Şifre (en az 10 karakter)</label><input className="girdi" type="password" {...g('sifre')} required /></div>
          <div className="alan"><label>Şifre tekrar</label><input className="girdi" type="password" {...g('sifre2')} required /></div>
          <div className="alan"><label>1. dönem veri girişi son günü</label><input className="girdi" type="date" {...g('donemSon')} required /></div>
          {mesaj && <div className={'not ' + (mesaj.h ? 'kirmizi' : 'yesil')} style={{ gridColumn: '1/-1' }}>{mesaj.t}</div>}
        </div>
        <div className="p-alt"><span /><button className="btn ana" disabled={mesgul}>{mesgul ? 'Kuruluyor…' : 'Kurulumu tamamla'}</button></div>
      </form>
    </main>
  );
}
