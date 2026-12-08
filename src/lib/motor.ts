/*
 * İRAP V2 · hesap motoru
 * Tek kaynak: ilçe ekranı, il ekranı, genel toplam ve raporlar aynı fonksiyonları kullanır.
 *
 * Kurallar
 *  1. Genel toplama yalnızca İl AFAD'ın onayladığı ('onayli') cevaplar girer.
 *  2. Durum soruları (referanslı, yüzde, evet/hayır) kümülatiftir: bir dönemde değer girilmezse
 *     son onaylı değer geçerli kalır ve "güncellenmedi" olarak işaretlenir.
 *  3. Faaliyet soruları (sayı) dönemliktir: her dönem "bu dönemde yapılan" girilir,
 *     kümülatif değer dönemlerin toplamıdır. Aynı iş iki kez sayılmaz.
 *  4. Referans plan başındaki değerdir ve dönemler boyunca taşınır.
 *  5. Kapalı ve kapsam dışı atamalar oranlara katılmaz.
 *  6. İl geneli = birim oranlarının ortalaması (her birim eşit). Toplam oran ayrıca verilir.
 *  7. Aktif ataması olup hiç onaylı verisi olmayan birim ortalamaya %0 olarak katılır.
 */
import type { Atama, Cevap, Deger, Donem, Eylem, Soru } from './tipler';

export const DURUM_TIPLERI = new Set(['referansli', 'yuzde', 'evethayir']);
export const durumSorusuMu = (s: Soru) => DURUM_TIPLERI.has(s.tip);
export const anaSoru = (e: Eylem) => e.sorular.find(s => s.ana && s.aktif) ?? null;
/** İlerlemesi yüzde ile ölçülen eylem mi? (ana gösterge referanslı / yüzde / evet-hayır) */
export const oranliEylemMi = (e: Eylem) => { const a = anaSoru(e); return !!a && a.tip !== 'sayi'; };

const kirp = (x: number) => Math.max(0, Math.min(1, x));
const sayiMi = (v: Deger): v is number => typeof v === 'number' && Number.isFinite(v);

/** Dönemleri plan sırasına göre, verilen döneme kadar (dahil) döndürür. */
export function oncekiDonemler(donemler: Donem[], donemId: string): Donem[] {
  const hedef = donemler.find(d => d.id === donemId);
  if (!hedef) return [];
  return donemler.filter(d => d.sira <= hedef.sira).sort((a, b) => a.sira - b.sira);
}

/** Bir birimin bir eylemdeki onaylı cevapları, dönem sırasıyla. */
export function birimCevaplari(cevaplar: Cevap[], eylemKod: string, birimId: string, donemler: Donem[], yalnizOnayli = true): Cevap[] {
  const sira = new Map(donemler.map(d => [d.id, d.sira]));
  return cevaplar
    .filter(c => c.eylemKod === eylemKod && c.birimId === birimId && sira.has(c.donemId) && (!yalnizOnayli || c.durum === 'onayli'))
    .sort((a, b) => (sira.get(a.donemId)! - sira.get(b.donemId)!));
}

export interface KumulatifDeger { deger: Deger; guncellenmedi: boolean; kaynakDonem: string | null; }

/** Kural 2 ve 3: sorunun ilgili dönemdeki kümülatif değeri. */
export function kumulatifDeger(soru: Soru, cevaplar: Cevap[], donemId: string): KumulatifDeger {
  if (durumSorusuMu(soru)) {
    for (let i = cevaplar.length - 1; i >= 0; i--) {
      const v = cevaplar[i].degerler[soru.id];
      if (v !== null && v !== undefined) return { deger: v, guncellenmedi: cevaplar[i].donemId !== donemId, kaynakDonem: cevaplar[i].donemId };
    }
    return { deger: null, guncellenmedi: false, kaynakDonem: null };
  }
  let toplam = 0, var_ = false, buDonem = false;
  for (const c of cevaplar) { const v = c.degerler[soru.id]; if (sayiMi(v)) { toplam += v; var_ = true; if (c.donemId === donemId) buDonem = true; } }
  return { deger: var_ ? toplam : null, guncellenmedi: var_ && !buDonem, kaynakDonem: var_ ? donemId : null };
}

/** Kural 4: geçerli referans (son onaylı). */
export function gecerliReferans(cevaplar: Cevap[]): number | null {
  for (let i = cevaplar.length - 1; i >= 0; i--) { const r = cevaplar[i].referansDeger; if (sayiMi(r) && r > 0) return r; }
  return null;
}

/** Tek sorunun oranı (0–1). Sayı sorularında ve eksik veride null. */
export function soruOrani(soru: Soru, deger: Deger, referans: number | null): number | null {
  if (deger === null || deger === undefined) return null;
  switch (soru.tip) {
    case 'referansli':
      if (!sayiMi(deger) || !referans) return null;
      return soru.yon === 'azalis' ? kirp((referans - deger) / referans) : kirp(deger / referans);
    case 'yuzde':
      return sayiMi(deger) ? kirp(deger / 100) : null;
    case 'evethayir':
      return deger === true ? 1 : deger === false ? 0 : null;
    default:
      return null;
  }
}

export interface BirimDurum {
  birimId: string;
  oran: number | null;          // ana göstergeye göre (oranlı eylemlerde)
  veriYok: boolean;             // hiç onaylı veri yok
  guncellenmedi: boolean;       // bu dönem girilmedi, önceki değer taşındı
  degerler: Record<string, KumulatifDeger>;
  referans: number | null;
}

export function birimDurumu(eylem: Eylem, birimId: string, cevaplar: Cevap[], donemler: Donem[], donemId: string, yalnizOnayli = true): BirimDurum {
  const liste = birimCevaplari(cevaplar, eylem.kod, birimId, oncekiDonemler(donemler, donemId), yalnizOnayli);
  const referans = gecerliReferans(liste);
  const degerler: Record<string, KumulatifDeger> = {};
  for (const s of eylem.sorular) degerler[s.id] = kumulatifDeger(s, liste, donemId);
  const ana = anaSoru(eylem);
  const oran = ana ? soruOrani(ana, degerler[ana.id]?.deger ?? null, referans) : null;
  return {
    birimId, referans, degerler,
    oran: ana && ana.tip !== 'sayi' ? (oran ?? 0) : null,
    veriYok: liste.length === 0,
    guncellenmedi: liste.length > 0 && liste[liste.length - 1].donemId !== donemId,
  };
}

export const aktifAtamalar = (atamalar: Atama[], eylemKod: string) => atamalar.filter(a => a.eylemKod === eylemKod && a.durum === 'aktif');

export interface SoruToplami {
  soru: Soru;
  tip: Soru['tip'];
  ortalama?: number | null;      // referanslı, yüzde: birim oranlarının ortalaması
  toplamOran?: number | null;    // referanslı: Σdeğer / Σreferans
  toplamDeger?: number;          // referanslı, sayı: kümülatif toplam
  toplamReferans?: number;
  buDonem?: number;              // sayı: bu dönem girilen toplam
  evet?: number; hayir?: number; // evet/hayır
  girilmedi: number;
  birimSayisi: number;
}

export interface EylemToplami {
  eylem: Eylem;
  oran: number | null;           // il geneli ilerleme (ortalama); faaliyet eylemlerinde null
  toplamOran: number | null;
  birimler: BirimDurum[];
  sorular: SoruToplami[];
  veriYok: number;
  guncellenmedi: number;
}

/** Kural 5, 6, 7: eylemin il geneli toplamı. */
export function eylemToplami(eylem: Eylem, atamalar: Atama[], cevaplar: Cevap[], donemler: Donem[], donemId: string): EylemToplami {
  const aktif = aktifAtamalar(atamalar, eylem.kod);
  const birimler = aktif.map(a => birimDurumu(eylem, a.birimId, cevaplar, donemler, donemId));
  const ort = (xs: number[]) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  const sorular: SoruToplami[] = eylem.sorular.filter(s => s.aktif).map(s => {
    const t: SoruToplami = { soru: s, tip: s.tip, girilmedi: 0, birimSayisi: birimler.length };
    const vals = birimler.map(b => ({ b, v: b.degerler[s.id]?.deger ?? null }));
    t.girilmedi = vals.filter(x => x.v === null).length;
    if (s.tip === 'referansli') {
      t.ortalama = ort(vals.map(x => soruOrani(s, x.v, x.b.referans) ?? 0));
      let sd = 0, sr = 0;
      for (const x of vals) if (sayiMi(x.v) && x.b.referans) { sd += s.yon === 'azalis' ? Math.max(0, x.b.referans - x.v) : Math.min(x.v, x.b.referans); sr += x.b.referans; }
      t.toplamOran = sr ? sd / sr : null; t.toplamDeger = vals.reduce((a, x) => a + (sayiMi(x.v) ? x.v : 0), 0); t.toplamReferans = sr;
    } else if (s.tip === 'yuzde') {
      t.ortalama = ort(vals.map(x => soruOrani(s, x.v, null) ?? 0));
    } else if (s.tip === 'sayi') {
      t.toplamDeger = vals.reduce((a, x) => a + (sayiMi(x.v) ? x.v : 0), 0);
      t.buDonem = cevaplar.filter(c => c.eylemKod === eylem.kod && c.donemId === donemId && c.durum === 'onayli' && aktif.some(a => a.birimId === c.birimId))
        .reduce((a, c) => a + (sayiMi(c.degerler[s.id]) ? (c.degerler[s.id] as number) : 0), 0);
    } else {
      t.evet = vals.filter(x => x.v === true).length; t.hayir = vals.filter(x => x.v === false).length;
    }
    return t;
  });
  const ana = anaSoru(eylem);
  const anaT = ana ? sorular.find(t => t.soru.id === ana.id) : undefined;
  let oran: number | null = null;
  if (ana && ana.tip !== 'sayi') oran = ana.tip === 'evethayir' ? (birimler.length ? (anaT!.evet ?? 0) / birimler.length : null) : anaT?.ortalama ?? null;
  return {
    eylem, birimler, sorular, oran,
    toplamOran: anaT?.toplamOran ?? null,
    veriYok: birimler.filter(b => b.veriYok).length,
    guncellenmedi: birimler.filter(b => b.guncellenmedi).length,
  };
}

/** Bir birimin tüm eylemlerdeki ortalama ilerlemesi (oranlı eylemler, aktif atamalar). */
export function birimGenelOrani(birimId: string, eylemler: Eylem[], atamalar: Atama[], cevaplar: Cevap[], donemler: Donem[], donemId: string): number | null {
  const oranlar: number[] = [];
  for (const e of eylemler) {
    if (!oranliEylemMi(e)) continue;
    if (!atamalar.some(a => a.eylemKod === e.kod && a.birimId === birimId && a.durum === 'aktif')) continue;
    oranlar.push(birimDurumu(e, birimId, cevaplar, donemler, donemId).oran ?? 0);
  }
  return oranlar.length ? oranlar.reduce((a, b) => a + b, 0) / oranlar.length : null;
}

/** İl geneli: oranlı eylemlerin il oranlarının ortalaması. */
export function ilGenelOrani(eylemler: Eylem[], atamalar: Atama[], cevaplar: Cevap[], donemler: Donem[], donemId: string): number | null {
  const xs = eylemler.filter(oranliEylemMi).map(e => eylemToplami(e, atamalar, cevaplar, donemler, donemId).oran).filter((x): x is number => x !== null);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
}

/* ---------------- Kontroller (yapay zekâ değil, kural) ---------------- */
export type KontrolSeviye = 'hata' | 'uyari';
export interface Kontrol { soruId: string | null; seviye: KontrolSeviye; mesaj: string; }

/**
 * Gönderilmeden önce cevabı denetler. `onceki`: bu birimin önceki dönemlere ait onaylı cevapları.
 * Hata varsa gönderilemez; uyarı varsa gerekçe (açıklama) ister.
 */
export function cevapKontrol(eylem: Eylem, cevap: Pick<Cevap, 'referansDeger' | 'degerler' | 'resmiYazi' | 'aciklama'>, onceki: Cevap[]): Kontrol[] {
  const k: Kontrol[] = [];
  const ref = sayiMi(cevap.referansDeger) ? cevap.referansDeger : gecerliReferans(onceki);
  if (eylem.referans && !ref) k.push({ soruId: null, seviye: 'hata', mesaj: 'Referans sayı girilmeli.' });
  for (const s of eylem.sorular.filter(x => x.aktif)) {
    const v = cevap.degerler[s.id];
    if (v === null || v === undefined) { k.push({ soruId: s.id, seviye: 'hata', mesaj: `"${s.metin}" cevaplanmalı.` }); continue; }
    if (s.tip === 'evethayir') continue;
    if (!sayiMi(v) || v < 0) { k.push({ soruId: s.id, seviye: 'hata', mesaj: `"${s.metin}" için sıfır ya da pozitif bir sayı girin.` }); continue; }
    if (s.tip === 'yuzde' && v > 100) k.push({ soruId: s.id, seviye: 'hata', mesaj: `"${s.metin}" yüzde olarak 100'ü aşamaz.` });
    if (s.tip === 'referansli' && ref && v > ref) k.push({ soruId: s.id, seviye: 'uyari', mesaj: `"${s.metin}" referansı (${ref}) aşıyor.` });
    if (durumSorusuMu(s)) {
      const o = kumulatifDeger(s, onceki, '__').deger;
      if (sayiMi(o)) {
        const kotu = s.yon === 'azalis' ? v > o : v < o;
        if (kotu) k.push({ soruId: s.id, seviye: 'uyari', mesaj: `"${s.metin}" önceki dönemden ${s.yon === 'azalis' ? 'yüksek' : 'düşük'} (${o} → ${v}).` });
      }
    }
  }
  if (!cevap.resmiYazi?.tarih || !cevap.resmiYazi?.sayi) k.push({ soruId: null, seviye: 'hata', mesaj: 'Resmi yazının tarihi ve sayısı girilmeli.' });
  return k;
}

/** Gönderilebilir mi? Uyarılar açıklama ister. */
export function gonderilebilir(kontroller: Kontrol[], aciklama?: string): { ok: boolean; neden?: string } {
  if (kontroller.some(x => x.seviye === 'hata')) return { ok: false, neden: 'Eksik ya da hatalı alanlar var.' };
  if (kontroller.some(x => x.seviye === 'uyari') && !(aciklama && aciklama.trim().length >= 10)) return { ok: false, neden: 'Uyarılar için açıklama (en az 10 karakter) yazılmalı.' };
  return { ok: true };
}

/* ---------------- Soru tanımı kuralları ---------------- */
export function soruTanimKontrol(eylem: Eylem, soru: Soru): string | null {
  if (soru.metin.trim().length < 5) return 'Soru metnini yazın.';
  if ((soru.tip === 'referansli' || soru.tip === 'sayi') && !soru.birim) return 'Birim seçin.';
  if (soru.tip === 'referansli' && !eylem.referans) return 'Referanslı soru için önce eylemin referans sayısını tanımlayın.';
  if (soru.tip === 'referansli' && eylem.referans && soru.birim !== eylem.referans.birim) return `Referanslı sorunun birimi referansla aynı olmalı (${eylem.referans.birim}).`;
  if (soru.tip === 'yuzde' && soru.yon === 'azalis') return 'Yüzde sorularında başarı yönü "arttıkça" olmalı.';
  if (soru.ana && soru.tip === 'sayi') return 'Sayı soruları ana gösterge olamaz; yüzdeye çevrilemezler.';
  if (eylem.sorular.some(s => s.id !== soru.id && s.aktif && s.metin.trim().toLocaleLowerCase('tr') === soru.metin.trim().toLocaleLowerCase('tr'))) return 'Bu eylemde aynı soru zaten var.';
  return null;
}

/** Sonraki eylem kodu: İLÇ-01, KRM-01 ... */
export function sonrakiKod(tur: 'ilce' | 'kurum', mevcut: string[]): string {
  const on = tur === 'ilce' ? 'İLÇ' : 'KRM';
  const n = mevcut.filter(k => k.startsWith(on + '-')).map(k => parseInt(k.split('-')[1], 10)).filter(Number.isFinite);
  return `${on}-${String(Math.max(0, ...n) + 1).padStart(2, '0')}`;
}

/** Eylem birimlere görünür mü? En az bir aktif soru; referanslı soru varsa referans tanımlı. */
export function eylemHazirMi(e: Eylem): boolean {
  const aktif = e.sorular.filter(s => s.aktif);
  return aktif.length > 0 && (!aktif.some(s => s.tip === 'referansli') || !!e.referans);
}

export const yuzdeYaz = (x: number | null | undefined) => (x === null || x === undefined ? '—' : `%${Math.round(x * 100)}`);
