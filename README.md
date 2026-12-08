# İRAP Risk Yönetim Paneli V2 · İstanbul

İstanbul İl AFAD Müdürlüğü · İl Afet Risk Azaltma Planı (2027–2031) izleme paneli.

- Next.js (App Router) + Firebase Authentication + Cloud Firestore (Spark, ücretsiz plan)
- Hesap motoru: `src/lib/motor.ts` (testler: `npm test`)
- Güvenlik kuralları: `firestore.rules` (Firebase konsolu → Firestore → Kurallar)

## Kurallar
- Genel toplama yalnız İl AFAD onaylı cevaplar girer.
- Durum soruları kümülatiftir; faaliyet (sayı) soruları dönemlik girilir, sistem toplar.
- Kapalı ve kapsam dışı atamalar orana katılmaz.
- İl geneli = birim oranlarının ortalaması; toplam oran ayrıca verilir.
