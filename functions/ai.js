// Proxy IA (lecture de devis et de tickets). Verrouillé : compte connecté obligatoire, limite mensuelle par compte, appel depuis le site, modèle imposé, tailles plafonnées.
const MODEL = 'claude-sonnet-4-6';
const MAX_TOKENS = 4000;
// Adresse et clé publiques Supabase (les mêmes que dans index.html)
const SB_URL = 'https://fcalpkbcerzxcjleiuxy.supabase.co';
const SB_KEY = 'sb_publishable_k6DKWEfQyPfUjZ2VI1MgcQ_PpJQOKPB';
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
    // Vérifie la connexion (ou le code de démonstration) et compte la lecture.
    const auth = h.authorization || '';
    const code = h['x-demo-code'] || '';
    const account = auth.startsWith('Bearer ');
    if (!account && !code) return deny(401, 'Connectez-vous pour utiliser la lecture par IA');
    let q;
    try {
      q = await fetch(SB_URL + '/rest/v1/rpc/' + (account ? 'ai_consume' : 'ai_consume_demo'), { method: 'POST', headers: { apikey: SB_KEY, ...(account ? { Authorization: auth } : {}), 'content-type': 'application/json' }, body: JSON.stringify(account ? {} : { p_code: code }) });
    } catch (e) { return deny(503, 'Service momentanément indisponible, réessayez'); }
    if (q.status === 401 || q.status === 403) return deny(401, 'Session expirée : reconnectez-vous');
    const left = q.ok ? await q.json().catch(() => null) : null;
    if (typeof left !== 'number') return deny(503, 'Service momentanément indisponible, réessayez');
    if (left === -2) return deny(401, 'Code de démonstration incorrect');
    if (left < 0) return deny(429, 'Limite de lectures IA atteinte pour ce mois-ci');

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
