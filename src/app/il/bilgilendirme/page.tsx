'use client';
import { useState } from 'react';
import { AltBar } from '@/components/kabuk';
import { DuyuruPenceresi, HEDEF_AD, TUR_AD, type Duyuru } from '@/components/duyurular';
import { Yukleniyor } from '@/components/ui';
import { useOturum } from '@/lib/oturum';
import { tarihYaz, useKoleksiyon, useSimdi } from '@/lib/veri';

export default function Bilgilendirme() {
  const { profil } = useOturum();
  const yazar = profil?.rol === 'il_yonetici' || profil?.rol === 'il_yetkili';
  const { veri, yukleniyor } = useKoleksiyon<Duyuru>('duyurular', []);
  const [pen, setPen] = useState<null | { d: Duyuru | null }>(null);
  const [f, setF] = useState<'yayinda' | 'biten'>('yayinda');
  const simdi = useSimdi();
  if (yukleniyor) return <Yukleniyor />;
  const bugun = new Date(simdi).toISOString().slice(0, 10);
  const yayinda = (d: Duyuru) => !d.bitis || d.bitis >= bugun;
  const liste = veri.filter(d => f === 'yayinda' ? yayinda(d) : !yayinda(d)).sort((a, b) => Number(b.onemli) - Number(a.onemli) || b.zaman - a.zaman);
  return <>
    <AltBar baslik="AFAD İstanbul Bilgilendiriyor" alt={`${veri.filter(yayinda).length} yayında`}
      sag={<><div className="seg"><button className={f === 'yayinda' ? 'sec' : ''} onClick={() => setF('yayinda')}>Yayında</button><button className={f === 'biten' ? 'sec' : ''} onClick={() => setF('biten')}>Süresi dolan</button></div>
        {yazar && <button className="btn ana" onClick={() => setPen({ d: null })}>+ Yeni duyuru</button>}</>} />
    <div className="sayfa">
      <div className="not mavi">Duyurular ve rehber notları, seçtiğiniz hedefe göre ilçe belediyelerinin ve kurumların ana sayfasında “AFAD İstanbul Bilgilendiriyor” başlığıyla görünür.</div>
      <section className="kart">{!liste.length ? <div className="kart-ic ikincil">{f === 'yayinda' ? 'Yayında duyuru yok.' : 'Süresi dolan duyuru yok.'}</div>
        : <table className="tablo"><thead><tr><th>Başlık</th><th>Tür</th><th>Kime</th><th>Yayın</th><th>Bitiş</th><th /></tr></thead>
          <tbody>{liste.map(d => <tr key={d.id}>
            <td style={{ minWidth: 260 }}><b>{d.onemli && <span className="rozet r-amber" style={{ marginRight: 8 }}>Önemli</span>}{d.baslik}</b><div className="kucuk ikincil" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 520 }}>{d.metin}</div></td>
            <td className="kucuk" style={{ whiteSpace: 'nowrap' }}>{TUR_AD[d.tur]}</td>
            <td className="kucuk" style={{ whiteSpace: 'nowrap' }}>{HEDEF_AD[d.hedef]}</td>
            <td className="kucuk" style={{ whiteSpace: 'nowrap' }}>{tarihYaz(new Date(d.zaman).toISOString().slice(0, 10))}</td>
            <td className="kucuk" style={{ whiteSpace: 'nowrap' }}>{d.bitis ? tarihYaz(d.bitis) : 'Süresiz'}</td>
            <td style={{ textAlign: 'right' }}>{yazar && <button className="btn kucuk" onClick={() => setPen({ d })}>Düzenle</button>}</td>
          </tr>)}</tbody></table>}</section>
    </div>
    {pen && <DuyuruPenceresi d={pen.d} onKapat={() => setPen(null)} />}
  </>;
}
