'use client';
import { AltBar, useTanimlar } from '@/components/kabuk';
import { DuyuruKarti, birimDuyurulari, type Duyuru } from '@/components/duyurular';
import { Yukleniyor } from '@/components/ui';
import { useOturum } from '@/lib/oturum';
import { useKoleksiyon, useSimdi } from '@/lib/veri';

export default function BirimBilgilendirme() {
  const { profil } = useOturum();
  const { birimler } = useTanimlar();
  const { veri, yukleniyor } = useKoleksiyon<Duyuru>('duyurular', []);
  const simdi = useSimdi();
  if (yukleniyor) return <Yukleniyor />;
  const tur = birimler.find(b => b.id === profil?.birimId)?.tur;
  const liste = birimDuyurulari(veri, tur, new Date(simdi).toISOString().slice(0, 10));
  return <>
    <AltBar baslik="AFAD İstanbul Bilgilendiriyor" alt={`${liste.length} duyuru ve rehber notu`} />
    <div className="sayfa">
      {!liste.length ? <div className="kart kart-ic ikincil">Şu an yayında duyuru yok.</div>
        : <div className="duyuru-izgara">{liste.map(d => <DuyuruKarti key={d.id} d={d} />)}</div>}
    </div>
  </>;
}
