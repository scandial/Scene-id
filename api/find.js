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
      ? '🔇 Не удалось расслышать (если видео играет на этом же телефоне — Android блокирует звук для микрофона; включите звук на телевизоре/колонке или нажмите «Слушать 15 сек»).'
      : '🔇 Could not hear clearly (Android blocks mic capture from the same phone; play on TV/speaker or tap "Listen 15s").';

    let parts = [];
    let useSearch = false;

    if (mode === 'youtube' && videoUrl) {
      const raw = (String(videoUrl).match(/https?:\/\/[^\s]+/) || [videoUrl])[0];
      const ytId = raw.match(/(?:youtu\.be\/|v=|\/shorts\/)([a-zA-Z0-9_-]{11})/);
      const ytHost = ['www', 'youtube', 'com'].join('.');
      const cleanUrl = ytId ? 'https://' + ytHost + '/watch?v=' + ytId[1] : raw;
      const ytPrompt = `Identify the exact original book, story, poem, movie, series, opera, theatre play, or song in this video.
1. Read on-screen title cards/credits and listen carefully to the spoken words, character names, author names, and recited lines.
2. Ignore fake clickbait upload titles and reply concisely in ${targetLang} with:
1) Exact Original Title & Year
2) Author / Poet / Director / Artist
3) Brief context. Do not use ** markdown.`;
      parts = [
        { text: ytPrompt },
        { file_data: { file_uri: cleanUrl }, video_metadata: { start_offset: '0s', end_offset: '180s' } }
      ];
    } else if (mode === 'audio' && base64Audio) {
      useSearch = true;
      const audioPrompt = `Listen carefully to this audio recording of speech, poetry, audiobook, TV, or music.
1. Transcribe the exact spoken words, verses, or character names you hear.
2. Use Google Search to look up the exact transcribed quote/lines in books, poems, plays, movies, operas, or song lyrics to verify the true original source!
3. ONLY if the recording is completely silent or unintelligible noise, output: "${noAudioMsg}"
4. Reply concisely in ${targetLang} with:
1) Exact Title & Year
2) Author / Poet / Director / Artist
3) Brief context or recognized lines. Do not use ** markdown.`;
      parts = [
        { text: audioPrompt },
        { inline_data: { mime_type: mimeType || 'audio/webm', data: base64Audio } }
      ];
    } else {
      return res.status(400).json({ error: 'Invalid request data' });
    }

    const host = ['generativelanguage', 'googleapis', 'com'].join('.');
    const models = ['gemini-3.5-flash', 'gemini-3.5-flash-lite'];
    let lastErr = 'Service temporarily busy';

    for (const m of models) {
      const url = 'https://' + host + '/v1beta/models/' + m + ':generateContent?key=' + encodeURIComponent(key);
      const payload = {
        contents: [{ parts }],
        generationConfig: { maxOutputTokens: 400, temperature: 0.0 }
      };
      if (useSearch) payload.tools = [{ googleSearch: {} }];

      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const d = await r.json();
      if (r.ok) {
        const text = d.candidates?.[0]?.content?.parts?.[0]?.text || noAudioMsg;
        return res.status(200).json({ text });
      }
      lastErr = d.error?.message || 'Model busy';
    }
    return res.status(503).json({ error: lastErr });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
