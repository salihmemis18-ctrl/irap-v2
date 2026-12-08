/** İRAP kurumsal yazı logosu: AFAD (bayraklı) + turuncu İRAP. Koyu zeminde AFAD beyaz yazılır. */
export function Marka({ koyu = false, buyuk = false, altYazi }: { koyu?: boolean; buyuk?: boolean; altYazi?: string }) {
  return <span className={'marka' + (koyu ? ' koyu' : '') + (buyuk ? ' buyuk' : '')} aria-label="AFAD İRAP">
    <span className="m-afad">AFAD<svg className="m-bayrak" viewBox="0 0 30 30" aria-hidden><circle cx="15" cy="15" r="15" fill="#E30A17" /><circle cx="12.2" cy="15" r="7" fill="#fff" /><circle cx="14" cy="15" r="5.6" fill="#E30A17" /><path fill="#fff" d="m19.6 15 3.9-1.3-2.4 3.3V12.9l2.4 3.3z" /></svg></span>
    <span className="m-irap"><span className="m-i">I</span>RAP</span>
    {altYazi && <span className="m-alt">{altYazi}</span>}
  </span>;
}

/** Büyük turuncu İRAP + alt yazı (giriş ve tanıtım için). */
export function IrapAmblem({ altYazi = 'İl Afet Risk Azaltma Planı', koyu = false }: { altYazi?: string; koyu?: boolean }) {
  return <span className={'amblem' + (koyu ? ' koyu' : '')}>
    <span className="m-irap"><span className="m-i">I</span>RAP</span>
    <span className="a-alt">{altYazi}</span>
  </span>;
}
