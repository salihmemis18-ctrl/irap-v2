'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { AtamaDurum, CevapDurum } from '@/lib/tipler';

/* ---- Bildirim ---- */
type Bildir = (mesaj: string, hata?: boolean) => void;
const BCtx = createContext<Bildir>(() => {});
export function BildirimSaglayici({ children }: { children: ReactNode }) {
  const [b, setB] = useState<{ m: string; h: boolean; n: number } | null>(null);
  const bildir = useCallback<Bildir>((m, h = false) => setB({ m, h, n: Date.now() }), []);
  useEffect(() => { if (!b) return; const t = setTimeout(() => setB(null), b.h ? 6000 : 3800); return () => clearTimeout(t); }, [b]);
  return <BCtx.Provider value={bildir}>{children}{b && <div role="status" className={'bildirim' + (b.h ? ' hata' : '')}>{b.m}</div>}</BCtx.Provider>;
}
export const useBildirim = () => useContext(BCtx);

/* ---- Pencere ---- */
export function Pencere({ baslik, children, onKapat, alt, genis, not }: { baslik: string; children: ReactNode; onKapat: () => void; alt: ReactNode; genis?: boolean; not?: ReactNode }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onKapat(); window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [onKapat]);
  return (
    <div className="ortu" onMouseDown={e => e.target === e.currentTarget && onKapat()}>
      <div className={'pencere' + (genis ? ' genis' : '')} role="dialog" aria-modal="true" aria-label={baslik}>
        <div className="p-bas">{baslik}</div>
        <div className="p-ic">{children}</div>
        <div className="p-alt"><span className="kucuk ikincil">{not}</span><span className="satir">{alt}</span></div>
      </div>
    </div>
  );
}

/* ---- Onay penceresi ---- */
export function Onay({ baslik, metin, ok, tehlike, onOk, onKapat }: { baslik: string; metin: ReactNode; ok: string; tehlike?: boolean; onOk: () => void | Promise<void>; onKapat: () => void }) {
  const [m, setM] = useState(false);
  return <Pencere baslik={baslik} onKapat={onKapat} alt={<><button className="btn" onClick={onKapat}>Vazgeç</button><button className={'btn ' + (tehlike ? 'tehlike' : 'ana')} disabled={m} onClick={async () => { setM(true); try { await onOk(); onKapat(); } finally { setM(false); } }}>{ok}</button></>}>
    <div className="tam" style={{ fontSize: 14, lineHeight: 1.6 }}>{metin}</div>
  </Pencere>;
}

/* ---- Küçük parçalar ---- */
export const Cubuk = ({ oran }: { oran: number | null }) => <div className={'cubuk' + ((oran ?? 0) >= 1 ? ' tam' : '')}><i style={{ width: `${Math.round((oran ?? 0) * 100)}%` }} /></div>;

const CD: Record<CevapDurum, [string, string]> = { taslak: ['Taslak', 'r-gri'], gonderildi: ['Gönderildi', 'r-mavi'], birim_onayli: ['Birim onayladı', 'r-mavi'], onayli: ['Değerlendirildi', 'r-yesil'], iade: ['İade edildi', 'r-kirmizi'] };
export const CevapRozet = ({ d }: { d: CevapDurum | null }) => d ? <span className={'rozet ' + CD[d][1]}>{CD[d][0]}</span> : <span className="rozet r-amber">Girilmedi</span>;
const AD: Record<AtamaDurum, [string, string]> = { aktif: ['Aktif', 'r-mavi'], kapali: ['Kapalı · tamamlandı', 'r-yesil'], kapsam_disi: ['Kapsam dışı', 'r-gri'] };
export const AtamaRozet = ({ d }: { d: AtamaDurum }) => <span className={'rozet ' + AD[d][1]}>{AD[d][0]}</span>;

export function Alan({ et, children, tam }: { et: string; children: ReactNode; tam?: boolean }) {
  return <div className={'alan' + (tam ? ' tam' : '')} style={tam ? { gridColumn: '1 / -1' } : undefined}><span className="et">{et}</span>{children}</div>;
}

export function Yukleniyor({ metin = 'Yükleniyor…' }: { metin?: string }) { return <div className="yukleniyor">{metin}</div>; }
