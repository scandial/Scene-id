export default async function handler(req, res) {
  const token = (process.env.BOT_TOKEN || '').trim();
  const host = ['api', 'telegram', 'org'].join('.');
  const tg = 'https://' + host + '/bot' + token;
  const b = req.body || {};

  if (b.pre_checkout_query) {
    await fetch(tg + '/answerPreCheckoutQuery', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pre_checkout_query_id: b.pre_checkout_query.id, ok: true })
    });
    return res.status(200).json({ ok: true });
  }
  if (b.message) return res.status(200).json({ ok: true });

  const isSub = b.plan === 'pro30';
  const r = await fetch(tg + '/createInvoiceLink', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: isSub ? 'CheckFilm PRO (30 days)' : 'CheckFilm Pack (30 checks)',
      description: isSub ? '30 days unlimited access' : '30 movie checks',
      payload: b.plan || 'pack30',
      currency: 'XTR',
      prices: [{ label: 'Access', amount: isSub ? 150 : 50 }]
    })
  });
  const d = await r.json();
  if (!d.ok) return res.status(400).json({ error: d.description });
  return res.status(200).json({ invoiceLink: d.result });
}
