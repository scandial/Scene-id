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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Server API key not configured' });
  }

  try {
    const { mode, videoUrl, base64Audio, mimeType, lang } = req.body || {};
    const targetLang = lang || 'en';
    const parts = [];

    if (mode === 'youtube' && videoUrl) {
      parts.push({ file_data: { file_uri: videoUrl } });
      parts.push({
        text: `Watch and listen to this clip. Identify the exact original title of the movie, TV series, or show, release year, actors in the scene, and briefly describe what happens. IMPORTANT: Write your entire response strictly in the language corresponding to ISO code "${targetLang}".`
      });
    } else if (mode === 'audio' && base64Audio) {
      parts.push({ inline_data: { mime_type: mimeType || 'audio/webm', data: base64Audio } });
      parts.push({
        text: `Listen carefully to this audio clip from a movie, TV series, or show. Identify the exact original title, season/episode (if applicable), actors, and briefly describe the scene. IMPORTANT: Write your entire response strictly in the language corresponding to ISO code "${targetLang}".`
      });
    } else {
      return res.status(400).json({ error: 'Invalid request data' });
    }

    const host = ['generativelanguage', 'googleapis', 'com'].join('.');
    const path = '/v1beta/models/gemini-3.5-flash-lite:generateContent';
    const response = await fetch('https://' + host + path + '?key=' + encodeURIComponent(apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts }] })
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ error: data.error?.message || 'Gemini API Error' });
    }

    const candidate = data.candidates && data.candidates.shift();
    const part = candidate && candidate.content && candidate.content.parts && candidate.content.parts.shift();
    const text = (part && part.text) || '';

    return res.status(200).json({ text });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
}
