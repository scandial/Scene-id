export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
};

function extractVideoId(url) {
  const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = (process.env.OPENROUTER_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(500).json({ error: 'OPENROUTER_API_KEY not configured' });
  }

  try {
    const { mode, videoUrl, base64Audio, mimeType, lang } = req.body || {};
    const targetLang = lang || 'en';
    const content = [];

    if (mode === 'youtube' && videoUrl) {
      const vid = extractVideoId(videoUrl);
      let title = '';
      let desc = '';

      if (vid) {
        const mirrors = [
          'https://' + ['pipedapi', 'kavin', 'rocks'].join('.') + '/streams/' + vid,
          'https://' + ['invidious', 'nerdvpn', 'de'].join('.') + '/api/v1/videos/' + vid,
          'https://' + ['iv', 'ggtyler', 'dev'].join('.') + '/api/v1/videos/' + vid
        ];

        for (const url of mirrors) {
          try {
            const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
            if (r.ok) {
              const j = await r.json();
              title = j.title || '';
              desc = (j.description || '').slice(0, 2000);
              if (title || desc) break;
            }
          } catch (e) {}
        }
      }

      if (!title && !desc) {
        try {
          const ytHost = ['www', 'youtube', 'com'].join('.');
          const oe = await fetch('https://' + ytHost + '/oembed?format=json&url=' + encodeURIComponent(videoUrl));
          if (oe.ok) {
            const oej = await oe.json();
            title = oej.title || '';
          }
        } catch (e) {}
      }

      const pageInfo = `Video Title: ${title}\nVideo Description: ${desc}`;

      content.push({
        type: 'text',
        text: `Here is metadata extracted from a YouTube video (note: uploaders often use fake clickbait titles, so analyze the plot details in the description!):\n${pageInfo}\nURL: ${videoUrl}\n\nIdentify the REAL original title of the movie or TV series, release year, main actors, and briefly describe the plot/scene. IMPORTANT: Write your entire response strictly in the language corresponding to ISO code "${targetLang}".`
      });
    } else if (mode === 'audio' && base64Audio) {
      const format = (mimeType || 'audio/webm').includes('mp3') ? 'mp3' : 'wav';
      content.push({
        type: 'input_audio',
        input_audio: { data: base64Audio, format: format }
      });
      content.push({
        type: 'text',
        text: `Listen carefully to this audio clip from a movie, TV series, or show. Identify the exact original title, season/episode (if applicable), actors, and briefly describe the scene. IMPORTANT: Write your entire response strictly in the language corresponding to ISO code "${targetLang}".`
      });
    } else {
      return res.status(400).json({ error: 'Invalid request data' });
    }

    const endpoint = 'https://' + ['openrouter', 'ai'].join('.') + '/api/v1/chat/completions';
    const referer = 'https://' + ['scene-id', 'vercel', 'app'].join('.');

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
        'HTTP-Referer': referer,
        'X-Title': 'CheckFilm'
      },
      body: JSON.stringify({
        model: 'openrouter/free',
        messages: [{ role: 'user', content: content }]
      })
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ error: data.error?.message || 'OpenRouter API Error' });
    }

    const choice = data.choices && data.choices.shift();
    const text = (choice && choice.message && choice.message.content) || '';

    return res.status(200).json({ text });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
}

