/**
 * Dönem raporu ve birim karşılaştırması: genel toplamla aynı motoru kullanır,
 * yalnız AFAD değerlendirmesinden geçen ('onayli') veriler sayılır.
 */
import { anaSoru, birimDurumu, birimGenelOrani, eylemHazirMi, eylemToplami, oranliEylemMi, type EylemToplami } from './motor';
import { AFET_TURLERI, type Atama, type Birim, type BirimTur, type Cevap, type Donem, type Eylem } from './tipler';

export interface RaporGirdi { eylemler: Eylem[]; birimler: Birim[]; atamalar: Atama[]; cevaplar: Cevap[]; donemler: Donem[]; donemId: string; }

export interface EylemSatiri {
  kod: string; ad: string; afet: string; tur: BirimTur; birimSayisi: number;
  oran: number | null; toplamOran: number | null; faaliyet: { toplam: number; birim: string } | null;
  veriYok: number; guncellenmedi: number;
}
export interface BirimSatiri {
  id: string; ad: string; tur: BirimTur; eylem: number; gonderilen: number; degerlendirilen: number;
  veriYok: number; oran: number | null; sira: number | null;
}
export interface AfetSatiri { afet: string; eylem: number; oranli: number; oran: number | null; }

const ort = (xs: number[]) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

export function raporHazirla(g: RaporGirdi) {
  const { eylemler, birimler, atamalar, cevaplar, donemler, donemId } = g;
  const yayinda = eylemler.filter(eylemHazirMi).sort((a, b) => a.kod.localeCompare(b.kod, 'tr', { numeric: true }));
  const toplamlar: EylemToplami[] = yayinda.map(e => eylemToplami(e, atamalar, cevaplar, donemler, donemId));

  const eylemSatirlari: EylemSatiri[] = toplamlar.map(t => {
    const ana = anaSoru(t.eylem);
    const sayi = ana?.tip === 'sayi' ? t.sorular.find(s => s.soru.id === ana.id) : !oranliEylemMi(t.eylem) ? t.sorular.find(s => s.tip === 'sayi') : undefined;
    return { kod: t.eylem.kod, ad: t.eylem.ad, afet: t.eylem.afet, tur: t.eylem.tur, birimSayisi: t.birimler.length, oran: t.oran, toplamOran: t.toplamOran,
      faaliyet: sayi ? { toplam: sayi.toplamDeger ?? 0, birim: sayi.soru.birim } : null, veriYok: t.veriYok, guncellenmedi: t.guncellenmedi };
  });

  const oranlar = eylemSatirlari.map(x => x.oran).filter((x): x is number => x !== null);
  const ilGenel = ort(oranlar);

  const afetler: AfetSatiri[] = AFET_TURLERI.map(afet => {
    const xs = eylemSatirlari.filter(x => x.afet === afet);
    const o = xs.map(x => x.oran).filter((x): x is number => x !== null);
    return { afet, eylem: xs.length, oranli: o.length, oran: ort(o) };
  }).filter(x => x.eylem > 0);

  const yayinKod = new Set(yayinda.map(e => e.kod));
  const aktif = atamalar.filter(a => a.durum === 'aktif' && yayinKod.has(a.eylemKod));
  const buDonem = cevaplar.filter(c => c.donemId === donemId && yayinKod.has(c.eylemKod));
  const birimSatirlari: BirimSatiri[] = birimler.map(b => {
    const at = aktif.filter(a => a.birimId === b.id);
    const c = buDonem.filter(x => x.birimId === b.id && at.some(a => a.eylemKod === x.eylemKod));
    const veriYok = at.filter(a => !cevaplar.some(x => x.birimId === b.id && x.eylemKod === a.eylemKod && x.durum === 'onayli')).length;
    return { id: b.id, ad: b.kisaAd, tur: b.tur, eylem: at.length, gonderilen: c.filter(x => x.durum !== 'taslak').length, degerlendirilen: c.filter(x => x.durum === 'onayli').length,
      veriYok, oran: at.length ? birimGenelOrani(b.id, yayinda, atamalar, cevaplar, donemler, donemId) : null, sira: null };
  }).filter(x => x.eylem > 0);
  for (const tur of ['ilce', 'kurum'] as const) {
    const xs = birimSatirlari.filter(x => x.tur === tur && x.oran !== null).sort((a, b) => (b.oran ?? 0) - (a.oran ?? 0));
    xs.forEach((x, i) => { x.sira = i > 0 && xs[i - 1].oran === x.oran ? xs[i - 1].sira : i + 1; });
  }

  const atamaSayisi = aktif.length;
  const gonderilen = birimSatirlari.reduce((a, x) => a + x.gonderilen, 0);
  const degerlendirilen = birimSatirlari.reduce((a, x) => a + x.degerlendirilen, 0);
  return {
    donem: donemler.find(d => d.id === donemId), ilGenel,
    ozet: { eylem: yayinda.length, oranliEylem: oranlar.length, atama: atamaSayisi, gonderilen, degerlendirilen,
      girisOrani: atamaSayisi ? gonderilen / atamaSayisi : null, bekleyen: buDonem.filter(c => c.durum === 'gonderildi' || c.durum === 'birim_onayli').length },
    afetler, eylemSatirlari, birimSatirlari,
  };
}
export type Rapor = ReturnType<typeof raporHazirla>;

/** Karşılaştırma hücresi: birimin o eylemdeki durumu. */
export interface KarsiHucre { durum: 'atanmamis' | 'kapali' | 'veri_yok' | 'var'; oran: number | null; sayi: number | null; birim: string; }

export function karsilastir(g: Omit<RaporGirdi, 'birimler'>, birimIds: string[]) {
  const { eylemler, atamalar, cevaplar, donemler, donemId } = g;
  const yayinda = eylemler.filter(eylemHazirMi).filter(e => atamalar.some(a => a.eylemKod === e.kod && birimIds.includes(a.birimId)))
    .sort((a, b) => a.kod.localeCompare(b.kod, 'tr', { numeric: true }));
  const satirlar = yayinda.map(e => {
    const ana = anaSoru(e);
    const sayiSoru = ana?.tip === 'sayi' ? ana : !oranliEylemMi(e) ? e.sorular.find(s => s.aktif && s.tip === 'sayi') ?? null : null;
    const hucreler: KarsiHucre[] = birimIds.map(id => {
      const a = atamalar.find(x => x.eylemKod === e.kod && x.birimId === id);
      if (!a) return { durum: 'atanmamis', oran: null, sayi: null, birim: '' };
      if (a.durum !== 'aktif') return { durum: 'kapali', oran: null, sayi: null, birim: '' };
      const d = birimDurumu(e, id, cevaplar, donemler, donemId);
      const v = sayiSoru ? d.degerler[sayiSoru.id]?.deger : null;
      return { durum: d.veriYok ? 'veri_yok' : 'var', oran: d.oran, sayi: typeof v === 'number' ? v : null, birim: sayiSoru?.birim ?? '' };
    });
    return { eylem: e, hucreler };
  });
  const genel = birimIds.map(id => birimGenelOrani(id, yayinda, atamalar, cevaplar, donemler, donemId));
  const afetler = AFET_TURLERI.map(afet => ({
    afet,
    degerler: birimIds.map((_, i) => ort(satirlar.filter(s => s.eylem.afet === afet).map(s => s.hucreler[i]).filter(h => h.durum === 'var' || h.durum === 'veri_yok').map(h => h.oran).filter((x): x is number => x !== null))),
  })).filter(x => x.degerler.some(v => v !== null));
  return { satirlar, genel, afetler };
}
