'use client';
import { useState } from 'react';
import { where } from 'firebase/firestore';
import { AltBar } from '@/components/kabuk';
import { DavetPenceresi, KullaniciTablosu } from '@/components/kullanicilar';
import { Yukleniyor } from '@/components/ui';
import { useOturum } from '@/lib/oturum';
import { IL_ROLLERI, ROL_AD } from '@/lib/tipler';
import { useKullanicilar } from '@/lib/veri';

const ACIKLAMA: Record<string, string> = {
  il_yonetici: 'Her şey: il kullanıcıları, dönem açma ve kilitleme. En az 2 kişi.',
  il_yetkili: 'Eylem, soru, atama ve kapatma; belediye ve kurum yöneticisi tanımlama.',
  il_degerlendirici: 'Gelen verileri AFAD adına değerlendirir: uygun bulur ya da iade eder. Kullanıcı ekleyemez.',
  ust_izleyici: 'Tüm ekranları görür, rapor alır. Değişiklik yapamaz.',
};

export default function Ekip() {
  const { profil } = useOturum();
  const { veri, yukleniyor } = useKullanicilar([where('birimId', '==', null)]);
  const [davet, setDavet] = useState(false);
  const yonetici = profil?.rol === 'il_yonetici';
  if (yukleniyor) return <Yukleniyor />;
  const il = veri.filter(k => IL_ROLLERI.includes(k.rol));
  return <>
    <AltBar baslik="İl AFAD Ekibi" alt={`${il.length} kullanıcı`} sag={yonetici && <button className="btn ana" onClick={() => setDavet(true)}>+ İl kullanıcısı ekle</button>} />
    <div className="sayfa">
      {!yonetici && <div className="not mavi">İl kullanıcılarını yalnız il yöneticileri ekleyip düzenleyebilir.</div>}
      <section className="izgara k4">{IL_ROLLERI.map(r => <div key={r} className="kart kpi"><div className="et">{ROL_AD[r]}</div><div className="sy">{il.filter(k => k.rol === r && k.aktif).length}</div><div className="al" style={{ lineHeight: 1.5 }}>{ACIKLAMA[r]}</div></div>)}</section>
      <section className="kart"><div className="kart-bas"><h2 className="h2">Kullanıcılar</h2><span className="kucuk ikincil">İl rolleri yalnız kamu (gov.tr) adreslerine verilir</span></div>
        <KullaniciTablosu kullanicilar={il} roller={IL_ROLLERI} duzenleyebilir={() => yonetici} /></section>
    </div>
    {davet && <DavetPenceresi roller={IL_ROLLERI} birimId={null} onKapat={() => setDavet(false)} alanZorunlu={/@([a-z0-9-]+\.)*gov\.tr$/} />}
  </>;
}
