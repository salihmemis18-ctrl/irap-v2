'use client';
import H from '@/lib/harita-veri.json';

type Geo = { d: string; x: number; y: number; a: number };
const ILCE = H.ilce as Record<string, Geo>;
const [bx0, by0, bx1, by1] = H.box;
const SC = 3, IX = 20, IY = 458, IW = (bx1 - bx0) * SC, IH = (by1 - by0) * SC, YUK = Math.round(IY + IH + 24);
const SKALA: [number, string, string][] = [[0.3, '#E3EDF8', '#0F1B2D'], [0.42, '#B9D3EE', '#0F1B2D'], [0.54, '#7FAEDD', '#0F1B2D'], [0.64, '#3F7FC2', '#fff'], [2, '#0B4F94', '#fff']];
const renk = (v: number | null | undefined) => v === null || v === undefined ? null : SKALA.find(s => v < s[0])!;
const kutuda = (g: Geo) => g.x > bx0 + 4 && g.x < bx1 - 4 && g.y > by0 + 3 && g.y < by1 - 3;
const fs = (g: Geo) => g.a > 9000 ? 13 : g.a > 2500 ? 11 : 9.5;

/** Gerçek ilçe sınırlarıyla İstanbul haritası. `oran` null ise "veri yok" (kırmızı kesik), undefined ise atama yok (gri). */
export function IstanbulHaritasi({ oran, onTikla }: { oran: Record<string, number | null | undefined>; onTikla?: (ilce: string) => void }) {
  const yol = (ad: string, g: Geo, ic: boolean) => {
    const v = oran[ad]; const r = renk(v); const yok = v === null; const atamaYok = v === undefined;
    return <path key={ad + ic} d={g.d} fill={yok ? '#fff' : atamaYok ? '#EEF1F5' : r![1]} stroke={yok ? '#B42323' : '#fff'} strokeWidth={yok ? 1.4 : 1} strokeDasharray={yok ? '3 2' : undefined}
      vectorEffect={ic ? 'non-scaling-stroke' : undefined} style={{ cursor: onTikla ? 'pointer' : undefined }} onClick={() => onTikla?.(ad)}>
      <title>{`${ad}: ${yok ? 'bu dönem veri yok' : atamaYok ? 'atanmış eylem yok' : '%' + Math.round(v! * 100)}`}</title></path>;
  };
  const etiket = (ad: string, g: Geo, x: number, y: number, boy: number) => {
    const v = oran[ad]; const r = renk(v); const c = v === null ? '#B42323' : v === undefined ? '#8A97AA' : r![2];
    return <g key={'t' + ad + x}><text x={x} y={y} textAnchor="middle" fontSize={boy} fontWeight={700} fill={c}>{ad}</text>
      {(g.a > 2500 || boy > 10) && <text x={x} y={y + boy + 1} textAnchor="middle" fontSize={boy - 1.5} fontWeight={600} fill={c} opacity={.92}>{v === null ? 'veri yok' : v === undefined ? '' : '%' + Math.round(v * 100)}</text>}</g>;
  };
  return <svg viewBox={`0 0 ${H.w} ${YUK}`} role="img" aria-label="İstanbul ilçe haritası" style={{ display: 'block', width: '100%', height: 'auto', maxHeight: 600, fontFamily: 'inherit' }}>
    <defs><filter id="hg" x="-5%" y="-5%" width="110%" height="115%"><feDropShadow dx="0" dy="3" stdDeviation="4" floodColor="#0A2A55" floodOpacity=".22" /></filter>
      <clipPath id="hk"><rect x={IX} y={IY} width={IW} height={IH} rx={4} /></clipPath></defs>
    <rect width={H.w} height={YUK} fill="#EEF4FB" rx={4} />
    <text x={493} y={143} textAnchor="middle" fontSize={12} fontWeight={700} letterSpacing={6} fill="#3F7FC2">KARADENİZ</text>
    <text x={630} y={YUK - 46} textAnchor="middle" fontSize={12} fontWeight={700} letterSpacing={6} fill="#3F7FC2">MARMARA DENİZİ</text>
    <g filter="url(#hg)">{Object.entries(ILCE).map(([ad, g]) => yol(ad, g, false))}</g>
    <g style={{ pointerEvents: 'none' }}>{Object.entries(ILCE).filter(([, g]) => !kutuda(g)).map(([ad, g]) => etiket(ad, g, g.x, g.y, g.a > 900 ? fs(g) : 8.5))}</g>
    <rect x={bx0} y={by0} width={bx1 - bx0} height={by1 - by0} fill="none" stroke="#E8701A" strokeWidth={1.2} strokeDasharray="3 2" style={{ pointerEvents: 'none' }} />
    <path d={`M${bx0} ${by1} L${IX + IW} ${IY}`} stroke="#E8701A" strokeWidth={.8} strokeDasharray="3 2" fill="none" opacity={.7} />
    <rect x={IX} y={IY} width={IW} height={IH} rx={4} fill="#DCE9F7" stroke="#E8701A" strokeWidth={1.2} />
    <g clipPath="url(#hk)"><g transform={`translate(${IX} ${IY}) scale(${SC}) translate(${-bx0} ${-by0})`}>{Object.entries(ILCE).map(([ad, g]) => yol(ad, g, true))}</g>
      <g style={{ pointerEvents: 'none' }}>{Object.entries(ILCE).filter(([, g]) => kutuda(g)).map(([ad, g]) => etiket(ad, g, IX + (g.x - bx0) * SC, IY + (g.y - by0) * SC, 11))}</g></g>
    <text x={IX} y={IY - 7} fontSize={10} fontWeight={800} letterSpacing={1.5} fill="#B4530F">MERKEZ İLÇELER · BÜYÜTÜLMÜŞ</text>
  </svg>;
}

export const HaritaLejant = () => <div className="satir kucuk ikincil" style={{ gap: 6, flexWrap: 'nowrap' }}>Düşük{SKALA.map(s => <span key={s[1]} style={{ width: 14, height: 10, background: s[1] }} />)}Yüksek<span style={{ width: 14, height: 10, border: '1px dashed #B42323', marginLeft: 8 }} />Veri yok</div>;
