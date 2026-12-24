'use client';
import { Fragment, useMemo, useState } from 'react';
import { AltBar, useTanimlar } from '@/components/kabuk';
import { Cubuk, Yukleniyor } from '@/components/ui';
import { useIlVeri } from '@/lib/il-veri';
import { eylemHazirMi, eylemToplami, ilGenelOrani, yuzdeYaz, type SoruToplami } from '@/lib/motor';
import { AFET_TURLERI } from '@/lib/tipler';

const fark = (a: number | null, b: number | null) => a === null || b === null ? null : Math.round((a - b) * 100);
const Fark = ({ p }: { p: number | null }) => p === null ? null : <span className="kucuk" style={{ color: p > 0 ? 'var(--yesil)' : p < 0 ? 'var(--kirmizi)' : 'var(--ikincil)', fontWeight: 600 }}>{p > 0 ? '+' : ''}{p} puan</span>;

function SoruSatiri({ t }: { t: SoruToplami }) {
  const ozet = t.tip === 'referansli' ? <>Ortalama <b>{yuzdeYaz(t.ortalama)}</b> · toplam oran {yuzdeYaz(t.toplamOran)} · {t.toplamDeger?.toLocaleString('tr-TR')} / {t.toplamReferans?.toLocaleString('tr-TR')} {t.soru.birim}</>
    : t.tip === 'yuzde' ? <>İlçe/kurum ortalaması <b>{yuzdeYaz(t.ortalama)}</b></>
    : t.tip === 'sayi' ? <>Toplam <b>{t.toplamDeger?.toLocaleString('tr-TR')} {t.soru.birim}</b> · bu dönem +{t.buDonem?.toLocaleString('tr-TR')}</>
    : <><b>{t.evet} Evet</b> · {t.hayir} Hayır · {t.girilmedi} girilmedi{t.birimSayisi ? ` · Evet oranı ${yuzdeYaz((t.evet ?? 0) / t.birimSayisi)}` : ''}</>;
  return <tr style={{ background: 'var(--zemin2)' }}><td /><td colSpan={2} className="kucuk kes" title={t.soru.metin}>{t.soru.ana && <span className="rozet r-koyu" style={{ marginRight: 6 }}>Ana</span>}{t.soru.metin}</td><td colSpan={4} className="kucuk">{ozet}</td></tr>;
}

export default function GenelToplam() {
  const { eylemler, donemler, aktifDonem, sonDonem } = useTanimlar();
  const { atamalar, cevaplar, yukleniyor } = useIlVeri();
  const [donemId, setD] = useState((aktifDonem ?? sonDonem)?.id ?? '');
  const [afet, setAfet] = useState(''); const [tur, setTur] = useState(''); const [acik, setAcik] = useState<Set<string>>(new Set());
  const d = donemler.find(x => x.id === donemId);
  const onceki = d ? donemler.filter(x => x.sira < d.sira).sort((a, b) => b.sira - a.sira)[0] : undefined;
  const liste = useMemo(() => !d ? [] : eylemler.filter(e => eylemHazirMi(e) && (!afet || e.afet === afet) && (!tur || e.tur === tur)).map(e => ({
    t: eylemToplami(e, atamalar, cevaplar, donemler, d.id), o: onceki ? eylemToplami(e, atamalar, cevaplar, donemler, onceki.id).oran : null })), [d, onceki, eylemler, atamalar, cevaplar, donemler, afet, tur]);
  if (yukleniyor) return <Yukleniyor />;
  const genel = d ? ilGenelOrani(liste.map(x => x.t.eylem), atamalar, cevaplar, donemler, d.id) : null;
  const genelOnceki = onceki ? ilGenelOrani(liste.map(x => x.t.eylem), atamalar, cevaplar, donemler, onceki.id) : null;
  const oranli = liste.filter(x => x.t.oran !== null);
  return <>
    <AltBar baslik="Genel Toplam" alt="Yalnız AFAD değerlendirmesinden geçen veriler" sag={<div className="alan" style={{ width: 200 }}><select value={donemId} onChange={e => setD(e.target.value)}>{[...donemler].sort((a, b) => b.sira - a.sira).map(x => <option key={x.id} value={x.id}>{x.ad}{x.durum === 'kilitli' ? ' · kilitli' : ''}</option>)}</select></div>} />
    <div className="sayfa">
      <section className="izgara k4">
        <div className="kart kpi"><div className="et">İl geneli ilerleme</div><div className="sy">{yuzdeYaz(genel)}</div><div className="al">Eylem oranlarının ortalaması · <Fark p={fark(genel, genelOnceki)} /></div></div>
        <div className="kart kpi"><div className="et">Yüzde ile izlenen eylem</div><div className="sy">{oranli.length}</div><div className="al">Referanslı, yüzde ya da evet/hayır</div></div>
        <div className="kart kpi"><div className="et">Faaliyet eylemi</div><div className="sy">{liste.length - oranli.length}</div><div className="al">Yüzde yok; toplam sayı izlenir</div></div>
        <div className="kart kpi"><div className="et">Veri girmeyen atama</div><div className="sy">{liste.reduce((a, x) => a + x.t.veriYok, 0)}</div><div className="al">{liste.reduce((a, x) => a + x.t.guncellenmedi, 0)} atama bu dönem güncellenmedi</div></div>
      </section>
      <section className="kart">
        <div className="kart-bas"><div className="satir">
          <div className="alan" style={{ width: 180 }}><select value={afet} onChange={e => setAfet(e.target.value)}><option value="">Tüm afet türleri</option>{AFET_TURLERI.map(a => <option key={a}>{a}</option>)}</select></div>
          <div className="alan" style={{ width: 180 }}><select value={tur} onChange={e => setTur(e.target.value)}><option value="">İlçe ve kurum</option><option value="ilce">İlçe eylemleri</option><option value="kurum">Kurum eylemleri</option></select></div></div>
          <span className="kucuk ikincil">Satıra tıklayınca sorular açılır</span></div>
        <div style={{ overflowX: 'auto' }}><table className="tablo" style={{ tableLayout: 'fixed', minWidth: 980 }}>
          <colgroup><col style={{ width: 92 }} /><col /><col style={{ width: 120 }} /><col style={{ width: 200 }} /><col style={{ width: 110 }} /><col style={{ width: 100 }} /><col style={{ width: 120 }} /></colgroup>
          <thead><tr><th>KOD</th><th>EYLEM</th><th>BİRİM</th><th>İL GENELİ (ORTALAMA)</th><th>TOPLAM ORAN</th><th>DEĞİŞİM</th><th>VERİ GİRMEYEN</th></tr></thead>
          <tbody>{liste.map(({ t, o }) => { const a = acik.has(t.eylem.kod); const sayiSoru = t.sorular.find(x => x.tip === 'sayi'); return <Fragment key={t.eylem.kod}>
            <tr style={{ cursor: 'pointer' }} onClick={() => { const n = new Set(acik); if (a) n.delete(t.eylem.kod); else n.add(t.eylem.kod); setAcik(n); }}>
              <td><b>{t.eylem.kod}</b></td><td className="kes" title={t.eylem.ad}>{a ? '▾ ' : '▸ '}{t.eylem.ad}</td><td>{t.birimler.length} {t.eylem.tur === 'ilce' ? 'ilçe' : 'kurum'}</td>
              <td>{t.oran !== null ? <div className="satir" style={{ flexWrap: 'nowrap' }}><div style={{ flex: 1 }}><Cubuk oran={t.oran} /></div><b className="kucuk" style={{ width: 38, textAlign: 'right' }}>{yuzdeYaz(t.oran)}</b></div> : <span className="kucuk">{sayiSoru ? <><b>{sayiSoru.toplamDeger?.toLocaleString('tr-TR')}</b> {sayiSoru.soru.birim} toplam</> : '—'}</span>}</td>
              <td className="kucuk">{yuzdeYaz(t.toplamOran)}</td><td><Fark p={fark(t.oran, o)} /></td>
              <td className="kucuk">{t.veriYok ? <span style={{ color: 'var(--kirmizi)' }}>{t.veriYok}</span> : '0'}{t.guncellenmedi ? <span className="ikincil"> · {t.guncellenmedi} güncellenmedi</span> : ''}</td>
            </tr>{a && t.sorular.map(x => <SoruSatiri key={x.soru.id} t={x} />)}</Fragment>; })}
            {!liste.length && <tr><td colSpan={7} className="bos">Bu ölçütlere uyan yayında eylem yok.</td></tr>}</tbody>
        </table></div>
        <div className="kart-ic kucuk ikincil" style={{ borderTop: '1px solid var(--cizgi-acik)', lineHeight: 1.6 }}>
          <b>Hesap:</b> İl geneli, eyleme atanmış her ilçe/kurumun oranının ortalamasıdır; her birim eşit sayılır. Toplam oran Σdeğer ÷ Σreferans olarak ayrıca verilir. Değerler kümülatiftir: girilmeyen dönemde son değerlendirilmiş değer taşınır. Kapalı ve kapsam dışı atamalar hesaba katılmaz; aktif olup hiç veri girmeyen birim %0 sayılır.</div>
      </section>
    </div>
  </>;
}
