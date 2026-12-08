'use client';
import { useEffect, useState } from 'react';
import H from '@/lib/harita-veri.json';
import s from './tanitim.module.css';
import { Marka } from './marka';

const SURE = 5200;
const ILCE = Object.entries(H.ilce as Record<string, { d: string }>);

const SAHNELER = [
  { ust: 'İRAP 2027–2031', bas: <>İstanbul’un risk azaltma planı,<br />tek ekranda.</>, alt: '39 ilçe belediyesi ve 47 kurumun eylemleri; dönem dönem, resmi kayıtla izlenir.', gorsel: 'harita' },
  { ust: 'Eylemler', bas: <>Her eylemin<br />bir sahibi var.</>, alt: 'İl AFAD eylemi tanımlar, sorularını yazar, sorumlu birimlere atar. Kod sistemce verilir.', gorsel: 'atama' },
  { ust: 'Veri girişi', bas: <>Her sayı,<br />bir resmi yazıya dayanır.</>, alt: 'Birimler değerleri tarih ve sayısıyla girer. Tutarsızlıklar girilirken yakalanır.', gorsel: 'form' },
  { ust: 'Kümülatif ilerleme', bas: <>Yeni dönem<br />sıfırdan başlamaz.</>, alt: 'Onaylı son değer taşınır; güncellenmeyen birim işaretlenir. %38’den %40’a, kayıpsız.', gorsel: 'ilerleme' },
  { ust: 'Onay zinciri', bas: <>Onaylanan veri,<br />il geneline yansır.</>, alt: 'Birim yöneticisi gönderir, İl AFAD onaylar ya da gerekçesiyle iade eder. Her işlem kayıt altında.', gorsel: 'onay' },
];

function Gorsel({ t }: { t: string }) {
  if (t === 'harita') return <svg viewBox={`0 0 ${H.w} ${H.h}`} className={s.harita} aria-hidden>
    {ILCE.map(([ad, v], i) => <path key={ad} d={v.d} style={{ animationDelay: `${(i % 13) * 60}ms` }} />)}
  </svg>;
  if (t === 'atama') return <div className={s.kart}>
    <div className={s.kod}>DEP-014 <span>Deprem</span></div>
    <div className={s.kartBas}>Okul binalarının güçlendirilmesi</div>
    <div className={s.cipler}>{['Arnavutköy', 'Esenyurt', 'Fatih', 'Kadıköy', 'İl Milli Eğitim Md.', 'İBB'].map((x, i) => <span key={x} style={{ animationDelay: `${300 + i * 140}ms` }}>{x}</span>)}</div>
  </div>;
  if (t === 'form') return <div className={s.kart}>
    <div className={s.kartBas}>Güçlendirilen okul sayısı</div>
    <div className={s.formSatir}><span>Referans</span><b>50</b></div>
    <div className={s.formSatir}><span>Bu dönem</span><b className={s.yaz}>20</b></div>
    <div className={s.formSatir}><span>Resmi yazı</span><b className={s.yaz2}>12.03.2027 · E-4521</b></div>
    <div className={s.tik}>Kontroller tamam</div>
  </div>;
  if (t === 'ilerleme') return <div className={s.kart}>
    {[['2027 / 1', 38, ''], ['2027 / 2', 40, ''], ['2027 / 3', 40, 'güncellenmedi']].map(([d, v, n], i) => <div key={d as string} className={s.bar}>
      <span>{d}</span><div><i style={{ width: `${v}%`, animationDelay: `${200 + i * 450}ms` }} /></div><b>%{v as number}</b>{n && <em>{n}</em>}
    </div>)}
  </div>;
  return <div className={s.akis}>{['Taslak', 'Gönderildi', 'Birim onaylı', 'İl onaylı'].map((x, i) => <span key={x} style={{ animationDelay: `${200 + i * 380}ms` }}>{x}</span>)}</div>;
}

export function Tanitim({ onBitti }: { onBitti: () => void }) {
  const [i, setI] = useState(0);
  const son = i === SAHNELER.length - 1;
  useEffect(() => {
    if (son) return;
    const t = setTimeout(() => setI(i + 1), SURE); return () => clearTimeout(t);
  }, [i, son]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBitti();
      if (e.key === 'ArrowRight') setI(x => Math.min(x + 1, SAHNELER.length - 1));
      if (e.key === 'ArrowLeft') setI(x => Math.max(x - 1, 0));
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onBitti]);
  const sh = SAHNELER[i];
  return <div className={s.ortu} role="dialog" aria-modal="true" aria-label="Panel tanıtımı">
    <div className={s.cubuklar}>{SAHNELER.map((_, j) => <button key={j} aria-label={`${j + 1}. sahne`} onClick={() => setI(j)}><i className={j < i ? s.dolu : j === i ? s.akar : ''} style={j === i ? { animationDuration: `${SURE}ms` } : undefined} /></button>)}</div>
    <div className={s.ust}><div className={s.logo}><Marka koyu altYazi="İstanbul İl Afet ve Acil Durum Müdürlüğü" /></div><button className={s.gec} onClick={onBitti}>Tanıtımı geç</button></div>
    <div className={s.sahne} key={i}>
      <div className={s.metin}>
        <div className={s.ustYazi}>{String(i + 1).padStart(2, '0')} · {sh.ust}</div>
        <h1>{sh.bas}</h1>
        <p>{sh.alt}</p>
        {son && <button className={s.basla} onClick={onBitti}>Panele giriş yap →</button>}
      </div>
      <div className={s.gorsel}><Gorsel t={sh.gorsel} /></div>
    </div>
    <div className={s.alt}>
      <button onClick={() => setI(Math.max(i - 1, 0))} disabled={i === 0} aria-label="Önceki">←</button>
      <button onClick={() => son ? onBitti() : setI(i + 1)} aria-label="Sonraki">→</button>
    </div>
  </div>;
}
