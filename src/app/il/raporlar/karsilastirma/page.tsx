'use client';
import { useMemo, useState } from 'react';
import { AltBar, useTanimlar } from '@/components/kabuk';
import { Cubuk, Yukleniyor } from '@/components/ui';
import { useIlVeri } from '@/lib/il-veri';
import { yuzdeYaz } from '@/lib/motor';
import { karsilastir, raporHazirla, type KarsiHucre } from '@/lib/rapor';
import type { BirimTur } from '@/lib/tipler';

const EN_COK = 4;

function Hucre({ h }: { h: KarsiHucre }) {
  if (h.durum === 'atanmamis') return <span className="ikincil kucuk">Atanmamış</span>;
  if (h.durum === 'kapali') return <span className="ikincil kucuk">Kapalı / kapsam dışı</span>;
  if (h.oran === null) return h.sayi !== null ? <span className="kucuk"><b>{h.sayi.toLocaleString('tr-TR')}</b> {h.birim}</span> : <span className="kucuk" style={{ color: 'var(--kirmizi)' }}>Veri yok</span>;
  return <div className="satir" style={{ flexWrap: 'nowrap', gap: 8 }}><div style={{ flex: 1, minWidth: 40 }}><Cubuk oran={h.oran} /></div>
    <b className="kucuk" style={{ width: 40, textAlign: 'right', color: h.durum === 'veri_yok' ? 'var(--kirmizi)' : undefined }}>{yuzdeYaz(h.oran)}</b></div>;
}

export default function Karsilastirma() {
  const { eylemler, birimler, donemler, aktifDonem, sonDonem } = useTanimlar();
  const { atamalar, cevaplar, yukleniyor } = useIlVeri();
  const [donemId, setD] = useState((aktifDonem ?? sonDonem)?.id ?? '');
  const [tur, setTur] = useState<BirimTur>('ilce');
  const [secili, setSecili] = useState<string[]>([]);
  const aday = useMemo(() => birimler.filter(b => b.tur === tur).sort((a, b) => a.kisaAd.localeCompare(b.kisaAd, 'tr')), [birimler, tur]);
  const ad = (id: string) => birimler.find(b => b.id === id)?.kisaAd ?? id;
  const k = useMemo(() => donemId && secili.length ? karsilastir({ eylemler, atamalar, cevaplar, donemler, donemId }, secili) : null, [eylemler, atamalar, cevaplar, donemler, donemId, secili]);
  const r = useMemo(() => donemId ? raporHazirla({ eylemler, birimler, atamalar, cevaplar, donemler, donemId }) : null, [eylemler, birimler, atamalar, cevaplar, donemler, donemId]);
  if (yukleniyor) return <Yukleniyor />;
  const sira = (r?.birimSatirlari ?? []).filter(b => b.tur === tur && b.oran !== null).sort((a, b) => (a.sira ?? 999) - (b.sira ?? 999));
  const ilGenel = sira.length ? sira.reduce((a, b) => a + (b.oran ?? 0), 0) / sira.length : null;
  const ekle = (id: string) => { if (id && !secili.includes(id) && secili.length < EN_COK) setSecili([...secili, id]); };
  const sutun = `minmax(240px, 1.6fr) repeat(${Math.max(secili.length, 1)}, minmax(150px, 1fr))`;

  return <>
    <AltBar baslik="Raporlar" sekmeler={[['/il/raporlar', 'Dönem raporu'], ['/il/raporlar/karsilastirma', 'Karşılaştırma']]}
      sag={<div className="alan" style={{ width: 190 }}><select value={donemId} onChange={e => setD(e.target.value)}>{[...donemler].sort((a, b) => b.sira - a.sira).map(x => <option key={x.id} value={x.id}>{x.ad}{x.durum === 'kilitli' ? ' · kilitli' : ''}</option>)}</select></div>} />
    <div className="sayfa">
      <section className="kart"><div className="kart-ic satir" style={{ gap: 12, flexWrap: 'wrap' }}>
        <div className="seg"><button className={tur === 'ilce' ? 'sec' : ''} onClick={() => { setTur('ilce'); setSecili([]); }}>İlçe belediyeleri</button><button className={tur === 'kurum' ? 'sec' : ''} onClick={() => { setTur('kurum'); setSecili([]); }}>Kurumlar</button></div>
        {secili.map(id => <span key={id} className="karsi-cip">{ad(id)}<button aria-label={`${ad(id)} çıkar`} onClick={() => setSecili(secili.filter(x => x !== id))}>×</button></span>)}
        {secili.length < EN_COK && <div className="alan" style={{ width: 220 }}><select value="" onChange={e => ekle(e.target.value)}><option value="">+ {tur === 'ilce' ? 'İlçe' : 'Kurum'} ekle ({secili.length}/{EN_COK})</option>{aday.filter(b => !secili.includes(b.id)).map(b => <option key={b.id} value={b.id}>{b.kisaAd}</option>)}</select></div>}
        {sira.length >= 2 && !secili.length && <button className="btn kucuk" onClick={() => setSecili(sira.slice(0, 2).map(x => x.id).concat(sira.slice(-2).map(x => x.id)).filter((x, i, a) => a.indexOf(x) === i).slice(0, EN_COK))}>En yüksek 2 ve en düşük 2</button>}
      </div></section>

      {!k ? <div className="kart kart-ic ikincil">Karşılaştırmak için en fazla {EN_COK} {tur === 'ilce' ? 'ilçe' : 'kurum'} seçin.</div> : <section className="kart karsi">
        <div className="karsi-satir karsi-bas" style={{ gridTemplateColumns: sutun }}><div>Genel ilerleme</div>{secili.map((id, i) => <div key={id}><b>{ad(id)}</b><Hucre h={{ durum: 'var', oran: k.genel[i], sayi: null, birim: '' }} /></div>)}</div>
        {k.afetler.length > 0 && <>
          <div className="karsi-ara">Afet türüne göre ortalama</div>
          {k.afetler.map(a => <div key={a.afet} className="karsi-satir" style={{ gridTemplateColumns: sutun }}><div><b>{a.afet}</b></div>{a.degerler.map((v, i) => <div key={i}>{v === null ? <span className="ikincil kucuk">—</span> : <Hucre h={{ durum: 'var', oran: v, sayi: null, birim: '' }} />}</div>)}</div>)}
        </>}
        <div className="karsi-ara">Eylemler ({k.satirlar.length})</div>
        {k.satirlar.map(s => <div key={s.eylem.kod} className="karsi-satir" style={{ gridTemplateColumns: sutun }}>
          <div className="kes" title={s.eylem.ad}><b>{s.eylem.kod}</b> <span className="kucuk">{s.eylem.ad}</span></div>
          {s.hucreler.map((h, i) => <div key={i}><Hucre h={h} /></div>)}</div>)}
        <div className="kart-ic kucuk ikincil" style={{ borderTop: '1px solid var(--cizgi-acik)' }}>Yalnız AFAD değerlendirmesinden geçen veriler. Kırmızı: atanmış ama değerlendirilmiş verisi yok (%0 sayılır). Faaliyet eylemlerinde kümülatif sayı gösterilir.</div>
      </section>}

      <section className="kart"><div className="kart-bas"><h2 className="h2">{tur === 'ilce' ? 'İlçe' : 'Kurum'} sıralaması · {sira.length}</h2><span className="kucuk ikincil">Ortalama {yuzdeYaz(ilGenel)} · satıra tıklayınca karşılaştırmaya eklenir</span></div>
        {!sira.length ? <div className="kart-ic ikincil">Yüzde ile izlenen eylemi olan {tur === 'ilce' ? 'ilçe' : 'kurum'} yok.</div> :
          <table className="tablo"><thead><tr><th style={{ width: 56 }}>Sıra</th><th>{tur === 'ilce' ? 'İlçe' : 'Kurum'}</th><th style={{ width: 110 }}>Aktif eylem</th><th style={{ width: 130 }}>Değerlendirilen</th><th style={{ width: 280 }}>Genel ilerleme</th><th style={{ width: 110 }}>Ortalamaya göre</th></tr></thead>
            <tbody>{sira.map(b => { const f = ilGenel === null || b.oran === null ? null : Math.round((b.oran - ilGenel) * 100); return <tr key={b.id} style={{ cursor: secili.length < EN_COK ? 'pointer' : undefined, background: secili.includes(b.id) ? '#EEF4FB' : undefined }} onClick={() => ekle(b.id)}>
              <td>{b.sira}</td><td><b>{b.ad}</b></td><td>{b.eylem}</td><td>{b.degerlendirilen}</td>
              <td><Hucre h={{ durum: 'var', oran: b.oran, sayi: null, birim: '' }} /></td>
              <td className="kucuk" style={{ fontWeight: 600, color: f === null ? undefined : f > 0 ? 'var(--yesil)' : f < 0 ? 'var(--kirmizi)' : 'var(--ikincil)' }}>{f === null ? '—' : `${f > 0 ? '+' : ''}${f} puan`}</td></tr>; })}</tbody></table>}
      </section>
    </div>
  </>;
}
