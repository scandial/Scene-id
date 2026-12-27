export const config = { api: { bodyParser: { sizeLimit: '10mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY not configured' });

  try {
    const { mode, videoUrl, base64Audio, mimeType, lang } = req.body || {};
    const targetLang = lang || 'ru';
    const host = ['generativelanguage', 'googleapis', 'com'].join('.');
    const url = 'https://' + host + '/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + encodeURIComponent(key);

    const strictRule = `STRICT ANTI-HALLUCINATION RULE: Watch the actual video content or listen to the actual audio. Uploaders very often use fake clickbait titles—completely ignore misleading titles and rely ONLY on the actual video frames, dialogue, faces, and audio. NEVER guess or invent a fake movie plot. If you are not 100% certain of the real title, reply honestly that you cannot confirm it and ask the user to record the scene's audio using the "Check Sound" button. Write your entire response strictly in the language corresponding to ISO code "${targetLang}".`;

    async function callGemini(parts) {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts }] })
      });
      return { ok: r.ok, status: r.status, data: await r.json() };
    }

    if (mode === 'youtube' && videoUrl) {
      const prompt = `Analyze the actual video at this YouTube link. Identify the REAL original title of the movie, TV series, or show, release year, actors in the scene, and briefly describe what happens. ${strictRule}`;
      let resG = await callGemini([
        { fileData: { fileUri: videoUrl }, videoMetadata: { startOffset: '120s', endOffset: '300s' } },
        { text: prompt }
      ]);
      if (!resG.ok) {
        resG = await callGemini([
          { fileData: { fileUri: videoUrl }, videoMetadata: { startOffset: '0s', endOffset: '120s' } },
          { text: prompt }
        ]);
      }
      if (!resG.ok) return res.status(resG.status).json({ error: resG.data.error?.message || 'Gemini API Error' });
      return res.status(200).json({ text: resG.data.candidates?.[0]?.content?.parts?.[0]?.text || 'No result' });
    }

    if (mode === 'audio' && base64Audio) {
      const resG = await callGemini([
        { inlineData: { mimeType: mimeType || 'audio/webm', data: base64Audio } },
        { text: `Listen carefully to this audio clip from a movie, TV series, or show. Identify the exact original title, season/episode (if applicable), actors, and briefly describe the scene. ${strictRule}` }
      ]);
      if (!resG.ok) return res.status(resG.status).json({ error: resG.data.error?.message || 'Gemini API Error' });
      return res.status(200).json({ text: resG.data.candidates?.[0]?.content?.parts?.[0]?.text || 'No result' });
    }

    return res.status(400).json({ error: 'Invalid request data' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
}
