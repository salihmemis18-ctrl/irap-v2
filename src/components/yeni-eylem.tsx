'use client';
import { useMemo, useState } from 'react';
import { doc, runTransaction } from 'firebase/firestore';
import { db, auth } from '@/lib/firebase';
import { sonrakiKod } from '@/lib/motor';
import { AFET_TURLERI, type Birim, type BirimTur } from '@/lib/tipler';
import { gecmiseYaz } from '@/lib/veri';
import { Alan, Pencere, useBildirim } from './ui';

/** Birim seçim listesi: arama, tümünü seç, temizle, sayaç. */
export function BirimSecici({ birimler, secili, setSecili, iki }: { birimler: Birim[]; secili: Set<string>; setSecili: (s: Set<string>) => void; iki?: boolean }) {
  const [q, setQ] = useState('');
  const gor = birimler.filter(b => !q || b.kisaAd.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr')));
  return <div className="secimler">
    <div className="secimler-bar"><input className="girdi" placeholder="Ara" value={q} onChange={e => setQ(e.target.value)} style={{ minHeight: 34, padding: '6px 10px' }} />
      <button type="button" className="btn kucuk" onClick={() => setSecili(new Set([...secili, ...gor.map(b => b.id)]))}>Tümünü seç</button>
      <button type="button" className="btn kucuk" onClick={() => setSecili(new Set([...secili].filter(x => !gor.some(b => b.id === x))))}>Temizle</button>
      <b className="kucuk" style={{ color: '#0B4F94', minWidth: 80, textAlign: 'right' }}>{secili.size} seçili</b></div>
    <div className={'secimler-liste' + (iki ? ' iki' : '')}>{gor.map(b => <label key={b.id} title={b.kisaAd}><input type="checkbox" checked={secili.has(b.id)} onChange={e => { const s = new Set(secili); if (e.target.checked) s.add(b.id); else s.delete(b.id); setSecili(s); }} /><span>{b.kisaAd}</span></label>)}</div>
  </div>;
}

export function YeniEylem({ birimler, kodlar, onKapat, onOlustu }: { birimler: Birim[]; kodlar: string[]; onKapat: () => void; onOlustu: (kod: string) => void }) {
  const [ad, setAd] = useState('');
  const [afet, setAfet] = useState('');
  const [tur, setTur] = useState<BirimTur>('ilce');
  const [tum, setTum] = useState(true);
  const [secili, setSecili] = useState<Set<string>>(new Set());
  const [mesgul, setM] = useState(false);
  const bildir = useBildirim();
  const liste = useMemo(() => birimler.filter(b => b.tur === tur).sort((a, b) => a.kisaAd.localeCompare(b.kisaAd, 'tr')), [birimler, tur]);
  const kod = sonrakiKod(tur, kodlar);

  async function olustur() {
    if (ad.trim().length < 5) return bildir('Eylem adını yazın.', true);
    if (!afet) return bildir('Afet türünü seçin.', true);
    const hedef = tur === 'ilce' && tum ? liste.map(b => b.id) : [...secili];
    if (!hedef.length) return bildir(tur === 'ilce' ? 'En az bir ilçe seçin.' : 'En az bir kurum seçin.', true);
    setM(true);
    try {
      const yeniKod = await runTransaction(db, async tx => {
        let k = kod; let n = 0;
        while ((await tx.get(doc(db, 'eylemler', k))).exists()) { k = sonrakiKod(tur, [...kodlar, k]); if (++n > 20) throw new Error('kod'); }
        tx.set(doc(db, 'eylemler', k), { kod: k, ad: ad.trim(), afet, tur, referans: null, sorular: [], olusturan: auth.currentUser?.uid ?? '', olusturma: Date.now() });
        for (const b of hedef) tx.set(doc(db, 'atamalar', `${k}__${b}`), { eylemKod: k, birimId: b, durum: 'aktif' });
        return k;
      });
      await gecmiseYaz('Eylem oluşturuldu', { kod: yeniKod, ad: ad.trim(), birim: hedef.length });
      bildir(`${yeniKod} oluşturuldu (${hedef.length} ${tur === 'ilce' ? 'ilçe' : 'kurum'}). Şimdi referansı ve soruları tanımlayın.`);
      onOlustu(yeniKod);
    } catch (x) { bildir('Eylem oluşturulamadı: ' + ((x as { code?: string }).code ?? (x as Error).message), true); setM(false); }
  }

  return <Pencere baslik="Yeni eylem" genis onKapat={onKapat} not="Sorular tanımlanana kadar eylem ilçe ve kurumlara görünmez."
    alt={<><button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn ana" disabled={mesgul} onClick={olustur}>Eylemi oluştur</button></>}>
    <Alan et="Eylem adı" tam><input className="girdi" value={ad} onChange={e => setAd(e.target.value)} placeholder="Ör. Mahalle afet irtibat bürolarının kurulması" autoFocus /></Alan>
    <Alan et="Afet türü"><select value={afet} onChange={e => setAfet(e.target.value)}><option value="">Seçin</option>{AFET_TURLERI.map(a => <option key={a}>{a}</option>)}</select></Alan>
    <Alan et="Eylem kodu"><div className="girdi" style={{ display: 'flex', alignItems: 'center', gap: 10, borderStyle: 'dashed', background: 'var(--zemin2)' }}><b style={{ color: 'var(--lacivert)' }}>{kod}</b><span className="kucuk ikincil">Sistem otomatik verir</span></div></Alan>
    <Alan et="Sorumlu" tam><div className="satir" style={{ gap: 16 }}>
      <div className="seg"><button type="button" className={tur === 'ilce' ? 'sec' : ''} onClick={() => { setTur('ilce'); setSecili(new Set()); }}>İlçe belediyeleri</button><button type="button" className={tur === 'kurum' ? 'sec' : ''} onClick={() => { setTur('kurum'); setSecili(new Set()); }}>Kurumlar</button></div>
      {tur === 'ilce' && <><label className="secim"><input type="radio" checked={tum} onChange={() => setTum(true)} />Tüm ilçeler ({liste.length})</label><label className="secim"><input type="radio" checked={!tum} onChange={() => setTum(false)} />Seçili ilçeler</label></>}
    </div></Alan>
    {(tur === 'kurum' || !tum) && <div className="tam"><BirimSecici birimler={liste} secili={secili} setSecili={setSecili} iki={tur === 'kurum'} /></div>}
  </Pencere>;
}
