/** Dönem raporunu Excel (.xlsx) olarak indirir. exceljs yalnız tıklanınca yüklenir. */
import type { Rapor } from './rapor';

const yuzde = (x: number | null) => (x === null ? null : Math.round(x * 1000) / 1000);

export async function raporExcel(r: Rapor, dosya: string) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'İRAP Risk Yönetim Paneli · İstanbul İl AFAD'; wb.created = new Date();
  const LACIVERT = 'FF0A2A55';
  const sayfa = (ad: string, kolonlar: { baslik: string; genislik: number; yuzde?: boolean }[], satirlar: (string | number | null)[][]) => {
    const ws = wb.addWorksheet(ad, { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = kolonlar.map(k => ({ header: k.baslik, width: k.genislik }));
    const bas = ws.getRow(1);
    bas.font = { bold: true, color: { argb: 'FFFFFFFF' } }; bas.height = 22;
    bas.eachCell(c => { c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LACIVERT } }; c.alignment = { vertical: 'middle' }; });
    satirlar.forEach(s => ws.addRow(s));
    kolonlar.forEach((k, i) => { if (k.yuzde) ws.getColumn(i + 1).numFmt = '0%'; });
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: kolonlar.length } };
    return ws;
  };
  const d = r.donem?.ad ?? '';
  const oz = wb.addWorksheet('Özet');
  oz.columns = [{ width: 38 }, { width: 22 }];
  oz.addRow(['İRAP 2027–2031 · Dönem Durum Raporu']).font = { bold: true, size: 14, color: { argb: LACIVERT } };
  oz.addRow([`${d} · Yalnız AFAD değerlendirmesinden geçen veriler`]).font = { italic: true, color: { argb: 'FF5B6B80' } };
  oz.addRow([]);
  const ozet: [string, string | number | null, boolean?][] = [
    ['İl geneli ilerleme (eylem ortalaması)', yuzde(r.ilGenel), true],
    ['Yayındaki eylem', r.ozet.eylem], ['Yüzde ile izlenen eylem', r.ozet.oranliEylem],
    ['Aktif atama', r.ozet.atama], ['Bu dönem gönderilen', r.ozet.gonderilen],
    ['Veri girişi oranı', yuzde(r.ozet.girisOrani), true], ['AFAD değerlendirmesinden geçen', r.ozet.degerlendirilen],
    ['Değerlendirme bekleyen', r.ozet.bekleyen],
  ];
  for (const [a, v, y] of ozet) { const row = oz.addRow([a, v]); if (y) row.getCell(2).numFmt = '0%'; row.getCell(1).font = { color: { argb: 'FF3A4556' } }; row.getCell(2).font = { bold: true }; }
  oz.addRow([]);
  oz.addRow(['Rapor tarihi', new Date().toLocaleString('tr-TR')]);

  sayfa('Afet türleri', [{ baslik: 'Afet türü', genislik: 26 }, { baslik: 'Eylem', genislik: 10 }, { baslik: 'Yüzdeli eylem', genislik: 14 }, { baslik: 'Ortalama ilerleme', genislik: 18, yuzde: true }],
    r.afetler.map(a => [a.afet, a.eylem, a.oranli, yuzde(a.oran)]));
  sayfa('Eylemler', [{ baslik: 'Kod', genislik: 10 }, { baslik: 'Eylem', genislik: 60 }, { baslik: 'Afet türü', genislik: 20 }, { baslik: 'Sorumlu', genislik: 10 }, { baslik: 'Birim sayısı', genislik: 12 },
    { baslik: 'İl geneli (ortalama)', genislik: 18, yuzde: true }, { baslik: 'Toplam oran', genislik: 13, yuzde: true }, { baslik: 'Faaliyet toplamı', genislik: 16 }, { baslik: 'Faaliyet birimi', genislik: 14 },
    { baslik: 'Veri girmeyen', genislik: 13 }, { baslik: 'Güncellenmeyen', genislik: 15 }],
    r.eylemSatirlari.map(e => [e.kod, e.ad, e.afet, e.tur === 'ilce' ? 'İlçe' : 'Kurum', e.birimSayisi, yuzde(e.oran), yuzde(e.toplamOran), e.faaliyet?.toplam ?? null, e.faaliyet?.birim ?? null, e.veriYok, e.guncellenmedi]));
  for (const [ad, tur] of [['İlçe belediyeleri', 'ilce'], ['Kurumlar', 'kurum']] as const) {
    sayfa(ad, [{ baslik: 'Sıra', genislik: 7 }, { baslik: tur === 'ilce' ? 'İlçe' : 'Kurum', genislik: 34 }, { baslik: 'Aktif eylem', genislik: 12 }, { baslik: 'Gönderilen', genislik: 12 },
      { baslik: 'Değerlendirilen', genislik: 15 }, { baslik: 'Veri girmeyen eylem', genislik: 19 }, { baslik: 'Genel ilerleme', genislik: 15, yuzde: true }],
      r.birimSatirlari.filter(b => b.tur === tur).sort((a, b) => (a.sira ?? 999) - (b.sira ?? 999) || a.ad.localeCompare(b.ad, 'tr'))
        .map(b => [b.sira, b.ad, b.eylem, b.gonderilen, b.degerlendirilen, b.veriYok, yuzde(b.oran)]));
  }
  const buf = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = document.createElement('a'); a.href = url; a.download = dosya; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
