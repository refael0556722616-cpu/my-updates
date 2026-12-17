import * as cheerio from 'cheerio';

function formatIsraelDate(isoString) {
  if (!isoString) return '';
  try {
    const date = new Date(isoString);
    return new Intl.DateTimeFormat('he-IL', {
      timeZone: 'Asia/Jerusalem',
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date);
  } catch {
    return isoString;
  }
}

function extractTextParts($, $el) {
  const parts = [];
  if (!$el || !$el.length) return parts;

  function walk(node) {
    if (node.type === 'text') {
      if (node.data) parts.push({ type: 'text', text: node.data });
      return;
    }
    if (node.type !== 'tag') return;
    const tag = node.name.toLowerCase();
    if (tag === 'br') {
      parts.push({ type: 'break' });
      return;
    }
    if (tag === 'a') {
      const href = $(node).attr('href') || '';
      const text = $(node).text();
      if (href.startsWith('http://') || href.startsWith('https://')) {
        parts.push({ type: 'link', text: text || href, href });
      } else {
        parts.push({ type: 'text', text });
      }
      return;
    }
    if (node.children) {
      for (const child of node.children) walk(child);
    }
  }

  for (const child of $el.contents().toArray()) walk(child);
  return parts;
}

export default async function handler(req, res) {
  const rawChannel = String(req.query.channel || '').trim();
  const username = rawChannel
    .replace(/^https?:\/\/(t\.me|telegram\.me)\/(s\/)?/i, '')
    .replace(/^@/, '')
    .split(/[/?#]/)[0]
    .trim();

  if (!username || !/^[a-zA-Z0-9_]{3,64}$/.test(username)) {
    return res.status(400).json({ error: 'שם ערוץ לא תקין' });
  }

  try {
    const response = await fetch(`https://t.me/s/${username}`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });

    if (!response.ok) {
      return res.status(502).json({ error: 'לא ניתן לטעון את הערוץ מטלגרם' });
    }

    const html = await response.text();
    const $ = cheerio.load(html);
    const posts = [];

    $('.tgme_widget_message').each((_, el) => {
      const $msg = $(el);
      const postId = $msg.attr('data-post') || Math.random().toString(36).slice(2);
      const datetime = $msg.find('time[datetime]').attr('datetime') || '';
      const date = formatIsraelDate(datetime);

      const $textEl = $msg.find('.tgme_widget_message_text').first();
      const textParts = extractTextParts($, $textEl);
      const plainText = $textEl.text().trim();

      const images = [];
      $msg.find('.tgme_widget_message_photo_wrap').each((_, photoEl) => {
        const style = $(photoEl).attr('style') || '';
        const match = style.match(/url\(['"]?(https?:\/\/[^'")]+)['"]?\)/i);
        if (match && match[1]) images.push(match[1]);
      });

      const hasVideoElement =
        $msg.find(
          '.tgme_widget_message_video_player, .tgme_widget_message_video_wrap, .tgme_widget_message_roundvideo_player, .message_media_not_supported_wrap, video'
        ).length > 0;

      const videoUrl =
        $msg.find('video').attr('src') ||
        $msg.find('video source').attr('src') ||
        null;

      const hasVideo = hasVideoElement || Boolean(videoUrl);

      if (plainText || images.length > 0 || hasVideo) {
        posts.push({
          id: postId,
          date,
          plainText,
          textParts,
          images,
          hasVideo,
          videoTooLarge: hasVideo && !videoUrl
        });
      }
    });

    posts.reverse();
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
    return res.status(200).json({ username, posts });
  } catch {
    return res.status(500).json({ error: 'שגיאה במשיכת העדכונים' });
  }
}
