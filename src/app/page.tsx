'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import H from '@/lib/harita-veri.json';
import { useOturum } from '@/lib/oturum';
import { AFET_TURLERI } from '@/lib/tipler';
import { IrapAmblem, Marka } from '@/components/marka';
import s from './ana.module.css';

type Ilce = { d: string; x: number; y: number };
const ILCE = Object.entries(H.ilce as Record<string, Ilce>).sort((a, b) => a[1].x - b[1].x);

const ADIMLAR = [
  { ust: 'Eylemler', bas: 'Her eylemin bir sahibi var', alt: 'İl AFAD eylemi tanımlar, sorularını yazar ve sorumlu birimlere atar. Eylem kodu sistemce verilir; kapsam dışı ya da kapanan atamalar hesaba girmez.', g: 'atama' },
  { ust: 'Veri girişi', bas: 'Her sayı bir resmi yazıya dayanır', alt: 'Birimler değerleri dayandığı resmi yazının tarih ve sayısıyla girer. Referansı aşan ya da önceki dönemden düşen değerler girilirken yakalanır.', g: 'form' },
  { ust: 'Kümülatif ilerleme', bas: 'Yeni dönem sıfırdan başlamaz', alt: 'AFAD değerlendirmesinden geçen son değer bir sonraki döneme taşınır, güncellenmeyen birim işaretlenir. %38’den %40’a; ne kayıp ne çift sayım.', g: 'ilerleme' },
  { ust: 'AFAD değerlendirmesi', bas: 'Değerlendirilen veri il geneline yansır', alt: 'Birim yöneticisi gönderir, İl AFAD değerlendirip uygun bulur ya da gerekçesiyle iade eder. Genel toplamda yalnızca AFAD değerlendirmesinden geçen veri sayılır; her işlem kim, ne zaman bilgisiyle kayıtlıdır.', g: 'onay' },
];


const I: Record<string, React.ReactNode> = {
  ilerleme: <path d="M4 18 9 12l4 3 7-9M15 6h5v5" />,
  rol: <><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5M16 6.5a3 3 0 0 1 0 5.6M18 14.3c1.4.7 2.3 2.4 2.6 4.7" /></>,
  onay: <><path d="M12 3 5 6v5c0 4.4 3 8.3 7 9.6 4-1.3 7-5.2 7-9.6V6l-7-3Z" /><path d="m9 12 2.2 2.2L15.5 10" /></>,
  donem: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>,
  harita: <><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z" /><path d="M9 4v14M15 6v14" /></>,
  kayit: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 12h7M9 16h5" /></>,
  cihaz: <><rect x="3" y="4" width="13" height="10" rx="1.5" /><rect x="15" y="9" width="6" height="11" rx="1.5" /><path d="M7 18h6" /></>,
  eposta: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></>,
  yz: <><path d="M12 3v3M12 18v3M3 12h3M18 12h3" /><rect x="7" y="7" width="10" height="10" rx="2.5" /><path d="M10.5 10.2 9.5 14h1M13.5 10v4M10 12.6h1.6" /></>,
  rapor: <><path d="M6 3h9l4 4v14H6z" /><path d="M10 17v-3M13 17v-6M16 17v-4" /></>,
  karsilastir: <><path d="M5 20V9M10 20V4M15 20v-8M20 20v-5" /></>,
  duyuru: <><path d="M4 10v4l3 .5L9 19h2l-.8-4.2L18 17V7L7 9.5 4 10Z" /></>,
  toplu: <><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M8 9h8M8 13h8M8 17h5" /></>,
};
const Ikon = ({ ad }: { ad: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{I[ad]}</svg>;

const YAYINDA = [
  ['ilerleme', 'Kümülatif ilerleme motoru', 'Değerlendirilen son değer dönemden döneme taşınır; yüzde, evet/hayır ve faaliyet soruları kendi kuralıyla hesaplanır.'],
  ['rol', 'Kurum başına çok kullanıcı', 'Yedi rol: il yöneticisi, il yetkilisi, değerlendirici, üst izleyici, birim yöneticisi, veri girici ve izleyici.'],
  ['onay', 'AFAD değerlendirmesi', 'Birim onayından AFAD değerlendirmesine; iade edilen veri gerekçesiyle geri döner, genel toplama yalnızca değerlendirilen veri girer.'],
  ['donem', 'Dönem açma ve kilitleme', 'Dönem kapanınca veri girişi kilitlenir, geçmiş dönemler görüntülenmeye açık kalır.'],
  ['harita', 'İstanbul haritası ve genel toplam', 'İlçe ilçe ilerleme haritada; afet türüne, eyleme ve birime göre genel toplam.'],
  ['kayit', 'Her işlem kayıt altında', 'Kim, neyi, ne zaman değiştirdi; geri alınamaz işlem geçmişi.'],
  ['cihaz', 'Bilgisayara ve telefona yüklenir', 'Uygulama gibi kurulur, bağlantı koptuğunda girilen veri kaybolmaz.'],
  ['toplu', 'Toplu eylem yükleme', 'Eylem listesi Excel’den kopyala-yapıştırla tek seferde aktarılır; her satır önizlenir, hatalar satır numarasıyla gösterilir.'],
  ['rapor', 'Tek tıkla rapor', 'Dönem durum raporu Excel olarak indirilir ya da A4 düzeninde yazdırılıp PDF’e çevrilir.'],
  ['karsilastir', 'İlçe ve kurum karşılaştırma', 'Dört birim yan yana; afet türü ve eylem bazında ilerleme, tüm birimlerin sıralaması.'],
  ['duyuru', 'AFAD İstanbul Bilgilendiriyor', 'Duyurular ve rehber notları hedefe göre ilçe ve kurumların ana sayfasında.'],
];
const GELIYOR = [
  ['eposta', 'E-posta hatırlatmaları', 'Dönem sonu yaklaşırken veri girmeyen ya da iadesi bekleyen birimlere kurumsal e-posta.'],
  ['yz', 'Yapay zekâ dönem yorumu', 'Toplu verilerden dönem değerlendirmesi ve tutarsızlık uyarısı; kişisel veri kullanılmaz.'],
];

function Gorsel({ g }: { g: string }) {
  if (g === 'atama') return <div className={s.kart}>
    <div className={s.kod}>DEP-014 <span>Deprem</span></div>
    <div className={s.kartBas}>Okul binalarının güçlendirilmesi</div>
    <div className={s.cipler}>{['Arnavutköy Bld.', 'Esenyurt Bld.', 'Fatih Bld.', 'Kadıköy Bld.', 'İl Milli Eğitim Md.', 'İBB'].map((x, i) => <span key={x} style={{ animationDelay: `${200 + i * 110}ms` }}>{x}</span>)}</div>
    <div className={s.kartAlt}>6 sorumlu birim · 3 soru · referans: 50 okul</div>
  </div>;
  if (g === 'form') return <div className={s.kart}>
    <div className={s.kartBas}>Güçlendirilen okul sayısı</div>
    <div className={s.satir}><span>Referans (plan başı)</span><b>50</b></div>
    <div className={s.satir}><span>Bu dönem</span><b className={s.yaz}>20</b></div>
    <div className={s.satir}><span>Resmi yazı</span><b className={s.yaz2}>12.03.2027 · E-4521</b></div>
    <div className={s.tik}>✓ Kontroller tamam, gönderilebilir</div>
  </div>;
  if (g === 'ilerleme') return <div className={s.kart}>
    <div className={s.kartBas}>Arnavutköy Belediyesi</div>
    {([['2027 / 1', 38, ''], ['2027 / 2', 40, ''], ['2027 / 3', 40, 'güncellenmedi']] as const).map(([d, v, n], i) => <div key={d} className={s.bar}>
      <span>{d}</span><div><i style={{ width: `${v}%`, animationDelay: `${150 + i * 350}ms` }} /></div><b>%{v}</b>{n && <em>{n}</em>}
    </div>)}
  </div>;
  return <div className={s.akis}>{['Taslak', 'Gönderildi', 'Birim onayladı', 'AFAD değerlendirdi'].map((x, i) => <span key={x} style={{ animationDelay: `${150 + i * 260}ms` }}>{x}</span>)}</div>;
}

function Sayac({ hedef, sure = 1400 }: { hedef: number; sure?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now();
      const ad = (t: number) => { const p = Math.min(1, (t - t0) / sure); el.textContent = String(Math.round(hedef * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(ad); };
      requestAnimationFrame(ad);
    }, { threshold: .6 });
    io.observe(el); return () => io.disconnect();
  }, [hedef, sure]);
  return <span ref={ref}>0</span>;
}

export default function AnaSayfa() {
  const { user, profil, ilMi } = useOturum();
  const panel = user && profil ? (ilMi ? '/il' : '/birim') : null;
  const [kaydi, setKaydi] = useState(false);
  const [adim, setAdim] = useState(0);
  const [isik, setIsik] = useState(0);
  const adimRef = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const k = () => setKaydi(window.scrollY > 40); k();
    window.addEventListener('scroll', k, { passive: true }); return () => window.removeEventListener('scroll', k);
  }, []);
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-belir]'));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.setAttribute('data-gorundu', ''); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px', threshold: .12 });
    els.forEach(el => io.observe(el)); return () => io.disconnect();
  }, []);
  useEffect(() => {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) setAdim(Number((e.target as HTMLElement).dataset.i)); }), { rootMargin: '-45% 0px -45% 0px' });
    adimRef.current.forEach(el => el && io.observe(el)); return () => io.disconnect();
  }, []);
  useEffect(() => { const t = setInterval(() => setIsik(i => (i + 7) % ILCE.length), 1600); return () => clearInterval(t); }, []);

  const cta = panel ? { href: panel, t: 'Panele git' } : { href: '/giris', t: 'Panele giriş yap' };
  const [isikAd, isikV] = ILCE[isik];

  return <main className={s.sayfa}>
    <nav className={s.nav + (kaydi ? ' ' + s.navDolu : '')}>
      <Link href="/" aria-label="Ana sayfa"><Marka koyu /></Link>
      <div className={s.navLink}><a href="#nasil">Nasıl çalışır</a><a href="#ozellikler">Özellikler</a><a href="#kapsam">Kapsam</a><a href="#ilkeler">İlkeler</a></div>
      <Link href={cta.href} className={s.navBtn}>{cta.t}</Link>
    </nav>

    <section className={s.hero}>
      <div className={s.izgara} aria-hidden />
      <div className={s.isikA} aria-hidden /><div className={s.isikB} aria-hidden />
      <div className={s.heroMetin}>
        <div className={s.ust + ' ' + s.g1}>İstanbul İl AFAD · İRAP 2027–2031</div>
        <h1 className={s.g2}>İstanbul’un afet riskini<br />azaltan <em>86&nbsp;paydaş</em>,<br />tek panelde.</h1>
        <p className={s.g3}>39 ilçe belediyesi ve 47 kurumun İl Afet Risk Azaltma Planı eylemleri; dönem dönem, resmi kayıtla ve kümülatif olarak izlenir.</p>
        <div className={s.dugmeler + ' ' + s.g4}>
          <Link href={cta.href} className={s.ana}>{cta.t} <span>→</span></Link>
          <a href="#nasil" className={s.ikinci}>Nasıl çalışır</a>
        </div>
      </div>
      <div className={s.heroHarita} aria-hidden>
        <svg viewBox={`0 0 ${H.w} ${H.h}`}>
          <defs><radialGradient id="pk"><stop offset="0" stopColor="#F0820F" stopOpacity=".9" /><stop offset="1" stopColor="#F0820F" stopOpacity="0" /></radialGradient></defs>
          {ILCE.map(([ad, v], i) => <path key={ad} d={v.d} className={ad === isikAd ? s.yanan : ''} style={{ animationDelay: `${300 + i * 45}ms, ${1500 + i * 45}ms` }} />)}
          {ILCE.filter((_, i) => i % 3 === 0).map(([ad, v], i) => <circle key={ad} cx={v.x} cy={v.y} r="3" className={s.nokta} style={{ animationDelay: `${2200 + i * 230}ms` }} />)}
          <circle cx={isikV.x} cy={isikV.y} r="26" fill="url(#pk)" className={s.hale} key={'h' + isik} />
        </svg>
        <div className={s.etiket} key={isik} style={{ left: `${(isikV.x / H.w) * 100}%`, top: `${(isikV.y / H.h) * 100}%` }}>{isikAd} Belediyesi</div>
        <div className={s.yuzen + ' ' + s.y1}><b>Kümülatif</b>ilerleme</div>
        <div className={s.yuzen + ' ' + s.y2}><b>Resmi yazı</b>kaydıyla veri</div>
        <div className={s.yuzen + ' ' + s.y3}><b>AFAD</b>değerlendirmesi</div>
      </div>
      <a href="#kapsam" className={s.asagi} aria-label="Aşağı kaydır"><span /></a>
    </section>

    <section id="kapsam" className={s.sayilar}>
      {[[39, 'ilçe belediyesi'], [47, 'kurum ve kuruluş'], [AFET_TURLERI.length, 'afet türü'], [5, 'yıllık plan dönemi']].map(([n, t], i) => <div key={t} data-belir style={{ transitionDelay: `${i * 90}ms` }}>
        <b><Sayac hedef={n as number} /></b><span>{t}</span>
      </div>)}
    </section>

    <div className={s.serit} aria-hidden><div>{[...AFET_TURLERI, ...AFET_TURLERI, ...AFET_TURLERI, ...AFET_TURLERI].map((a, i) => <span key={i}>{a}<i>●</i></span>)}</div></div>

    <section id="nasil" className={s.hikaye}>
      <div className={s.hikayeBas} data-belir><div className={s.ustKoyu}>Nasıl çalışır</div><h2>Bir eylemin yolculuğu,<br />dört adımda.</h2></div>
      <div className={s.hikayeIc}>
        <div className={s.adimlar}>
          {ADIMLAR.map((a, i) => <div key={a.g} ref={el => { adimRef.current[i] = el; }} data-i={i} className={s.adim + (adim === i ? ' ' + s.aktif : '')}>
            <span className={s.no}>{String(i + 1).padStart(2, '0')}</span>
            <div className={s.ustKoyu}>{a.ust}</div><h3>{a.bas}</h3><p>{a.alt}</p>
            <div className={s.mobilGorsel}><Gorsel g={a.g} /></div>
          </div>)}
        </div>
        <div className={s.yapiskan}><div className={s.sahne} key={adim}><Gorsel g={ADIMLAR[adim].g} /></div>
          <div className={s.noktalar}>{ADIMLAR.map((_, i) => <i key={i} className={adim === i ? s.dolu : ''} />)}</div></div>
      </div>
    </section>

    <section id="ozellikler" className={s.ozellik}>
      <div className={s.hikayeBas} data-belir><div className={s.ust}>Özellikler</div><h2>Bugün çalışanlar,<br />yakında gelenler.</h2></div>
      <div className={s.ozBaslik} data-belir><span className={s.rozetY}>● Yayında</span></div>
      <div className={s.ozIzgara}>
        {YAYINDA.map(([ik, b, t], i) => <div key={b} className={s.oz} data-belir style={{ transitionDelay: `${(i % 4) * 70}ms` }}><span className={s.ozIkon}><Ikon ad={ik} /></span><h3>{b}</h3><p>{t}</p></div>)}
      </div>
      <div className={s.ozBaslik} data-belir><span className={s.rozetG}>● Geliştiriliyor</span><em>Ücretsiz altyapıyla, kurum içinde.</em></div>
      <div className={s.ozIzgara}>
        {GELIYOR.map(([ik, b, t], i) => <div key={b} className={s.oz + ' ' + s.ozGel} data-belir style={{ transitionDelay: `${(i % 4) * 70}ms` }}><span className={s.ozIkon}><Ikon ad={ik} /></span><h3>{b}</h3><p>{t}</p><span className={s.yakinda}>Yakında</span></div>)}
      </div>
    </section>

    <section id="ilkeler" className={s.ilkeler}>
      <div className={s.hikayeBas} data-belir><div className={s.ustKoyu}>İlkeler</div><h2>Rakamlar tutarlı,<br />süreç şeffaf.</h2></div>
      <div className={s.ilkeIzgara}>
        {[
          ['Ortalama ve toplam ayrı', 'İl geneli, birim oranlarının ortalamasıdır; toplam oran ayrıca gösterilir. Büyük birim küçüğü ezmez.'],
          ['Kapsam dışı hesaba girmez', 'Kapatılan ya da kapsam dışı bırakılan atamalar paydadan çıkar; eski paneldeki şişkin oranlar biter.'],
          ['Veri girmeyen sıfır sayılır', 'Atanmış ama veri girmemiş birim %0 sayılır; eksikler ekranda görünür, gizlenmez.'],
          ['Kişisel veri tutulmaz', 'Yalnızca ad soyad, telefon ve kurumsal e-posta; T.C. kimlik numarası istenmez.'],
        ].map(([b, t], i) => <div key={b} className={s.ilke} data-belir style={{ transitionDelay: `${i * 80}ms` }}><span>{String(i + 1).padStart(2, '0')}</span><h3>{b}</h3><p>{t}</p></div>)}
      </div>
    </section>

    <section className={s.son}>
      <div className={s.isikA} aria-hidden />
      <div data-belir className={s.sonIc}>
        <IrapAmblem koyu yukseklik={120} />
        <h2>2027–2031 dönemi başlıyor.</h2>
        <p>Hesabınız İl AFAD ya da kurum yöneticiniz tarafından açılır; davet e-postasındaki bağlantıyla şifrenizi belirleyip giriş yapabilirsiniz.</p>
        <Link href={cta.href} className={s.ana}>{cta.t} <span>→</span></Link>
      </div>
    </section>

    <footer className={s.alt}>
      <Marka koyu />
      <span>İstanbul Valiliği İl Afet ve Acil Durum Müdürlüğü · Bu panel AFAD Başkanlığının resmi İRAP sisteminin yerine geçmez; il düzeyinde izleme ve analiz aracıdır.</span>
    </footer>
  </main>;
}
