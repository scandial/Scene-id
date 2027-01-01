export const config = { api: { bodyParser: { sizeLimit: '10mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY missing' });
  const auddToken = (process.env.AUDD_API_TOKEN || '').trim();

  const host = ['generativelanguage', 'googleapis', 'com'].join('.');
  const callModel = async (m, contents, useSearch = false) => {
    try {
      const url = 'https://' + host + '/v1beta/models/' + m + ':generateContent?key=' + encodeURIComponent(key);
      const payload = {
        contents,
        generationConfig: {
          maxOutputTokens: 1000,
          temperature: 0.1,
          thinkingConfig: { thinkingBudget: 0 }
        }
      };
      if (useSearch) payload.tools = [{ googleSearch: {} }];
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await r.json();
      const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      return { ok: r.ok && Boolean(txt), text: txt || '' };
    } catch (e) {
      return { ok: false, text: '' };
    }
  };

  try {
    const { mode, videoUrl, queryText, base64Audio, base64Image, mimeType, lang } = req.body || {};
    const ru = lang === 'ru';
    const targetLang = ru ? 'Russian' : 'English';
    const noAudioMsg = ru
      ? '🔇 Слишком тихо (если видео играет на этом же телефоне — Android блокирует микрофон; включите на ТВ/колонке, опишите голосом или нажмите «📷 По кадру»).'
      : '🔇 Too quiet (Android blocks mic from the same phone; play on TV/speaker, describe by voice, or tap "📷 By Frame").';

    const styleRule = `Write the ENTIRE response strictly in ${targetLang} (NEVER switch to English or mix Latin letters if ${targetLang} is Russian).
Style: engaging, warm, light cultural essay (NOT a dry encyclopedia).
Format strictly WITHOUT numbered lists (no 1), 2), 3)), bullets, or ** markdown:
First line: Exact Title & Year (with a fitting emoji like 🎬, 🎵, 📖 or 🎭).
Second line: Author / Director / Artist & Key Performers.
Blank line, then 2-3 complete, vivid sentences about the story, scene, or music.`;

    if (mode === 'image' && base64Image) {
      const imgPrompt = `Identify the exact movie, series, theatre play, opera, concert, TV program, or book shown in this frame/screenshot.
Read all visible titles, subtitles, and overlays carefully, and examine actors' faces, costumes, and setting.
NEVER invent fake movie titles or years.
${styleRule}`;

      const parts = [
        { text: imgPrompt },
        { inline_data: { mime_type: mimeType || 'image/jpeg', data: base64Image } }
      ];

      for (const attempt of [['gemini-3.5-flash', false], ['gemini-3.5-flash', true], ['gemini-3.5-flash-lite', false]]) {
        const resI = await callModel(attempt[0], [{ parts }], attempt[1]);
        if (resI.ok) return res.status(200).json({ text: resI.text });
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
            meta = `Exact Video Title: "${od.title}", Channel: "${od.author_name}".\n`;
          }
        } catch (e) {}
      }

      const prompt = `${meta}User query: "${inputStr}"
Identify the exact book, short story, movie, series, opera, play, or song referenced above.
${styleRule}`;

      const attempts = meta
        ? [['gemini-3.5-flash', false], ['gemini-3.5-flash-lite', false]]
        : [['gemini-3.5-flash', true], ['gemini-3.5-flash', false], ['gemini-3.5-flash-lite', false]];

      for (const attempt of attempts) {
        const resM = await callModel(attempt[0], [{ parts: [{ text: prompt }] }], attempt[1]);
        if (resM.ok) return res.status(200).json({ text: resM.text });
      }
      return res.status(503).json({ error: 'Service temporarily busy, try again' });
    }

    if (mode === 'audio' && base64Audio) {
      if (auddToken) {
        try {
          const form = new URLSearchParams();
          form.append('api_token', auddToken);
          form.append('audio', base64Audio);
          form.append('return', 'apple_music,spotify');
          const ar = await fetch('https://audd.io', { method: 'POST', body: form });
          const ad = await ar.json();
          if (ad.status === 'success' && ad.result) {
            const r = ad.result;
            const infoPrompt = `Exact recognized track: "${r.title}" by "${r.artist}" (Album: "${r.album || ''}", Release date: "${r.release_date || ''}").
Check if this track is featured in any movie, series, or show.
${styleRule}`;
            for (const m of ['gemini-3.5-flash', 'gemini-3.5-flash-lite']) {
              const resT = await callModel(m, [{ parts: [{ text: infoPrompt }] }], false);
              if (resT.ok) return res.status(200).json({ text: resT.text });
            }
          }
        } catch (e) {}
      }

      const audioPrompt = `Listen carefully to this audio (music, song, TV dialogue, audiobook, or user's voice description).
1. ONLY if the recording is completely silent (zero sound), output ONLY: "${noAudioMsg}"
2. Identify the exact song, artist, soundtrack, movie, book, or play you hear (or that the user describes).
${styleRule}`;

      const parts = [
        { text: audioPrompt },
        { inline_data: { mime_type: mimeType || 'audio/webm', data: base64Audio } }
      ];

      for (const m of ['gemini-3.5-flash', 'gemini-3.5-flash-lite']) {
        const resA = await callModel(m, [{ parts }], false);
        if (resA.ok) return res.status(200).json({ text: resA.text });
      }
      return res.status(503).json({ error: 'Service temporarily busy, try again' });
    }

    return res.status(400).json({ error: 'Invalid request data' });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
