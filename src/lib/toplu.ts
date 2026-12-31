/**
 * Toplu eylem yükleme: Excel'den kopyalanan (sekme ayrımlı) tabloyu eylem + soru + atamaya çevirir.
 * Her satır bir sorudur; aynı eylemin soruları eylem adı tekrarlanarak yazılır.
 * Kolonlar: Eylem adı | Afet türü | Sorumlu | Birimler | Referans metni | Referans birimi |
 *           Soru | Soru tipi | Soru birimi | Başarı yönü | Ana gösterge
 */
import { soruTanimKontrol } from './motor';
import { AFET_TURLERI, type Birim, type BirimTur, type Eylem, type Referans, type Soru, type SoruTip, type Yon } from './tipler';

export const TOPLU_BASLIKLAR = ['Eylem adı', 'Afet türü', 'Sorumlu (İlçe/Kurum)', 'Birimler', 'Referans metni', 'Referans birimi', 'Soru', 'Soru tipi', 'Soru birimi', 'Başarı yönü', 'Ana gösterge'];
export const TOPLU_ORNEK = [
  TOPLU_BASLIKLAR,
  ['Mahalle afet irtibat bürolarının kurulması', 'Deprem', 'İlçe', 'Tümü', 'İlçedeki toplam mahalle sayısı', 'mahalle', 'Afet irtibat bürosu kurulan mahalle sayısı', 'Referanslı', 'mahalle', 'Artış', 'Evet'],
  ['Mahalle afet irtibat bürolarının kurulması', 'Deprem', 'İlçe', 'Tümü', '', '', 'Bu dönem verilen eğitim sayısı', 'Sayı', 'kişi', 'Artış', ''],
  ['Dere yataklarındaki yapıların tespiti', 'Sel ve taşkın', 'İlçe', 'Kadıköy; Sarıyer; Beykoz', 'Dere yatağındaki toplam yapı sayısı', 'yapı', 'Kaldırılmayan yapı sayısı', 'Referanslı', 'yapı', 'Azalış', 'Evet'],
  ['Kritik tesislerin deprem performans analizi', 'Deprem', 'Kurum', 'İBB; İl Sağlık Md.', '', '', 'Analizi tamamlanan tesis oranı', 'Yüzde', '', 'Artış', 'Evet'],
];

export interface TopluEylem {
  ad: string; afet: string; tur: BirimTur; birimIds: string[];
  referans: Referans | null; sorular: Soru[];
  satirlar: number[];          // kaynak satır numaraları (1'den, başlık dahil)
  hatalar: string[];
  mevcut: boolean;             // aynı adla sistemde var → atlanır
}

const tr = (s: string) => s.toLocaleLowerCase('tr').trim();
const sade = (s: string) => tr(s).replace(/belediye(si|\s*başkanlığı)?|bld\.?/g, '').replace(/[^a-zçğıöşü0-9]+/g, '');

/** Tırnaklı hücreleri (Excel'in çok satırlı hücreleri) de doğru okuyan TSV ayrıştırıcı. */
export function tsvOku(metin: string): string[][] {
  const satirlar: string[][] = []; let satir: string[] = []; let hucre = ''; let tirnak = false;
  const t = metin.replace(/\r\n?/g, '\n');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (tirnak) {
      if (c === '"' && t[i + 1] === '"') { hucre += '"'; i++; }
      else if (c === '"') tirnak = false;
      else hucre += c;
    } else if (c === '"' && hucre === '') tirnak = true;
    else if (c === '\t') { satir.push(hucre); hucre = ''; }
    else if (c === '\n') { satir.push(hucre); satirlar.push(satir); satir = []; hucre = ''; }
    else hucre += c;
  }
  if (hucre !== '' || satir.length) { satir.push(hucre); satirlar.push(satir); }
  return satirlar.map(r => r.map(x => x.replace(/\s+/g, ' ').trim())).filter(r => r.some(x => x));
}

function tipOku(s: string): SoruTip | null {
  if (s.trim() === '%') return 'yuzde';
  const x = sade(s);
  if (!x) return null;
  if (x.startsWith('referans')) return 'referansli';
  if (x.startsWith('yüzde')) return 'yuzde';
  if (x.startsWith('sayı') || x.startsWith('sayi') || x.startsWith('faaliyet')) return 'sayi';
  if (x.startsWith('evet') || x.startsWith('evethayır')) return 'evethayir';
  return null;
}
const yonOku = (s: string): Yon => /azal/i.test(s) ? 'azalis' : 'artis';
const evetMi = (s: string) => ['evet', 'x', 'ana', 'e', '1', 'true'].includes(tr(s));

function birimEsle(hucre: string, tur: BirimTur, birimler: Birim[]): { ids: string[]; bulunamayan: string[] } {
  const aday = birimler.filter(b => b.tur === tur);
  const x = tr(hucre);
  if (tur === 'ilce' && (!x || ['tümü', 'tüm', 'hepsi', 'tüm ilçeler', '39 ilçe'].includes(x))) return { ids: aday.map(b => b.id), bulunamayan: [] };
  const harita = new Map<string, string>();
  for (const b of aday) { harita.set(sade(b.ad), b.id); harita.set(sade(b.kisaAd), b.id); }
  const dene = (parcalar: string[]) => {
    const ids: string[] = []; const yok: string[] = [];
    for (const p of parcalar.map(s => s.trim()).filter(Boolean)) { const id = harita.get(sade(p)); if (id) { if (!ids.includes(id)) ids.push(id); } else yok.push(p); }
    return { ids, bulunamayan: yok };
  };
  const nk = dene(hucre.split(/[;\n]/));
  if (nk.bulunamayan.length && !hucre.includes(';')) { const v = dene(hucre.split(',')); if (!v.bulunamayan.length) return v; }
  return nk;
}

let sayac = 0;
const soruId = () => 's' + Date.now().toString(36).slice(-4) + (sayac++).toString(36) + Math.random().toString(36).slice(2, 5);

export function topluCoz(metin: string, birimler: Birim[], mevcutEylemler: Eylem[]): { eylemler: TopluEylem[]; genel: string[] } {
  const tablo = tsvOku(metin);
  const genel: string[] = [];
  if (!tablo.length) return { eylemler: [], genel: ['Yapıştırılan tablo boş.'] };
  let bas = 0;
  if (/eylem/i.test(tablo[0][0] ?? '') && /afet/i.test(tablo[0][1] ?? '')) bas = 1;
  const gruplar = new Map<string, { satir: number; h: string[] }[]>();
  tablo.slice(bas).forEach((h, i) => {
    const ad = (h[0] ?? '').trim();
    const no = i + bas + 1;
    if (!ad) { genel.push(`${no}. satır: eylem adı boş, atlandı.`); return; }
    const k = tr(ad);
    if (!gruplar.has(k)) gruplar.set(k, []);
    gruplar.get(k)!.push({ satir: no, h });
  });

  const eylemler: TopluEylem[] = [];
  for (const satirlar of gruplar.values()) {
    const hatalar: string[] = [];
    const ilk = (j: number) => satirlar.map(s => (s.h[j] ?? '').trim()).find(Boolean) ?? '';
    const celiski = (j: number, ad: string) => { const v = new Set(satirlar.map(s => tr(s.h[j] ?? '')).filter(Boolean)); if (v.size > 1) hatalar.push(`${ad} satırlar arasında farklı yazılmış.`); };
    const ad = satirlar[0].h[0].trim();
    if (ad.length < 5) hatalar.push('Eylem adı çok kısa.');
    celiski(1, 'Afet türü'); celiski(2, 'Sorumlu'); celiski(3, 'Birimler'); celiski(4, 'Referans metni'); celiski(5, 'Referans birimi');

    const afetHam = ilk(1);
    const afet = AFET_TURLERI.find(a => sade(a) === sade(afetHam)) ?? '';
    if (!afet) hatalar.push(afetHam ? `Afet türü tanınmadı: "${afetHam}".` : 'Afet türü boş.');

    const sorHam = sade(ilk(2));
    const tur: BirimTur | null = sorHam.startsWith('ilç') || sorHam.startsWith('ilc') || sorHam.startsWith('belediye') || !sorHam ? 'ilce' : sorHam.startsWith('kurum') ? 'kurum' : null;
    if (!tur) hatalar.push(`Sorumlu "İlçe" ya da "Kurum" olmalı.`);
    const turK = tur ?? 'ilce';
    const be = birimEsle(ilk(3), turK, birimler);
    if (turK === 'kurum' && !ilk(3)) hatalar.push('Kurum eylemi için Birimler kolonuna kurum adlarını yazın.');
    if (be.bulunamayan.length) hatalar.push(`Bulunamayan ${turK === 'ilce' ? 'ilçe' : 'kurum'}: ${be.bulunamayan.join(', ')}.`);
    if (!be.ids.length && !be.bulunamayan.length) hatalar.push('Sorumlu birim yok.');

    const refMetin = ilk(4); const refBirim = tr(ilk(5));
    let referans: Referans | null = null;
    if (refMetin || refBirim) { if (!refMetin || !refBirim) hatalar.push('Referans için hem metin hem birim gerekli.'); else referans = { metin: refMetin, birim: refBirim }; }

    const eylem: Eylem = { kod: '', ad, afet, tur: turK, referans, sorular: [], olusturan: '', olusturma: 0 };
    for (const { satir, h } of satirlar) {
      const metin = (h[6] ?? '').trim();
      if (!metin) { if (satirlar.length > 1) hatalar.push(`${satir}. satır: soru boş.`); continue; }
      const tip = tipOku(h[7] ?? '');
      if (!tip) { hatalar.push(`${satir}. satır: soru tipi tanınmadı ("${h[7] ?? ''}"). Referanslı, Yüzde, Sayı ya da Evet/Hayır yazın.`); continue; }
      const birim = tr(h[8] ?? '') || (tip === 'referansli' ? referans?.birim ?? '' : '');
      const soru: Soru = { id: soruId(), metin, tip, birim: tip === 'yuzde' || tip === 'evethayir' ? '' : birim, yon: tip === 'referansli' ? yonOku(h[9] ?? '') : 'artis', ana: evetMi(h[10] ?? ''), aktif: true };
      const k = soruTanimKontrol(eylem, soru);
      if (k) hatalar.push(`${satir}. satır: ${k}`);
      eylem.sorular.push(soru);
    }
    if (!eylem.sorular.length) hatalar.push('En az bir soru gerekli.');
    const analar = eylem.sorular.filter(s => s.ana);
    if (analar.length > 1) hatalar.push('Bir eylemde tek ana gösterge olabilir.');
    if (!analar.length) { const aday = eylem.sorular.find(s => s.tip !== 'sayi'); if (aday) aday.ana = true; }

    const mevcut = mevcutEylemler.some(e => tr(e.ad) === tr(ad) && e.tur === turK);
    eylemler.push({ ad, afet, tur: turK, birimIds: be.ids, referans, sorular: eylem.sorular, satirlar: satirlar.map(s => s.satir), hatalar, mevcut });
  }
  return { eylemler, genel };
}
