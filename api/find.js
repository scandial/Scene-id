export const config = { api: { bodyParser: { sizeLimit: '10mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY missing' });

  try {
    const { mode, videoUrl, base64Audio, mimeType, lang } = req.body || {};
    const targetLang = lang === 'ru' ? 'Russian' : 'English';
    const prompt = `Identify the exact original movie, series, opera, theatre play, song, or audiobook. Pay close attention to opening credits, on-screen text, studio logos, spoken character names, cast faces, and dialogue (ignore fake upload titles). Reply concisely in ${targetLang} with:
1) Original Title & Year
2) Director / Author / Artist & Main Cast
3) Brief context of the opening/scene.
Do not use ** markdown.`;

    let parts = [];
    if (mode === 'youtube' && videoUrl) {
      const raw = (String(videoUrl).match(/https?:\/\/[^\s]+/) || [videoUrl])[0];
      const ytId = raw.match(/(?:youtu\.be\/|v=|\/shorts\/)([a-zA-Z0-9_-]{11})/);
      const ytHost = ['www', 'youtube', 'com'].join('.');
      const cleanUrl = ytId ? 'https://' + ytHost + '/watch?v=' + ytId[1] : raw;
      parts = [
        { text: prompt },
        { file_data: { file_uri: cleanUrl }, video_metadata: { start_offset: '0s', end_offset: '180s' } }
      ];
    } else if (mode === 'audio' && base64Audio) {
      parts = [
        { text: prompt },
        { inline_data: { mime_type: mimeType || 'audio/webm', data: base64Audio } }
      ];
    } else {
      return res.status(400).json({ error: 'Invalid request data' });
    }

    const host = ['generativelanguage', 'googleapis', 'com'].join('.');
    const url = 'https://' + host + '/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + encodeURIComponent(key);

    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: { maxOutputTokens: 400, temperature: 0.1 }
      })
    });
    const d = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: d.error?.message || 'Model error' });

    const text = d.candidates?.[0]?.content?.parts?.[0]?.text || 'Not found';
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
