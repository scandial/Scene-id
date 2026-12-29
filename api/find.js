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
      ? '🔇 Не удалось чётко расслышать слова или мелодию (слишком тихо или далеко). Поднесите телефон ближе к динамику и попробуйте снова.'
      : '🔇 Could not hear the words or melody clearly (too quiet or far). Move closer to the speaker and try again.';

    let parts = [];
    let useSearch = false;

    if (mode === 'youtube' && videoUrl) {
      const raw = (String(videoUrl).match(/https?:\/\/[^\s]+/) || [videoUrl])[0];
      const ytId = raw.match(/(?:youtu\.be\/|v=|\/shorts\/)([a-zA-Z0-9_-]{11})/);
      const ytHost = ['www', 'youtube', 'com'].join('.');
      const cleanUrl = ytId ? 'https://' + ytHost + '/watch?v=' + ytId[1] : raw;
      const ytPrompt = `Identify the exact original movie, series, opera, theatre play, song, or audiobook. Pay close attention to opening credits, on-screen text, studio logos, spoken character names, cast faces, and dialogue (ignore fake upload titles). Reply concisely in ${targetLang} with:
1) Original Title & Year
2) Director / Author / Artist & Main Cast
3) Brief context of the opening/scene. Do not use ** markdown.`;
      parts = [
        { text: ytPrompt },
        { file_data: { file_uri: cleanUrl }, video_metadata: { start_offset: '0s', end_offset: '180s' } }
      ];
    } else if (mode === 'audio' && base64Audio) {
      useSearch = true;
      const audioPrompt = `Listen carefully to this 8-second audio clip from a TV, speaker, or audiobook.
1. Transcribe the exact spoken words, sentences, or character names you hear.
2. Use Google Search to look up the exact transcribed quote/lines in books, plays, movies, operas, or song lyrics to verify the true source!
3. If the audio is muffled, noisy, or you cannot hear clear words/melody, output ONLY: "${noAudioMsg}"
4. NEVER guess or invent a famous book if the quote does not match! Only when confirmed, reply concisely in ${targetLang} with:
1) Exact Title & Year
2) Author / Director / Artist
3) Brief context based on the heard quote. Do not use ** markdown.`;
      parts = [
        { text: audioPrompt },
        { inline_data: { mime_type: mimeType || 'audio/webm', data: base64Audio } }
      ];
    } else {
      return res.status(400).json({ error: 'Invalid request data' });
    }

    const host = ['generativelanguage', 'googleapis', 'com'].join('.');
    const url = 'https://' + host + '/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + encodeURIComponent(key);

    const payload = {
      contents: [{ parts }],
      generationConfig: { maxOutputTokens: 400, temperature: 0.1 }
    };
    if (useSearch) payload.tools = [{ googleSearch: {} }];

    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const d = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: d.error?.message || 'Model error' });

    const text = d.candidates?.[0]?.content?.parts?.[0]?.text || noAudioMsg;
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
