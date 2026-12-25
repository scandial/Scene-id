export default async function handler(req, res) {
  const key = (process.env.OPENROUTER_API_KEY || '').trim();
  const { mode, videoUrl, base64Audio, lang } = req.body || {};
  const content = [];

  if (mode === 'youtube') {
    let title = '';
    try {
      const oe = await fetch('https://' + ['www', 'youtube', 'com'].join('.') + '/oembed?format=json&url=' + encodeURIComponent(videoUrl), { signal: AbortSignal.timeout(2000) });
      if (oe.ok) title = (await oe.json()).title || '';
    } catch (e) {}
    content.push({ type: 'text', text: `YouTube title: "${title}", link: ${videoUrl}. Uploaders often use fake clickbait titles. Identify the REAL movie or TV series, year, actors, and plot. Reply strictly in language ISO "${lang || 'ru'}".` });
  } else {
    content.push({ type: 'input_audio', input_audio: { data: base64Audio, format: 'wav' } });
    content.push({ type: 'text', text: `Identify the movie or TV show from this audio, year, actors, and scene. Reply strictly in language ISO "${lang || 'ru'}".` });
  }

  const r = await fetch('https://' + ['openrouter', 'ai'].join('.') + '/api/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      models: [
        'google/gemma-4-26b-a4b-it:free',
        'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
        'nvidia/nemotron-3-ultra-550b-a55b:free'
      ],
      messages: [{ role: 'user', content }]
    })
  });
  const d = await r.json();
  if (!r.ok) return res.status(400).json({ error: d.error?.message || 'API error' });
  return res.status(200).json({ text: d.choices?.[0]?.message?.content || 'No result' });
}
