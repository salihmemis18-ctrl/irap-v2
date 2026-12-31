'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AltBar, SEKME_EYLEM, useTanimlar } from '@/components/kabuk';
import { Cubuk, Yukleniyor } from '@/components/ui';
import { YeniEylem } from '@/components/yeni-eylem';
import { TopluYukleme } from '@/components/toplu-yukleme';
import { useIlVeri } from '@/lib/il-veri';
import { anaSoru, eylemHazirMi, eylemToplami, yuzdeYaz } from '@/lib/motor';
import { AFET_TURLERI } from '@/lib/tipler';

export default function Eylemler() {
  const { eylemler, birimler, birimAd, aktifDonem, sonDonem, donemler } = useTanimlar();
  const { atamalar, cevaplar, yukleniyor } = useIlVeri();
  const [q, setQ] = useState(''); const [afet, setAfet] = useState(''); const [tur, setTur] = useState(''); const [yeni, setYeni] = useState(false); const [toplu, setToplu] = useState(false);
  const router = useRouter();
  const donem = aktifDonem ?? sonDonem;

  const satirlar = useMemo(() => eylemler.map(e => {
    const aktif = atamalar.filter(a => a.eylemKod === e.kod && a.durum === 'aktif');
    const toplam = donem ? eylemToplami(e, atamalar, cevaplar, donemler, donem.id) : null;
    const veriGiren = new Set(cevaplar.filter(c => c.eylemKod === e.kod && c.donemId === donem?.id).map(c => c.birimId)).size;
    return { e, aktif: aktif.length, sorumlu: aktif.length === 1 ? birimAd(aktif[0].birimId) : `${aktif.length} ${e.tur === 'ilce' ? 'ilçe' : 'kurum'}`, toplam, veriGiren, hazir: eylemHazirMi(e), ana: anaSoru(e) };
  }), [eylemler, atamalar, cevaplar, donem, donemler, birimAd]);

  const gorunen = satirlar.filter(s => (!q || (s.e.kod + ' ' + s.e.ad).toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr'))) && (!afet || s.e.afet === afet) && (!tur || s.e.tur === tur));
  if (yukleniyor) return <Yukleniyor />;

  return <>
    <AltBar baslik="Eylemler" sekmeler={SEKME_EYLEM} sag={<><button className="btn" onClick={() => setToplu(true)}>Toplu yükle</button><button className="btn ana" onClick={() => setYeni(true)}>+ Yeni eylem</button></>} />
    <div className="sayfa">
      <section className="kart kart-ic" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,2fr) 1fr 1fr', gap: 12 }}>
        <div className="alan"><label>Eylem adı / kodu</label><input className="girdi" value={q} onChange={e => setQ(e.target.value)} placeholder="Ör. İLÇ-04 ya da irtibat bürosu" /></div>
        <div className="alan"><label>Afet türü</label><select value={afet} onChange={e => setAfet(e.target.value)}><option value="">Tümü</option>{AFET_TURLERI.map(a => <option key={a}>{a}</option>)}</select></div>
        <div className="alan"><label>Sorumlu</label><select value={tur} onChange={e => setTur(e.target.value)}><option value="">Tümü</option><option value="ilce">İlçe belediyeleri</option><option value="kurum">Kurumlar</option></select></div>
      </section>
      <section className="kart">
        <div className="kart-bas"><h2 className="h2">Eylem listesi · {donem?.ad ?? 'dönem yok'}</h2><span className="kucuk ikincil">{gorunen.length} / {eylemler.length} eylem</span></div>
        <div style={{ overflowX: 'auto' }}><table className="tablo" style={{ tableLayout: 'fixed', minWidth: 940 }}>
          <colgroup><col style={{ width: 92 }} /><col /><col style={{ width: 130 }} /><col style={{ width: 140 }} /><col style={{ width: 170 }} /><col style={{ width: 110 }} /><col style={{ width: 110 }} /></colgroup>
          <thead><tr><th>KOD</th><th>EYLEM</th><th>AFET TÜRÜ</th><th>SORUMLU</th><th>İL GENELİ</th><th>DURUM</th><th style={{ textAlign: 'right' }}>İŞLEM</th></tr></thead>
          <tbody>
            {gorunen.map(s => <tr key={s.e.kod}>
              <td><b>{s.e.kod}</b></td>
              <td><Link href={`/il/eylemler/${encodeURIComponent(s.e.kod)}`} className="kes" style={{ display: 'block', fontWeight: 600, color: 'var(--metin)' }} title={s.e.ad}>{s.e.ad}</Link>
                <div className="kucuk ikincil kes">{s.ana ? <>{s.ana.tip === 'referansli' ? (s.ana.yon === 'azalis' ? '↓ ' : '↑ ') : ''}{s.ana.metin}</> : s.e.sorular.some(x => x.aktif) ? 'Faaliyet eylemi · yüzde yok, toplam izlenir' : 'Soru tanımlanmadı'}</div></td>
              <td className="kes">{s.e.afet}</td>
              <td className="kes" title={s.sorumlu}>{s.sorumlu}</td>
              <td>{s.toplam?.oran !== null && s.toplam?.oran !== undefined ? <div className="satir" style={{ flexWrap: 'nowrap' }}><div style={{ flex: 1 }}><Cubuk oran={s.toplam.oran} /></div><b className="kucuk" style={{ width: 38, textAlign: 'right' }}>{yuzdeYaz(s.toplam.oran)}</b></div> : <span className="kucuk ikincil">{s.veriGiren} / {s.aktif} veri</span>}</td>
              <td>{s.hazir ? <span className="rozet r-yesil">Yayında</span> : <span className="rozet r-amber">Taslak</span>}</td>
              <td style={{ textAlign: 'right' }}><Link className="btn cizgi kucuk" href={`/il/eylemler/${encodeURIComponent(s.e.kod)}`}>Sorular · {s.e.sorular.filter(x => x.aktif).length}</Link></td>
            </tr>)}
            {!gorunen.length && <tr><td colSpan={7} className="bos">{eylemler.length ? 'Bu ölçütlere uyan eylem yok.' : 'Henüz eylem yok. “+ Yeni eylem” ile başlayın ya da eylem listesini toplu yükleyin.'}</td></tr>}
          </tbody>
        </table></div>
      </section>
    </div>
    {toplu && <TopluYukleme birimler={birimler} eylemler={eylemler} onKapat={() => setToplu(false)} />}
    {yeni && <YeniEylem birimler={birimler} kodlar={eylemler.map(e => e.kod)} onKapat={() => setYeni(false)} onOlustu={k => { setYeni(false); router.push(`/il/eylemler/${encodeURIComponent(k)}`); }} />}
  </>;
}
