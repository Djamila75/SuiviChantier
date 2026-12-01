// Proxy IA en streaming : la réponse arrive au fil de l'eau, ce qui évite la coupure à 26 s des fonctions classiques.
export default async (req) => {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405 });
  let body;
  try { body = await req.json(); } catch (e) { return new Response(JSON.stringify({ error: { message: 'Requête invalide' } }), { status: 400 }); }
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': Netlify.env.get('ANTHROPIC_API_KEY') || '',
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: body.model || 'claude-sonnet-4-6',
      max_tokens: Math.min(body.max_tokens || 3500, 8000),
      messages: body.messages,
      ...(body.tools ? { tools: body.tools } : {}),
      ...(body.tool_choice ? { tool_choice: body.tool_choice } : {}),
      stream: true
    })
  });
  return new Response(r.body, {
    status: r.status,
    headers: { 'content-type': r.headers.get('content-type') || 'text/event-stream', 'cache-control': 'no-cache' }
  });
};

export const config = { path: '/api/stream' };
