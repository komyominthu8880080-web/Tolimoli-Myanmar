import { validateEnvironment, environmentBlocked } from '../lib/environment.js';

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  // Keep preview closed until runtime isolation is independently verified.
  if (!validateEnvironment(request, context.env, true)) return environmentBlocked();


  // ၁။ vercel.json rewrites: /a/:article, /c/:cat, /p/:product
  const shortMatch = path.match(/^\/(a|c|p)\/(.+)$/);
  if (shortMatch) {
    const [, type, val] = shortMatch;
    const paramName = type === 'a' ? 'article' : (type === 'c' ? 'cat' : 'product');
    const shareUrl = new URL('/api/share', url.origin);
    shareUrl.searchParams.set(paramName, decodeURIComponent(val));
    const { onRequest: shareHandler } = await import('./api/share.js');
    return shareHandler({ ...context, request: new Request(shareUrl.toString(), request) });
  }

  // ၂။ Social Bot Preview (/, /index.html)
  if (path === '/' || path === '/index.html') {
    const userAgent = (request.headers.get('user-agent') || '').toLowerCase();
    const isBot = /googlebot|bingbot|yandex|duckduckbot|telegrambot|twitterbot|facebookexternalhit|facebot|viber|whatsapp|discordbot|linkedinbot/i.test(userAgent);
    const cat = url.searchParams.get('cat');
    const product = url.searchParams.get('product') || url.searchParams.get('item');
    const article = url.searchParams.get('article');

    if (isBot && (article || cat || product)) {
      const shareUrl = new URL('/api/share', url.origin);
      if (article) shareUrl.searchParams.set('article', article);
      if (cat) shareUrl.searchParams.set('cat', cat);
      if (product) shareUrl.searchParams.set('product', product);
      const { onRequest: shareHandler } = await import('./api/share.js');
    return shareHandler({ ...context, request: new Request(shareUrl.toString(), request) });
    }
  }

  return context.next();
}