'use client';
import { useState } from 'react';
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import type { BirimTur } from '@/lib/tipler';
import { bugunIso, gecmiseYaz, tarihYaz } from '@/lib/veri';
import { Alan, Onay, Pencere, useBildirim } from './ui';

export type DuyuruTur = 'duyuru' | 'rehber';
export type DuyuruHedef = 'tumu' | 'ilce' | 'kurum';
export interface Duyuru {
  id: string; baslik: string; metin: string; tur: DuyuruTur; hedef: DuyuruHedef;
  onemli: boolean; bitis: string | null; olusturan: string; zaman: number;
}
export const HEDEF_AD: Record<DuyuruHedef, string> = { tumu: 'Tüm birimler', ilce: 'İlçe belediyeleri', kurum: 'Kurumlar' };
export const TUR_AD: Record<DuyuruTur, string> = { duyuru: 'Duyuru', rehber: 'Rehber notu' };

/** Birime gösterilecek duyurular: hedefi uyan, süresi geçmemiş; önemliler ve yeniler önce. */
export function birimDuyurulari(liste: Duyuru[], tur: BirimTur | undefined, bugun: string) {
  return liste.filter(d => (d.hedef === 'tumu' || d.hedef === tur) && (!d.bitis || d.bitis >= bugun))
    .sort((a, b) => Number(b.onemli) - Number(a.onemli) || b.zaman - a.zaman);
}

/** Satır sonlarını koruyan, bağlantıları tıklanır yapan güvenli metin. */
export function DuyuruMetni({ metin }: { metin: string }) {
  const parca = metin.split(/(https?:\/\/[^\s]+)/g);
  return <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, overflowWrap: 'anywhere' }}>{parca.map((p, i) => /^https?:\/\//.test(p) ? <a key={i} href={p} target="_blank" rel="noreferrer" style={{ color: 'var(--mavi)' }}>{p}</a> : p)}</div>;
}

export function DuyuruKarti({ d, ac }: { d: Duyuru; ac?: () => void }) {
  return <article className={'duyuru' + (d.onemli ? ' onemli' : '')} onClick={ac} style={ac ? { cursor: 'pointer' } : undefined}>
    <div className="duyuru-ust">
      <span className={'rozet ' + (d.tur === 'rehber' ? 'r-mavi' : d.onemli ? 'r-amber' : 'r-gri')}>{d.onemli ? 'Önemli · ' : ''}{TUR_AD[d.tur]}</span>
      <span className="kucuk ikincil">{tarihYaz(new Date(d.zaman).toISOString().slice(0, 10))}</span>
    </div>
    <h3>{d.baslik}</h3>
    <div className="duyuru-metin"><DuyuruMetni metin={d.metin} /></div>
  </article>;
}

export function DuyuruPenceresi({ d, onKapat }: { d: Duyuru | null; onKapat: () => void }) {
  const [baslik, setBaslik] = useState(d?.baslik ?? '');
  const [metin, setMetin] = useState(d?.metin ?? '');
  const [tur, setTur] = useState<DuyuruTur>(d?.tur ?? 'duyuru');
  const [hedef, setHedef] = useState<DuyuruHedef>(d?.hedef ?? 'tumu');
  const [onemli, setOnemli] = useState(d?.onemli ?? false);
  const [bitis, setBitis] = useState(d?.bitis ?? '');
  const [sil, setSil] = useState(false);
  const [mesgul, setM] = useState(false);
  const bildir = useBildirim();

  async function kaydet() {
    if (baslik.trim().length < 4) return bildir('Başlık yazın.', true);
    if (metin.trim().length < 10) return bildir('Metin en az 10 karakter olmalı.', true);
    if (bitis && bitis < bugunIso()) return bildir('Yayın bitişi bugünden önce olamaz.', true);
    setM(true);
    const veri = { baslik: baslik.trim(), metin: metin.trim(), tur, hedef, onemli, bitis: bitis || null };
    try {
      if (d) { await updateDoc(doc(db, 'duyurular', d.id), veri); await gecmiseYaz('Duyuru düzenlendi', { id: d.id }); bildir('Güncellendi.'); }
      else { const r = await addDoc(collection(db, 'duyurular'), { ...veri, olusturan: auth.currentUser?.uid ?? '', zaman: Date.now() }); await gecmiseYaz('Duyuru yayınlandı', { id: r.id, hedef }); bildir(`Yayınlandı: ${HEDEF_AD[hedef]}.`); }
      onKapat();
    } catch (x) { bildir('Kaydedilemedi: ' + ((x as { code?: string }).code ?? ''), true); setM(false); }
  }

  if (sil && d) return <Onay baslik="Duyuruyu kaldır" tehlike ok="Kaldır" onKapat={() => setSil(false)} metin={<><b>{d.baslik}</b> tüm birimlerin ekranından kaldırılacak.</>}
    onOk={async () => { await deleteDoc(doc(db, 'duyurular', d.id)); await gecmiseYaz('Duyuru kaldırıldı', { id: d.id }); bildir('Kaldırıldı.'); onKapat(); }} />;

  return <Pencere baslik={d ? 'Duyuruyu düzenle' : 'Yeni duyuru'} genis onKapat={onKapat} not="Bağlantılar tıklanabilir görünür. Dosya eklenmez; belge için bağlantı verin."
    alt={<>{d && <button className="btn sil" onClick={() => setSil(true)} style={{ marginRight: 'auto' }}>Kaldır</button>}
      <button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn ana" disabled={mesgul} onClick={kaydet}>{d ? 'Kaydet' : 'Yayınla'}</button></>}>
    <Alan et="Tür"><div className="seg">{(['duyuru', 'rehber'] as const).map(t => <button key={t} type="button" className={tur === t ? 'sec' : ''} onClick={() => setTur(t)}>{TUR_AD[t]}</button>)}</div></Alan>
    <Alan et="Kime"><select value={hedef} onChange={e => setHedef(e.target.value as DuyuruHedef)}>{(Object.keys(HEDEF_AD) as DuyuruHedef[]).map(h => <option key={h} value={h}>{HEDEF_AD[h]}</option>)}</select></Alan>
    <Alan et="Başlık" tam><input className="girdi" value={baslik} onChange={e => setBaslik(e.target.value)} maxLength={120} placeholder="Ör. 2027/1 dönemi veri girişi başladı" autoFocus /></Alan>
    <Alan et="Metin" tam><textarea className="girdi" rows={7} value={metin} onChange={e => setMetin(e.target.value)} maxLength={4000} placeholder="Duyuru metni" /></Alan>
    <Alan et="Yayın bitişi (isteğe bağlı)"><input type="date" className="girdi" value={bitis} onChange={e => setBitis(e.target.value)} /></Alan>
    <Alan et="Öne çıkar"><label className="secim" style={{ minHeight: 40 }}><input type="checkbox" checked={onemli} onChange={e => setOnemli(e.target.checked)} />Önemli olarak işaretle (listenin başında durur)</label></Alan>
  </Pencere>;
}
