export const config = { api: { bodyParser: { sizeLimit: '10mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY missing' });

  try {
    const { mode, videoUrl, base64Audio, mimeType, lang } = req.body || {};
    const ru = lang === 'ru';
    const targetLang = ru ? 'Russian' : 'English';
    const noAudioMsg = ru
      ? '🔇 Не удалось точно распознать (слишком тихо, обрывок или шум). Попробуйте поднести ближе к звуку или вставьте ссылку.'
      : '🔇 Could not identify with certainty (too quiet, too short, or noisy). Move closer to the audio or paste a link.';

    const strictRule = `STRICT RULES:
1. ALWAYS reply strictly in ${targetLang} language.
2. Listen carefully to character names, dialogue, music, and plot details in the actual video/audio — ignore fake upload titles and find the TRUE original movie, series, opera, theatre play, song, or book!
3. NEVER guess or invent a title! If the audio is muffled or you are less than 95% sure, output ONLY: "${noAudioMsg}"
4. Only when 95%+ certain, reply concisely in ${targetLang}:
1) Original Title & Year
2) Director / Author / Artist & Main Actors
3) Brief scene/plot context. Do not use ** markdown.`;

    let parts = [];
    if (mode === 'youtube' && videoUrl) {
      const raw = (String(videoUrl).match(/https?:\/\/[^\s]+/) || [videoUrl])[0];
      const ytId = raw.match(/(?:youtu\.be\/|v=|\/shorts\/)([a-zA-Z0-9_-]{11})/);
      const ytHost = ['www', 'youtube', 'com'].join('.');
      const cleanUrl = ytId ? 'https://' + ytHost + '/watch?v=' + ytId[1] : raw;
      parts = [
        { text: `Watch and listen to this video carefully (pay attention to character names and dialogue) to identify the true original work. ${strictRule}` },
        { file_data: { file_uri: cleanUrl } }
      ];
    } else if (mode === 'audio' && base64Audio) {
      parts = [
        { text: `Listen to this 8-second audio recording. ${strictRule}` },
        { inline_data: { mime_type: mimeType || 'audio/webm', data: base64Audio } }
      ];
    } else {
      return res.status(400).json({ error: 'Invalid request data' });
    }

    const host = ['generativelanguage', 'googleapis', 'com'].join('.');
    const url = 'https://' + host + '/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + encodeURIComponent(key);
    let lastErr = 'Service busy, try again';

    for (let i = 0; i < 2; i++) {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts }] })
      });
      const d = await r.json();
      if (r.ok) {
        const text = d.candidates?.[0]?.content?.parts?.[0]?.text || noAudioMsg;
        return res.status(200).json({ text });
      }
      lastErr = d.error?.message || 'Model error';
      await new Promise(ok => setTimeout(ok, 1200));
    }
    return res.status(503).json({ error: lastErr });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
