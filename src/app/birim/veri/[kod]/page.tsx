import VeriGirisi from './form';

export default async function Sayfa({ params }: { params: Promise<{ kod: string }> }) {
  const { kod } = await params;
  return <VeriGirisi kod={decodeURIComponent(kod)} />;
}
