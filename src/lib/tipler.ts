/* İRAP V2 · veri modeli. Firestore belgeleri bu tiplerle okunur ve yazılır. */

export type Rol =
  | 'il_yonetici'        // her şey + il kullanıcıları + dönem
  | 'il_yetkili'         // eylem, atama, kapatma, birim yöneticisi tanımlama
  | 'il_degerlendirici'  // onay / iade
  | 'ust_izleyici'       // salt okuma (şube müdürü, il müdürü, Valilik)
  | 'birim_yonetici'     // belediye / kurum yöneticisi
  | 'veri_girici'
  | 'izleyici';

export const IL_ROLLERI: Rol[] = ['il_yonetici', 'il_yetkili', 'il_degerlendirici', 'ust_izleyici'];
export const BIRIM_ROLLERI: Rol[] = ['birim_yonetici', 'veri_girici', 'izleyici'];

export const ROL_AD: Record<Rol, string> = {
  il_yonetici: 'İl yöneticisi',
  il_yetkili: 'İl yetkilisi',
  il_degerlendirici: 'İl değerlendiricisi',
  ust_izleyici: 'Üst yönetici izleyici',
  birim_yonetici: 'Yönetici',
  veri_girici: 'Veri giriş sorumlusu',
  izleyici: 'İzleyici',
};

export interface Kullanici {
  uid: string;
  ad: string;
  eposta: string;
  telefon: string;
  rol: Rol;
  birimId: string | null; // il rollerinde null
  aktif: boolean;
}

export type BirimTur = 'ilce' | 'kurum';
export interface Birim { id: string; tur: BirimTur; ad: string; kisaAd: string; }

export type DonemDurum = 'acik' | 'kilitli';
export interface Donem {
  id: string;          // ör. 2027-1
  ad: string;          // 2027 / 1. Dönem
  sira: number;        // plan içindeki sıra: 1, 2, 3...
  baslangic: string;   // YYYY-MM-DD
  son: string;         // YYYY-MM-DD
  durum: DonemDurum;
  kilitTarihi?: string;
}

/**
 * Soru tipleri:
 *  referansli → durum sorusu, "bugüne kadarki toplam" girilir, referansa oranlanır
 *  yuzde      → durum sorusu, doğrudan % girilir (0–100)
 *  sayi       → faaliyet sorusu, "bu dönemde yapılan" girilir, sistem dönemleri toplar; yüzde yok
 *  evethayir  → durum sorusu, son cevap geçerli
 */
export type SoruTip = 'referansli' | 'yuzde' | 'sayi' | 'evethayir';
export type Yon = 'artis' | 'azalis';

export interface Soru {
  id: string;
  metin: string;
  tip: SoruTip;
  birim: string;     // sayı ve referanslı için
  yon: Yon;          // referanslı ve yüzde için; diğerlerinde 'artis'
  ana: boolean;      // eylem ilerlemesi bu sorudan hesaplanır
  aktif: boolean;    // veri girilmiş soru silinmez, pasife alınır
}

export interface Referans { metin: string; birim: string; }

export interface Eylem {
  kod: string;          // İLÇ-01, KRM-12 — sistem verir
  ad: string;
  afet: string;
  tur: BirimTur;        // ilçe eylemi mi kurum eylemi mi
  referans: Referans | null;
  sorular: Soru[];
  olusturan: string;
  olusturma: number;
}

export type AtamaDurum = 'aktif' | 'kapali' | 'kapsam_disi';
export interface Atama {
  id: string;           // `${eylemKod}__${birimId}`
  eylemKod: string;
  birimId: string;
  durum: AtamaDurum;
  gerekce?: string;
  kapanisDonemi?: string;
}

export type CevapDurum = 'taslak' | 'gonderildi' | 'birim_onayli' | 'onayli' | 'iade';
export type Deger = number | boolean | null;
export interface Cevap {
  id: string;           // `${donemId}__${eylemKod}__${birimId}`
  donemId: string;
  eylemKod: string;
  birimId: string;
  referansDeger: number | null;
  degerler: Record<string, Deger>; // soruId → değer
  durum: CevapDurum;
  resmiYazi?: { tarih: string; sayi: string };
  aciklama?: string;
  guncelleyen: string;
  zaman: number;
}

export const AFET_TURLERI = ['Deprem', 'Tsunami', 'Sel ve taşkın', 'Heyelan', 'Orman yangını', 'Endüstriyel kaza', 'KBRN', 'Meteorolojik afetler', 'Kuraklık', 'Salgın hastalıklar'];
export const BIRIMLER_LISTESI = ['mahalle', 'alan', 'okul', 'yapı', 'bina', 'büro', 'km', 'm²', 'kişi', 'adet', 'tesis', 'nokta', 'levha', 'kamera', 'hane', 'sistem'];
