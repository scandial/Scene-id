export default async function handler(req, res) {
  const q = String(req.query.q || '').trim().slice(0, 200);
  const tl = req.query.tl === 'en' ? 'en' : 'ru';
  if (!q) return res.status(400).end();

  try {
    const ttsHost = ['translate', 'google', 'com'].join('.');
    const url = 'https://' + ttsHost + '/translate_tts?ie=UTF-8&client=tw-ob&tl=' + tl + '&q=' + encodeURIComponent(q);
    const r = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' }
    });
    if (!r.ok) return res.status(502).end();
    const buf = Buffer.from(await r.arrayBuffer());
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(buf);
  } catch (e) {
    return res.status(500).end();
  }
}
