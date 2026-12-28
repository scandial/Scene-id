export const config = { api: { bodyParser: { sizeLimit: '10mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY not configured' });

  try {
    const { mode, videoUrl, base64Audio, mimeType, lang } = req.body || {};
    const targetLang = lang || 'ru';
    const btnName = targetLang === 'ru' ? '«Слушать звук»' : '"Check Sound"';
    const host = ['generativelanguage', 'googleapis', 'com'].join('.');
    const url = 'https://' + host + '/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + encodeURIComponent(key);

    const strictRule = `STRICT RULE: Watch the actual video or listen to the actual audio. Ignore clickbait titles. Rely ONLY on actual frames, dialogue, faces, and audio. NEVER invent a fake plot. If unsure or if it is not a movie/TV series, write in 2 short sentences that you cannot confirm a movie title and ask the user to record the scene audio using the ${btnName} button. Keep your answer concise (under 90 words), structured (Title, Year, Actors, Scene), strictly in ISO language "${targetLang}".`;

    async function callGemini(parts) {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { maxOutputTokens: 700, temperature: 0.2 }
        })
      });
      return { ok: r.ok, status: r.status, data: await r.json() };
    }

    if (mode === 'youtube' && videoUrl) {
      const prompt = `Identify the REAL original movie or TV series in this video. ${strictRule}`;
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
        { text: `Identify the exact movie or TV series from this audio. ${strictRule}` }
      ]);
      if (!resG.ok) return res.status(resG.status).json({ error: resG.data.error?.message || 'Gemini API Error' });
      return res.status(200).json({ text: resG.data.candidates?.[0]?.content?.parts?.[0]?.text || 'No result' });
    }

    return res.status(400).json({ error: 'Invalid request data' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
}

