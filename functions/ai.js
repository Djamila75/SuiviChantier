// Proxy IA (lecture de devis et de tickets). Verrouillé : appelable seulement depuis le site, modèle imposé, tailles plafonnées.
const MODEL = 'claude-sonnet-4-6';
const MAX_TOKENS = 4000;
const deny = (statusCode, message) => ({ statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ error: { message } }) });

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return deny(405, 'Méthode non autorisée');
  const h = event.headers || {};
  const host = h.host || h['x-forwarded-host'] || '';
  const origin = h.origin || '';
  const referer = h.referer || '';
  const ok = (u) => { try { return new URL(u).host === host; } catch (e) { return false; } };
  if (!host || !(ok(origin) || ok(referer))) return deny(403, 'Accès refusé');
  if ((event.body || '').length > 9 * 1024 * 1024) return deny(413, 'Requête trop volumineuse');

  try {
    const body = JSON.parse(event.body);
    if (!Array.isArray(body.messages) || body.messages.length !== 1 || body.messages[0].role !== 'user') return deny(400, 'Requête invalide');
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: Math.min(parseInt(body.max_tokens, 10) || 2000, MAX_TOKENS),
        messages: body.messages
      })
    });
    const data = await response.json();
    return { statusCode: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) };
  } catch (err) {
    return deny(500, err.message);
  }
};
