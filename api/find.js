export const config = { api: { bodyParser: { sizeLimit: '10mb' } } };

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return res.status(500).json({ error: 'GEMINI_API_KEY missing' });

  try {
    const { mode, videoUrl, base64Audio, mimeType, lang } = req.body || {};
    const targetLang = lang === 'ru' ? 'Russian' : 'English';
    const strictRule = `STRICT RULE: Analyze the actual audio/video deeply. Find the true original author, composer, director, writer, comedian, or artist. Identify whether it is a movie, TV series, stand-up comedy, theatre play, opera, song, or audiobook. Reply clearly in ${targetLang} with: 1) Original Title & Year, 2) Author / Composer / Director / Artist & Performers, 3) Scene / Aria / Chapter context. Do not use ** markdown.`;

    let parts = [];
    if (mode === 'youtube' && videoUrl) {
      parts = [
        { text: `Identify the exact work and original author in this video/audio. ${strictRule}` },
        { file_data: { file_uri: videoUrl }, video_metadata: { start_offset: '120s', end_offset: '180s' } }
      ];
    } else if (mode === 'audio' && base64Audio) {
      parts = [
        { text: `Listen closely to this audio. First transcribe spoken words, quotes, jokes, or lyrics, then identify the exact original work and author. ${strictRule}` },
        { inline_data: { mime_type: mimeType || 'audio/webm', data: base64Audio } }
      ];
    } else {
      return res.status(400).json({ error: 'Invalid request data' });
    }

    const host = ['generativelanguage', 'googleapis', 'com'].join('.');
        const url = 'https://' + host + '/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + encodeURIComponent(key);
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts }] })
    });
    const d = await r.json();
    if (!r.ok) return res.status(r.status).json({ error: d.error?.message || 'Gemini error' });
    const text = d.candidates?.[0]?.content?.parts?.[0]?.text || 'No match found';
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
