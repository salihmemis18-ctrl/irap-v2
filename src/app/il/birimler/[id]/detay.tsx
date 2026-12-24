'use client';
import Link from 'next/link';
import { useState } from 'react';
import { where } from 'firebase/firestore';
import { AltBar, useTanimlar } from '@/components/kabuk';
import { DavetPenceresi, KullaniciTablosu } from '@/components/kullanicilar';
import { AtamaRozet, CevapRozet, Cubuk, Yukleniyor } from '@/components/ui';
import { useIlVeri } from '@/lib/il-veri';
import { birimDurumu, birimGenelOrani, oranliEylemMi, yuzdeYaz } from '@/lib/motor';
import { useOturum } from '@/lib/oturum';
import { BIRIM_ROLLERI } from '@/lib/tipler';
import { useKullanicilar } from '@/lib/veri';

export default function BirimDetay({ id }: { id: string }) {
  const { birimler, eylemler, donemler, aktifDonem, sonDonem } = useTanimlar();
  const { atamalar, cevaplar, yukleniyor } = useIlVeri();
  const kul = useKullanicilar([where('birimId', '==', id)], [id]);
  const { profil } = useOturum();
  const [davet, setDavet] = useState(false);
  const b = birimler.find(x => x.id === id);
  const d = aktifDonem ?? sonDonem;
  const yazar = profil?.rol === 'il_yonetici' || profil?.rol === 'il_yetkili';
  if (yukleniyor || kul.yukleniyor) return <Yukleniyor />;
  if (!b) return <div className="sayfa"><div className="kart bos">Birim bulunamadı.</div></div>;
  const at = atamalar.filter(a => a.birimId === id).map(a => ({ a, e: eylemler.find(e => e.kod === a.eylemKod) })).filter(x => x.e);
  const oran = d ? birimGenelOrani(id, eylemler, atamalar, cevaplar, donemler, d.id) : null;
  const yoneticiYok = !kul.veri.some(k => k.rol === 'birim_yonetici' && k.aktif);
  return <>
    <AltBar baslik={<><Link href="/il/birimler">Paydaşlar</Link><span className="ikincil">›</span>{b.kisaAd}</>} alt={b.tur === 'ilce' ? 'İlçe belediyesi' : 'Kurum'} sag={yazar && <button className="btn ana" onClick={() => setDavet(true)}>+ Kullanıcı ekle</button>} />
    <div className="sayfa">
      {yoneticiYok && <div className="not kirmizi"><b>Bu birimin yöneticisi yok.</b> Önce bir yönetici tanımlayın; yönetici kendi biriminde veri giriş sorumlusu ve izleyici ekleyebilir.</div>}
      <section className="izgara k4">
        <div className="kart kpi"><div className="et">Referansa göre ilerleme</div><div className="sy">{yuzdeYaz(oran)}</div><div className="al">{d?.ad}</div></div>
        <div className="kart kpi"><div className="et">Aktif eylem</div><div className="sy">{at.filter(x => x.a.durum === 'aktif').length}</div></div>
        <div className="kart kpi"><div className="et">Değerlendirilen veri</div><div className="sy">{cevaplar.filter(c => c.birimId === id && c.donemId === d?.id && c.durum === 'onayli').length}</div></div>
        <div className="kart kpi"><div className="et">Aktif kullanıcı</div><div className="sy">{kul.veri.filter(k => k.aktif).length}</div></div>
      </section>
      <section className="kart"><div className="kart-bas"><h2 className="h2">Kullanıcılar</h2><span className="kucuk ikincil">Yönetici yalnız İl AFAD tarafından tanımlanır</span></div>
        <KullaniciTablosu kullanicilar={kul.veri} roller={BIRIM_ROLLERI} duzenleyebilir={() => yazar} /></section>
      <section className="kart"><div className="kart-bas"><h2 className="h2">Eylemler · {d?.ad}</h2></div>
        <div style={{ overflowX: 'auto' }}><table className="tablo acik" style={{ tableLayout: 'fixed', minWidth: 820 }}>
          <colgroup><col style={{ width: 92 }} /><col /><col style={{ width: 150 }} /><col style={{ width: 140 }} /><col style={{ width: 180 }} /></colgroup>
          <thead><tr><th>KOD</th><th>EYLEM</th><th>ATAMA</th><th>BU DÖNEM</th><th>İLERLEME</th></tr></thead>
          <tbody>{at.map(({ a, e }) => { const c = cevaplar.find(x => x.birimId === id && x.eylemKod === a.eylemKod && x.donemId === d?.id); const bd = d && oranliEylemMi(e!) ? birimDurumu(e!, id, cevaplar, donemler, d.id) : null; return <tr key={a.id}>
            <td><b>{a.eylemKod}</b></td><td className="kes"><Link href={`/il/eylemler/${encodeURIComponent(a.eylemKod)}`} style={{ color: 'var(--metin)' }}>{e!.ad}</Link></td>
            <td><AtamaRozet d={a.durum} /></td><td>{a.durum === 'aktif' ? <CevapRozet d={c?.durum ?? null} /> : '—'}</td>
            <td>{bd ? <div className="satir" style={{ flexWrap: 'nowrap' }}><div style={{ flex: 1 }}><Cubuk oran={bd.oran} /></div><b className="kucuk" style={{ width: 38, textAlign: 'right' }}>{yuzdeYaz(bd.oran)}</b></div> : <span className="kucuk ikincil">Faaliyet</span>}</td>
          </tr>; })}{!at.length && <tr><td colSpan={5} className="bos">Bu birime atanmış eylem yok.</td></tr>}</tbody>
        </table></div></section>
    </div>
    {davet && <DavetPenceresi roller={BIRIM_ROLLERI} birimId={id} birimAdi={b.kisaAd} onKapat={() => setDavet(false)} />}
  </>;
}
