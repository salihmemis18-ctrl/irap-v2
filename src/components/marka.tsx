/* eslint-disable @next/next/no-img-element */
/** Kurumsal logo: orijinal AFAD ve İRAP logoları (vektör). Koyu zeminde AFAD beyaz yazılır. */
export function Marka({ koyu = false, buyuk = false, altYazi }: { koyu?: boolean; buyuk?: boolean; altYazi?: string }) {
  const h = buyuk ? 38 : 28;
  return <span className={'marka' + (koyu ? ' koyu' : '')}>
    <img src={koyu ? '/marka/afad-beyaz.svg' : '/marka/afad.svg'} alt="AFAD" height={h} style={{ height: h, width: 'auto' }} />
    <i className="m-cizgi" style={{ height: h * 0.9 }} />
    <img src="/marka/irap-yalin.svg" alt="İRAP" height={h} style={{ height: h, width: 'auto' }} />
    {altYazi && <span className="m-alt">{altYazi}</span>}
  </span>;
}

/** Büyük İRAP logosu, alt yazısıyla birlikte. */
export function IrapAmblem({ koyu = false, yukseklik = 96 }: { koyu?: boolean; yukseklik?: number }) {
  return <img src={koyu ? '/marka/irap-beyaz.svg' : '/marka/irap.svg'} alt="İRAP · İl Afet Risk Azaltma Planı" height={yukseklik} style={{ height: yukseklik, width: 'auto' }} />;
}
