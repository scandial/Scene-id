export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const token = process.env.BOT_TOKEN;
  if (!token) return res.status(500).json({ error: 'BOT_TOKEN not set' });

  const body = req.body || {};
  const tgApi = 'https://' + ['api', 'telegram', 'org'].join('.') + '/bot' + token;

  try {
    if (body.pre_checkout_query) {
      await fetch(tgApi + '/answerPreCheckoutQuery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pre_checkout_query_id: body.pre_checkout_query.id, ok: true })
      });
      return res.status(200).json({ ok: true });
    }

    if (body.message) {
      return res.status(200).json({ ok: true });
    }

    const { plan } = body;
    const isSub = plan === 'pro30';
    const invoicePayload = {
      title: isSub ? 'CheckFilm PRO (30 days Unlimited)' : 'CheckFilm Pack (30 searches)',
      description: isSub ? 'Up to 50 movie & clip checks per day for 30 days' : '30 movie & clip checks (never expire)',
      payload: isSub ? 'pro30' : 'pack30',
      currency: 'XTR',
      prices: [{ label: isSub ? '30 Days PRO' : '30 Checks', amount: isSub ? 150 : 50 }]
    };

    const r = await fetch(tgApi + '/createInvoiceLink', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(invoicePayload)
    });
    const data = await r.json();
    if (!data.ok) return res.status(400).json({ error: data.description || 'Invoice error' });

    return res.status(200).json({ invoiceLink: data.result });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
