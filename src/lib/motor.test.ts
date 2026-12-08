import { describe, expect, it } from 'vitest';
import { birimDurumu, cevapKontrol, eylemToplami, gonderilebilir, ilGenelOrani, soruTanimKontrol, sonrakiKod } from './motor';
import type { Atama, Cevap, Donem, Eylem, Soru } from './tipler';

const D: Donem[] = [
  { id: '2027-1', ad: '2027 / 1. Dönem', sira: 1, baslangic: '2027-01-02', son: '2027-03-31', durum: 'kilitli' },
  { id: '2027-2', ad: '2027 / 2. Dönem', sira: 2, baslangic: '2027-04-01', son: '2027-06-30', durum: 'acik' },
  { id: '2027-3', ad: '2027 / 3. Dönem', sira: 3, baslangic: '2027-07-01', son: '2027-09-30', durum: 'acik' },
];
const soru = (p: Partial<Soru> & { id: string }): Soru => ({ metin: 'Soru ' + p.id, tip: 'referansli', birim: 'mahalle', yon: 'artis', ana: false, aktif: true, ...p });
const atama = (kod: string, b: string, durum: Atama['durum'] = 'aktif'): Atama => ({ id: `${kod}__${b}`, eylemKod: kod, birimId: b, durum });
const cevap = (donemId: string, kod: string, b: string, degerler: Cevap['degerler'], ref: number | null = null, durum: Cevap['durum'] = 'onayli'): Cevap =>
  ({ id: `${donemId}__${kod}__${b}`, donemId, eylemKod: kod, birimId: b, referansDeger: ref, degerler, durum, guncelleyen: 'x', zaman: 0, resmiYazi: { tarih: '2027-01-10', sayi: '1' } });

const BURO: Eylem = { kod: 'İLÇ-04', ad: 'Mahalle afet irtibat büroları', afet: 'Deprem', tur: 'ilce', referans: { metin: 'Toplam mahalle', birim: 'mahalle' },
  sorular: [soru({ id: 'q1', ana: true }), soru({ id: 'q2', tip: 'evethayir', birim: '' })], olusturan: 'x', olusturma: 0 };
const EGITIM: Eylem = { kod: 'İLÇ-09', ad: 'Afet bilinci eğitimi', afet: 'Deprem', tur: 'ilce', referans: null,
  sorular: [soru({ id: 'k', tip: 'sayi', birim: 'kişi' })], olusturan: 'x', olusturma: 0 };
const RISKLI: Eylem = { kod: 'KRM-27', ad: 'Riskli yapı stoku', afet: 'Deprem', tur: 'kurum', referans: { metin: 'Plan başı riskli yapı', birim: 'bina' },
  sorular: [soru({ id: 'r', birim: 'bina', yon: 'azalis', ana: true })], olusturan: 'x', olusturma: 0 };

describe('kümülatif durum soruları', () => {
  // Arnavutköy: 1. dönem 19/50 = %38, 2. dönem 20/50 = %40
  const C = [cevap('2027-1', 'İLÇ-04', 'arn', { q1: 19, q2: true }, 50), cevap('2027-2', 'İLÇ-04', 'arn', { q1: 20, q2: true })];
  it('kilitli dönem değeri değişmez: 2027/1 = %38', () => {
    expect(birimDurumu(BURO, 'arn', C, D, '2027-1').oran).toBeCloseTo(0.38);
  });
  it('yeni dönem önceki referansla devam eder: 2027/2 = %40', () => {
    const b = birimDurumu(BURO, 'arn', C, D, '2027-2');
    expect(b.oran).toBeCloseTo(0.40); expect(b.referans).toBe(50); expect(b.guncellenmedi).toBe(false);
  });
  it('girilmeyen dönemde son onaylı değer taşınır ve işaretlenir: 2027/3 = %40', () => {
    const b = birimDurumu(BURO, 'arn', C, D, '2027-3');
    expect(b.oran).toBeCloseTo(0.40); expect(b.guncellenmedi).toBe(true); expect(b.degerler.q1.kaynakDonem).toBe('2027-2');
  });
  it('onaylanmamış cevap genel toplama girmez', () => {
    const C2 = [...C, cevap('2027-3', 'İLÇ-04', 'arn', { q1: 30 }, null, 'gonderildi')];
    expect(birimDurumu(BURO, 'arn', C2, D, '2027-3').oran).toBeCloseTo(0.40);
  });
});

describe('faaliyet (sayı) soruları dönemleri toplar', () => {
  const C = [cevap('2027-1', 'İLÇ-09', 'a', { k: 120 }), cevap('2027-2', 'İLÇ-09', 'a', { k: 80 }), cevap('2027-2', 'İLÇ-09', 'b', { k: 50 })];
  const A = [atama('İLÇ-09', 'a'), atama('İLÇ-09', 'b')];
  it('kümülatif toplam ve bu dönem artışı', () => {
    const t = eylemToplami(EGITIM, A, C, D, '2027-2');
    expect(t.oran).toBeNull();                 // yüzde uydurulmaz
    expect(t.sorular[0].toplamDeger).toBe(250); // 120 + 80 + 50
    expect(t.sorular[0].buDonem).toBe(130);
  });
  it('kilitli dönemde sadece o güne kadarki toplam', () => {
    expect(eylemToplami(EGITIM, A, C, D, '2027-1').sorular[0].toplamDeger).toBe(120);
  });
});

describe('il geneli: ortalama ve toplam oran', () => {
  // Kadıköy 10/10 = %100, Adalar 1/2 = %50 → ortalama %75, toplam oran 11/12
  const A = [atama('İLÇ-04', 'kad'), atama('İLÇ-04', 'ada')];
  const C = [cevap('2027-1', 'İLÇ-04', 'kad', { q1: 10, q2: true }, 10), cevap('2027-1', 'İLÇ-04', 'ada', { q1: 1, q2: false }, 2)];
  const t = eylemToplami(BURO, A, C, D, '2027-1');
  it('ortalama her birimi eşit sayar', () => expect(t.oran).toBeCloseTo(0.75));
  it('toplam oran ayrıca verilir', () => expect(t.toplamOran).toBeCloseTo(11 / 12));
  it('evet/hayır sayıları', () => { const e = t.sorular.find(s => s.soru.id === 'q2')!; expect([e.evet, e.hayir, e.girilmedi]).toEqual([1, 1, 0]); });
  it('veri girmeyen aktif birim %0 sayılır', () => {
    const t2 = eylemToplami(BURO, [...A, atama('İLÇ-04', 'sil')], C, D, '2027-1');
    expect(t2.oran).toBeCloseTo(0.5); expect(t2.veriYok).toBe(1);
  });
  it('kapalı ve kapsam dışı atama orana katılmaz (V1 %98 sorunu)', () => {
    const t3 = eylemToplami(BURO, [...A, atama('İLÇ-04', 'sil', 'kapali'), atama('İLÇ-04', 'sar', 'kapsam_disi')], C, D, '2027-1');
    expect(t3.oran).toBeCloseTo(0.75); expect(t3.birimler).toHaveLength(2);
  });
  it('il genel oranı yalnız oranlı eylemlerden', () => {
    expect(ilGenelOrani([BURO, EGITIM], A, C, D, '2027-1')).toBeCloseTo(0.75);
  });
});

describe('azaldıkça başarı', () => {
  it('120 riskli binadan 90 kaldı → %25', () => {
    const C = [cevap('2027-1', 'KRM-27', 'ibb', { r: 90 }, 120)];
    expect(birimDurumu(RISKLI, 'ibb', C, D, '2027-1').oran).toBeCloseTo(0.25);
  });
  it('referanstan fazla kalan → %0 ve uyarı', () => {
    const C = [cevap('2027-1', 'KRM-27', 'ibb', { r: 130 }, 120)];
    expect(birimDurumu(RISKLI, 'ibb', C, D, '2027-1').oran).toBe(0);
  });
});

describe('kontroller', () => {
  const onceki = [cevap('2027-1', 'İLÇ-04', 'arn', { q1: 19, q2: true }, 50)];
  it('önceki dönemden düşük değer uyarı verir ve açıklama ister', () => {
    const k = cevapKontrol(BURO, { referansDeger: null, degerler: { q1: 15, q2: true }, resmiYazi: { tarih: '2027-05-02', sayi: 'E-1' } }, onceki);
    expect(k.some(x => x.seviye === 'uyari' && x.mesaj.includes('düşük'))).toBe(true);
    expect(gonderilebilir(k).ok).toBe(false);
    expect(gonderilebilir(k, 'İki mahalle birleştirildi, büro sayısı azaldı.').ok).toBe(true);
  });
  it('resmi yazı zorunlu', () => {
    const k = cevapKontrol(BURO, { referansDeger: 50, degerler: { q1: 20, q2: true } }, []);
    expect(gonderilebilir(k).ok).toBe(false);
  });
  it('soru tanımı: sayı ana gösterge olamaz, referanslı birim referansla aynı', () => {
    expect(soruTanimKontrol(EGITIM, soru({ id: 'z', tip: 'sayi', birim: 'kişi', ana: true }))).toMatch(/ana gösterge/);
    expect(soruTanimKontrol(BURO, soru({ id: 'z', metin: 'Yeni soru metni', birim: 'büro' }))).toMatch(/birimi referansla/);
  });
  it('eylem kodu otomatik', () => {
    expect(sonrakiKod('ilce', ['İLÇ-04', 'İLÇ-11', 'KRM-30'])).toBe('İLÇ-12');
    expect(sonrakiKod('kurum', [])).toBe('KRM-01');
  });
});
