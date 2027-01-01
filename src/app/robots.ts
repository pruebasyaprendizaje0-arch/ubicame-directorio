import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin/', '/mi-negocio', '/api/'],
    },
    sitemap: 'https://ubicame.info/sitemap.xml',
  };
}
