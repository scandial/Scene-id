export const config = {
  api: {
    bodyParser: {
      sizeLimit: '10mb',
    },
  },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'OPENROUTER_API_KEY not configured' });
  }

  try {
    const { mode, videoUrl, base64Audio, mimeType, lang } = req.body || {};
    const targetLang = lang || 'en';
    const content = [];

    if (mode === 'youtube' && videoUrl) {
      let title = '';
      let desc = '';

      try {
        const oembedUrl = 'https://youtube.com' + encodeURIComponent(videoUrl);
        const oeRes = await fetch(oembedUrl);
        if (oeRes.ok) {
          const oeData = await oeRes.json();
          title = oeData.title || '';
        }
      } catch (e) {}

      try {
        const ytRes = await fetch(videoUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            'Accept-Language': 'en-US,en;q=0.9',
            'Cookie': 'CONSENT=YES+cb.20230531-07-p0.en+FX+999'
          }
        });
        const html = await ytRes.text();
        const descMatch = html.match(/"shortDescription":"((?:\\.|[^"\\])*)"/);
        if (descMatch && descMatch[1]) {
          desc = JSON.parse('"' + descMatch[1] + '"').slice(0, 2000);
        }
        if (!title) {
          const titleMatch = html.match(/<title>(.*?)<\/title>/i);
          title = titleMatch ? titleMatch[1] : '';
        }
      } catch (e) {}

      const pageInfo = `Video Title: ${title}\nVideo Description: ${desc}`;

      content.push({
        type: 'text',
        text: `Here is metadata extracted from a YouTube clip (note: uploaders often use fake clickbait titles, so rely primarily on the plot in the description!):\n${pageInfo}\nURL: ${videoUrl}\n\nIdentify the REAL original title of the movie or TV series, release year, main actors, and briefly describe the plot/scene. IMPORTANT: Write your entire response strictly in the language corresponding to ISO code "${targetLang}".`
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
