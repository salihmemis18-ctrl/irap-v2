import { describe, expect, it } from 'vitest';
import { topluCoz, tsvOku, TOPLU_ORNEK } from './toplu';
import type { Birim, Eylem } from './tipler';

const B: Birim[] = [
  { id: 'ilce-kadikoy', tur: 'ilce', ad: 'Kadıköy Belediyesi', kisaAd: 'Kadıköy' },
  { id: 'ilce-sariyer', tur: 'ilce', ad: 'Sarıyer Belediyesi', kisaAd: 'Sarıyer' },
  { id: 'ilce-beykoz', tur: 'ilce', ad: 'Beykoz Belediyesi', kisaAd: 'Beykoz' },
  { id: 'kurum-ibb', tur: 'kurum', ad: 'İstanbul Büyükşehir Belediye Başkanlığı', kisaAd: 'İBB' },
  { id: 'kurum-saglik', tur: 'kurum', ad: 'İstanbul İl Sağlık Müdürlüğü', kisaAd: 'İl Sağlık Md.' },
  { id: 'kurum-csb', tur: 'kurum', ad: 'İstanbul Çevre, Şehircilik ve İklim Değişikliği İl Müdürlüğü', kisaAd: 'Çevre Şehircilik İl Md.' },
];
const tsv = (rows: string[][]) => rows.map(r => r.join('\t')).join('\n');

describe('toplu eylem yükleme', () => {
  it('örnek şablon hatasız çözülür ve sorular gruplanır', () => {
    const { eylemler, genel } = topluCoz(tsv(TOPLU_ORNEK), B, []);
    expect(genel).toEqual([]);
    expect(eylemler).toHaveLength(3);
    expect(eylemler.every(e => e.hatalar.length === 0)).toBe(true);
    const [a, b, c] = eylemler;
    expect(a.sorular).toHaveLength(2);
    expect(a.birimIds).toHaveLength(3);                 // "Tümü" → tüm ilçeler
    expect(a.sorular[0].ana).toBe(true);
    expect(a.sorular[1].tip).toBe('sayi');
    expect(b.birimIds).toEqual(['ilce-kadikoy', 'ilce-sariyer', 'ilce-beykoz']);
    expect(b.sorular[0].yon).toBe('azalis');
    expect(c.tur).toBe('kurum');
    expect(c.birimIds).toEqual(['kurum-ibb', 'kurum-saglik']);
    expect(c.sorular[0].tip).toBe('yuzde');
  });
  it('virgül içeren kurum adını bölmez', () => {
    const { eylemler } = topluCoz(tsv([['Kurum eylemi deneme', 'Deprem', 'Kurum', 'İstanbul Çevre, Şehircilik ve İklim Değişikliği İl Müdürlüğü', '', '', 'Tamamlandı mı?', 'Evet/Hayır', '', '', '']]), B, []);
    expect(eylemler[0].hatalar).toEqual([]);
    expect(eylemler[0].birimIds).toEqual(['kurum-csb']);
  });
  it('hataları satır numarasıyla bildirir', () => {
    const { eylemler } = topluCoz(tsv([TOPLU_ORNEK[0],
      ['Hatalı eylem örneği', 'Volkan', 'İlçe', 'Kadıköy; Ankara', '', '', 'Kaç bina?', 'Referanslı', 'bina', 'Artış', 'Evet']]), B, []);
    const h = eylemler[0].hatalar.join(' | ');
    expect(h).toContain('Afet türü tanınmadı');
    expect(h).toContain('Bulunamayan ilçe: Ankara');
    expect(h).toContain('2. satır');                  // referans yokken referanslı soru
  });
  it('sayı sorusu ana gösterge olamaz, sistemde olan eylem atlanır', () => {
    const mevcut = [{ ad: 'Mahalle afet irtibat bürolarının kurulması', tur: 'ilce' } as Eylem];
    const { eylemler } = topluCoz(tsv([['Eğitim faaliyetleri', 'Deprem', 'İlçe', 'Tümü', '', '', 'Eğitim verilen kişi', 'Sayı', 'kişi', '', 'Evet'], TOPLU_ORNEK[1]]), B, mevcut);
    expect(eylemler[0].hatalar.join()).toContain('ana gösterge olamaz');
    expect(eylemler[1].mevcut).toBe(true);
  });
  it('Excel tırnaklı çok satırlı hücreyi okur', () => {
    expect(tsvOku('a\t"iki\nsatır"\tc\nd\te\tf')).toEqual([['a', 'iki satır', 'c'], ['d', 'e', 'f']]);
  });
});
