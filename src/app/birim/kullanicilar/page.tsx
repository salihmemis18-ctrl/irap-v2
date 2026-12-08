'use client';
import { useState } from 'react';
import { where } from 'firebase/firestore';
import { AltBar, useTanimlar } from '@/components/kabuk';
import { DavetPenceresi, KullaniciTablosu } from '@/components/kullanicilar';
import { Yukleniyor } from '@/components/ui';
import { useOturum } from '@/lib/oturum';
import type { Rol } from '@/lib/tipler';
import { useKullanicilar } from '@/lib/veri';

const EKLENEBILIR: Rol[] = ['veri_girici', 'izleyici'];

export default function BirimKullanicilari() {
  const { profil } = useOturum();
  const { birimAd } = useTanimlar();
  const { veri, yukleniyor } = useKullanicilar(profil?.birimId ? [where('birimId', '==', profil.birimId)] : null, [profil?.birimId]);
  const [davet, setDavet] = useState(false);
  const yonetici = profil?.rol === 'birim_yonetici';
  if (yukleniyor || !profil?.birimId) return <Yukleniyor />;
  return <>
    <AltBar baslik="Kullanıcılar" alt={birimAd(profil.birimId)} sag={yonetici && <button className="btn ana" onClick={() => setDavet(true)}>+ Kullanıcı ekle</button>} />
    <div className="sayfa">
      <div className="not mavi">{yonetici ? 'Biriminize veri giriş sorumlusu ve izleyici ekleyebilirsiniz. Yönetici yalnız İl AFAD tarafından tanımlanır.' : 'Kullanıcıları biriminizin yöneticisi ekler.'}</div>
      <section className="kart"><div className="kart-bas"><h2 className="h2">{veri.length} kullanıcı</h2></div>
        <KullaniciTablosu kullanicilar={veri} roller={EKLENEBILIR} duzenleyebilir={k => yonetici && EKLENEBILIR.includes(k.rol)} /></section>
    </div>
    {davet && <DavetPenceresi roller={EKLENEBILIR} birimId={profil.birimId} birimAdi={birimAd(profil.birimId)} onKapat={() => setDavet(false)} />}
  </>;
}
