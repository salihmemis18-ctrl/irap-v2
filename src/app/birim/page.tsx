'use client';
import Link from 'next/link';
import { AltBar, useTanimlar } from '@/components/kabuk';
import { CevapRozet, Cubuk, Yukleniyor } from '@/components/ui';
import { useBirimVeri } from '@/lib/il-veri';
import { birimDurumu, eylemHazirMi, oranliEylemMi, yuzdeYaz } from '@/lib/motor';
import { useOturum } from '@/lib/oturum';
import { kalanGun, tarihYaz, useKoleksiyon, useSimdi } from '@/lib/veri';
import { DuyuruKarti, birimDuyurulari, type Duyuru } from '@/components/duyurular';

export default function BirimAnaSayfa() {
  const { profil } = useOturum();
  const { eylemler, donemler, aktifDonem, sonDonem, birimAd, birimler } = useTanimlar();
  const duyuruV = useKoleksiyon<Duyuru>('duyurular', []);
  const { atamalar, cevaplar, yukleniyor } = useBirimVeri(profil?.birimId);
  const simdi = useSimdi();
  if (yukleniyor || !profil?.birimId) return <Yukleniyor />;
  const b = profil.birimId;
  const d = aktifDonem ?? sonDonem;
  const satirlar = atamalar.map(a => ({ a, e: eylemler.find(e => e.kod === a.eylemKod) })).filter(x => x.e && eylemHazirMi(x.e))
    .sort((x, y) => x.a.eylemKod.localeCompare(y.a.eylemKod, 'tr', { numeric: true }));
  const aktif = satirlar.filter(x => x.a.durum === 'aktif');
  const buDonem = cevaplar.filter(c => c.donemId === d?.id);
  const kalan = d ? kalanGun(d.son, simdi) : null;
  const oranlar = d ? aktif.filter(x => oranliEylemMi(x.e!)).map(x => birimDurumu(x.e!, b, cevaplar, donemler, d.id).oran ?? 0) : [];
  const duyurular = birimDuyurulari(duyuruV.veri, birimler.find(x => x.id === b)?.tur, new Date(simdi).toISOString().slice(0, 10));
  const genel = oranlar.length ? oranlar.reduce((p, q) => p + q, 0) / oranlar.length : null;

  return <>
    <AltBar baslik="Ana Sayfa" alt={birimAd(b)} />
    <div className="sayfa">
      {!aktifDonem && <div className="not">Şu an açık dönem yok. Verilerinizi görüntüleyebilirsiniz; yeni dönem açılınca giriş yapılabilir.</div>}
      {duyurular.length > 0 && <section className="kart bilgi-kutu">
        <div className="kart-bas"><h2 className="h2">AFAD İstanbul Bilgilendiriyor</h2>{duyurular.length > 2 && <Link href="/birim/bilgilendirme" className="kucuk" style={{ color: 'var(--mavi)' }}>Tümü ({duyurular.length}) →</Link>}</div>
        <div className="duyuru-izgara kart-ic">{duyurular.slice(0, 2).map(d => <DuyuruKarti key={d.id} d={d} />)}</div>
      </section>}
      <section className="izgara k4">
        <div className="kart kpi"><div className="et">Veri girişi</div><div className="sy">{buDonem.filter(c => c.durum !== 'taslak').length}<span className="ikincil" style={{ fontSize: 16 }}> / {aktif.length} aktif eylem</span></div><Cubuk oran={aktif.length ? buDonem.filter(c => c.durum !== 'taslak').length / aktif.length : 0} /></div>
        <div className="kart kpi"><div className="et">AFAD değerlendirmesi</div><div className="sy">{buDonem.filter(c => c.durum === 'onayli').length}</div><div className="al">{buDonem.filter(c => c.durum === 'iade').length ? <b style={{ color: 'var(--kirmizi)' }}>{buDonem.filter(c => c.durum === 'iade').length} kayıt iade edildi</b> : 'İade yok'}</div></div>
        <div className="kart kpi"><div className="et">Referansa göre ilerleme</div><div className="sy">{yuzdeYaz(genel)}</div><div className="al">Değerlendirilen verilerle</div></div>
        <div className="kart kpi"><div className="et">Kapanış</div><div className="sy" style={{ color: kalan !== null && kalan <= 7 ? 'var(--amber)' : undefined }}>{aktifDonem && kalan !== null ? (kalan >= 0 ? `${kalan} gün` : 'Süre doldu') : '—'}</div><div className="al">{d ? tarihYaz(d.son) : ''}</div></div>
      </section>
      <section className="kart">
        <div className="kart-bas"><h2 className="h2">Eylemlerim · {d?.ad}</h2></div>
        <div style={{ overflowX: 'auto' }}><table className="tablo" style={{ tableLayout: 'fixed', minWidth: 880 }}>
          <colgroup><col style={{ width: 92 }} /><col /><col style={{ width: 150 }} /><col style={{ width: 180 }} /><col style={{ width: 130 }} /></colgroup>
          <thead><tr><th>NO</th><th>EYLEM</th><th>BU DÖNEM</th><th>İLERLEME</th><th style={{ textAlign: 'right' }}>İŞLEM</th></tr></thead>
          <tbody>{satirlar.map(({ a, e }) => { const c = buDonem.find(x => x.eylemKod === a.eylemKod); const bd = d && oranliEylemMi(e!) ? birimDurumu(e!, b, cevaplar, donemler, d.id) : null; const kapali = a.durum !== 'aktif';
            const yazar = !kapali && !!aktifDonem && (profil.rol === 'veri_girici' || profil.rol === 'birim_yonetici') && (!c || ['taslak', 'iade', 'gonderildi'].includes(c.durum) || (profil.rol === 'birim_yonetici' && c.durum === 'birim_onayli'));
            return <tr key={a.id} style={kapali ? { opacity: .65 } : undefined}>
              <td><b>{a.eylemKod}</b></td>
              <td><div className="kes" style={{ fontWeight: 600 }} title={e!.ad}>{e!.ad}</div><div className="kucuk ikincil kes">{e!.afet}{kapali ? ' · kapalı, orana katılmaz' : ''}</div></td>
              <td>{kapali ? <span className="rozet r-yesil">Kapalı</span> : <CevapRozet d={c?.durum ?? null} />}</td>
              <td>{bd ? <div className="satir" style={{ flexWrap: 'nowrap' }}><div style={{ flex: 1 }}><Cubuk oran={bd.oran} /></div><b className="kucuk" style={{ width: 38, textAlign: 'right' }}>{yuzdeYaz(bd.oran)}</b></div> : <span className="kucuk ikincil">Faaliyet · toplam izlenir</span>}</td>
              <td style={{ textAlign: 'right' }}><Link className={'btn kucuk ' + (yazar && (!c || c.durum === 'taslak' || c.durum === 'iade') ? 'ana' : '')} href={`/birim/veri/${encodeURIComponent(a.eylemKod)}`}>{yazar ? (c && c.durum !== 'taslak' ? 'Aç' : 'Veri gir') : 'Görüntüle'}</Link></td>
            </tr>; })}
            {!satirlar.length && <tr><td colSpan={5} className="bos">Size atanmış eylem yok.</td></tr>}</tbody>
        </table></div>
        <div className="kart-ic kucuk ikincil" style={{ borderTop: '1px solid var(--cizgi-acik)', lineHeight: 1.6 }}>Dönem açıkken girdiğiniz veriyi düzenleyebilir ya da silebilirsiniz. Gönderdikten sonra “Geri çek” ile düzenlemeye dönebilirsiniz. AFAD değerlendirmesinden sonra kayıt kilitlenir. Dönem kapanınca veriler görüntülenebilir ama değiştirilemez.</div>
      </section>
    </div>
  </>;
}
