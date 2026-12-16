// Proxy IA en streaming : la réponse arrive au fil de l'eau, ce qui évite la coupure à 26 s des fonctions classiques.
// Verrouillé : uniquement appelable depuis le site lui-même, modèle imposé, taille de requête et de réponse plafonnées.
const MODEL = 'claude-sonnet-4-6';
const MAX_TOKENS = 8000;
const MAX_BODY = 9 * 1024 * 1024; // 9 Mo (photos comprises)
const ALLOWED_TOOLS = ['devis', 'fournisseur', 'produit'];

const deny = (status, message) =>
  new Response(JSON.stringify({ error: { message } }), { status, headers: { 'content-type': 'application/json' } });

export default async (req) => {
  if (req.method !== 'POST') return deny(405, 'Méthode non autorisée');
  const self = new URL(req.url).origin;
  const origin = req.headers.get('origin') || '';
  const referer = req.headers.get('referer') || '';
  if (origin !== self && !referer.startsWith(self + '/')) return deny(403, 'Accès refusé');
  const len = parseInt(req.headers.get('content-length') || '0', 10);
  if (len > MAX_BODY) return deny(413, 'Requête trop volumineuse');

  let body;
  try { body = await req.json(); } catch (e) { return deny(400, 'Requête invalide'); }
  if (!Array.isArray(body.messages) || body.messages.length !== 1 || body.messages[0].role !== 'user') return deny(400, 'Requête invalide');
  if (body.tools && !(Array.isArray(body.tools) && body.tools.length === 1 && ALLOWED_TOOLS.includes(body.tools[0]?.name))) return deny(400, 'Outil non autorisé');

  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': Netlify.env.get('ANTHROPIC_API_KEY') || '',
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: Math.min(parseInt(body.max_tokens, 10) || 4000, MAX_TOKENS),
      messages: body.messages,
      ...(body.tools ? { tools: body.tools, tool_choice: { type: 'tool', name: body.tools[0].name } } : {}),
      stream: true
    })
  });
  return new Response(r.body, {
    status: r.status,
    headers: { 'content-type': r.headers.get('content-type') || 'text/event-stream', 'cache-control': 'no-cache' }
  });
};

export const config = { path: '/api/stream' };
