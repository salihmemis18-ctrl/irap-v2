'use client';
import { useState } from 'react';
import { createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth';
import { doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, ikincilAuth } from '@/lib/firebase';
import { ROL_AD, type Kullanici, type Rol } from '@/lib/tipler';
import { gecmiseYaz } from '@/lib/veri';
import { useOturum } from '@/lib/oturum';
import { Alan, Pencere, useBildirim } from './ui';

const rastgele = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), b => b.toString(36)).join('').slice(0, 28) + 'A9!';

/**
 * Hesap açma: ikinci Firebase örneğiyle kullanıcı oluşturulur (yöneticinin oturumu kapanmaz),
 * profil belgesi yazılır ve kullanıcıya şifre belirleme e-postası gider. Şifreyi kimse görmez.
 */
export async function hesapAc(v: { ad: string; eposta: string; telefon: string; rol: Rol; birimId: string | null }) {
  const a2 = ikincilAuth();
  const eposta = v.eposta.trim().toLowerCase();
  const { user } = await createUserWithEmailAndPassword(a2, eposta, rastgele());
  await signOut(a2);
  await setDoc(doc(db, 'users', user.uid), { ad: v.ad.trim(), eposta, telefon: v.telefon.trim(), rol: v.rol, birimId: v.birimId, aktif: true, olusturma: serverTimestamp(), olusturan: auth.currentUser?.uid ?? '' });
  await sendPasswordResetEmail(auth, eposta);
  await gecmiseYaz('Kullanıcı açıldı', { eposta, rol: v.rol }, v.birimId);
  return user.uid;
}

const HATA: Record<string, string> = { 'auth/email-already-in-use': 'Bu e-posta ile açılmış bir hesap zaten var.', 'auth/invalid-email': 'E-posta adresi geçersiz.', 'permission-denied': 'Bu rolü verme yetkiniz yok.' };

export function DavetPenceresi({ roller, birimId, birimAdi, onKapat, alanZorunlu }: { roller: Rol[]; birimId: string | null; birimAdi?: string; onKapat: () => void; alanZorunlu?: RegExp }) {
  const [v, setV] = useState({ ad: '', eposta: '', telefon: '', rol: roller[0] });
  const [mesgul, setM] = useState(false);
  const bildir = useBildirim();
  async function gonder() {
    if (v.ad.trim().length < 3) return bildir('Ad soyad yazın.', true);
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.eposta.trim())) return bildir('Geçerli bir e-posta yazın.', true);
    if (alanZorunlu && !alanZorunlu.test(v.eposta.trim().toLowerCase())) return bildir('Bu rol yalnız kurumsal kamu adresine (gov.tr) verilebilir.', true);
    if (v.telefon.replace(/\D/g, '').length < 10) return bildir('Telefon numarasını yazın.', true);
    setM(true);
    try { await hesapAc({ ...v, birimId }); bildir(`${v.ad} için hesap açıldı. Şifre belirleme e-postası ${v.eposta} adresine gönderildi.`); onKapat(); }
    catch (x) { const k = (x as { code?: string }).code ?? ''; bildir(HATA[k] ?? 'Hesap açılamadı: ' + k, true); setM(false); }
  }
  return <Pencere baslik={'Kullanıcı ekle' + (birimAdi ? ' · ' + birimAdi : '')} onKapat={onKapat} not="Kullanıcı şifresini kendisi belirler."
    alt={<><button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn ana" disabled={mesgul} onClick={gonder}>{mesgul ? 'Açılıyor…' : 'Hesabı aç ve e-posta gönder'}</button></>}>
    <Alan et="Ad soyad"><input className="girdi" value={v.ad} onChange={e => setV({ ...v, ad: e.target.value })} autoFocus /></Alan>
    <Alan et="Rol"><select value={v.rol} onChange={e => setV({ ...v, rol: e.target.value as Rol })}>{roller.map(r => <option key={r} value={r}>{ROL_AD[r]}</option>)}</select></Alan>
    <Alan et="Kurumsal e-posta"><input className="girdi" type="email" value={v.eposta} onChange={e => setV({ ...v, eposta: e.target.value })} /></Alan>
    <Alan et="Telefon"><input className="girdi" value={v.telefon} onChange={e => setV({ ...v, telefon: e.target.value })} placeholder="05xx xxx xx xx" /></Alan>
    <div className="tam not mavi">T.C. kimlik numarası istenmez. Hesap açılınca kişiye şifre belirleme bağlantısı içeren bir e-posta gider.</div>
  </Pencere>;
}

/** Kullanıcı tablosu: rol değiştir, pasife al / aktif et, şifre e-postası. Kurallar: kendi hesabına dokunamaz; son il yöneticileri korunur. */
export function KullaniciTablosu({ kullanicilar, roller, duzenleyebilir }: { kullanicilar: Kullanici[]; roller: Rol[]; duzenleyebilir: (k: Kullanici) => boolean }) {
  const { profil } = useOturum();
  const bildir = useBildirim();
  const [rolPen, setRolPen] = useState<Kullanici | null>(null);
  const aktifIlYon = kullanicilar.filter(k => k.rol === 'il_yonetici' && k.aktif).length;
  const korumali = (k: Kullanici) => k.rol === 'il_yonetici' && k.aktif && aktifIlYon <= 2;
  async function guncelle(k: Kullanici, d: Partial<Kullanici>, islem: string) {
    try { await updateDoc(doc(db, 'users', k.uid), d); await gecmiseYaz(islem, { eposta: k.eposta, ...d }, k.birimId); bildir(`${k.ad}: ${islem.toLocaleLowerCase('tr')}.`); }
    catch (x) { bildir('Yapılamadı: ' + ((x as { code?: string }).code ?? ''), true); }
  }
  return <>
    <div style={{ overflowX: 'auto' }}><table className="tablo acik">
      <thead><tr><th>KULLANICI</th><th>TELEFON</th><th>ROL</th><th>DURUM</th><th style={{ textAlign: 'right' }}>İŞLEM</th></tr></thead>
      <tbody>{kullanicilar.map(k => { const ben = k.uid === profil?.uid; const yetki = duzenleyebilir(k) && !ben; return <tr key={k.uid} style={k.aktif ? undefined : { opacity: .6 }}>
        <td><b>{k.ad}</b>{ben && <span className="kucuk" style={{ color: 'var(--mavi)' }}> · siz</span>}<div className="kucuk ikincil">{k.eposta}</div></td>
        <td className="kucuk">{k.telefon || '—'}</td>
        <td><span className={'rozet ' + (k.rol === 'il_yonetici' || k.rol === 'birim_yonetici' ? 'r-koyu' : 'r-mavi')}>{ROL_AD[k.rol]}</span></td>
        <td>{k.aktif ? <span className="rozet r-yesil">Aktif</span> : <span className="rozet r-gri">Pasif</span>}</td>
        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{yetki && <>
          <button className="btn kucuk" onClick={async () => { await sendPasswordResetEmail(auth, k.eposta); bildir(`${k.eposta} adresine şifre belirleme e-postası gönderildi.`); }}>Şifre e-postası</button>{' '}
          <button className="btn cizgi kucuk" onClick={() => korumali(k) ? bildir('En az 2 aktif il yöneticisi kalmalı.', true) : setRolPen(k)}>Rolü değiştir</button>{' '}
          {k.aktif ? <button className="btn sil kucuk" onClick={() => korumali(k) ? bildir('En az 2 aktif il yöneticisi kalmalı. Bu hesap pasife alınamaz.', true) : guncelle(k, { aktif: false }, 'Pasife alındı')}>Pasife al</button>
                   : <button className="btn kucuk" onClick={() => guncelle(k, { aktif: true }, 'Aktif edildi')}>Aktif et</button>}</>}</td>
      </tr>; })}
      {!kullanicilar.length && <tr><td colSpan={5} className="bos">Henüz kullanıcı yok.</td></tr>}</tbody>
    </table></div>
    {rolPen && <RolPenceresi k={rolPen} roller={roller} onKapat={() => setRolPen(null)} kaydet={r => guncelle(rolPen, { rol: r }, 'Rol değişti').then(() => setRolPen(null))} />}
  </>;
}

function RolPenceresi({ k, roller, onKapat, kaydet }: { k: Kullanici; roller: Rol[]; onKapat: () => void; kaydet: (r: Rol) => void }) {
  const [r, setR] = useState<Rol>(roller.includes(k.rol) ? k.rol : roller[0]);
  return <Pencere baslik={`${k.ad} · rol`} onKapat={onKapat} not="Yeni yetkiler bir sonraki sayfa yenilemede geçerli olur."
    alt={<><button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn ana" onClick={() => kaydet(r)}>Kaydet</button></>}>
    <Alan et="Rol" tam><select value={r} onChange={e => setR(e.target.value as Rol)}>{roller.map(x => <option key={x} value={x}>{ROL_AD[x]}</option>)}</select></Alan>
  </Pencere>;
}
