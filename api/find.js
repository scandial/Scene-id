export const config = { api: { bodyParser: { sizeLimit: '10mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY missing' });

  const host = ['generativelanguage', 'googleapis', 'com'].join('.');
  const callModel = async (m, contents, temp = 0.6) => {
    const url = 'https://' + host + '/v1beta/models/' + m + ':generateContent?key=' + encodeURIComponent(key);
    const payload = {
      contents,
      generationConfig: { maxOutputTokens: 650, temperature: temp, thinkingConfig: { thinkingLevel: 'low' } }
    };
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    return { ok: r.ok, data: await r.json() };
  };

  try {
    const { mode, videoUrl, queryText, base64Audio, mimeType, lang } = req.body || {};
    const ru = lang === 'ru';
    const targetLang = ru ? 'Russian' : 'English';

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
1. If this matches a real movie, series, book, story, poem, opera, theatre play, or song, identify it accurately and write a lively, witty cultural essay (4-6 sentences) about its creation, atmosphere, and hidden details.
2. If the query is vague, playful, or not a specific title, NEVER say "not found" or "I don't know"! Instead, immediately invent a witty, atmospheric short literary/cinematic sketch or theatrical anecdote inspired by their words (starting with "🎭 Театральная импровизация:" in Russian or "🎭 Theatrical Improvisation:" in English).
Reply in ${targetLang}. Do not use ** or ### markdown.`;

      for (const m of ['gemini-3.5-flash', 'gemini-3.5-flash-lite']) {
        const resM = await callModel(m, [{ parts: [{ text: prompt }] }], 0.65);
        if (resM.ok) return res.status(200).json({ text: resM.data.candidates?.[0]?.content?.parts?.[0]?.text || '' });
      }
      return res.status(503).json({ error: 'Service temporarily busy, try again' });
    }

    if (mode === 'audio' && base64Audio) {
      const audioPrompt = `Listen to this audio clip (user's voice, TV dialogue, music, or room ambience).
1. If you recognize a real movie, series, book, poem, opera, play, or song from clear words/melody, name it accurately and write a lively, witty cultural essay (4-6 sentences) with behind-the-scenes facts.
2. If the sound is an unclear snippet, random phrase, music without lyrics, or silence/ambience, NEVER say "not found", "cannot hear", or invent a fake real movie! Instead, start with "🎭 Театральная импровизация по мотивам эфира:" (or "🎭 Theatrical Improvisation:" in English) and compose a witty, charming, ironic short cultural sketch / backstage anecdote (4-6 sentences) inspired by whatever mood, words, or rhythm you caught.
Reply in ${targetLang}. Do not use ** or ### markdown.`;

      const parts = [
        { text: audioPrompt },
        { inline_data: { mime_type: mimeType || 'audio/webm', data: base64Audio } }
      ];

      for (const m of ['gemini-3.5-flash', 'gemini-3.5-flash-lite']) {
        const resA = await callModel(m, [{ parts }], 0.75);
        if (resA.ok) return resA.status(200).json({ text: resA.data.candidates?.[0]?.content?.parts?.[0]?.text || '' });
      }
      return res.status(503).json({ error: 'Service temporarily busy, try again' });
    }

    return res.status(400).json({ error: 'Invalid request data' });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
