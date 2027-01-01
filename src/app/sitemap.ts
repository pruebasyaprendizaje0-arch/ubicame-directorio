import type { MetadataRoute } from 'next';
import { getLugares } from '@/services/placesService';

export const dynamic = 'force-dynamic';

const BASE_URL = 'https://ubicame.info';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${BASE_URL}/agregar`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
  ];

  const seenUrls = new Set<string>(staticEntries.map((entry) => entry.url));

  try {
    const lugares = await getLugares();
    for (const lugar of lugares) {
      if (
        lugar.estado !== 'activo' ||
        lugar.public_visible === false ||
        lugar.suspendido
      ) {
        continue;
      }

      const query = (lugar.nombre || '').trim();
      if (!query) continue;

      const url = `${BASE_URL}/?q=${encodeURIComponent(query)}`;
      if (seenUrls.has(url)) continue;
      seenUrls.add(url);

      staticEntries.push({
        url,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.8,
      });
    }
  } catch (err) {
    console.warn('⚠️ [sitemap] No se pudieron cargar los lugares:', err);
  }

  return staticEntries;
}
