'use client';
/* eslint-disable @next/next/no-img-element */
import { useMemo, useState } from 'react';
import { AltBar, useTanimlar } from '@/components/kabuk';
import { Cubuk, Yukleniyor, useBildirim } from '@/components/ui';
import { useIlVeri } from '@/lib/il-veri';
import { yuzdeYaz } from '@/lib/motor';
import { raporHazirla, type BirimSatiri } from '@/lib/rapor';
import { useSimdi } from '@/lib/veri';


function BirimTablo({ ad, liste }: { ad: string; liste: BirimSatiri[] }) {
  return <section className="rapor-bolum">
    <h2>{ad} <small>{liste.length}</small></h2>
    {!liste.length ? <p className="ikincil kucuk">Atanmış eylemi olan {ad.toLocaleLowerCase('tr')} yok.</p> :
      <table className="tablo rapor-tablo"><thead><tr><th style={{ width: 48 }}>Sıra</th><th>{ad === 'İlçe belediyeleri' ? 'İlçe' : 'Kurum'}</th><th>Aktif eylem</th><th>Gönderilen</th><th>Değerlendirilen</th><th>Veri girmeyen</th><th style={{ width: 200 }}>Genel ilerleme</th></tr></thead>
        <tbody>{liste.map(b => <tr key={b.id}><td>{b.sira ?? '—'}</td><td><b>{b.ad}</b></td><td>{b.eylem}</td><td>{b.gonderilen}</td><td>{b.degerlendirilen}</td>
          <td>{b.veriYok ? <span style={{ color: 'var(--kirmizi)' }}>{b.veriYok}</span> : 0}</td>
          <td><div className="satir" style={{ flexWrap: 'nowrap' }}><div style={{ flex: 1 }}><Cubuk oran={b.oran} /></div><b className="kucuk" style={{ width: 40, textAlign: 'right' }}>{yuzdeYaz(b.oran)}</b></div></td></tr>)}</tbody></table>}
  </section>;
}

export default function Raporlar() {
  const { eylemler, birimler, donemler, aktifDonem, sonDonem } = useTanimlar();
  const { atamalar, cevaplar, yukleniyor } = useIlVeri();
  const [donemId, setD] = useState((aktifDonem ?? sonDonem)?.id ?? '');
  const [mesgul, setM] = useState(false);
  const bildir = useBildirim();
  const simdi = useSimdi();
  const r = useMemo(() => donemId ? raporHazirla({ eylemler, birimler, atamalar, cevaplar, donemler, donemId }) : null, [eylemler, birimler, atamalar, cevaplar, donemler, donemId]);
  if (yukleniyor) return <Yukleniyor />;
  const tarih = new Date(simdi).toLocaleDateString('tr-TR', { day: '2-digit', month: 'long', year: 'numeric' });

  async function excel() {
    if (!r) return; setM(true);
    try { const { raporExcel } = await import('@/lib/excel'); await raporExcel(r, `IRAP_Donem_Raporu_${donemId}.xlsx`); bildir('Excel dosyası indirildi.'); }
    catch (x) { bildir('Excel oluşturulamadı: ' + (x as Error).message, true); }
    setM(false);
  }

  const ilce = r?.birimSatirlari.filter(b => b.tur === 'ilce').sort((a, b) => (a.sira ?? 999) - (b.sira ?? 999) || a.ad.localeCompare(b.ad, 'tr')) ?? [];
  const kurum = r?.birimSatirlari.filter(b => b.tur === 'kurum').sort((a, b) => (a.sira ?? 999) - (b.sira ?? 999) || a.ad.localeCompare(b.ad, 'tr')) ?? [];

  return <>
    <AltBar baslik="Raporlar" sekmeler={[['/il/raporlar', 'Dönem raporu'], ['/il/raporlar/karsilastirma', 'Karşılaştırma']]}
      sag={<div className="satir yazdirma-yok">
        <div className="alan" style={{ width: 190 }}><select value={donemId} onChange={e => setD(e.target.value)}>{[...donemler].sort((a, b) => b.sira - a.sira).map(x => <option key={x.id} value={x.id}>{x.ad}{x.durum === 'kilitli' ? ' · kilitli' : ''}</option>)}</select></div>
        <button className="btn" disabled={!r || mesgul} onClick={excel}>{mesgul ? 'Hazırlanıyor…' : 'Excel indir'}</button>
        <button className="btn ana" disabled={!r} onClick={() => window.print()}>Yazdır / PDF</button></div>} />
    <div className="sayfa">
      {!r ? <div className="kart kart-ic ikincil">Henüz dönem yok.</div> : <article className="rapor-belge">
        <header className="rapor-bas">
          <div className="satir" style={{ gap: 14, flexWrap: 'nowrap' }}><img src="/marka/afad.svg" alt="AFAD" style={{ height: 34 }} /><img src="/marka/irap.svg" alt="İRAP" style={{ height: 44 }} /></div>
          <div style={{ textAlign: 'right' }}><div className="kucuk ikincil">İstanbul Valiliği · İl Afet ve Acil Durum Müdürlüğü</div><div className="kucuk ikincil">{tarih}</div></div>
        </header>
        <h1 className="rapor-baslik">İRAP Dönem Durum Raporu</h1>
        <p className="rapor-alt">{r.donem?.ad} · Yalnız AFAD değerlendirmesinden geçen veriler · {r.donem?.durum === 'kilitli' ? 'Dönem kilitli (kesin)' : 'Dönem açık (ara durum)'}</p>
        <div className="rapor-kpi">
          {[['İl geneli ilerleme', yuzdeYaz(r.ilGenel), 'Yüzdeli eylemlerin ortalaması'], ['Yayındaki eylem', String(r.ozet.eylem), `${r.ozet.oranliEylem} yüzde ile izleniyor`],
            ['Veri girişi', yuzdeYaz(r.ozet.girisOrani), `${r.ozet.gonderilen} / ${r.ozet.atama} aktif atama`], ['Değerlendirilen', String(r.ozet.degerlendirilen), `${r.ozet.bekleyen} kayıt bekliyor`]]
            .map(([a, b, c]) => <div key={a}><span>{a}</span><b>{b}</b><small>{c}</small></div>)}
        </div>
        <section className="rapor-bolum"><h2>Afet türüne göre</h2>
          {!r.afetler.length ? <p className="ikincil kucuk">Yayında eylem yok.</p> : <table className="tablo rapor-tablo"><thead><tr><th>Afet türü</th><th>Eylem</th><th>Yüzdeli</th><th style={{ width: 260 }}>Ortalama ilerleme</th></tr></thead>
            <tbody>{r.afetler.map(a => <tr key={a.afet}><td><b>{a.afet}</b></td><td>{a.eylem}</td><td>{a.oranli}</td>
              <td>{a.oran === null ? <span className="kucuk ikincil">Faaliyet eylemleri</span> : <div className="satir" style={{ flexWrap: 'nowrap' }}><div style={{ flex: 1 }}><Cubuk oran={a.oran} /></div><b className="kucuk" style={{ width: 40, textAlign: 'right' }}>{yuzdeYaz(a.oran)}</b></div>}</td></tr>)}</tbody></table>}
        </section>
        <section className="rapor-bolum"><h2>Eylemler <small>{r.eylemSatirlari.length}</small></h2>
          {!r.eylemSatirlari.length ? <p className="ikincil kucuk">Yayında eylem yok.</p> : <table className="tablo rapor-tablo"><thead><tr><th style={{ width: 70 }}>Kod</th><th>Eylem</th><th style={{ width: 120 }}>Afet</th><th style={{ width: 80 }}>Birim</th><th style={{ width: 150 }}>İlerleme</th><th style={{ width: 90 }}>Veri yok</th></tr></thead>
            <tbody>{r.eylemSatirlari.map(e => <tr key={e.kod}><td><b>{e.kod}</b></td><td>{e.ad}</td><td className="kucuk">{e.afet}</td><td className="kucuk">{e.birimSayisi} {e.tur === 'ilce' ? 'ilçe' : 'kurum'}</td>
              <td>{e.oran !== null ? <b>{yuzdeYaz(e.oran)}</b> : e.faaliyet ? <span className="kucuk"><b>{e.faaliyet.toplam.toLocaleString('tr-TR')}</b> {e.faaliyet.birim}</span> : '—'}{e.toplamOran !== null && <span className="kucuk ikincil"> · toplam {yuzdeYaz(e.toplamOran)}</span>}</td>
              <td className="kucuk">{e.veriYok ? <span style={{ color: 'var(--kirmizi)' }}>{e.veriYok}</span> : 0}{e.guncellenmedi ? <span className="ikincil"> · {e.guncellenmedi} eski</span> : ''}</td></tr>)}</tbody></table>}
        </section>
        <BirimTablo ad="İlçe belediyeleri" liste={ilce} />
        <BirimTablo ad="Kurumlar" liste={kurum} />
        <footer className="rapor-not"><b>Hesap yöntemi.</b> İl geneli, yüzde ile izlenen eylemlerin il oranlarının ortalamasıdır; her eylemde her birim eşit sayılır. Toplam oran Σdeğer ÷ Σreferans olarak ayrıca verilir. Değerler kümülatiftir: veri girilmeyen dönemde son değerlendirilmiş değer taşınır (“eski”). Kapalı ve kapsam dışı atamalar hesaba katılmaz; aktif olup hiç değerlendirilmiş verisi olmayan birim %0 sayılır. Faaliyet (sayı) eylemleri yüzde almaz, kümülatif toplamları verilir.</footer>
      </article>}
    </div>
  </>;
}
