export default function Cevrimdisi() {
  return <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
    <div className="kart kart-ic" style={{ maxWidth: 440, textAlign: 'center' }}>
      <h1 style={{ fontSize: 18, margin: 0 }}>İnternet bağlantısı yok</h1>
      <p className="ikincil" style={{ lineHeight: 1.6 }}>İRAP Paneli verileri canlı olarak sunucudan alır. Bağlantınız gelince sayfayı yenileyin.</p>
    </div>
  </main>;
}
