'use client';
import { useMemo, useState } from 'react';
import { doc, updateDoc, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { AltBar, useTanimlar } from '@/components/kabuk';
import { Alan, CevapRozet, Pencere, Yukleniyor, useBildirim } from '@/components/ui';
import { useIlVeri } from '@/lib/il-veri';
import { birimCevaplari, cevapKontrol, gecerliReferans, kumulatifDeger, oncekiDonemler, soruOrani, yuzdeYaz } from '@/lib/motor';
import { useOturum } from '@/lib/oturum';
import type { Cevap, Deger } from '@/lib/tipler';
import { gecmiseYaz, tarihYaz } from '@/lib/veri';

const yaz = (v: Deger) => v === null || v === undefined ? '—' : typeof v === 'boolean' ? (v ? 'Evet' : 'Hayır') : v.toLocaleString('tr-TR');

export default function Degerlendirme() {
  const { eylemler, donemler, aktifDonem, sonDonem, birimAd } = useTanimlar();
  const { cevaplar, yukleniyor } = useIlVeri();
  const { profil } = useOturum();
  const bildir = useBildirim();
  const [filtre, setFiltre] = useState<'bekleyen' | 'iade' | 'onayli'>('bekleyen');
  const [ac, setAc] = useState<Cevap | null>(null);
  const [sec, setSec] = useState<Set<string>>(new Set());
  const d = aktifDonem ?? sonDonem;
  const degerlendirir = ['il_yonetici', 'il_yetkili', 'il_degerlendirici'].includes(profil?.rol ?? '');

  const satirlar = useMemo(() => cevaplar.filter(c => c.donemId === d?.id && (filtre === 'bekleyen' ? ['gonderildi', 'birim_onayli'].includes(c.durum) : c.durum === filtre)).map(c => {
    const e = eylemler.find(x => x.kod === c.eylemKod);
    const onceki = e && d ? birimCevaplari(cevaplar, c.eylemKod, c.birimId, oncekiDonemler(donemler, d.id).filter(x => x.id !== d.id)) : [];
    const k = e ? cevapKontrol(e, c, onceki) : [];
    return { c, e, onceki, k };
  }).sort((a, b) => birimAd(a.c.birimId).localeCompare(birimAd(b.c.birimId), 'tr')), [cevaplar, d, filtre, eylemler, donemler, birimAd]);

  async function durumYaz(ids: string[], durum: 'onayli' | 'iade', ilNotu = '') {
    const b = writeBatch(db);
    ids.forEach(id => b.update(doc(db, 'cevaplar', id), { durum, ilNotu, guncelleyen: profil!.uid, zaman: Date.now(), degerlendiren: profil!.uid }));
    await b.commit(); await gecmiseYaz(durum === 'onayli' ? 'Veri değerlendirildi (uygun)' : 'Veri iade edildi', { adet: ids.length });
    bildir(durum === 'onayli' ? `${ids.length} kayıt uygun bulundu ve genel toplama girdi.` : 'Kayıt iade edildi; birime bildirildi.'); setSec(new Set());
  }

  if (yukleniyor) return <Yukleniyor />;
  const temiz = satirlar.filter(s => s.k.length === 0).map(s => s.c.id);
  return <>
    <AltBar baslik="AFAD Değerlendirmesi" alt={d?.ad} sag={<div className="seg">{([['bekleyen', 'Değerlendirme bekleyen'], ['iade', 'İade edilen'], ['onayli', 'Değerlendirilen']] as const).map(([k, t]) => <button key={k} className={filtre === k ? 'sec' : ''} onClick={() => { setFiltre(k); setSec(new Set()); }}>{t}</button>)}</div>} />
    <div className="sayfa">
      <div className="not mavi">Genel toplama yalnız AFAD değerlendirmesinden geçen kayıtlar girer. Kontrol uyarısı olmayan kayıtları toplu olarak uygun bulabilirsiniz; uyarılı kayıtları tek tek açıp inceleyin.</div>
      <section className="kart">
        <div className="kart-bas"><h2 className="h2">{satirlar.length} kayıt</h2>{degerlendirir && filtre === 'bekleyen' && <div className="satir">
          {sec.size > 0 && <button className="btn ana kucuk" onClick={() => durumYaz([...sec], 'onayli')}>Seçilenleri uygun bul ({sec.size})</button>}
          <button className="btn cizgi kucuk" disabled={!temiz.length} onClick={() => setSec(new Set(temiz))}>Uyarısızları seç ({temiz.length})</button></div>}</div>
        <div style={{ overflowX: 'auto' }}><table className="tablo" style={{ tableLayout: 'fixed', minWidth: 900 }}>
          <colgroup><col style={{ width: 40 }} /><col style={{ width: 180 }} /><col /><col style={{ width: 140 }} /><col style={{ width: 200 }} /><col style={{ width: 100 }} /></colgroup>
          <thead><tr><th /><th>BİRİM</th><th>EYLEM</th><th>DURUM</th><th>KONTROL</th><th style={{ textAlign: 'right' }}>İŞLEM</th></tr></thead>
          <tbody>{satirlar.map(s => <tr key={s.c.id}>
            <td>{degerlendirir && filtre === 'bekleyen' && <input type="checkbox" checked={sec.has(s.c.id)} onChange={x => { const n = new Set(sec); if (x.target.checked) n.add(s.c.id); else n.delete(s.c.id); setSec(n); }} />}</td>
            <td className="kes"><b>{birimAd(s.c.birimId)}</b></td>
            <td className="kes"><b>{s.c.eylemKod}</b> · {s.e?.ad}</td>
            <td><CevapRozet d={s.c.durum} /></td>
            <td className="kucuk">{s.k.length ? <span style={{ color: 'var(--amber)' }}>{s.k.length} uyarı</span> : <span style={{ color: 'var(--yesil)' }}>✓ Uyarı yok</span>}</td>
            <td style={{ textAlign: 'right' }}><button className="btn cizgi kucuk" onClick={() => setAc(s.c)}>İncele</button></td>
          </tr>)}{!satirlar.length && <tr><td colSpan={6} className="bos">Bu listede kayıt yok.</td></tr>}</tbody>
        </table></div>
      </section>
    </div>
    {ac && (() => { const s = satirlar.find(x => x.c.id === ac.id) ?? { c: ac, e: eylemler.find(x => x.kod === ac.eylemKod), onceki: [], k: [] as ReturnType<typeof cevapKontrol> };
      return <Incele s={s} birim={birimAd(ac.birimId)} degerlendirir={degerlendirir} onKapat={() => setAc(null)}
        onayla={async () => { await durumYaz([ac.id], 'onayli'); setAc(null); }}
        iade={async (n: string) => { await durumYaz([ac.id], 'iade', n); setAc(null); }}
        geriAc={async () => { await updateDoc(doc(db, 'cevaplar', ac.id), { durum: 'iade', ilNotu: 'İl AFAD düzeltme için geri açtı.', guncelleyen: profil!.uid, zaman: Date.now(), degerlendiren: profil!.uid }); bildir('Kayıt birime geri açıldı.'); setAc(null); }} />; })()}
  </>;
}

function Incele({ s, birim, degerlendirir, onKapat, onayla, iade, geriAc }: { s: { c: Cevap; e?: import('@/lib/tipler').Eylem; onceki: Cevap[]; k: ReturnType<typeof cevapKontrol> }; birim: string; degerlendirir: boolean; onKapat: () => void; onayla: () => Promise<void>; iade: (n: string) => Promise<void>; geriAc: () => Promise<void> }) {
  const [not, setNot] = useState(''); const bildir = useBildirim();
  const { c, e, onceki } = s; if (!e) return null;
  const ref = c.referansDeger ?? gecerliReferans(onceki);
  return <Pencere baslik={`${birim} · ${e.kod}`} genis onKapat={onKapat} not={c.resmiYazi?.sayi ? `Resmi yazı: ${tarihYaz(c.resmiYazi.tarih)} · ${c.resmiYazi.sayi}` : 'Resmi yazı yok'}
    alt={degerlendirir && c.durum !== 'onayli' && c.durum !== 'iade' ? <><button className="btn sil" onClick={() => not.trim().length < 5 ? bildir('İade için not yazın.', true) : iade(not.trim())}>İade et</button><button className="btn ana" onClick={onayla}>Uygun bul</button></>
      : degerlendirir && c.durum === 'onayli' ? <button className="btn" onClick={geriAc}>Düzeltme için geri aç</button> : <button className="btn" onClick={onKapat}>Kapat</button>}>
    <div className="tam"><b>{e.ad}</b></div>
    <div className="tam" style={{ overflowX: 'auto' }}><table className="tablo acik"><thead><tr><th>SORU</th><th>ÖNCEKİ</th><th>BU DÖNEM</th><th>ORAN</th></tr></thead><tbody>
      {e.referans && <tr><td><b>Referans</b> · {e.referans.metin}</td><td>{yaz(gecerliReferans(onceki))}</td><td>{yaz(c.referansDeger)}</td><td>—</td></tr>}
      {e.sorular.filter(x => x.aktif).map(q => <tr key={q.id}><td className="kes" style={{ maxWidth: 360 }} title={q.metin}>{q.metin}</td><td>{yaz(kumulatifDeger(q, onceki, c.donemId).deger)}</td><td><b>{yaz(c.degerler?.[q.id] ?? null)}</b></td><td>{q.tip === 'sayi' ? '—' : yuzdeYaz(soruOrani(q, c.degerler?.[q.id] ?? null, ref))}</td></tr>)}
    </tbody></table></div>
    {s.k.length > 0 && <div className="tam not">{s.k.map((x, i) => <div key={i}>• {x.mesaj}</div>)}</div>}
    <div className="tam"><div className="kucuk ikincil">Birimin açıklaması</div><div style={{ marginTop: 4, lineHeight: 1.5 }}>{c.aciklama || '—'}</div></div>
    {degerlendirir && c.durum !== 'onayli' && c.durum !== 'iade' && <Alan et="İade notu (iade edecekseniz)" tam><textarea rows={2} value={not} onChange={x => setNot(x.target.value)} placeholder="Ör. 2. sorudaki değer referansı aşıyor, kontrol ediniz." /></Alan>}
  </Pencere>;
}
