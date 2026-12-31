import { describe, expect, it } from 'vitest';
import { karsilastir, raporHazirla } from './rapor';
import type { Atama, Birim, Cevap, Donem, Eylem, Soru } from './tipler';

const D: Donem[] = [{ id: '2027-1', ad: '2027 / 1. Dönem', sira: 1, baslangic: '2027-01-02', son: '2027-03-31', durum: 'acik' }];
const soru = (p: Partial<Soru> & { id: string }): Soru => ({ metin: 'Soru ' + p.id, tip: 'referansli', birim: 'mahalle', yon: 'artis', ana: false, aktif: true, ...p });
const atama = (kod: string, b: string, durum: Atama['durum'] = 'aktif'): Atama => ({ id: `${kod}__${b}`, eylemKod: kod, birimId: b, durum });
const cevap = (kod: string, b: string, degerler: Cevap['degerler'], ref: number | null, durum: Cevap['durum'] = 'onayli'): Cevap =>
  ({ id: `2027-1__${kod}__${b}`, donemId: '2027-1', eylemKod: kod, birimId: b, referansDeger: ref, degerler, durum, guncelleyen: 'x', zaman: 0 });
const B: Birim[] = [
  { id: 'kad', tur: 'ilce', ad: 'Kadıköy Belediyesi', kisaAd: 'Kadıköy' },
  { id: 'ada', tur: 'ilce', ad: 'Adalar Belediyesi', kisaAd: 'Adalar' },
  { id: 'fat', tur: 'ilce', ad: 'Fatih Belediyesi', kisaAd: 'Fatih' },
];
const BURO: Eylem = { kod: 'İLÇ-01', ad: 'Büro', afet: 'Deprem', tur: 'ilce', referans: { metin: 'Mahalle', birim: 'mahalle' }, sorular: [soru({ id: 'q', ana: true })], olusturan: '', olusturma: 0 };
const SEL: Eylem = { kod: 'İLÇ-02', ad: 'Dere', afet: 'Sel ve taşkın', tur: 'ilce', referans: null, sorular: [soru({ id: 'y', tip: 'yuzde', birim: '', ana: true })], olusturan: '', olusturma: 0 };
const EGT: Eylem = { kod: 'İLÇ-03', ad: 'Eğitim', afet: 'Deprem', tur: 'ilce', referans: null, sorular: [soru({ id: 'k', tip: 'sayi', birim: 'kişi' })], olusturan: '', olusturma: 0 };
const A = [atama('İLÇ-01', 'kad'), atama('İLÇ-01', 'ada'), atama('İLÇ-01', 'fat', 'kapsam_disi'), atama('İLÇ-02', 'kad'), atama('İLÇ-03', 'kad'), atama('İLÇ-03', 'ada')];
const C = [cevap('İLÇ-01', 'kad', { q: 10 }, 10), cevap('İLÇ-01', 'ada', { q: 1 }, 2), cevap('İLÇ-02', 'kad', { y: 60 }, null),
  cevap('İLÇ-03', 'kad', { k: 100 }, null), cevap('İLÇ-03', 'ada', { k: 40 }, null, 'gonderildi')];
const g = { eylemler: [BURO, SEL, EGT], birimler: B, atamalar: A, cevaplar: C, donemler: D, donemId: '2027-1' };

describe('dönem raporu', () => {
  const r = raporHazirla(g);
  it('il geneli oranlı eylemlerin ortalamasıdır; faaliyet eylemi oran almaz', () => {
    // Büro: (100% + 50%)/2 = 75%; Dere: 60% → il geneli 67,5%
    expect(r.eylemSatirlari.find(x => x.kod === 'İLÇ-01')!.oran).toBeCloseTo(0.75);
    expect(r.ilGenel).toBeCloseTo(0.675);
    const egt = r.eylemSatirlari.find(x => x.kod === 'İLÇ-03')!;
    expect(egt.oran).toBeNull();
    expect(egt.faaliyet).toEqual({ toplam: 100, birim: 'kişi' }); // değerlendirilmeyen 40 sayılmaz
  });
  it('kapsam dışı atama sayılmaz; giriş ve değerlendirme sayıları doğru', () => {
    expect(r.ozet.atama).toBe(5);
    expect(r.ozet.gonderilen).toBe(5);
    expect(r.ozet.degerlendirilen).toBe(4);
    expect(r.ozet.bekleyen).toBe(1);
    expect(r.birimSatirlari.find(x => x.id === 'fat')).toBeUndefined();
  });
  it('afet türü ve birim sıralaması', () => {
    expect(r.afetler.map(a => a.afet)).toEqual(['Deprem', 'Sel ve taşkın']);
    const kad = r.birimSatirlari.find(x => x.id === 'kad')!; const ada = r.birimSatirlari.find(x => x.id === 'ada')!;
    expect(kad.oran).toBeCloseTo(0.8);   // (100 + 60) / 2
    expect(ada.oran).toBeCloseTo(0.5);
    expect(kad.sira).toBe(1); expect(ada.sira).toBe(2);
  });
});

describe('karşılaştırma', () => {
  it('atanmamış, kapsam dışı ve değer hücrelerini ayırır', () => {
    const k = karsilastir(g, ['kad', 'fat']);
    const buro = k.satirlar.find(s => s.eylem.kod === 'İLÇ-01')!;
    expect(buro.hucreler[0].oran).toBeCloseTo(1);
    expect(buro.hucreler[1].durum).toBe('kapali');
    const sel = k.satirlar.find(s => s.eylem.kod === 'İLÇ-02')!;
    expect(sel.hucreler[1].durum).toBe('atanmamis');
    expect(k.satirlar.find(s => s.eylem.kod === 'İLÇ-03')!.hucreler[0].sayi).toBe(100);
    expect(k.genel[0]).toBeCloseTo(0.8); expect(k.genel[1]).toBeNull();
  });
});
