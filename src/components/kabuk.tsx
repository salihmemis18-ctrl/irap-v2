'use client';
import { Marka } from './marka';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { orderBy } from 'firebase/firestore';
import { useOturum } from '@/lib/oturum';
import { useKoleksiyon } from '@/lib/veri';
import { ROL_AD, type Birim, type Donem, type Eylem } from '@/lib/tipler';
import { Yukleniyor } from './ui';
import { YukleDugmesi } from './pwa';

interface Tanimlar { donemler: Donem[]; aktifDonem: Donem | null; sonDonem: Donem | null; birimler: Birim[]; birimAd: (id: string) => string; eylemler: Eylem[]; hazir: boolean; }
const TCtx = createContext<Tanimlar>({ donemler: [], aktifDonem: null, sonDonem: null, birimler: [], birimAd: x => x, eylemler: [], hazir: false });
export const useTanimlar = () => useContext(TCtx);

function TanimSaglayici({ children }: { children: ReactNode }) {
  const d = useKoleksiyon<Donem>('donemler', [orderBy('sira')]);
  const b = useKoleksiyon<Birim>('birimler', [orderBy('ad')]);
  const e = useKoleksiyon<Eylem>('eylemler', []);
  const v = useMemo<Tanimlar>(() => {
    const harita = new Map(b.veri.map(x => [x.id, x.kisaAd]));
    const eylemler = e.veri.map(x => ({ ...x, kod: (x as Eylem & { id: string }).id ?? x.kod })).sort((x, y) => x.kod.localeCompare(y.kod, 'tr', { numeric: true }));
    return { donemler: d.veri, aktifDonem: d.veri.find(x => x.durum === 'acik') ?? null, sonDonem: d.veri[d.veri.length - 1] ?? null, birimler: b.veri, birimAd: id => harita.get(id) ?? id, eylemler, hazir: !d.yukleniyor && !b.yukleniyor && !e.yukleniyor };
  }, [d.veri, b.veri, e.veri, d.yukleniyor, b.yukleniyor, e.yukleniyor]);
  return <TCtx.Provider value={v}>{children}</TCtx.Provider>;
}

export const SEKME_EYLEM: [string, string][] = [['/il/eylemler', 'Eylem Listesi'], ['/il/donemler', 'Dönemler']];

const IL_NAV = [['/il', 'Ana Sayfa'], ['/il/eylemler', 'Eylemler'], ['/il/degerlendirme', 'Değerlendirme'], ['/il/genel-toplam', 'Genel Toplam'], ['/il/raporlar', 'Raporlar'], ['/il/birimler', 'Paydaşlar'], ['/il/bilgilendirme', 'Bilgilendirme'], ['/il/ekip', 'İl Ekibi']];
const BIRIM_NAV = [['/birim', 'Ana Sayfa'], ['/birim/bilgilendirme', 'Bilgilendirme'], ['/birim/kullanicilar', 'Kullanıcılar']];

function UstBar({ il }: { il: boolean }) {
  const { profil, cikis } = useOturum();
  const { aktifDonem, sonDonem, birimAd } = useTanimlar();
  const yol = usePathname();
  const router = useRouter();
  const nav = il ? IL_NAV : BIRIM_NAV;
  const d = aktifDonem ?? sonDonem;
  const bas = (profil?.ad ?? '').split(' ').filter(Boolean).slice(0, 2).map(x => x[0]).join('').toLocaleUpperCase('tr');
  return (
    <header className="ust"><div className="ust-ic">
      <div><Marka koyu altYazi={"İstanbul İl Afet Risk Azaltma Planı\nRisk Yönetim Paneli"} /></div>
      <nav className="nav" aria-label="Ana menü">
        {nav.map(([h, t]) => <Link key={h} href={h} className={(h === '/il' || h === '/birim' ? yol === h : yol.startsWith(h)) ? 'aktif' : ''}>{t}</Link>)}
      </nav>
      <div className="ust-sag">
        {d && (il ? <Link href="/il/donemler" className={'donem-rozet' + (d.durum === 'acik' ? '' : ' kilitli')}><i />{d.ad}{d.durum === 'acik' ? '' : ' · kilitli'}</Link>
                  : <span className={'donem-rozet' + (d.durum === 'acik' ? '' : ' kilitli')}><i />{d.ad}{d.durum === 'acik' ? '' : ' · kilitli'}</span>)}
        <div className="kim"><span className="av">{bas}</span><div>{profil?.ad}<small>{profil ? (profil.birimId ? `${birimAd(profil.birimId)} · ${ROL_AD[profil.rol]}` : ROL_AD[profil.rol]) : ''}</small></div></div>
        <YukleDugmesi koyu />
        <button className="cikis" onClick={async () => { await cikis(); router.replace('/giris'); }}>Çıkış</button>
      </div>
    </div></header>
  );
}

/** Oturum ve rol koruması + tanımlar + üst bar. */
export function Kabuk({ tur, children }: { tur: 'il' | 'birim'; children: ReactNode }) {
  const { yukleniyor, user, profil, ilMi } = useOturum();
  const router = useRouter();
  useEffect(() => {
    if (yukleniyor) return;
    if (!user) router.replace('/giris');
    else if (profil && profil.aktif && (tur === 'il') !== ilMi) router.replace(ilMi ? '/il' : '/birim');
  }, [yukleniyor, user, profil, ilMi, tur, router]);
  if (yukleniyor || !user) return <Yukleniyor />;
  if (!profil) return <div className="yukleniyor">Hesabınız panelde tanımlı değil. İl AFAD ile iletişime geçin.</div>;
  if (!profil.aktif) return <div className="yukleniyor">Hesabınız pasif durumda. İl AFAD ile iletişime geçin.</div>;
  if ((tur === 'il') !== ilMi) return <Yukleniyor />;
  return <TanimSaglayici><UstBar il={tur === 'il'} /><TanimBekle>{children}</TanimBekle></TanimSaglayici>;
}
function TanimBekle({ children }: { children: ReactNode }) { const { hazir } = useTanimlar(); return hazir ? <>{children}</> : <Yukleniyor />; }

export function AltBar({ baslik, alt, sag, sekmeler }: { baslik: ReactNode; alt?: ReactNode; sag?: ReactNode; sekmeler?: [string, string][] }) {
  const yol = usePathname();
  return <div className="alt-bar"><h1>{baslik}{alt && <small>{alt}</small>}</h1>
    {sekmeler && <nav className="sekmeler">{sekmeler.map(([h, t]) => <Link key={h} href={h} className={yol === h ? 'aktif' : ''}>{t}</Link>)}</nav>}
    <div className="satir">{sag}</div></div>;
}
