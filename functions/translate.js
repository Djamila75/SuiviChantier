// Traduction de l'interface. Ne reçoit que des numéros dans la liste fixe i18n-textes.json : aucune saisie d'utilisateur ne passe ici.
const TEXTES = require('../i18n-textes.json');
const LANGUES = { en: 'anglais', ar: 'arabe', es: 'espagnol', de: 'allemand', pt: 'portugais du Brésil', zh: 'chinois simplifié', tr: 'turc' };
const memoire = {};
const rep = (statusCode, corps) => ({ statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corps) });

exports.handler = async function (event) {
  if (event.httpMethod !== 'POST') return rep(405, { error: 'Méthode non autorisée' });
  const h = event.headers || {};
  const host = h.host || h['x-forwarded-host'] || '';
  const ok = (u) => { try { return new URL(u).host === host; } catch (e) { return false; } };
  if (!host || !(ok(h.origin) || ok(h.referer))) return rep(403, { error: 'Accès refusé' });
  let body; try { body = JSON.parse(event.body); } catch (e) { return rep(400, { error: 'Requête invalide' }); }
  const { lang, ids } = body || {};
  if (!LANGUES[lang] || !Array.isArray(ids) || !ids.length || ids.length > 40 || !ids.every((i) => Number.isInteger(i) && TEXTES[i] !== undefined)) return rep(400, { error: 'Requête invalide' });
  const manquants = ids.filter((i) => memoire[lang + i] === undefined);
  if (manquants.length) {
    const textes = manquants.map((i) => TEXTES[i]);
    if (textes.join('').length > 14000) return rep(413, { error: 'Requête trop volumineuse' });
    try {
      const r = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({
          model: 'claude-haiku-4-5-20251001', max_tokens: 6000,
          system: `Tu traduis en ${LANGUES[lang]} les textes d'une application de suivi de chantier et de devis pour artisans français. Tu reçois un objet JSON numéroté. Réponds uniquement par un objet JSON avec les mêmes numéros, chaque valeur étant traduite. Garde exactement les marques ⟦⟧ (valeurs insérées), les balises HTML, les symboles et les emojis. Ne traduis pas ChantierTrack, les noms propres, SIRET, ni les noms de lois.`,
          messages: [{ role: 'user', content: JSON.stringify(Object.fromEntries(textes.map((t, k) => [k, t]))) }]
        })
      });
      const d = await r.json();
      const brut = (d.content && d.content[0] && d.content[0].text) || '';
      const out = JSON.parse(brut.slice(brut.indexOf('{'), brut.lastIndexOf('}') + 1));
      if (manquants.some((i, k) => typeof out[k] !== 'string')) throw new Error('Réponse incomplète');
      manquants.forEach((i, k) => { memoire[lang + i] = out[k]; });
    } catch (e) { return rep(502, { error: 'Traduction indisponible' }); }
  }
  return rep(200, { textes: ids.map((i) => memoire[lang + i]) });
};
