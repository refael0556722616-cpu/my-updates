function isAllowedTelegramHost(hostname) {
  const lower = hostname.toLowerCase();
  return (
    lower.endsWith('.cdn-telegram.org') ||
    lower.endsWith('.telesco.pe') ||
    lower.endsWith('.telegram.org') ||
    lower.endsWith('.telegram-cdn.org')
  );
}

export default async function handler(req, res) {
  const rawUrl = String(req.query.url || '');
  if (!rawUrl) return res.status(400).send('Missing url');

  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).send('Invalid url');
  }

  if (parsed.protocol !== 'https:' || !isAllowedTelegramHost(parsed.hostname)) {
    return res.status(403).send('Forbidden host');
  }

  try {
    const imgRes = await fetch(parsed.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    if (!imgRes.ok) return res.status(imgRes.status).send('Image fetch failed');

    const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
    const buffer = Buffer.from(await imgRes.arrayBuffer());

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(buffer);
  } catch {
    return res.status(500).send('Proxy error');
  }
}
