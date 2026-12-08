'use client';
import { useEffect, useState } from 'react';

/** Service worker'ı kaydeder (yalnız yayında). */
export function SwKayit() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}

type Bip = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** "Bilgisayara yükle": Chrome/Edge'de doğrudan kurar; diğerlerinde yönerge gösterir. Kuruluysa görünmez. */
export function YukleDugmesi({ koyu }: { koyu?: boolean }) {
  const [olay, setOlay] = useState<Bip | null>(null);
  const [kurulu, setKurulu] = useState(true);
  const [yardim, setYardim] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(display-mode: standalone)');
    const guncelle = () => setKurulu(mq.matches || !!(navigator as { standalone?: boolean }).standalone);
    guncelle();
    const onPrompt = (e: Event) => { e.preventDefault(); setOlay(e as Bip); };
    const onKur = () => setKurulu(true);
    window.addEventListener('beforeinstallprompt', onPrompt); window.addEventListener('appinstalled', onKur); mq.addEventListener('change', guncelle);
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onKur); mq.removeEventListener('change', guncelle); };
  }, []);
  if (kurulu) return null;
  return <span style={{ position: 'relative', display: 'inline-flex' }}>
    <button type="button" className={koyu ? 'cikis' : 'btn kucuk'} title="Paneli bilgisayarınıza uygulama olarak yükleyin"
      onClick={async () => { if (olay) { await olay.prompt(); await olay.userChoice; setOlay(null); } else setYardim(!yardim); }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" style={{ marginRight: 6, verticalAlign: -2 }}><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v3h16v-3" /></svg>Bilgisayara yükle</button>
    {yardim && <span role="note" style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', zIndex: 50, width: 300, background: '#fff', color: 'var(--metin)', border: '1px solid var(--cizgi)', borderRadius: 4, boxShadow: '0 8px 24px rgba(10,42,85,.18)', padding: '10px 12px', fontSize: 12, lineHeight: 1.55, whiteSpace: 'normal' }}>
      Chrome ya da Edge’de adres çubuğunun sağındaki <b>yükle</b> simgesine tıklayın ya da menüden (⋮) <b>“Yükle: İRAP Paneli”</b>ni seçin. Panel masaüstünüze kendi penceresiyle açılan bir uygulama olarak eklenir.</span>}
  </span>;
}
