import { next } from '@vercel/functions';
import productPaths from './seo-product-paths.mjs';

const staticProducts = new Set(productPaths);
const apiOrigin = 'https://sensen-api.jinfeng8605.workers.dev';

export default async function proxy(request) {
  const path = new URL(request.url).pathname;
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(path).replace(/\/+$/, '');
  } catch {
    return new Response('Not Found', { status: 404 });
  }

  const product = decodedPath.match(/^\/product-item\/([^/]+)$/);
  if (product && !staticProducts.has(decodedPath)) {
    try {
      const lookup = await fetch(`${apiOrigin}/api/products/${encodeURIComponent(product[1])}`, {
        headers: { Accept: 'application/json' }
      });
      if (lookup.status === 404) return new Response('Not Found', { status: 404 });
    } catch {
      // Allow the existing page and its client-side error state during API outages.
    }
  }

  const article = decodedPath.match(/^\/latest-news\/article\/([^/]+)$/);
  if (article) {
    try {
      const lookup = await fetch(`${apiOrigin}/api/news?id=${encodeURIComponent(article[1])}`, {
        headers: { Accept: 'application/json' }
      });
      if (lookup.ok) {
        const data = await lookup.json();
        if (!Array.isArray(data.news) || data.news.length === 0) {
          return new Response('Not Found', { status: 404 });
        }
      }
    } catch {
      // Preserve article availability when the news API is temporarily unavailable.
    }
  }

  return next();
}
