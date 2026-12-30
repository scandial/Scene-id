export const config = { api: { bodyParser: { sizeLimit: '10mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY missing' });

  const host = ['generativelanguage', 'googleapis', 'com'].join('.');
  const callModel = async (m, contents) => {
    const url = 'https://' + host + '/v1beta/models/' + m + ':generateContent?key=' + encodeURIComponent(key);
    const payload = {
      contents,
      generationConfig: { maxOutputTokens: 450, temperature: 0.2, thinkingConfig: { thinkingLevel: 'low' } }
    };
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    return { ok: r.ok, data: await r.json() };
  };

  try {
    const { mode, videoUrl, queryText, base64Audio, base64Image, mimeType, lang } = req.body || {};
    const ru = lang === 'ru';
    const targetLang = ru ? 'Russian' : 'English';
    const noAudioMsg = ru
      ? '🔇 Слишком тихо (если видео играет на этом же телефоне — Android блокирует микрофон; включите на ТВ/колонке, опишите голосом или нажмите «📷 По кадру»).'
      : '🔇 Too quiet (Android blocks mic from the same phone; play on TV/speaker, describe by voice, or tap "📷 By Frame").';

    const styleRule = `Reply in ${targetLang} in an engaging, light, entertaining cultural style (NOT a dry encyclopedia).
Format strictly WITHOUT any numbered lists (do NOT write 1), 2), 3)), bullets, or ** markdown:
First line: Exact Title & Year (with a fitting emoji like 🎬, 🎵, 📖 or 🎭).
Second line: Director / Author / Artist & Key Cast.
Blank line, then 2-3 lively, atmospheric sentences about the scene, music, or creation story.`;

    if (mode === 'image' && base64Image) {
      const imgPrompt = `Identify the exact movie, series, theatre play, opera, book cover, or music video shown in this frame/screenshot.
Pay close attention to actors' faces, costumes, setting, subtitles, and overlays.
${styleRule}`;

      const parts = [
        { text: imgPrompt },
        { inline_data: { mime_type: mimeType || 'image/jpeg', data: base64Image } }
      ];

      for (const m of ['gemini-3.5-flash', 'gemini-3.5-flash-lite']) {
        const resI = await callModel(m, [{ parts }]);
        if (resI.ok) return res.status(200).json({ text: resI.data.candidates?.[0]?.content?.parts?.[0]?.text || '' });
      }
      return res.status(503).json({ error: 'Service temporarily busy, try again' });
    }

    const inputStr = String(queryText || videoUrl || '').trim();
    const isUrl = /^https?:\/\//i.test(inputStr);

    if ((mode === 'text' || mode === 'youtube') && inputStr) {
      let meta = '';
      if (isUrl) {
        const raw = (inputStr.match(/https?:\/\/[^\s]+/) || [inputStr])[0];
        const ytId = raw.match(/(?:youtu\.be\/|v=|\/shorts\/)([a-zA-Z0-9_-]{11})/);
        const ytHost = ['www', 'youtube', 'com'].join('.');
        const cleanUrl = ytId ? 'https://' + ytHost + '/watch?v=' + ytId[1] : raw;
        try {
          const oe = await fetch('https://' + ytHost + '/oembed?url=' + encodeURIComponent(cleanUrl) + '&format=json');
          if (oe.ok) {
            const od = await oe.json();
            meta = `YouTube Title: "${od.title}", Channel: "${od.author_name}".\n`;
          }
        } catch (e) {}
      }

      const prompt = `${meta}User query: "${inputStr}"
Identify the exact movie, series, book, story, poem, opera, theatre play, or song.
${styleRule}`;

      for (const m of ['gemini-3.5-flash', 'gemini-3.5-flash-lite']) {
        const resM = await callModel(m, [{ parts: [{ text: prompt }] }]);
        if (resM.ok) return res.status(200).json({ text: resM.data.candidates?.[0]?.content?.parts?.[0]?.text || noAudioMsg });
      }
      return res.status(503).json({ error: 'Service temporarily busy, try again' });
    }

    if (mode === 'audio' && base64Audio) {
      const audioPrompt = `Listen carefully to this audio (music, soundtrack, song, TV dialogue, audiobook, or user's voice description).
1. ONLY if the recording is completely dead silent (zero sound/blocked mic), output ONLY: "${noAudioMsg}"
2. Identify the music, soundtrack, song, movie, series, book, poem, opera, or play you hear (or that the user describes). If it is music or a soundtrack, mention BOTH the track/composer AND the movie/show where it is famously used.
${styleRule}`;

      const parts = [
        { text: audioPrompt },
        { inline_data: { mime_type: mimeType || 'audio/webm', data: base64Audio } }
      ];

      for (const m of ['gemini-3.5-flash', 'gemini-3.5-flash-lite']) {
        const resA = await callModel(m, [{ parts }]);
        if (resA.ok) return res.status(200).json({ text: resA.data.candidates?.[0]?.content?.parts?.[0]?.text || noAudioMsg });
      }
      return res.status(503).json({ error: 'Service temporarily busy, try again' });
    }

    return res.status(400).json({ error: 'Invalid request data' });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
