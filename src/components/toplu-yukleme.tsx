'use client';
import { useMemo, useState } from 'react';
import { doc, runTransaction } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { sonrakiKod } from '@/lib/motor';
import { TOPLU_BASLIKLAR, TOPLU_ORNEK, topluCoz } from '@/lib/toplu';
import type { Birim, Eylem } from '@/lib/tipler';
import { gecmiseYaz } from '@/lib/veri';
import { Pencere, useBildirim } from './ui';

export function TopluYukleme({ birimler, eylemler, onKapat }: { birimler: Birim[]; eylemler: Eylem[]; onKapat: () => void }) {
  const [metin, setMetin] = useState('');
  const [mesgul, setM] = useState(false);
  const [ilerleme, setIlerleme] = useState(0);
  const bildir = useBildirim();
  const sonuc = useMemo(() => metin.trim() ? topluCoz(metin, birimler, eylemler) : null, [metin, birimler, eylemler]);
  const hazir = sonuc?.eylemler.filter(e => !e.mevcut && !e.hatalar.length) ?? [];
  const hatali = sonuc?.eylemler.filter(e => !e.mevcut && e.hatalar.length) ?? [];
  const atlanan = sonuc?.eylemler.filter(e => e.mevcut) ?? [];
  const ad = (id: string) => birimler.find(b => b.id === id)?.kisaAd ?? id;

  async function sablonKopyala() {
    try { await navigator.clipboard.writeText(TOPLU_ORNEK.map(r => r.join('\t')).join('\n')); bildir('Şablon kopyalandı. Excel’de boş bir sayfaya yapıştırın.'); }
    catch { bildir('Kopyalanamadı; kolon başlıklarını aşağıdaki listeden alın.', true); }
  }

  async function aktar() {
    setM(true); setIlerleme(0);
    const kodlar = eylemler.map(e => e.kod);
    let n = 0;
    try {
      for (const e of hazir) {
        const k = await runTransaction(db, async tx => {
          let kod = sonrakiKod(e.tur, kodlar); let d = 0;
          while ((await tx.get(doc(db, 'eylemler', kod))).exists()) { kodlar.push(kod); kod = sonrakiKod(e.tur, kodlar); if (++d > 50) throw new Error('kod'); }
          tx.set(doc(db, 'eylemler', kod), { kod, ad: e.ad, afet: e.afet, tur: e.tur, referans: e.referans, sorular: e.sorular, olusturan: auth.currentUser?.uid ?? '', olusturma: Date.now() });
          for (const b of e.birimIds) tx.set(doc(db, 'atamalar', `${kod}__${b}`), { eylemKod: kod, birimId: b, durum: 'aktif' });
          return kod;
        });
        kodlar.push(k); n++; setIlerleme(n);
      }
      await gecmiseYaz('Toplu eylem yüklendi', { eylem: n, atlanan: atlanan.length });
      bildir(`${n} eylem aktarıldı${atlanan.length ? `, ${atlanan.length} eylem sistemde olduğu için atlandı` : ''}.`);
      onKapat();
    } catch (x) {
      bildir(`${n} eylem aktarıldı, sonra hata oluştu: ${(x as { code?: string }).code ?? (x as Error).message}. Listeyi yeniden yapıştırırsanız aktarılanlar atlanır.`, true);
      setM(false);
    }
  }

  return <Pencere baslik="Toplu eylem yükleme" genis onKapat={onKapat}
    not="Excel’de hücreleri seçip kopyalayın, aşağıya yapıştırın. Dosya yüklenmez; veriler yalnız tablodan okunur."
    alt={<><button className="btn" onClick={onKapat}>Vazgeç</button>
      <button className="btn ana" disabled={mesgul || !hazir.length || hatali.length > 0} onClick={aktar}>
        {mesgul ? `Aktarılıyor ${ilerleme}/${hazir.length}` : hatali.length ? 'Önce hataları düzeltin' : `${hazir.length} eylemi aktar`}</button></>}>
    <div className="tam" style={{ display: 'grid', gap: 12 }}>
      <div className="satir" style={{ justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div className="kucuk ikincil" style={{ lineHeight: 1.6 }}>Her satır bir sorudur. Aynı eylemin soruları için eylem adını tekrar yazın.</div>
        <button type="button" className="btn kucuk" onClick={sablonKopyala}>Örnek şablonu kopyala</button>
      </div>
      <div className="toplu-kolonlar">{TOPLU_BASLIKLAR.map((b, i) => <span key={b}><b>{String.fromCharCode(65 + i)}</b>{b}</span>)}</div>
      <textarea className="girdi" rows={6} value={metin} onChange={e => setMetin(e.target.value)} placeholder="Excel’den kopyaladığınız satırları buraya yapıştırın (başlık satırı olsa da olur)." style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12, whiteSpace: 'pre' }} />
      {sonuc && <>
        <div className="satir" style={{ gap: 8, flexWrap: 'wrap' }}>
          <span className="rozet r-yesil">{hazir.length} hazır</span>
          {hatali.length > 0 && <span className="rozet r-kirmizi">{hatali.length} hatalı</span>}
          {atlanan.length > 0 && <span className="rozet r-gri">{atlanan.length} sistemde var, atlanacak</span>}
          {sonuc.genel.map(g => <span key={g} className="kucuk ikincil">{g}</span>)}
        </div>
        <div className="tablo-kap" style={{ maxHeight: 320, overflow: 'auto' }}>
          <table className="tablo" style={{ tableLayout: 'fixed' }}><colgroup><col style={{ width: 60 }} /><col /><col style={{ width: 100 }} /><col style={{ width: 190 }} /><col style={{ width: 230 }} /></colgroup>
            <thead><tr><th>Satır</th><th>Eylem</th><th>Sorumlu</th><th>Sorular</th><th>Durum</th></tr></thead>
            <tbody>{sonuc.eylemler.map(e => <tr key={e.ad + e.satirlar[0]}>
              <td className="kucuk ikincil" style={{ whiteSpace: 'nowrap' }}>{e.satirlar.length > 1 ? `${e.satirlar[0]}–${e.satirlar[e.satirlar.length - 1]}` : e.satirlar[0]}</td>
              <td><b>{e.ad}</b><div className="kucuk ikincil">{e.afet || 'Afet türü yok'}{e.referans && <> · Referans: {e.referans.metin} ({e.referans.birim})</>}</div></td>
              <td className="kucuk kes" title={e.birimIds.map(ad).join(', ')}>{e.tur === 'ilce' ? `${e.birimIds.length} ilçe` : e.birimIds.length <= 2 ? e.birimIds.map(ad).join(', ') : `${e.birimIds.length} kurum`}</td>
              <td className="kucuk">{e.sorular.map(s => <div key={s.id} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={s.metin}>{s.ana ? '★ ' : ''}{s.metin}</div>)}</td>
              <td className="kucuk" style={{ overflowWrap: 'anywhere' }}>{e.mevcut ? <span className="ikincil">Sistemde var, atlanacak</span>
                : e.hatalar.length ? <div style={{ color: 'var(--kirmizi)' }}>{e.hatalar.map(h => <div key={h}>• {h}</div>)}</div>
                : <span style={{ color: 'var(--yesil)', fontWeight: 600 }}>Hazır</span>}</td>
            </tr>)}</tbody></table>
        </div>
        <div className="kucuk ikincil">★ ana gösterge: eylemin ilerlemesi bu sorudan hesaplanır. Belirtilmezse sayı olmayan ilk soru seçilir.</div>
      </>}
    </div>
  </Pencere>;
}
