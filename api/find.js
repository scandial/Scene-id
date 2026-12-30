export const config = { api: { bodyParser: { sizeLimit: '10mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY missing' });

  const host = ['generativelanguage', 'googleapis', 'com'].join('.');
  const callModel = async (m, contents, useSearch = false) => {
    const url = 'https://' + host + '/v1beta/models/' + m + ':generateContent?key=' + encodeURIComponent(key);
    const payload = {
      contents,
      generationConfig: { maxOutputTokens: 400, temperature: 0.0, thinkingConfig: { thinkingLevel: 'low' } }
    };
    if (useSearch) payload.tools = [{ googleSearch: {} }];
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    return { ok: r.ok, status: r.status, data: await r.json() };
  };

  try {
    const { mode, videoUrl, base64Audio, mimeType, lang } = req.body || {};
    const ru = lang === 'ru';
    const targetLang = ru ? 'Russian' : 'English';
    const noAudioMsg = ru
      ? '🔇 Звук не услышан (если звук играет на этом же телефоне — Android блокирует микрофон; включите на ТВ/колонке или нажмите «Слушать 15 сек»).'
      : '🔇 No audio heard (Android blocks mic from the same phone; play on TV/speaker or tap "Listen 15s").';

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
1. Use the title/channel above AND the video content to verify the true original work (ignore fake clickbait titles).
2. Reply concisely in ${targetLang} with:
1) Exact Original Title & Year
2) Author / Poet / Director / Artist
3) Brief context. Do not use ** markdown.`;

      const parts = meta
        ? [{ text: ytPrompt }]
        : [{ text: ytPrompt }, { file_data: { file_uri: cleanUrl }, video_metadata: { start_offset: '10s', end_offset: '70s' } }];

      for (const m of ['gemini-3.5-flash', 'gemini-3.5-flash-lite']) {
        const resM = await callModel(m, [{ parts }], Boolean(meta));
        if (resM.ok) return res.status(200).json({ text: resM.data.candidates?.[0]?.content?.parts?.[0]?.text || noAudioMsg });
      }
      return res.status(503).json({ error: 'Service temporarily busy, try again' });
    }

    if (mode === 'audio' && base64Audio) {
      const audioParts = [
        { text: 'Transcribe verbatim the exact spoken words, lyrics, verses, or character names heard in this audio. If silent or unintelligible, reply ONLY: SILENT' },
        { inline_data: { mime_type: mimeType || 'audio/webm', data: base64Audio } }
      ];

      let transcript = '';
      for (const m of ['gemini-3.5-flash', 'gemini-3.5-flash-lite']) {
        const tr = await callModel(m, [{ parts: audioParts }], false);
        if (tr.ok) {
          transcript = (tr.data.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
          break;
        }
      }

      if (!transcript || transcript === 'SILENT') return res.status(200).json({ text: noAudioMsg });

      const verifyPrompt = `Heard quote/lyrics: "${transcript}"
Use Google Search to find the exact song, book, story, poem, movie, opera, or play matching these exact words (including 2025-2026 releases).
Reply concisely in ${targetLang} with:
1) Exact Title & Year
2) Artist / Author / Poet / Director
3) Brief context or recognized lines. Do not use ** markdown.`;

      const searchRes = await callModel('gemini-3.5-flash', [{ parts: [{ text: verifyPrompt }] }], true);
      if (searchRes.ok) {
        return res.status(200).json({ text: searchRes.data.candidates?.[0]?.content?.parts?.[0]?.text || noAudioMsg });
      }
      const fallbackRes = await callModel('gemini-3.5-flash-lite', [{ parts: [{ text: verifyPrompt }] }], false);
      return res.status(200).json({ text: fallbackRes.data.candidates?.[0]?.content?.parts?.[0]?.text || noAudioMsg });
    }

    return res.status(400).json({ error: 'Invalid request data' });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
