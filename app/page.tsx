import type { Metadata } from 'next';
import { headers } from 'next/headers';
import App from '@/components/App';

/** A shared room link names its room in the preview. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ room?: string | string[] }> }): Promise<Metadata> {
  const { room } = await searchParams;
  const code = typeof room === 'string' && /^[A-Z0-9]{4}$/i.test(room) ? room.toUpperCase() : '';
  const host = (await headers()).get('host') ?? 'localhost:3000';
  const title = code ? `Join my camel race: room ${code}` : 'Camel App';
  const description = code ? 'Tap to grab a seat. Stack, bet and race with up to 9 players.' : 'Stack, bet and race camels with up to 9 players, each on your own phone.';
  const image = { url: '/preview.png', width: 1200, height: 630, alt: 'Five colorful pixel camels stacked in the desert, the top one wearing a crown' };
  return {
    metadataBase: new URL(`${/^(localhost|127\.)/.test(host) ? 'http' : 'https'}://${host}`),
    title: 'Camel App', description,
    openGraph: { type: 'website', siteName: 'Camel App', title, description, images: [image] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}

export default function Page() { return <App />; }
