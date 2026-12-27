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

  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) {
    return res.status(500).json({ error: 'GEMINI_API_KEY not configured' });
  }

  try {
    const { mode, videoUrl, base64Audio, mimeType, lang } = req.body || {};
    const targetLang = lang || 'ru';
    const parts = [];

    const strictRule = `STRICT ANTI-HALLUCINATION RULE: Watch the actual video content or listen to the actual audio. Uploaders very often use fake clickbait titles—completely ignore misleading titles and rely ONLY on the actual video frames, dialogue, faces, and audio. NEVER guess or invent a fake movie plot. If you cannot actually access/see the video or hear clear dialogue to be 100% certain of the real title, reply honestly that you cannot confirm it and ask the user to record the scene's audio using the "Check Sound" button. Write your entire response strictly in the language corresponding to ISO code "${targetLang}".`;

    if (mode === 'youtube' && videoUrl) {
      parts.push({
        fileData: { fileUri: videoUrl },
        videoMetadata: { startOffset: '0s', endOffset: '120s' }
      });
      parts.push({
        text: `Analyze the actual video at this YouTube link. Identify the REAL original title of the movie, TV series, or show, release year, actors in the scene, and briefly describe what happens. ${strictRule}`
      });
    } else if (mode === 'audio' && base64Audio) {
      parts.push({
        inlineData: {
          mimeType: mimeType || 'audio/webm',
          data: base64Audio
        }
      });
      parts.push({
        text: `Listen carefully to this audio clip from a movie, TV series, or show. Identify the exact original title, season/episode (if applicable), actors, and briefly describe the scene. ${strictRule}`
      });
    } else {
      return res.status(400).json({ error: 'Invalid request data' });
    }

    const host = ['generativelanguage', 'googleapis', 'com'].join('.');
    const url = 'https://' + host + '/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + encodeURIComponent(key);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: parts }]
      })
    });

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ error: data.error?.message || 'Gemini API Error' });
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No result';
    return res.status(200).json({ text });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
}
