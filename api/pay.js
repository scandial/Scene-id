export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const token = (process.env.BOT_TOKEN || process.env.TELEGRAM_BOT_TOKEN || process.env.TG_BOT_TOKEN || '').trim();
  if (!token) return res.status(500).json({ error: 'Bot token missing in Vercel' });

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
    if (body.message) return res.status(200).json({ ok: true });

    const { plan } = body;
    const plans = {
      pack30: { title: 'CheckFilm Pack (30 searches)', desc: '30 movie & clip checks', amount: 50 },
      pro30: { title: 'CheckFilm PRO (30 days)', desc: 'Unlimited checks for 30 days', amount: 150 },
      sub30: { title: 'PRO Monthly Subscription', desc: 'Unlimited checks (renews every 30 days)', amount: 120, sub: true },
      gift_pack30: { title: 'Gift: +30 Checks', desc: 'Gift certificate for +30 checks', amount: 50 },
      gift_pro30: { title: 'Gift: 30 Days PRO', desc: 'Gift certificate for 30 days PRO', amount: 150 }
    };
    const item = plans[plan] || plans.pack30;
    const inv = {
      title: item.title,
      description: item.desc,
      payload: plan || 'pack30',
      currency: 'XTR',
      prices: [{ label: item.title, amount: item.amount }]
    };
    if (item.sub) inv.subscription_period = 2592000;

    const r = await fetch(tgApi + '/createInvoiceLink', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(inv)
    });
    const data = await r.json();
    if (!data.ok) return res.status(400).json({ error: data.description || 'Invoice error' });
    return res.status(200).json({ invoiceLink: data.result });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
