'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { AltBar, useTanimlar } from '@/components/kabuk';
import { HaritaLejant, IstanbulHaritasi } from '@/components/harita';
import { Cubuk, Yukleniyor } from '@/components/ui';
import { useIlVeri } from '@/lib/il-veri';
import { birimGenelOrani, eylemHazirMi, eylemToplami, yuzdeYaz } from '@/lib/motor';
import { AFET_TURLERI, type Birim } from '@/lib/tipler';
import { tarihYaz } from '@/lib/veri';

const SKALA: [number, string, string][] = [[0.3, '#E3EDF8', '#0F1B2D'], [0.42, '#B9D3EE', '#0F1B2D'], [0.54, '#7FAEDD', '#0F1B2D'], [0.64, '#3F7FC2', '#fff'], [2, '#0B4F94', '#fff']];

function Kutucuklar({ birimler, oran }: { birimler: Birim[]; oran: Map<string, number | null | undefined> }) {
  return <div style={{ padding: '14px 16px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(118px, 1fr))', gap: 4 }}>
    {birimler.map(b => { const v = oran.get(b.id); const s = v === null || v === undefined ? null : SKALA.find(x => v < x[0])!;
      return <Link key={b.id} href={`/il/birimler/${b.id}`} title={b.ad} style={{ display: 'block', padding: '7px 8px', borderRadius: 3, minWidth: 0, background: s ? s[1] : '#fff', color: s ? s[2] : v === null ? 'var(--kirmizi)' : 'var(--soluk)', border: s ? '1px solid transparent' : v === null ? '1px dashed var(--kirmizi)' : '1px solid var(--cizgi)' }}>
        <span className="kes" style={{ display: 'block', fontSize: 11, fontWeight: 600 }}>{b.kisaAd}</span><b style={{ fontSize: 14 }}>{v === null ? '—' : v === undefined ? '·' : yuzdeYaz(v)}</b></Link>; })}
  </div>;
}

export default function IlAnaSayfa() {
  const { eylemler, birimler, donemler, aktifDonem, sonDonem } = useTanimlar();
  const { atamalar, cevaplar, yukleniyor } = useIlVeri();
  const router = useRouter();
  const d = aktifDonem ?? sonDonem;
  const hesap = useMemo(() => {
    if (!d) return null;
    const yayinda = eylemler.filter(eylemHazirMi);
    const toplamlar = yayinda.map(e => eylemToplami(e, atamalar, cevaplar, donemler, d.id));
    const oranli = toplamlar.filter(t => t.oran !== null);
    const genel = oranli.length ? oranli.reduce((a, t) => a + t.oran!, 0) / oranli.length : null;
    const birimOran = new Map<string, number | null | undefined>();
    for (const b of birimler) {
      const aktif = atamalar.some(a => a.birimId === b.id && a.durum === 'aktif' && yayinda.some(e => e.kod === a.eylemKod));
      if (!aktif) { birimOran.set(b.id, undefined); continue; }
      const veri = cevaplar.some(c => c.birimId === b.id && c.durum === 'onayli');
      birimOran.set(b.id, veri ? birimGenelOrani(b.id, yayinda, atamalar, cevaplar, donemler, d.id) : null);
    }
    const afet = AFET_TURLERI.map(a => { const t = toplamlar.filter(x => x.eylem.afet === a); const o = t.filter(x => x.oran !== null);
      return { a, n: t.length, oran: o.length ? o.reduce((p, x) => p + x.oran!, 0) / o.length : null, veriYok: t.reduce((p, x) => p + x.veriYok, 0) }; }).filter(x => x.n);
    const buDonem = cevaplar.filter(c => c.donemId === d.id);
    return { yayinda, genel, birimOran, afet, bekleyen: buDonem.filter(c => c.durum === 'gonderildi' || c.durum === 'birim_onayli').length,
      gonderen: new Set(buDonem.filter(c => c.durum !== 'taslak').map(c => c.birimId)).size, atanan: new Set(atamalar.filter(a => a.durum === 'aktif').map(a => a.birimId)).size };
  }, [d, eylemler, atamalar, cevaplar, donemler, birimler]);
  if (yukleniyor) return <Yukleniyor />;
  if (!hesap || !d) return <><AltBar baslik="Ana Sayfa" /><div className="sayfa"><div className="not">Henüz dönem tanımlı değil. Dönemler ekranından ilk dönemi açın.</div></div></>;
  const ilce = birimler.filter(b => b.tur === 'ilce'); const kurum = birimler.filter(b => b.tur === 'kurum');
  const haritaOran: Record<string, number | null | undefined> = Object.fromEntries(ilce.map(b => [b.kisaAd, hesap.birimOran.get(b.id)]));
  return <>
    <AltBar baslik="Ana Sayfa" alt={`${d.ad} · ${d.durum === 'acik' ? `veri girişi açık · son gün ${tarihYaz(d.son)}` : 'kilitli'}`} sag={<Link className="btn" href="/il/genel-toplam">Genel toplam</Link>} />
    <div className="sayfa">
      <section className="izgara k4">
        <div className="kart kpi"><div className="et">Yayında eylem</div><div className="sy">{hesap.yayinda.length}</div><div className="al">{eylemler.length - hesap.yayinda.length} taslak</div></div>
        <div className="kart kpi"><div className="et">Referansa göre ilerleme</div><div className="sy">{yuzdeYaz(hesap.genel)}</div><div className="al">İl geneli · değerlendirilen veriler</div></div>
        <div className="kart kpi"><div className="et">Veri gönderen</div><div className="sy">{hesap.gonderen}<span className="ikincil" style={{ fontSize: 16 }}> / {hesap.atanan}</span></div><Cubuk oran={hesap.atanan ? hesap.gonderen / hesap.atanan : 0} /></div>
        <Link href="/il/degerlendirme" className="kart kpi" style={{ color: 'inherit', background: hesap.bekleyen ? '#FFF8EC' : '#fff' }}><div className="et" style={{ color: hesap.bekleyen ? 'var(--amber)' : undefined }}>Değerlendirme bekleyen</div><div className="sy" style={{ color: hesap.bekleyen ? 'var(--amber)' : undefined }}>{hesap.bekleyen}</div><div className="al">İncelemek için tıklayın</div></Link>
      </section>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'stretch' }}>
        <section className="kart" style={{ flex: '1.25 1 540px', minWidth: 0 }}>
          <div className="kart-bas"><h2 className="h2">İstanbul haritası · referansa göre ilerleme</h2><HaritaLejant /></div>
          <div style={{ padding: 14 }}><IstanbulHaritasi oran={haritaOran} onTikla={ad => { const b = ilce.find(x => x.kisaAd === ad); if (b) router.push(`/il/birimler/${b.id}`); }} /></div>
        </section>
        <section className="kart" style={{ flex: '1 1 380px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <div className="kart-bas"><h2 className="h2">Afet türü özeti</h2></div>
          <table className="tablo acik" style={{ flex: 1 }}><thead><tr><th>AFET TÜRÜ</th><th>EYLEM</th><th style={{ width: '40%' }}>İLERLEME</th><th>VERİ YOK</th></tr></thead>
            <tbody>{hesap.afet.map(x => <tr key={x.a}><td>{x.a}</td><td>{x.n}</td><td><div className="satir" style={{ flexWrap: 'nowrap' }}><div style={{ flex: 1 }}><Cubuk oran={x.oran} /></div><span className="kucuk" style={{ width: 38, textAlign: 'right' }}>{yuzdeYaz(x.oran)}</span></div></td><td style={{ color: x.veriYok ? 'var(--kirmizi)' : undefined }}>{x.veriYok}</td></tr>)}
              {!hesap.afet.length && <tr><td colSpan={4} className="bos">Yayında eylem yok.</td></tr>}</tbody></table>
        </section>
      </div>
      <section className="kart"><div className="kart-bas"><h2 className="h2">İlçe bazlı ilerleme · {ilce.length} ilçe</h2><span className="kucuk ikincil">Kırmızı kesik: atanmış eylemi var, değerlendirilmiş verisi yok</span></div><Kutucuklar birimler={ilce} oran={hesap.birimOran} /></section>
      <section className="kart"><div className="kart-bas"><h2 className="h2">Kurum bazlı ilerleme · {kurum.length} kurum</h2></div><Kutucuklar birimler={kurum} oran={hesap.birimOran} /></section>
    </div>
  </>;
}
