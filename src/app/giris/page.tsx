'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useOturum } from '@/lib/oturum';
import { gecmiseYaz } from '@/lib/veri';
import { YukleDugmesi } from '@/components/pwa';
import { IrapAmblem, Marka } from '@/components/marka';


const UYARI = [
  <>Bu panel, AFAD Başkanlığının resmi İRAP sisteminin <b>yerine geçmez</b>; İstanbul İl AFAD Müdürlüğünün izleme ve analiz aracıdır.</>,
  <>Girdiğiniz veriler kurumunuz adına beyan niteliğindedir. Her değer, dayandığı resmi yazının tarih ve sayısıyla birlikte girilmelidir.</>,
  <>Panelde yapılan tüm işlemler kullanıcı adı ve saatiyle kayıt altına alınır.</>,
  <>Panelde yalnızca ad soyad, telefon ve kurumsal e-posta bilgileriniz tutulur; <b>T.C. kimlik numarası istenmez</b>. Eylem verilerine ve açıklamalara vatandaşlara ait kişisel bilgi yazmayınız.</>,
  <>Şifrenizi kimseyle paylaşmayınız. Kurumunuzdan ayrılan personelin hesabı yöneticiniz tarafından kapatılmalıdır.</>,
];

const HATA: Record<string, string> = {
  'auth/invalid-credential': 'E-posta ya da şifre hatalı.', 'auth/user-disabled': 'Hesabınız kapatılmış.',
  'auth/too-many-requests': 'Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.', 'auth/invalid-email': 'E-posta adresi geçersiz.', 'auth/network-request-failed': 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.',
};

export default function Giris() {
  const [okundu, setOkundu] = useState(false);
  const [onay, setOnay] = useState(false);
  const [eposta, setE] = useState('');
  const [sifre, setS] = useState('');
  const [goster, setG] = useState(false);
  const [mesaj, setMesaj] = useState<{ t: string; h: boolean } | null>(null);
  const [mesgul, setM] = useState(false);
  const { user, profil, yukleniyor, ilMi, cikis } = useOturum();
  const profilYok = !yukleniyor && !!user && !profil;
  const pasif = !yukleniyor && !!profil && profil.aktif === false;
  const router = useRouter();
  useEffect(() => { if (!yukleniyor && user && profil && profil.aktif !== false) router.replace(ilMi ? '/il' : '/birim'); }, [yukleniyor, user, profil, ilMi, router]);

  async function gir(e: React.FormEvent) {
    e.preventDefault(); setMesaj(null); setM(true);
    try { await signInWithEmailAndPassword(auth, eposta.trim(), sifre); await gecmiseYaz('Oturum açıldı'); }
    catch (x) { setMesaj({ t: HATA[(x as { code: string }).code] ?? 'Giriş yapılamadı.', h: true }); }
    finally { setM(false); }
  }
  async function unuttum() {
    if (!eposta.trim()) return setMesaj({ t: 'Önce e-posta adresinizi yazın.', h: true });
    try { await sendPasswordResetEmail(auth, eposta.trim()); } catch { /* hesap var mı yok mu belli edilmez */ }
    setMesaj({ t: 'Bu adres panelde kayıtlıysa şifre yenileme bağlantısı gönderildi.', h: false });
  }

  return (
    <main style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: 'minmax(0,1.1fr) minmax(380px,1fr)', background: '#fff' }}>
      <section style={{ background: 'var(--lacivert)', color: '#fff', position: 'relative', overflow: 'hidden', padding: '48px 56px', display: 'flex', flexDirection: 'column' }}>
        <Link href="/" aria-label="Ana sayfa"><Marka koyu buyuk altYazi={"İstanbul Valiliği\nİl Afet ve Acil Durum Müdürlüğü"} /></Link>
        <div style={{ marginTop: '14vh', maxWidth: 560 }}>
          <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: '.14em', color: '#E8A262' }}>İL AFET RİSK AZALTMA PLANI · 2027–2031</div>
          <h1 style={{ fontSize: 44, lineHeight: 1.1, margin: '14px 0 0', fontWeight: 800 }}>Risk Yönetim Paneli</h1>
          <p style={{ fontSize: 16, color: '#C9D6EA', lineHeight: 1.6, marginTop: 16 }}>39 ilçe belediyesi ve 47 kurumun İRAP eylemlerini izlediğimiz ortak çalışma alanı.</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/siluet.svg" alt="" style={{ position: 'absolute', left: 24, right: 24, bottom: -20, width: 'calc(100% - 48px)' }} />
      </section>
      <section style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 40 }}>
        <form onSubmit={gir} style={{ width: 'min(400px, 100%)', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14 }}><IrapAmblem yukseklik={104} /></div>
          <div><h2 style={{ margin: 0, fontSize: 22 }}>Giriş</h2><p className="ikincil" style={{ margin: '6px 0 0' }}>Kurumsal e-posta adresinizle giriş yapın.</p></div>
          <div className="alan"><label htmlFor="e">E-posta</label><input id="e" className="girdi" type="email" autoComplete="username" value={eposta} onChange={x => setE(x.target.value)} required /></div>
          <div className="alan"><label htmlFor="s">Şifre</label>
            <div style={{ position: 'relative' }}><input id="s" className="girdi" type={goster ? 'text' : 'password'} autoComplete="current-password" value={sifre} onChange={x => setS(x.target.value)} required style={{ paddingRight: 76 }} />
              <button type="button" onClick={() => setG(!goster)} className="btn kucuk" style={{ position: 'absolute', right: 5, top: 5 }}>{goster ? 'Gizle' : 'Göster'}</button></div></div>
          <div className="satir" style={{ justifyContent: 'space-between' }}><span /><button type="button" onClick={unuttum} style={{ border: 0, background: 'none', color: 'var(--mavi)', cursor: 'pointer', fontSize: 13 }}>Şifremi unuttum</button></div>
          {(profilYok || pasif) && <div className="not kirmizi" style={{ lineHeight: 1.5 }}>
            {pasif ? 'Hesabınız kapatılmış.' : <><b>{user?.email}</b> ile giriş yapıldı, ancak bu adrese tanımlı bir panel kullanıcısı yok.</>} İl AFAD yöneticinize başvurun.
            <div style={{ marginTop: 8 }}><button type="button" className="btn kucuk" onClick={() => cikis()}>Çıkış yap</button></div>
          </div>}
          {mesaj && <div className={'not ' + (mesaj.h ? 'kirmizi' : 'yesil')}>{mesaj.t}</div>}
          <button className="btn ana" disabled={mesgul || !okundu} style={{ minHeight: 42 }}>{mesgul ? 'Giriş yapılıyor…' : 'Giriş yap'}</button>
          <p className="kucuk ikincil" style={{ margin: 0, lineHeight: 1.5 }}>Hesaplar yöneticiler tarafından açılır. Hesabınız yoksa kurum yöneticinize ya da İl AFAD’a başvurun.</p>
          <div className="satir" style={{ justifyContent: 'space-between' }}><YukleDugmesi /><Link href="/" style={{ color: 'var(--mavi)', fontSize: 13 }}>← Ana sayfa</Link></div>
        </form>
      </section>

      {!okundu && (
        <div className="ortu"><div className="pencere" role="dialog" aria-modal="true" aria-labelledby="uy-b">
          <div className="p-bas" id="uy-b">Önemli bilgilendirme</div>
          <div style={{ padding: '16px 22px', overflow: 'auto' }}>
            <p className="ikincil" style={{ marginTop: 0 }}>Panele devam etmeden önce okuyunuz.</p>
            <ol style={{ paddingLeft: 20, lineHeight: 1.6, margin: 0 }}>{UYARI.map((u, i) => <li key={i} style={{ marginBottom: 8 }}>{u}</li>)}</ol>
          </div>
          <div className="p-alt"><label className="secim"><input type="checkbox" checked={onay} onChange={e => setOnay(e.target.checked)} />Okudum, anladım</label>
            <button className="btn ana" disabled={!onay} onClick={() => setOkundu(true)}>Devam et</button></div>
        </div></div>
      )}
    </main>
  );
}
