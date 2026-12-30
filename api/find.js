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
      ? '🔇 Звук не услышан (если звук играет на этом же телефоне — Android блокирует микрофон; включите на ТВ/колонке или нажмите «Слушать 15 сек»).'
      : '🔇 No audio heard (Android blocks mic from the same phone; play on TV/speaker or tap "Listen 15s").';

    let parts = [];

    if (mode === 'youtube' && videoUrl) {
      const raw = (String(videoUrl).match(/https?:\/\/[^\s]+/) || [videoUrl])[0];
      const ytId = raw.match(/(?:youtu\.be\/|v=|\/shorts\/)([a-zA-Z0-9_-]{11})/);
      const ytHost = ['www', 'youtube', 'com'].join('.');
      const cleanUrl = ytId ? 'https://' + ytHost + '/watch?v=' + ytId[1] : raw;

      let meta = '';
      try {
        const oe = await fetch('https://' + ytHost + '/oembed?url=' + encodeURIComponent(cleanUrl) + '&format=json');
        if (oe.ok) {
          const od = await oe.json();
          meta = `YouTube Title: "${od.title}", Channel: "${od.author_name}".\n`;
        }
      } catch (e) {}

      const ytPrompt = `${meta}Identify the exact original book, story, poem, movie, series, opera, theatre play, or song.
1. Use the title/channel above AND listen/watch the clip to verify the true original work (ignore fake clickbait titles).
2. Reply concisely in ${targetLang} with:
1) Exact Original Title & Year
2) Author / Poet / Director / Artist
3) Brief context. Do not use ** markdown.`;

      parts = meta
        ? [{ text: ytPrompt }]
        : [{ text: ytPrompt }, { file_data: { file_uri: cleanUrl }, video_metadata: { start_offset: '10s', end_offset: '70s' } }];
    } else if (mode === 'audio' && base64Audio) {
      const audioPrompt = `Listen carefully to this audio recording of speech, poetry, audiobook, TV, or music.
1. Check if there is real audible speech or singing. If silent, muffled, or blocked by Android, output ONLY: "${noAudioMsg}"
2. Transcribe the exact spoken words, verses, or lyrics you hear.
3. NEVER guess! Only when certain of the exact work from the heard words/melody, reply concisely in ${targetLang} with:
1) Exact Title & Year
2) Author / Poet / Artist / Director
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
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            maxOutputTokens: 400,
            temperature: 0.0,
            thinkingConfig: { thinkingLevel: 'low' }
          }
        })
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
