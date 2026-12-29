export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const token = (process.env.BOT_TOKEN || '').trim();
  if (!token) return res.status(500).json({ error: 'BOT_TOKEN missing in Vercel' });

  const { plan } = req.body || {};
  const plans = {
    pack30: { title: '+30 Checks', desc: '30 movie & sound checks in CheckFilm', amount: 50, payload: 'pack30' },
    pro30: { title: '30 Days PRO', desc: 'Unlimited checks for 30 days', amount: 150, payload: 'pro30' },
    sub30: { title: 'PRO Monthly Subscription', desc: 'Unlimited checks (auto-renews every 30 days)', amount: 120, payload: 'sub30', sub: true },
    gift_pack30: { title: 'Gift: +30 Checks', desc: 'Gift certificate for +30 checks', amount: 50, payload: 'gift_pack30' },
    gift_pro30: { title: 'Gift: 30 Days PRO', desc: 'Gift certificate for 30 days of PRO', amount: 150, payload: 'gift_pro30' }
  };

  const item = plans[plan] || plans.pack30;
  const body = {
    title: item.title,
    description: item.desc,
    payload: item.payload,
    currency: 'XTR',
    prices: [{ label: item.title, amount: item.amount }]
  };
  if (item.sub) body.subscription_period = 2592000;

  try {
    const host = ['api', 'telegram', 'org'].join('.');
    const r = await fetch('https://' + host + '/bot' + token + '/createInvoiceLink', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const d = await r.json();
    if (!d.ok) return res.status(400).json({ error: d.description || 'Telegram API error' });
    return res.status(200).json({ invoiceLink: d.result });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
