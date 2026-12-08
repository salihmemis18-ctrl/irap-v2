import BirimDetay from './detay';

export default async function Sayfa({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <BirimDetay id={decodeURIComponent(id)} />;
}
