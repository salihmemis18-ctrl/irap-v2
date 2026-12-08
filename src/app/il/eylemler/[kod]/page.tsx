import EylemDetay from './detay';

export default async function EylemSayfasi({ params }: { params: Promise<{ kod: string }> }) {
  const { kod } = await params;
  return <EylemDetay kod={decodeURIComponent(kod)} />;
}
