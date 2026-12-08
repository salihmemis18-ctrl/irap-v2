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
  { ust: 'Kümülatif ilerleme', bas: 'Yeni dönem sıfırdan başlamaz', alt: 'Onaylı son değer bir sonraki döneme taşınır, güncellenmeyen birim işaretlenir. %38’den %40’a; ne kayıp ne çift sayım.', g: 'ilerleme' },
  { ust: 'Onay zinciri', bas: 'Onaylanan veri il geneline yansır', alt: 'Birim yöneticisi gönderir, İl AFAD onaylar ya da gerekçesiyle iade eder. Genel toplamda yalnızca onaylı veri sayılır; her işlem kim, ne zaman bilgisiyle kayıtlıdır.', g: 'onay' },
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
  return <div className={s.akis}>{['Taslak', 'Gönderildi', 'Birim onaylı', 'İl AFAD onaylı'].map((x, i) => <span key={x} style={{ animationDelay: `${150 + i * 260}ms` }}>{x}</span>)}</div>;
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
      <div className={s.navLink}><a href="#nasil">Nasıl çalışır</a><a href="#kapsam">Kapsam</a><a href="#ilkeler">İlkeler</a></div>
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
        <div className={s.yuzen + ' ' + s.y3}><b>Onay</b>zinciri</div>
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
