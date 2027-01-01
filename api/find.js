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
          maxOutputTokens: 450,
          temperature: 0.1
        }
      };
      if (useSearch) payload.tools = [{ googleSearch: {} }];
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8500)
      });
      const data = await r.json();
      const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      return { ok: r.ok && Boolean(txt), text: txt || '', err: data?.error?.message || '' };
    } catch (e) {
      return { ok: false, text: '', err: e.message };
    }
  };

  try {
    const { mode, videoUrl, queryText, base64Audio, base64Image, mimeType, lang } = req.body || {};
    const ru = lang === 'ru';
    const targetLang = ru ? 'Russian' : 'English';
    const noAudioMsg = ru
      ? '🔇 Слишком тихо или не удалось распознать музыку (попробуйте поднести ближе к динамику, описать голосом или нажать «📷 По кадру»).'
      : '🔇 Too quiet or track not recognized (move closer to speaker, describe by voice, or tap "📷 By Frame").';

    const styleRule = `Write the ENTIRE response strictly in ${targetLang} (NEVER switch to English or mix Latin letters if ${targetLang} is Russian).
Style: engaging, warm, light cultural essay (NOT a dry encyclopedia).
Format strictly WITHOUT numbered lists (no 1), 2), 3)), bullets, or ** markdown:
First line: Exact Title & Year (with a fitting emoji like 🎬, 🎵, 📖 or 🎭).
Second line: Author / Director / Artist & Key Performers.
Blank line, then 2-3 complete, vivid sentences about the story, scene, or music.`;

    if (mode === 'image' && base64Image) {
      const imgPrompt = `Identify the exact movie, series, TV show, theatre play, opera, concert, or book shown in this frame/screenshot.
Read all visible titles, hashtags, channel logos, and subtitles carefully, and examine actors' faces and setting.
NEVER invent fake titles or years.
${styleRule}`;

      const parts = [
        { text: imgPrompt },
        { inline_data: { mime_type: mimeType || 'image/jpeg', data: base64Image } }
      ];

      let lastErr = '';
      for (const m of ['gemini-3.5-flash-lite', 'gemini-3.5-flash']) {
        const resI = await callModel(m, [{ parts }], false);
        if (resI.ok) return res.status(200).json({ text: resI.text });
        lastErr = resI.err;
      }
      return res.status(503).json({ error: lastErr || 'Service temporarily busy, try again' });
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
          const oe = await fetch('https://' + ytHost + '/oembed?url=' + encodeURIComponent(cleanUrl) + '&format=json', { signal: AbortSignal.timeout(3000) });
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
        ? [['gemini-3.5-flash-lite', false], ['gemini-3.5-flash', false]]
        : [['gemini-3.5-flash', true], ['gemini-3.5-flash-lite', false]];

      let lastErr = '';
      for (const attempt of attempts) {
        const resM = await callModel(attempt[0], [{ parts: [{ text: prompt }] }], attempt[1]);
        if (resM.ok) return res.status(200).json({ text: resM.text });
        lastErr = resM.err;
      }
      return res.status(503).json({ error: lastErr || 'Service temporarily busy, try again' });
    }

    if (mode === 'audio' && base64Audio) {
      let auddNote = '';
      if (auddToken) {
        try {
          const buf = Buffer.from(base64Audio, 'base64');
          const cleanMime = (mimeType || 'audio/webm').split(';')[0];
          const ext = cleanMime.includes('mp4') || cleanMime.includes('m4a') ? 'mp4' : 'webm';
          const boundary = '----CheckFilmBoundary' + Date.now();
          const head = Buffer.from(
            `--${boundary}\r\nContent-Disposition: form-data; name="api_token"\r\n\r\n${auddToken}\r\n` +
            `--${boundary}\r\nContent-Disposition: form-data; name="return"\r\n\r\napple_music,spotify\r\n` +
            `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="audio.${ext}"\r\nContent-Type: ${cleanMime}\r\n\r\n`
          );
          const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
          const multipartBody = Buffer.concat([head, buf, tail]);

          const ar = await fetch('https://audd.io', {
            method: 'POST',
            headers: { 'Content-Type': `multipart/form-data; boundary=${boundary}` },
            body: multipartBody,
            signal: AbortSignal.timeout(6500)
          });
          const ad = await ar.json();
          if (ad.status === 'success' && ad.result) {
            const r = ad.result;
            const infoPrompt = `Recognized audio track: "${r.title}" by "${r.artist}" (Album: "${r.album || ''}", Release date: "${r.release_date || ''}").
Use Google Search to verify this exact song and check if it is featured in any movie, series, or TV show.
${styleRule}`;
            const resT = await callModel('gemini-3.5-flash-lite', [{ parts: [{ text: infoPrompt }] }], true);
            if (resT.ok) return res.status(200).json({ text: resT.text });
            return res.status(200).json({ text: `🎵 ${r.title}\n${r.artist}` });
          } else if (ad.error) {
            auddNote = ` [AudD: ${ad.error.error_message || ad.error.error_code}]`;
          }
        } catch (e) {
          auddNote = ` [AudD err: ${e.message}]`;
        }
      } else {
        auddNote = ' [No AUDD_API_TOKEN]';
      }

      const audioPrompt = `Listen carefully to this audio (voice description, TV dialogue, audiobook, or music).
1. ONLY if the recording is completely silent, unclear noise, or you are NOT 100% sure of the exact real song/movie, output ONLY: "${noAudioMsg}${auddNote}"
2. NEVER guess or invent fake song titles or artists! Only answer if you clearly hear a spoken description, dialogue, or an unmistakable famous work.
${styleRule}`;

      const parts = [
        { text: audioPrompt },
        { inline_data: { mime_type: (mimeType || 'audio/webm').split(';')[0], data: base64Audio } }
      ];

      let lastErr = '';
      for (const m of ['gemini-3.5-flash-lite', 'gemini-3.5-flash']) {
        const resA = await callModel(m, [{ parts }], false);
        if (resA.ok) return res.status(200).json({ text: resA.text });
        lastErr = resA.err;
      }
      return res.status(503).json({ error: lastErr || 'Service temporarily busy, try again' });
    }

    return res.status(400).json({ error: 'Invalid request data' });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
