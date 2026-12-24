// Recherche de produits (images et prix) par SerpApi. Mêmes verrous que ai.js : compte connecté ou code de démonstration, limite mensuelle, appel depuis le site.
// Demande la variable d'environnement SERPAPI_KEY dans Netlify.
const SB_URL = 'https://fcalpkbcerzxcjleiuxy.supabase.co';
const SB_KEY = 'sb_publishable_k6DKWEfQyPfUjZ2VI1MgcQ_PpJQOKPB';
const json = (statusCode, body) => ({ statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const deny = (code, message) => json(code, { error: { message } });

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return deny(405, 'Méthode non autorisée');
  const h = event.headers || {};
  const host = h.host || h['x-forwarded-host'] || '';
  const ok = (u) => { try { return new URL(u).host === host; } catch (e) { return false; } };
  if (!host || !(ok(h.origin || '') || ok(h.referer || ''))) return deny(403, 'Accès refusé');
  if ((event.body || '').length > 2000) return deny(413, 'Requête trop volumineuse');
  try {
    const q = String(JSON.parse(event.body).q || '').trim().slice(0, 120);
    if (!q) return deny(400, 'Recherche vide');
    const auth = h.authorization || '';
    const code = h['x-demo-code'] || '';
    const account = auth.startsWith('Bearer ');
    if (!account && !code) return deny(401, 'Connectez-vous pour utiliser la recherche');
    if (!process.env.SERPAPI_KEY) return deny(503, "La recherche avec images et prix n'est pas encore activée");
    const c = await fetch(SB_URL + '/rest/v1/rpc/' + (account ? 'ai_consume' : 'ai_consume_demo'), { method: 'POST', headers: { apikey: SB_KEY, ...(account ? { Authorization: auth } : {}), 'content-type': 'application/json' }, body: JSON.stringify(account ? {} : { p_code: code }) });
    if (c.status === 401 || c.status === 403) return deny(401, 'Session expirée : reconnectez-vous');
    const left = c.ok ? await c.json().catch(() => null) : null;
    if (typeof left !== 'number') return deny(503, 'Service momentanément indisponible, réessayez');
    if (left === -2) return deny(401, 'Code de démonstration incorrect');
    if (left < 0) return deny(429, 'Limite de recherches atteinte pour ce mois-ci');
    const u = 'https://serpapi.com/search.json?' + new URLSearchParams({ engine: 'google_shopping', q, gl: 'fr', hl: 'fr', google_domain: 'google.fr', api_key: process.env.SERPAPI_KEY });
    const r = await fetch(u);
    const d = await r.json();
    if (!r.ok || (d.error && !d.shopping_results && !/any results/i.test(d.error))) return deny(502, 'La recherche a échoué, réessayez plus tard');
    const results = (d.shopping_results || []).slice(0, 12).map((x) => ({ titre: String(x.title || ''), prix: String(x.price || ''), vendeur: String(x.source || ''), img: String(x.thumbnail || ''), lien: String(x.product_link || x.link || '') }));
    return json(200, { results });
  } catch (e) {
    return deny(500, 'La recherche a échoué, réessayez');
  }
};
