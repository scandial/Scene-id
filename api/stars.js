export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const token = (process.env.TG_TOKEN || '').trim();
  if (!token) return res.status(500).json({ error: 'TG_TOKEN missing' });

  try {
    const { plan } = req.body || {};
    let title = 'CheckFilm: +30 Checks';
    let description = 'Add 30 extra movie & audio checks';
    let payload = 'pack30';
    let amount = 50;
    let isSub = false;

    if (plan === 'pro30') {
      title = 'CheckFilm: 30 Days PRO';
      description = 'Unlimited movie & audio checks for 30 days (one-time)';
      payload = 'pro30';
      amount = 150;
    } else if (plan === 'sub30') {
      title = 'CheckFilm: Monthly PRO Subscription';
      description = 'Unlimited checks every month (auto-renews, cancel anytime)';
      payload = 'sub30';
      amount = 120;
      isSub = true;
    }

    const body = {
      title,
      description,
      payload,
      provider_token: '',
      currency: 'XTR',
      prices: [{ label: title, amount }]
    };
    if (isSub) body.subscription_period = 2592000;

    const tgUrl = 'https://' + ['api', 'telegram', 'org'].join('.') + '/bot' + token + '/createInvoiceLink';
    const r = await fetch(tgUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const d = await r.json();
    if (!d.ok) return res.status(400).json({ error: d.description || 'Invoice error' });
    return res.status(200).json({ invoiceLink: d.result });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
