'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { AltBar, useTanimlar } from '@/components/kabuk';
import { CevapRozet, Onay, Yukleniyor, useBildirim } from '@/components/ui';
import { useBirimVeri } from '@/lib/il-veri';
import { birimCevaplari, cevapKontrol, eylemHazirMi, gecerliReferans, gonderilebilir, kumulatifDeger, oncekiDonemler, soruOrani, yuzdeYaz } from '@/lib/motor';
import { useOturum } from '@/lib/oturum';
import type { Atama, Cevap, CevapDurum, Deger, Donem, Eylem, Soru } from '@/lib/tipler';
import { gecmiseYaz, tarihYaz } from '@/lib/veri';

const zamanDamgasi = () => Date.now();
const sayiYaz = (v: Deger) => v === null || v === undefined ? '—' : typeof v === 'boolean' ? (v ? 'Evet' : 'Hayır') : v.toLocaleString('tr-TR');

export default function VeriGirisi({ kod }: { kod: string }) {
  const { profil } = useOturum();
  const { eylemler, donemler, aktifDonem, sonDonem } = useTanimlar();
  const { atamalar, cevaplar, yukleniyor } = useBirimVeri(profil?.birimId);
  const b = profil?.birimId ?? '';
  const e = eylemler.find(x => x.kod === kod);
  const atama = atamalar.find(a => a.eylemKod === kod);
  const d = aktifDonem ?? sonDonem;
  const cevapId = d ? `${d.id}__${kod}__${b}` : '';
  const mevcut = cevaplar.find(c => c.id === cevapId) ?? null;
  const onceki = useMemo(() => d ? birimCevaplari(cevaplar, kod, b, oncekiDonemler(donemler, d.id).filter(x => x.id !== d.id)) : [], [cevaplar, kod, b, donemler, d]);
  const oncekiRef = gecerliReferans(onceki);
  const sorular = e?.sorular.filter(s => s.aktif) ?? [];

  if (yukleniyor || !profil) return <Yukleniyor />;
  if (!e || !atama || !eylemHazirMi(e)) return <><AltBar baslik={<><Link href="/birim">Ana Sayfa</Link> › {kod}</>} /><div className="sayfa"><div className="kart bos">Bu eylem size atanmamış ya da henüz yayında değil.</div></div></>;

  return <Form key={cevapId + ':' + (mevcut?.zaman ?? 0)} e={e} atama={atama} d={d} cevapId={cevapId} mevcut={mevcut} onceki={onceki} oncekiRef={oncekiRef} sorular={sorular} />;
}

function Form({ e, atama, d, cevapId, mevcut, onceki, oncekiRef, sorular }: { e: Eylem; atama: Atama; d: Donem | null; cevapId: string; mevcut: Cevap | null; onceki: Cevap[]; oncekiRef: number | null; sorular: Soru[] }) {
  const { profil } = useOturum();
  const { aktifDonem } = useTanimlar();
  const bildir = useBildirim();
  const router = useRouter();
  const b = profil!.birimId!;
  const kod = e.kod;
  // Form ilk değerleri: bu dönem kaydı varsa ondan; yoksa durum soruları önceki onaylı değerle, faaliyet soruları boş.
  const [ref, setRef] = useState<string>(() => { const r = mevcut?.referansDeger ?? oncekiRef; return r === null || r === undefined ? '' : String(r); });
  const [refAcik, setRefAcik] = useState(false);
  const [deg, setDeg] = useState<Record<string, string>>(() => Object.fromEntries(sorular.map(s => {
    const m = mevcut?.degerler?.[s.id];
    const k = m !== undefined && m !== null ? m : s.tip === 'sayi' || !d ? null : kumulatifDeger(s, onceki, d.id).deger;
    return [s.id, k === null || k === undefined ? '' : s.tip === 'evethayir' ? (k ? 'evet' : 'hayir') : String(k)];
  })));
  const [yazi, setYazi] = useState(mevcut?.resmiYazi ?? { tarih: '', sayi: '' });
  const [aciklama, setAciklama] = useState(mevcut?.aciklama ?? '');
  const [sil, setSil] = useState(false);
  const [mesgul, setM] = useState(false);
  if (!profil) return null;
  const durum: CevapDurum | null = mevcut?.durum ?? null;
  const veriGirici = profil.rol === 'veri_girici' || profil.rol === 'birim_yonetici';
  const yonetici = profil.rol === 'birim_yonetici';
  const acik = !!aktifDonem && atama.durum === 'aktif';
  const duzenlenir = acik && veriGirici && (!durum || durum === 'taslak' || durum === 'iade');

  const sayiCevir = (s: Soru, x: string): Deger => s.tip === 'evethayir' ? (x === 'evet' ? true : x === 'hayir' ? false : null) : x.trim() === '' ? null : Number(x.replace(',', '.'));
  const degerler: Record<string, Deger> = Object.fromEntries(sorular.map(s => [s.id, sayiCevir(s, deg[s.id] ?? '')]));
  const refSayi = ref.trim() === '' ? null : Number(ref.replace(',', '.'));
  const etkinRef = refSayi ?? oncekiRef;
  const kontroller = cevapKontrol(e, { referansDeger: refSayi, degerler, resmiYazi: yazi, aciklama }, onceki);
  const refDegisti = oncekiRef !== null && refSayi !== null && refSayi !== oncekiRef;

  async function yaz(yeniDurum: CevapDurum, islem: string) {
    if (!d) return;
    setM(true);
    const kayit: Omit<Cevap, 'id'> = { donemId: d.id, eylemKod: kod, birimId: b, referansDeger: refSayi, degerler, durum: yeniDurum, resmiYazi: yazi, aciklama: aciklama.trim(), guncelleyen: profil!.uid, zaman: zamanDamgasi() };
    try { await setDoc(doc(db, 'cevaplar', cevapId), kayit); await gecmiseYaz(islem, { kod, donem: d.id }, b); bildir(islem + '.'); }
    catch (x) { bildir('Kaydedilemedi: ' + ((x as { code?: string }).code ?? ''), true); }
    finally { setM(false); }
  }
  async function gonder() {
    const g = gonderilebilir(kontroller, aciklama);
    if (refDegisti && aciklama.trim().length < 10) return bildir('Referans değişikliği için açıklamaya gerekçe yazın.', true);
    if (!g.ok) return bildir(g.neden!, true);
    await yaz('gonderildi', 'Veri gönderildi');
  }

  return <>
    <AltBar baslik={<><Link href="/birim">Eylemlerim</Link><span className="ikincil">›</span>{kod}</>} alt={d?.ad} sag={<CevapRozet d={durum} />} />
    <div className="sayfa">
      {durum === 'iade' && <div className="not kirmizi"><b>İl AFAD iade etti.</b> {(mevcut as Cevap & { ilNotu?: string })?.ilNotu ?? ''} Düzeltip yeniden gönderin.</div>}
      {durum === 'onayli' && <div className="not yesil"><b>AFAD değerlendirmesinden geçti.</b> Kayıt kilitli; değişiklik gerekirse İl AFAD ile görüşün.</div>}
      {!acik && <div className="not">{atama.durum !== 'aktif' ? 'Bu eylem sizin için kapatıldı; son değerler korunuyor.' : 'Açık dönem yok; yalnız görüntüleyebilirsiniz.'}</div>}

      <section className="kart kart-ic">
        <div className="satir" style={{ justifyContent: 'space-between' }}><div><span className="rozet r-koyu">{e.kod}</span><h2 style={{ margin: '8px 0 0', fontSize: 18 }}>{e.ad}</h2></div><span className="kucuk ikincil">{e.afet}</span></div>
      </section>

      <section className="kart">
        <div className="kart-bas"><h2 className="h2">Dönem veri girişi</h2><span className="kucuk ikincil">Oranlar referansa göre otomatik hesaplanır</span></div>
        <div style={{ overflowX: 'auto' }}><table className="tablo acik" style={{ tableLayout: 'fixed', minWidth: 900 }}>
          <colgroup><col /><col style={{ width: 90 }} /><col style={{ width: 130 }} /><col style={{ width: 160 }} /><col style={{ width: 90 }} /><col style={{ width: 220 }} /></colgroup>
          <thead><tr><th>SORU</th><th>BİRİM</th><th>ÖNCEKİ DÖNEM</th><th>BU DÖNEM</th><th>ORAN</th><th>KONTROL</th></tr></thead>
          <tbody>
            {e.referans && <tr style={{ background: 'var(--mavi-acik)' }}>
              <td><div className="kucuk" style={{ fontWeight: 800, color: '#0B4F94', letterSpacing: '.04em' }}>REFERANS SAYI</div><b className="kes" style={{ display: 'block' }}>{e.referans.metin}</b></td>
              <td>{e.referans.birim}</td><td>{sayiYaz(oncekiRef)}</td>
              <td><div className="satir" style={{ flexWrap: 'nowrap' }}><input className="girdi" inputMode="decimal" value={ref} disabled={!duzenlenir || (oncekiRef !== null && !refAcik)} onChange={x => setRef(x.target.value)} style={{ minHeight: 34, padding: '5px 8px' }} />
                {duzenlenir && oncekiRef !== null && !refAcik && <button className="btn kucuk" onClick={() => setRefAcik(true)}>Değiştir</button>}</div></td>
              <td className="kucuk ikincil">Taban</td>
              <td className="kucuk">{refDegisti ? <span style={{ color: 'var(--amber)' }}>Değişiklik gerekçe ister</span> : oncekiRef !== null ? 'Plan başı değer, taşındı' : 'İlk kez girilecek'}</td>
            </tr>}
            {sorular.map((s, i) => { const o = kumulatifDeger(s, onceki, d?.id ?? '').deger; const v = degerler[s.id]; const oran = soruOrani(s, v, etkinRef); const k = kontroller.filter(x => x.soruId === s.id); return <tr key={s.id}>
              <td><div className="kes" style={{ fontWeight: 600 }} title={s.metin}>{i + 1}. {s.metin}</div><div className="kucuk ikincil">{s.tip === 'sayi' ? 'Yalnız bu dönemde yapılanı girin; sistem toplar' : s.tip === 'yuzde' ? 'Bugüne kadarki tamamlanma yüzdesi (0–100)' : s.tip === 'evethayir' ? 'Güncel durum' : s.yon === 'azalis' ? 'Bugün kalan sayı · azaldıkça başarı' : 'Bugüne kadarki toplam'}</div></td>
              <td>{s.tip === 'yuzde' ? '%' : s.birim || '—'}</td>
              <td>{s.tip === 'sayi' ? <span className="kucuk">{sayiYaz(o)} <span className="ikincil">toplam</span></span> : sayiYaz(o)}</td>
              <td>{s.tip === 'evethayir'
                ? <div className="alan"><select disabled={!duzenlenir} value={deg[s.id] ?? ''} onChange={x => setDeg({ ...deg, [s.id]: x.target.value })} style={{ minHeight: 34, padding: '5px 8px' }}><option value="">Seçin</option><option value="evet">Evet</option><option value="hayir">Hayır</option></select></div>
                : <input className="girdi" inputMode="decimal" disabled={!duzenlenir} value={deg[s.id] ?? ''} onChange={x => setDeg({ ...deg, [s.id]: x.target.value })} style={{ minHeight: 34, padding: '5px 8px' }} />}</td>
              <td><b className="kucuk">{s.tip === 'sayi' ? '—' : yuzdeYaz(oran)}</b></td>
              <td className="kucuk">{k.length ? k.map((x, j) => <div key={j} style={{ color: x.seviye === 'hata' ? 'var(--kirmizi)' : 'var(--amber)' }}>{x.mesaj.replace(`"${s.metin}" `, '')}</div>) : v !== null && v !== undefined ? <span style={{ color: 'var(--yesil)' }}>✓ Uygun</span> : ''}</td>
            </tr>; })}
          </tbody>
        </table></div>
        <div className="kart-ic izgara" style={{ gridTemplateColumns: 'minmax(0,2fr) 1fr 1fr', borderTop: '1px solid var(--cizgi-acik)' }}>
          <div className="alan"><label>Dönem açıklaması {kontroller.some(x => x.seviye === 'uyari') || refDegisti ? <b style={{ color: 'var(--amber)' }}>· uyarılar için zorunlu</b> : ''}</label><textarea rows={3} disabled={!duzenlenir} value={aciklama} onChange={x => setAciklama(x.target.value)} placeholder="Bu dönemde yapılan çalışmayı kısaca yazın. Kişisel bilgi yazmayın." /></div>
          <div className="alan"><label>Resmi yazı tarihi</label><input className="girdi" type="date" disabled={!duzenlenir} value={yazi.tarih} onChange={x => setYazi({ ...yazi, tarih: x.target.value })} /></div>
          <div className="alan"><label>Resmi yazı sayısı</label><input className="girdi" disabled={!duzenlenir} value={yazi.sayi} onChange={x => setYazi({ ...yazi, sayi: x.target.value })} placeholder="E-12345678-020-…" /></div>
        </div>
        {kontroller.some(x => x.soruId === null) && duzenlenir && <div className="kart-ic" style={{ paddingTop: 0 }}>{kontroller.filter(x => x.soruId === null).map((x, j) => <div key={j} className="kucuk" style={{ color: x.seviye === 'hata' ? 'var(--kirmizi)' : 'var(--amber)' }}>• {x.mesaj}</div>)}</div>}
        <div className="p-alt">
          <span className="kucuk ikincil">{mevcut ? `Son güncelleme ${new Date(mevcut.zaman).toLocaleString('tr-TR')}` : 'Henüz kaydedilmedi'}{d ? ` · Son gün ${tarihYaz(d.son)}` : ''}</span>
          <span className="satir">
            {duzenlenir && mevcut && <button className="btn sil" disabled={mesgul} onClick={() => setSil(true)}>Sil</button>}
            {duzenlenir && <button className="btn" disabled={mesgul} onClick={() => yaz('taslak', 'Taslak kaydedildi')}>Taslak kaydet</button>}
            {duzenlenir && <button className="btn ana" disabled={mesgul} onClick={gonder}>Gönder</button>}
            {acik && veriGirici && durum === 'gonderildi' && <button className="btn" disabled={mesgul} onClick={() => yaz('taslak', 'Geri çekildi')}>Geri çek ve düzenle</button>}
            {acik && yonetici && durum === 'gonderildi' && <button className="btn ana" disabled={mesgul} onClick={() => yaz('birim_onayli', 'Birim adına onaylandı')}>Onayla ve AFAD değerlendirmesine glet</button>}
            {acik && yonetici && durum === 'birim_onayli' && <button className="btn" disabled={mesgul} onClick={() => yaz('taslak', 'Onay geri alındı')}>Onayı geri al</button>}
          </span>
        </div>
      </section>
    </div>
    {sil && <Onay baslik="Kaydı sil" tehlike ok="Sil" onKapat={() => setSil(false)} metin="Bu dönem için girdiğiniz değerler silinecek. Önceki dönemlerin değerlendirilmiş değerleri etkilenmez."
      onOk={async () => { await deleteDoc(doc(db, 'cevaplar', cevapId)); await gecmiseYaz('Veri silindi', { kod }, b); bildir('Kayıt silindi.'); router.push('/birim'); }} />}
  </>;
}
