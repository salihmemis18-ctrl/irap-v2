'use client';
import { useState } from 'react';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { AltBar, SEKME_EYLEM, useTanimlar } from '@/components/kabuk';
import { Alan, Pencere, Yukleniyor, useBildirim } from '@/components/ui';
import { useIlVeri } from '@/lib/il-veri';
import { useOturum } from '@/lib/oturum';
import type { Donem } from '@/lib/tipler';
import { bugunIso, gecmiseYaz, kalanGun, tarihYaz, useSimdi } from '@/lib/veri';


export default function Donemler() {
  const { donemler, aktifDonem } = useTanimlar();
  const { cevaplar, atamalar, yukleniyor } = useIlVeri();
  const { profil } = useOturum();
  const bildir = useBildirim();
  const [pen, setPen] = useState<null | 'yeni' | 'kilit' | 'uzat'>(null);
  const yonetici = profil?.rol === 'il_yonetici';
  const simdi = useSimdi();
  if (yukleniyor) return <Yukleniyor />;
  const d = aktifDonem;
  const c = d ? cevaplar.filter(x => x.donemId === d.id) : [];
  const aktifAtama = atamalar.filter(a => a.durum === 'aktif').length;
  const bekleyen = c.filter(x => x.durum === 'gonderildi' || x.durum === 'birim_onayli').length;
  const sirali = [...donemler].sort((a, b) => b.sira - a.sira);

  return <>
    <AltBar baslik="Eylemler" sekmeler={SEKME_EYLEM} sag={yonetici && <button className="btn ana" onClick={() => d ? bildir(`Önce ${d.ad} kapatılıp kilitlenmeli. Aynı anda yalnız bir dönem açık olabilir.`, true) : setPen('yeni')}>+ Yeni dönem aç</button>} />
    <div className="sayfa">
      {!yonetici && <div className="not mavi">Dönem açma, uzatma ve kilitleme yalnız il yöneticisindedir.</div>}
      {d ? <section className="kart" style={{ borderLeft: '4px solid var(--yesil)' }}>
        <div className="kart-bas"><div className="satir"><span className="rozet r-yesil">Açık · veri girişi sürüyor</span><h2 style={{ margin: 0, fontSize: 19 }}>{d.ad}</h2></div>
          {yonetici && <div className="satir"><button className="btn cizgi" onClick={() => setPen('uzat')}>Süreyi uzat</button><button className="btn tehlike" onClick={() => setPen('kilit')}>Dönemi kapat ve kilitle</button></div>}</div>
        <div className="kart-ic izgara" style={{ gridTemplateColumns: 'repeat(5, minmax(0,1fr))' }}>
          {[['Başladı', tarihYaz(d.baslangic)], ['Son gün', tarihYaz(d.son)], ['Kalan', kalanGun(d.son, simdi) >= 0 ? `${kalanGun(d.son, simdi)} gün` : 'Süre doldu'], ['Değerlendirme bekleyen', String(bekleyen)], ['Onaylı / aktif atama', `${c.filter(x => x.durum === 'onayli').length} / ${aktifAtama}`]].map(([a, b]) =>
            <div key={a}><div className="kucuk ikincil">{a}</div><b style={{ fontSize: 16 }}>{b}</b></div>)}
        </div>
      </section> : <div className="not">Şu an açık dönem yok. Veri girişi kapalı; birimler yalnız görüntüleyebilir.</div>}

      <section className="kart"><div className="kart-bas"><h2 className="h2">Plan dönemi 2027–2031 · dönemler</h2></div>
        <table className="tablo"><thead><tr><th>DÖNEM</th><th>VERİ GİRİŞİ</th><th>DURUM</th><th>KİLİT TARİHİ</th><th>ONAYLI KAYIT</th></tr></thead>
          <tbody>{sirali.map(x => <tr key={x.id}><td><b>{x.ad}</b></td><td>{tarihYaz(x.baslangic)} – {tarihYaz(x.son)}</td>
            <td>{x.durum === 'acik' ? <span className="rozet r-yesil">Açık</span> : <span className="rozet r-gri">Kilitli</span>}</td><td>{x.kilitTarihi ? tarihYaz(x.kilitTarihi) : '—'}</td>
            <td>{cevaplar.filter(y => y.donemId === x.id && y.durum === 'onayli').length}</td></tr>)}</tbody></table>
      </section>

      <section className="izgara k3">
        <div className="kart kart-ic" style={{ borderTop: '3px solid var(--yesil)' }}><b className="kucuk" style={{ color: '#1E6B47', letterSpacing: '.04em' }}>DÖNEM AÇIKKEN</b><p className="kucuk" style={{ lineHeight: 1.6, marginBottom: 0 }}>Birimler veri girer, düzenler, siler ve gönderir. Aynı anda yalnız bir dönem açık olabilir.</p></div>
        <div className="kart kart-ic" style={{ borderTop: '3px solid var(--ikincil)' }}><b className="kucuk" style={{ letterSpacing: '.04em' }}>KİLİTLENİNCE</b><p className="kucuk" style={{ lineHeight: 1.6, marginBottom: 0 }}>Değerler değiştirilemez, raporları kalıcıdır. AFAD değerlendirmesinden geçmemiş kayıtlar genel toplama girmez.</p></div>
        <div className="kart kart-ic" style={{ borderTop: '3px solid var(--mavi)' }}><b className="kucuk" style={{ color: '#0B4F94', letterSpacing: '.04em' }}>YENİ DÖNEM</b><p className="kucuk" style={{ lineHeight: 1.6, marginBottom: 0 }}>Durum soruları önceki değerlendirilmiş değerle dolu açılır; ilerleme sıfırlanmaz. Faaliyet soruları boş açılır ve dönemler toplanır.</p></div>
      </section>
    </div>

    {pen === 'yeni' && <YeniDonem donemler={donemler} onKapat={() => setPen(null)} kaydet={async x => { await setDoc(doc(db, 'donemler', x.id), x); await gecmiseYaz('Dönem açıldı', { donem: x.id }); bildir(`${x.ad} açıldı. Birimler önceki onaylı değerlerle devam edecek.`); setPen(null); }} />}
    {pen === 'uzat' && d && <Uzat d={d} onKapat={() => setPen(null)} kaydet={async (son, g) => { await updateDoc(doc(db, 'donemler', d.id), { son }); await gecmiseYaz('Dönem süresi uzatıldı', { donem: d.id, son, gerekce: g }); bildir(`Son gün ${tarihYaz(son)} oldu.`); setPen(null); }} />}
    {pen === 'kilit' && d && <Kilit d={d} bekleyen={bekleyen} onKapat={() => setPen(null)} kaydet={async () => { await updateDoc(doc(db, 'donemler', d.id), { durum: 'kilitli', kilitTarihi: bugunIso() }); await gecmiseYaz('Dönem kilitlendi', { donem: d.id }); bildir(`${d.ad} kilitlendi.`); setPen(null); }} />}
  </>;
}

function YeniDonem({ donemler, onKapat, kaydet }: { donemler: Donem[]; onKapat: () => void; kaydet: (d: Donem) => Promise<void> }) {
  const son = [...donemler].sort((a, b) => b.sira - a.sira)[0];
  const yil = son ? Number(son.id.split('-')[0]) : 2027;
  const yilDonem = donemler.filter(x => x.id.startsWith(String(yil) + '-')).length;
  const [v, setV] = useState({ yil, no: yilDonem + 1, baslangic: bugunIso(), son: '' });
  const bildir = useBildirim();
  const id = `${v.yil}-${v.no}`;
  return <Pencere baslik="Yeni dönem aç" onKapat={onKapat} not="Önceki dönemin değerlendirilmiş değerleri başlangıç olarak kullanılır."
    alt={<><button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn ana" onClick={() => {
      if (!v.son || v.son <= v.baslangic) return bildir('Son gün başlangıçtan sonra olmalı.', true);
      if (donemler.some(x => x.id === id)) return bildir(`${id} zaten var.`, true);
      kaydet({ id, ad: `${v.yil} / ${v.no}. Dönem`, sira: (son?.sira ?? 0) + 1, baslangic: v.baslangic, son: v.son, durum: 'acik' });
    }}>Dönemi aç</button></>}>
    <Alan et="Yıl"><input className="girdi" type="number" value={v.yil} onChange={e => setV({ ...v, yil: +e.target.value })} /></Alan>
    <Alan et="Dönem no"><input className="girdi" type="number" min={1} value={v.no} onChange={e => setV({ ...v, no: +e.target.value })} /></Alan>
    <Alan et="Veri girişi başlangıcı"><input className="girdi" type="date" value={v.baslangic} onChange={e => setV({ ...v, baslangic: e.target.value })} /></Alan>
    <Alan et="Son gün"><input className="girdi" type="date" value={v.son} onChange={e => setV({ ...v, son: e.target.value })} /></Alan>
    <div className="tam not mavi">Açılacak dönem: <b>{v.yil} / {v.no}. Dönem</b>. Birimlere duyuru e-postası, hatırlatma servisi kurulduğunda otomatik gider.</div>
  </Pencere>;
}

function Uzat({ d, onKapat, kaydet }: { d: Donem; onKapat: () => void; kaydet: (son: string, g: string) => Promise<void> }) {
  const [son, setSon] = useState(d.son); const [g, setG] = useState(''); const bildir = useBildirim();
  return <Pencere baslik={'Süreyi uzat · ' + d.ad} onKapat={onKapat}
    alt={<><button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn ana" onClick={() => son <= d.son ? bildir('Yeni tarih mevcut son günden sonra olmalı.', true) : g.trim().length < 5 ? bildir('Gerekçe yazın.', true) : kaydet(son, g.trim())}>Süreyi uzat</button></>}>
    <Alan et="Yeni son gün"><input className="girdi" type="date" value={son} onChange={e => setSon(e.target.value)} /></Alan>
    <Alan et="Mevcut son gün"><input className="girdi" readOnly value={tarihYaz(d.son)} /></Alan>
    <Alan et="Gerekçe" tam><textarea rows={3} value={g} onChange={e => setG(e.target.value)} placeholder="Ör. Bayram tatili nedeniyle" /></Alan>
  </Pencere>;
}

function Kilit({ d, bekleyen, onKapat, kaydet }: { d: Donem; bekleyen: number; onKapat: () => void; kaydet: () => Promise<void> }) {
  const [o, setO] = useState(''); const bildir = useBildirim();
  return <Pencere baslik={`${d.ad} kapatılsın ve kilitlensin mi?`} onKapat={onKapat}
    alt={<><button className="btn" onClick={onKapat}>Vazgeç</button><button className="btn tehlike" onClick={() => o.trim().toLocaleUpperCase('tr') === 'KİLİTLE' ? kaydet() : bildir('Onay için KİLİTLE yazın.', true)}>Kapat ve kilitle</button></>}>
    <div className="tam" style={{ lineHeight: 1.6 }}><ul style={{ margin: 0, paddingLeft: 18 }}>
      <li>Birimler bu dönemin verisini değiştiremez, yalnız görüntüler.</li>
      <li>{bekleyen ? <b>{bekleyen} kayıt AFAD değerlendirmesi bekliyor; değerlendirilmedikçe genel toplama girmez.</b> : 'Değerlendirme bekleyen kayıt yok.'}</li>
      <li>Kilit kayda geçer; dönem raporları bundan sonra değişmez.</li></ul></div>
    <Alan et="Onaylamak için KİLİTLE yazın" tam><input className="girdi" value={o} onChange={e => setO(e.target.value)} placeholder="KİLİTLE" /></Alan>
  </Pencere>;
}
