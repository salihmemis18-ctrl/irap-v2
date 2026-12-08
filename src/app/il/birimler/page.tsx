'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { AltBar, useTanimlar } from '@/components/kabuk';
import { Cubuk, Yukleniyor } from '@/components/ui';
import { useIlVeri } from '@/lib/il-veri';
import { birimGenelOrani, yuzdeYaz } from '@/lib/motor';
import type { BirimTur } from '@/lib/tipler';
import { useKullanicilar } from '@/lib/veri';

export default function Birimler() {
  const { birimler, eylemler, donemler, aktifDonem, sonDonem } = useTanimlar();
  const { atamalar, cevaplar, yukleniyor } = useIlVeri();
  const kul = useKullanicilar([]);
  const [tur, setTur] = useState<BirimTur>('ilce');
  const [q, setQ] = useState(''); const [f, setF] = useState('');
  const d = aktifDonem ?? sonDonem;
  const satirlar = useMemo(() => birimler.filter(b => b.tur === tur).map(b => {
    const k = kul.veri.filter(x => x.birimId === b.id && x.aktif);
    const at = atamalar.filter(a => a.birimId === b.id && a.durum === 'aktif');
    const c = cevaplar.filter(x => x.birimId === b.id && x.donemId === d?.id);
    return { b, kullanici: k.length, yonetici: k.some(x => x.rol === 'birim_yonetici'), eylem: at.length, gonderilen: c.filter(x => x.durum !== 'taslak').length, onayli: c.filter(x => x.durum === 'onayli').length,
      oran: d ? birimGenelOrani(b.id, eylemler, atamalar, cevaplar, donemler, d.id) : null };
  }).sort((a, b) => a.b.kisaAd.localeCompare(b.b.kisaAd, 'tr')), [birimler, tur, kul.veri, atamalar, cevaplar, d, eylemler, donemler]);
  const gor = satirlar.filter(s => (!q || s.b.kisaAd.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr'))) && (!f || (f === 'yoneticisiz' && !s.yonetici) || (f === 'girmedi' && s.eylem > 0 && s.gonderilen === 0)));
  if (yukleniyor || kul.yukleniyor) return <Yukleniyor />;
  const tum = birimler.filter(b => b.tur === tur).length;
  return <>
    <AltBar baslik="Paydaşlar" alt={d?.ad} sekmeler={undefined} sag={<div className="seg"><button className={tur === 'ilce' ? 'sec' : ''} onClick={() => setTur('ilce')}>İlçe belediyeleri</button><button className={tur === 'kurum' ? 'sec' : ''} onClick={() => setTur('kurum')}>Kurumlar</button></div>} />
    <div className="sayfa">
      <section className="izgara k4">
        <div className="kart kpi"><div className="et">{tur === 'ilce' ? 'İlçe belediyesi' : 'Kurum'}</div><div className="sy">{tum}</div></div>
        <div className="kart kpi"><div className="et">Yöneticisi olmayan</div><div className="sy" style={{ color: satirlar.some(s => !s.yonetici) ? 'var(--kirmizi)' : undefined }}>{satirlar.filter(s => !s.yonetici).length}</div><div className="al">Önce yönetici tanımlayın</div></div>
        <div className="kart kpi"><div className="et">Bu dönem veri gönderen</div><div className="sy">{satirlar.filter(s => s.gonderilen > 0).length}<span className="ikincil" style={{ fontSize: 16 }}> / {satirlar.filter(s => s.eylem > 0).length}</span></div></div>
        <div className="kart kpi"><div className="et">Aktif kullanıcı</div><div className="sy">{satirlar.reduce((a, s) => a + s.kullanici, 0)}</div></div>
      </section>
      <section className="kart">
        <div className="kart-bas"><div className="satir"><input className="girdi" placeholder="Ara" value={q} onChange={e => setQ(e.target.value)} style={{ width: 240, minHeight: 36 }} />
          <div className="alan" style={{ width: 220 }}><select value={f} onChange={e => setF(e.target.value)}><option value="">Tümü</option><option value="yoneticisiz">Yöneticisi olmayanlar</option><option value="girmedi">Bu dönem hiç göndermeyenler</option></select></div></div>
          <span className="kucuk ikincil">{gor.length} / {tum}</span></div>
        <div style={{ overflowX: 'auto' }}><table className="tablo">
          <thead><tr><th>{tur === 'ilce' ? 'BELEDİYE' : 'KURUM'}</th><th>KULLANICI</th><th>AKTİF EYLEM</th><th>BU DÖNEM</th><th style={{ width: 200 }}>İLERLEME</th><th style={{ textAlign: 'right' }}>İŞLEM</th></tr></thead>
          <tbody>{gor.map(s => <tr key={s.b.id}>
            <td><Link href={`/il/birimler/${s.b.id}`} style={{ fontWeight: 600, color: 'var(--metin)' }}>{s.b.ad}</Link></td>
            <td>{s.kullanici} {!s.yonetici && <span className="rozet r-kirmizi">Yönetici yok</span>}</td>
            <td>{s.eylem}</td>
            <td className="kucuk">{s.eylem ? <>{s.gonderilen} gönderildi · <b>{s.onayli} onaylı</b></> : '—'}</td>
            <td>{s.oran !== null ? <div className="satir" style={{ flexWrap: 'nowrap' }}><div style={{ flex: 1 }}><Cubuk oran={s.oran} /></div><b className="kucuk" style={{ width: 38, textAlign: 'right' }}>{yuzdeYaz(s.oran)}</b></div> : <span className="kucuk ikincil">—</span>}</td>
            <td style={{ textAlign: 'right' }}><Link className="btn cizgi kucuk" href={`/il/birimler/${s.b.id}`}>Aç</Link></td>
          </tr>)}{!gor.length && <tr><td colSpan={6} className="bos">Bu ölçütlere uyan kayıt yok.</td></tr>}</tbody>
        </table></div>
      </section>
    </div>
  </>;
}
