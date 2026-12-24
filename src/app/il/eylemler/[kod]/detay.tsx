'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteDoc, doc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { AltBar, useTanimlar } from '@/components/kabuk';
import { Alan, AtamaRozet, CevapRozet, Onay, Pencere, Yukleniyor, useBildirim } from '@/components/ui';
import { BirimSecici } from '@/components/yeni-eylem';
import { useIlVeri } from '@/lib/il-veri';
import { eylemHazirMi, soruTanimKontrol } from '@/lib/motor';
import { AFET_TURLERI, BIRIMLER_LISTESI, type Atama, type Eylem, type Soru, type SoruTip } from '@/lib/tipler';
import { gecmiseYaz } from '@/lib/veri';
import { useOturum } from '@/lib/oturum';

const TIP_AD: Record<SoruTip, string> = { referansli: 'Referanslı sayı', yuzde: 'Yüzde', sayi: 'Sayı (referanssız)', evethayir: 'Evet / Hayır' };
const TIP_ACIK: Record<SoruTip, string> = {
  referansli: 'Bugüne kadarki toplam girilir; referansa oranlanarak yüzde ilerlemeye dönüşür.',
  yuzde: 'Bugüne kadarki tamamlanma yüzdesi girilir (0–100). İl geneli ilçe yüzdelerinin ortalamasıdır.',
  sayi: 'Yalnız bu dönemde yapılan girilir; sistem dönemleri toplar. Yüzde hesaplanmaz. Ör. eğitim verilen kişi.',
  evethayir: 'Son cevap geçerlidir. Genel toplamda kaç birimin Evet dediği görünür.',
};
const hesapYaz = (s: Soru) => s.tip === 'referansli' ? (s.yon === 'azalis' ? '(referans − cevap) ÷ referans' : 'cevap ÷ referans') : s.tip === 'yuzde' ? 'girilen %' : s.tip === 'sayi' ? 'dönemler toplanır' : 'Evet sayısı';
const yeniId = () => 's' + Math.random().toString(36).slice(2, 8);

export default function EylemDetay({ kod }: { kod: string }) {
  const { eylemler, birimler, birimAd, aktifDonem } = useTanimlar();
  const { atamalar, cevaplar, yukleniyor } = useIlVeri();
  const { profil } = useOturum();
  const yazar = profil?.rol === 'il_yonetici' || profil?.rol === 'il_yetkili';
  const e = eylemler.find(x => x.kod === kod);
  const bildir = useBildirim();
  const router = useRouter();
  const [pen, setPen] = useState<null | { t: 'soru'; i: number | null } | { t: 'ref' } | { t: 'eylem' } | { t: 'sil' } | { t: 'soruSil'; i: number } | { t: 'kapat'; ids: string[]; durum: Atama['durum'] } | { t: 'ekle' }>(null);
  const [secAt, setSecAt] = useState<Set<string>>(new Set());

  const ilgili = useMemo(() => cevaplar.filter(c => c.eylemKod === kod), [cevaplar, kod]);
  const soruVeri = (id: string) => new Set(ilgili.filter(c => c.degerler?.[id] !== null && c.degerler?.[id] !== undefined).map(c => c.birimId)).size;
  const ata = atamalar.filter(a => a.eylemKod === kod).sort((a, b) => birimAd(a.birimId).localeCompare(birimAd(b.birimId), 'tr'));
  const veriVar = ilgili.length > 0;

  if (yukleniyor) return <Yukleniyor />;
  if (!e) return <><AltBar baslik={<><Link href="/il/eylemler">Eylemler</Link> › {kod}</>} /><div className="sayfa"><div className="kart bos">Bu eylem bulunamadı ya da silinmiş.</div></div></>;

  const kaydet = async (degisim: Partial<Eylem>, islem: string) => { await updateDoc(doc(db, 'eylemler', kod), degisim); await gecmiseYaz(islem, { kod }); };
  const hazir = eylemHazirMi(e);
  const aktifSorular = e.sorular.filter(s => s.aktif);

  return <>
    <AltBar baslik={<><Link href="/il/eylemler">Eylemler</Link><span className="ikincil">›</span>{kod}</>} alt="Referans ve sorular" sag={<Link className="btn" href="/il/eylemler">‹ Eylem listesi</Link>} />
    <div className="sayfa">
      <div className={'not ' + (hazir ? 'yesil' : '')}>{hazir
        ? <><b>Eylem yayında.</b> Atanan birimler veri giriş ekranında bu soruları görüyor. Veri girilmiş sorularda tip, birim ve başarı yönü kilitlidir; yalnız metin düzeltilebilir.</>
        : <><b>Eylem taslak.</b> En az bir soru{e.sorular.some(s => s.aktif && s.tip === 'referansli') ? ' ve referans sayı' : ''} tanımlanınca birimlerin ekranında görünür.</>}</div>

      <div className="izgara" style={{ gridTemplateColumns: 'minmax(0,1.4fr) minmax(0,1fr)' }}>
        <section className="kart kart-ic" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="satir" style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
            <div style={{ minWidth: 0 }}><span className="rozet r-koyu">{e.kod}</span><h2 className="kes" style={{ margin: '10px 0 0', fontSize: 19 }} title={e.ad}>{e.ad}</h2></div>
            {yazar && <div className="satir" style={{ flexWrap: 'nowrap' }}><button className="btn cizgi kucuk" onClick={() => setPen({ t: 'eylem' })}>Düzenle</button><button className="btn sil kucuk" onClick={() => veriVar ? bildir('Bu eyleme veri girildi; silinemez. Atamaları kapatabilirsiniz.', true) : setPen({ t: 'sil' })}>Sil</button></div>}
          </div>
          <div className="izgara k4" style={{ gap: 10 }}>{[['Afet türü', e.afet], ['Sorumlu', `${ata.filter(a => a.durum === 'aktif').length} ${e.tur === 'ilce' ? 'ilçe' : 'kurum'}`], ['Dönem', aktifDonem?.ad ?? '—'], ['Veri giren', `${new Set(ilgili.filter(c => c.donemId === aktifDonem?.id).map(c => c.birimId)).size} / ${ata.filter(a => a.durum === 'aktif').length}`]].map(([a, b]) =>
            <div key={a} style={{ background: 'var(--zemin2)', border: '1px solid var(--cizgi-acik)', borderRadius: 4, padding: '8px 10px', minWidth: 0 }}><div className="kucuk ikincil">{a}</div><b className="kes" style={{ display: 'block', marginTop: 3 }}>{b}</b></div>)}</div>
        </section>
        <section className="kart kart-ic" style={{ borderLeft: '4px solid var(--mavi)' }}>
          <div className="satir" style={{ justifyContent: 'space-between' }}><h2 className="h2">Referans sayı</h2>{yazar && <button className="btn cizgi kucuk" onClick={() => setPen({ t: 'ref' })}>{e.referans ? 'Düzenle' : 'Tanımla'}</button>}</div>
          {e.referans ? <><b className="kes" style={{ display: 'block', fontSize: 15, marginTop: 10 }} title={e.referans.metin}>{e.referans.metin}</b>
            <div className="satir" style={{ marginTop: 8 }}><span className="rozet r-mavi">Birim: {e.referans.birim}</span>{veriVar && <span className="kucuk ikincil">Veri girildiği için birim kilitli</span>}</div>
            <p className="kucuk ikincil" style={{ margin: '8px 0 0', lineHeight: 1.5 }}>Her birim kendi referansını plan başında girer, İl AFAD değerlendirir. Referans dönemler boyunca taşınır; değişiklik gerekçe ister.</p></>
            : <p className="ikincil" style={{ marginTop: 10 }}>Referans gerekmiyorsa (ör. eğitim eylemleri) boş bırakın; sorular “Sayı” ya da “Evet / Hayır” olur.</p>}
        </section>
      </div>

      <section className="kart">
        <div className="kart-bas"><h2 className="h2">Sorular · {aktifSorular.length}</h2>{yazar && <button className="btn ana kucuk" onClick={() => setPen({ t: 'soru', i: null })}>+ Soru ekle</button>}</div>
        <div style={{ overflowX: 'auto' }}><table className="tablo acik" style={{ tableLayout: 'fixed', minWidth: 940 }}>
          <colgroup><col style={{ width: 48 }} /><col /><col style={{ width: 150 }} /><col style={{ width: 84 }} /><col style={{ width: 150 }} /><col style={{ width: 190 }} /><col style={{ width: 160 }} /></colgroup>
          <thead><tr><th>#</th><th>SORU</th><th>CEVAP TİPİ</th><th>BİRİM</th><th>BAŞARI YÖNÜ</th><th>HESAP</th><th style={{ textAlign: 'right' }}>İŞLEM</th></tr></thead>
          <tbody>
            {e.sorular.map((s, i) => { const n = soruVeri(s.id); return <tr key={s.id} style={s.aktif ? undefined : { opacity: .55 }}>
              <td><b>{i + 1}</b></td>
              <td><div className="kes" style={{ fontWeight: 600 }} title={s.metin}>{s.metin}</div>
                <div className="satir kucuk ikincil" style={{ marginTop: 4, flexWrap: 'nowrap' }}>{s.ana && <span className="rozet r-koyu">Ana gösterge</span>}{!s.aktif && <span className="rozet r-gri">Pasif</span>}<span>{s.tip === 'sayi' ? 'Bu dönemde yapılan girilir' : 'Bugüne kadarki durum girilir'}</span><span>· {n ? `${n} birim veri girdi` : 'veri yok'}</span></div></td>
              <td className="kes">{TIP_AD[s.tip]}</td>
              <td>{s.birim || '—'}</td>
              <td>{s.tip === 'referansli' ? (s.yon === 'azalis' ? <span className="rozet r-amber">↓ Azaldıkça başarı</span> : <span className="rozet r-mavi">↑ Arttıkça başarı</span>) : s.tip === 'yuzde' ? <span className="rozet r-mavi">↑ Arttıkça başarı</span> : '—'}</td>
              <td className="kucuk kes">{hesapYaz(s)}</td>
              <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{yazar && <><button className="btn cizgi kucuk" onClick={() => setPen({ t: 'soru', i })}>Düzenle</button>{' '}
                {s.aktif ? <button className="btn sil kucuk" onClick={() => setPen({ t: 'soruSil', i })}>{n ? 'Pasife al' : 'Sil'}</button> : <button className="btn kucuk" onClick={() => kaydet({ sorular: e.sorular.map((x, k) => k === i ? { ...x, aktif: true } : x) }, 'Soru yeniden açıldı').then(() => bildir('Soru yeniden aktif.'))}>Aktif et</button>}</>}</td>
            </tr>; })}
            {!e.sorular.length && <tr><td colSpan={7} className="bos">Henüz soru yok. “+ Soru ekle” ile tanımlayın.</td></tr>}
          </tbody>
        </table></div>
      </section>

      <section className="kart">
        <div className="kart-bas"><h2 className="h2">Atamalar · {ata.length}</h2>{yazar && <div className="satir">
          {secAt.size > 0 && <><span className="kucuk ikincil">{secAt.size} seçili</span><button className="btn kucuk" onClick={() => setPen({ t: 'kapat', ids: [...secAt], durum: 'kapali' })}>Tamamlandı olarak kapat</button><button className="btn kucuk" onClick={() => setPen({ t: 'kapat', ids: [...secAt], durum: 'kapsam_disi' })}>Kapsam dışı</button><button className="btn kucuk" onClick={() => setPen({ t: 'kapat', ids: [...secAt], durum: 'aktif' })}>Yeniden aç</button></>}
          <button className="btn cizgi kucuk" onClick={() => setPen({ t: 'ekle' })}>+ Birim ekle</button></div>}</div>
        <div style={{ overflowX: 'auto', maxHeight: 480 }}><table className="tablo acik">
          <thead><tr><th style={{ width: 40 }}>{yazar && <input type="checkbox" aria-label="Tümünü seç" checked={secAt.size === ata.length && ata.length > 0} onChange={x => setSecAt(x.target.checked ? new Set(ata.map(a => a.id)) : new Set())} />}</th><th>BİRİM</th><th>ATAMA</th><th>{aktifDonem?.ad ?? 'DÖNEM'}</th><th>GEREKÇE</th><th style={{ textAlign: 'right' }}>İŞLEM</th></tr></thead>
          <tbody>{ata.map(a => { const c = ilgili.find(x => x.birimId === a.birimId && x.donemId === aktifDonem?.id); const herhangi = ilgili.some(x => x.birimId === a.birimId); return <tr key={a.id}>
            <td>{yazar && <input type="checkbox" checked={secAt.has(a.id)} onChange={x => { const s = new Set(secAt); if (x.target.checked) s.add(a.id); else s.delete(a.id); setSecAt(s); }} />}</td>
            <td><b>{birimAd(a.birimId)}</b></td><td><AtamaRozet d={a.durum} /></td><td>{a.durum === 'aktif' ? <CevapRozet d={c?.durum ?? null} /> : <span className="kucuk ikincil">Orana katılmaz</span>}</td>
            <td className="kucuk ikincil kes" style={{ maxWidth: 260 }}>{a.gerekce ?? ''}</td>
            <td style={{ textAlign: 'right' }}>{yazar && !herhangi && <button className="btn sil kucuk" onClick={async () => { await deleteDoc(doc(db, 'atamalar', a.id)); await gecmiseYaz('Atama kaldırıldı', { kod, birim: a.birimId }); bildir(`${birimAd(a.birimId)} bu eylemden çıkarıldı.`); }}>Kaldır</button>}</td>
          </tr>; })}</tbody>
        </table></div>
        <div className="kart-ic kucuk ikincil" style={{ borderTop: '1px solid var(--cizgi-acik)' }}>Kapalı ve kapsam dışı atamalar yüzde hesabına katılmaz. Veri girilmiş atama kaldırılamaz; kapatılır.</div>
      </section>
    </div>

    {pen?.t === 'soru' && <SoruPenceresi e={e} i={pen.i} veri={pen.i !== null ? soruVeri(e.sorular[pen.i].id) : 0} onKapat={() => setPen(null)} kaydet={async (s, i) => {
      let sorular = i === null ? [...e.sorular, s] : e.sorular.map((x, k) => k === i ? s : x);
      if (s.ana) sorular = sorular.map(x => x.id === s.id ? x : { ...x, ana: false });
      await kaydet({ sorular }, i === null ? 'Soru eklendi' : 'Soru düzenlendi'); bildir(i === null ? 'Soru eklendi.' : 'Soru güncellendi.'); setPen(null);
    }} />}
    {pen?.t === 'soruSil' && (() => { const s = e.sorular[pen.i]; const n = soruVeri(s.id); return <Onay baslik={n ? 'Soruyu pasife al' : 'Soruyu sil'} tehlike ok={n ? 'Pasife al' : 'Sil'} onKapat={() => setPen(null)}
      metin={n ? <>“{s.metin}” sorusuna {n} birim veri girdi. Geçmiş kaybolmasın diye silinmez, <b>pasife alınır</b>: yeni dönemlerde sorulmaz, eski raporlarda görünmeye devam eder.</> : <>“{s.metin}” silinecek. Henüz veri girilmediği için kayıp olmaz.</>}
      onOk={async () => { if (s.ana && aktifSorular.length > 1) { bildir('Ana gösterge kaldırılamaz; önce başka bir soruyu ana gösterge yapın.', true); return; }
        await kaydet({ sorular: n ? e.sorular.map((x, k) => k === pen.i ? { ...x, aktif: false, ana: false } : x) : e.sorular.filter((_, k) => k !== pen.i) }, n ? 'Soru pasife alındı' : 'Soru silindi'); bildir(n ? 'Soru pasife alındı.' : 'Soru silindi.'); }} />; })()}
    {pen?.t === 'ref' && <ReferansPenceresi e={e} kilit={veriVar} onKapat={() => setPen(null)} kaydet={async r => {
      const sorular = e.sorular.map(s => s.tip === 'referansli' && r && !veriVar ? { ...s, birim: r.birim } : s);
      await kaydet({ referans: r, sorular }, 'Referans güncellendi'); bildir('Referans kaydedildi.'); setPen(null); }} />}
    {pen?.t === 'eylem' && <EylemPenceresi e={e} onKapat={() => setPen(null)} kaydet={async (ad, afet) => { await kaydet({ ad, afet }, 'Eylem düzenlendi'); bildir('Eylem güncellendi.'); setPen(null); }} />}
    {pen?.t === 'sil' && <Onay baslik="Eylemi sil" tehlike ok="Eylemi sil" onKapat={() => setPen(null)} metin={<>{e.kod} · {e.ad}<br /><br />Eylem, soruları ve {ata.length} ataması silinecek. Henüz veri girilmediği için kayıp olmaz.</>}
      onOk={async () => { const b = writeBatch(db); ata.forEach(a => b.delete(doc(db, 'atamalar', a.id))); b.delete(doc(db, 'eylemler', kod)); await b.commit(); await gecmiseYaz('Eylem silindi', { kod }); bildir(`${kod} silindi.`); router.replace('/il/eylemler'); }} />}
    {pen?.t === 'kapat' && <KapatPenceresi ids={pen.ids} durum={pen.durum} onKapat={() => setPen(null)} kaydet={async gerekce => {
      const b = writeBatch(db); pen.ids.forEach(id => b.update(doc(db, 'atamalar', id), { durum: pen.durum, gerekce: pen.durum === 'aktif' ? '' : gerekce, kapanisDonemi: aktifDonem?.id ?? '' })); await b.commit();
      await gecmiseYaz('Atama durumu değişti', { kod, adet: pen.ids.length, durum: pen.durum }); bildir(`${pen.ids.length} atama güncellendi.`); setSecAt(new Set()); setPen(null); }} />}
    {pen?.t === 'ekle' && <EklePenceresi birimler={birimler.filter(b => b.tur === e.tur && !ata.some(a => a.birimId === b.id))} onKapat={() => setPen(null)} kaydet={async ids => {
      const b = writeBatch(db); ids.forEach(id => b.set(doc(db, 'atamalar', `${kod}__${id}`), { eylemKod: kod, birimId: id, durum: 'aktif' })); await b.commit();
      await gecmiseYaz('Atama eklendi', { kod, adet: ids.length }); bildir(`${ids.length} birim eklendi.`); setPen(null); }} />}
  </>;
}

function SoruPenceresi({ e, i, veri, onKapat, kaydet }: { e: Eylem; i: number | null; veri: number; onKapat: () => void; kaydet: (s: Soru, i: number | null) => Promise<void> }) {
  const ilk: Soru = i !== null ? e.sorular[i] : { id: yeniId(), metin: '', tip: e.referans ? 'referansli' : 'sayi', birim: e.referans?.birim ?? 'kişi', yon: 'artis', ana: !e.sorular.some(s => s.ana && s.aktif) && !!e.referans, aktif: true };
  const [s, setS] = useState<Soru>(ilk);
  const [r, setR] = useState(120); const [c, setC] = useState(30);
  const bildir = useBildirim();
  const kilit = veri > 0;
  const tip = (t: SoruTip) => setS({ ...s, tip: t, birim: t === 'referansli' ? (e.referans?.birim ?? '') : t === 'sayi' ? (s.birim || 'kişi') : '', yon: 'artis', ana: t === 'sayi' ? false : s.ana });
  const ornek = s.tip === 'referansli' ? (r > 0 ? Math.max(0, Math.min(1, s.yon === 'azalis' ? (r - c) / r : c / r)) : 0) : null;
  return <Pencere baslik={(i === null ? 'Soru ekle' : 'Soruyu düzenle') + ' · ' + e.kod} genis onKapat={onKapat}
    not={kilit ? `${veri} birim veri girdi: tip, birim ve yön kilitli.` : undefined}
    alt={<><button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn ana" onClick={async () => { const h = soruTanimKontrol(e, s); if (h) return bildir(h, true); await kaydet({ ...s, metin: s.metin.trim() }, i); }}>{i === null ? 'Soruyu ekle' : 'Kaydet'}</button></>}>
    <Alan et="Soru metni" tam><input className="girdi" value={s.metin} onChange={x => setS({ ...s, metin: x.target.value })} placeholder={s.tip === 'sayi' ? 'Ör. Bu dönemde kaç kişiye afet bilinci eğitimi verildi?' : 'Ör. Afet irtibat bürosu kurulan mahalle sayısı'} autoFocus /></Alan>
    <Alan et="Cevap tipi" tam><div className="seg">{(['referansli', 'yuzde', 'sayi', 'evethayir'] as SoruTip[]).map(t => <button key={t} type="button" disabled={kilit || (t === 'referansli' && !e.referans)} className={s.tip === t ? 'sec' : ''} onClick={() => tip(t)}>{TIP_AD[t]}</button>)}</div>
      <span className="kucuk ikincil" style={{ marginTop: 4 }}>{TIP_ACIK[s.tip]}{!e.referans && ' Referanslı soru için önce eylemin referans sayısını tanımlayın.'}</span></Alan>
    {(s.tip === 'referansli' || s.tip === 'sayi') && <Alan et="Birim">{s.tip === 'referansli'
      ? <input className="girdi" readOnly value={`${s.birim} (referans birimi)`} />
      : <select disabled={kilit} value={s.birim} onChange={x => setS({ ...s, birim: x.target.value })}>{BIRIMLER_LISTESI.map(b => <option key={b}>{b}</option>)}</select>}</Alan>}
    {s.tip !== 'sayi' && <Alan et="Ana gösterge"><label className="secim" style={{ minHeight: 40 }}><input type="checkbox" checked={s.ana} onChange={x => setS({ ...s, ana: x.target.checked })} />Eylemin ilerlemesi bu sorudan hesaplansın</label></Alan>}
    {s.tip === 'referansli' && <Alan et="Başarı yönü" tam><div className="izgara k2" style={{ gap: 10 }}>
      {([['artis', '↑ Arttıkça başarı', 'Yapılan iş arttıkça ilerleme büyür. Hesap: cevap ÷ referans'], ['azalis', '↓ Azaldıkça başarı', 'Kalan risk azaldıkça ilerleme büyür. Referans plan başındaki değerdir. Hesap: (referans − cevap) ÷ referans']] as const).map(([y, b, a]) =>
        <label key={y} className="kart" style={{ display: 'flex', gap: 10, padding: 12, cursor: kilit ? 'not-allowed' : 'pointer', borderColor: s.yon === y ? 'var(--mavi)' : undefined, background: s.yon === y ? '#F3F8FD' : undefined }}>
          <input type="radio" disabled={kilit} checked={s.yon === y} onChange={() => { setS({ ...s, yon: y }); setC(y === 'azalis' ? 90 : 30); }} /><span><b style={{ display: 'block' }}>{b}</b><span className="kucuk ikincil">{a}</span></span></label>)}
    </div></Alan>}
    {ornek !== null && <div className="tam satir" style={{ background: 'var(--zemin2)', border: '1px solid var(--cizgi-acik)', borderRadius: 4, padding: '10px 12px' }}>
      <b className="kucuk ikincil">ÖRNEK</b> Referans <input className="girdi" type="number" value={r} onChange={x => setR(+x.target.value)} style={{ width: 80, minHeight: 32, padding: '4px 8px' }} /> {s.birim} · Cevap <input className="girdi" type="number" value={c} onChange={x => setC(+x.target.value)} style={{ width: 80, minHeight: 32, padding: '4px 8px' }} /> {s.birim} → <b style={{ color: 'var(--mavi)' }}>%{Math.round(ornek * 100)}</b></div>}
  </Pencere>;
}

function ReferansPenceresi({ e, kilit, onKapat, kaydet }: { e: Eylem; kilit: boolean; onKapat: () => void; kaydet: (r: Eylem['referans']) => Promise<void> }) {
  const [metin, setM] = useState(e.referans?.metin ?? ''); const [birim, setB] = useState(e.referans?.birim ?? 'mahalle');
  const bildir = useBildirim();
  return <Pencere baslik={'Referans sayı · ' + e.kod} onKapat={onKapat}
    alt={<>{e.referans && !kilit && !e.sorular.some(s => s.tip === 'referansli') && <button className="btn sil" onClick={() => kaydet(null)}>Referansı kaldır</button>}<button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn ana" onClick={() => metin.trim().length < 5 ? bildir('Referans sorusunu yazın.', true) : kaydet({ metin: metin.trim(), birim })}>Kaydet</button></>}>
    <Alan et="Referans sorusu" tam><input className="girdi" value={metin} onChange={x => setM(x.target.value)} placeholder="Ör. İlçedeki toplam mahalle sayısı" autoFocus /></Alan>
    <Alan et="Birim">{kilit ? <input className="girdi" readOnly value={birim} /> : <select value={birim} onChange={x => setB(x.target.value)}>{BIRIMLER_LISTESI.map(b => <option key={b}>{b}</option>)}</select>}</Alan>
    <div className="not mavi">Azaldıkça başarı sorularında referans, plan başındaki (2027) değerdir; ör. plan başındaki riskli bina sayısı.</div>
  </Pencere>;
}

function EylemPenceresi({ e, onKapat, kaydet }: { e: Eylem; onKapat: () => void; kaydet: (ad: string, afet: string) => Promise<void> }) {
  const [ad, setAd] = useState(e.ad); const [afet, setAfet] = useState(e.afet); const bildir = useBildirim();
  return <Pencere baslik={'Eylemi düzenle · ' + e.kod} onKapat={onKapat} not="Kod sistem tarafından verilir ve değişmez."
    alt={<><button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn ana" onClick={() => ad.trim().length < 5 ? bildir('Eylem adını yazın.', true) : kaydet(ad.trim(), afet)}>Kaydet</button></>}>
    <Alan et="Eylem adı" tam><input className="girdi" value={ad} onChange={x => setAd(x.target.value)} /></Alan>
    <Alan et="Afet türü"><select value={afet} onChange={x => setAfet(x.target.value)}>{AFET_TURLERI.map(a => <option key={a}>{a}</option>)}</select></Alan>
  </Pencere>;
}

function KapatPenceresi({ ids, durum, onKapat, kaydet }: { ids: string[]; durum: Atama['durum']; onKapat: () => void; kaydet: (g: string) => Promise<void> }) {
  const [g, setG] = useState(''); const bildir = useBildirim();
  const baslik = durum === 'aktif' ? 'Atamaları yeniden aç' : durum === 'kapali' ? 'Tamamlandı olarak kapat' : 'Kapsam dışı bırak';
  return <Pencere baslik={`${baslik} · ${ids.length} birim`} onKapat={onKapat}
    alt={<><button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn ana" onClick={() => durum !== 'aktif' && g.trim().length < 5 ? bildir('Gerekçe yazın.', true) : kaydet(g.trim())}>{baslik}</button></>}>
    <div className="tam not mavi">{durum === 'aktif' ? 'Atamalar yeniden aktif olur ve yüzde hesabına katılır.' : 'Kapatılan atamaya veri girilemez, son değerleri korunur ve yüzde hesabına katılmaz.'}</div>
    {durum !== 'aktif' && <Alan et="Gerekçe" tam><textarea rows={3} value={g} onChange={x => setG(x.target.value)} placeholder={durum === 'kapali' ? 'Ör. Tüm mahallelerde büro kuruldu.' : 'Ör. İlçede dere yatağı bulunmuyor.'} /></Alan>}
  </Pencere>;
}

function EklePenceresi({ birimler, onKapat, kaydet }: { birimler: import('@/lib/tipler').Birim[]; onKapat: () => void; kaydet: (ids: string[]) => Promise<void> }) {
  const [s, setS] = useState<Set<string>>(new Set()); const bildir = useBildirim();
  return <Pencere baslik="Eyleme birim ekle" genis onKapat={onKapat}
    alt={<><button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn ana" onClick={() => s.size ? kaydet([...s]) : bildir('En az bir birim seçin.', true)}>Ekle</button></>}>
    <div className="tam">{birimler.length ? <BirimSecici birimler={birimler} secili={s} setSecili={setS} iki={birimler[0]?.tur === 'kurum'} /> : <div className="bos">Eklenecek birim kalmadı.</div>}</div>
  </Pencere>;
}
