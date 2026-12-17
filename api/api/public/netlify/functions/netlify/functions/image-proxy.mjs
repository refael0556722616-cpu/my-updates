function isAllowedTelegramHost(hostname) {
  const lower = hostname.toLowerCase();
  return (
    lower.endsWith('.cdn-telegram.org') ||
    lower.endsWith('.telesco.pe') ||
    lower.endsWith('.telegram.org') ||
    lower.endsWith('.telegram-cdn.org')
  );
}

export default async (req) => {
  const url = new URL(req.url);
  const rawUrl = String(url.searchParams.get('url') || '');
  if (!rawUrl) return new Response('Missing url', { status: 400 });

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return new Response('Invalid url', { status: 400 });
  }

  if (parsed.protocol !== 'https:' || !isAllowedTelegramHost(parsed.hostname)) {
    return new Response('Forbidden host', { status: 403 });
  }

  try {
    const imgRes = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    if (!imgRes.ok) return new Response('Image fetch failed', { status: imgRes.status });

    const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
    const arrayBuffer = await imgRes.arrayBuffer();

    return new Response(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400'
      }
    });
  } catch {
    return new Response('Proxy error', { status: 500 });
  }
};

export const config = {
  path: '/api/image-proxy'
};
