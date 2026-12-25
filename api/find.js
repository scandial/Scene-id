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
      content.push({
        type: 'text',
        text: `Analyze this YouTube video link: ${videoUrl}. Identify the exact original title of the movie, TV series, or show, release year, actors in the scene, and briefly describe what happens. IMPORTANT: Write your entire response strictly in the language corresponding to ISO code "${targetLang}".`
      });
    } else if (mode === 'audio' && base64Audio) {
      const format = (mimeType || 'audio/webm').includes('mp3') ? 'mp3' : 'wav';
      content.push({
        type: 'input_audio',
        input_audio: {
          data: base64Audio,
          format: format
        }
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
