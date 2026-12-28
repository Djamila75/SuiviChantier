// Construit i18n-textes.json : la liste fixe des textes de l'application (seuls textes qui peuvent être traduits).
// À relancer après toute modification de index.html ou informations-legales.html : npm i acorn parse5 && node outils-textes.js
const fs = require('fs'), acorn = require('acorn'), p5 = require('parse5');
const S = new Set();
const bon = (t) => /\p{L}{2}/u.test(t) && t.length <= 1500 && !/^[a-z0-9_\-.#:\/]+$/.test(t) && !/[{}=]|^https?:|^\s*[.#][a-z]|rgba?\(|var\(--|\dpx/.test(t);
const add = (t) => { t = t.replace(/\s+/g, ' ').trim(); if (bon(t)) S.add(t); };
function html(src) {
  (function w(n) {
    if (n.nodeName === '#text' && !['script', 'style'].includes(n.parentNode && n.parentNode.nodeName)) add(n.value);
    (n.attrs || []).forEach((a) => { if (['placeholder', 'title', 'aria-label', 'alt', 'label'].includes(a.name)) add(a.value); });
    (n.childNodes || []).forEach(w); if (n.content) w(n.content);
  })(p5.parseFragment(src));
}
const src = fs.readFileSync('index.html', 'utf8');
const annexes = ['retour.js', 'evenement.js'].map((f) => fs.readFileSync(f, 'utf8'));
html(src);
const js = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).concat(annexes).join('\n;');
const morceaux = (n) => (n.type === 'BinaryExpression' && n.operator === '+') ? [...morceaux(n.left), ...morceaux(n.right)] : [n];
const gabarit = (n) => n.type === 'Literal' && typeof n.value === 'string' ? n.value
  : n.type === 'TemplateLiteral' ? n.quasis.map((q, i) => (q.value.cooked || '') + (i < n.expressions.length ? gabarit(n.expressions[i]) : '')).join('') : '⟦⟧';
const prendre = (t, simple) => { if (/<\/?[a-z]/i.test(t)) html(t); else if (simple ? /[ éèàêçù’'A-ZÉ]/.test(t) : /[ éèàêçù’']/.test(t)) add(t); };
(function w(n, parent) {
  if (!n || typeof n.type !== 'string') return;
  if (n.type === 'Literal' && typeof n.value === 'string') prendre(n.value, true);
  else if (n.type === 'TemplateLiteral') prendre(n.quasis.map((q, i) => (q.value.cooked || '') + (i < n.expressions.length ? '⟦⟧' : '')).join(''));
  else if (n.type === 'BinaryExpression' && n.operator === '+' && !(parent && parent.type === 'BinaryExpression' && parent.operator === '+')) {
    const L = morceaux(n); if (L.some((x) => x.type === 'Literal' && typeof x.value === 'string')) prendre(L.map(gabarit).join('').replace(/(⟦⟧)+/g, '⟦⟧'));
  }
  for (const k in n) { const c = n[k]; if (Array.isArray(c)) c.forEach((x) => w(x, n)); else if (c && typeof c.type === 'string') w(c, n); }
})(acorn.parse(js, { ecmaVersion: 'latest' }));
// Page des informations légales : traduite paragraphe par paragraphe
const legal = fs.readFileSync('informations-legales.html', 'utf8');
(function w(n) {
  if (['h1', 'h2', 'h3', 'p', 'li', 'td', 'th', 'nav', 'title'].includes(n.nodeName)) { const t = p5.serialize(n).replace(/\s+/g, ' ').trim(); if (/\p{L}{2}/u.test(t)) S.add(t); }
  else (n.childNodes || []).forEach(w);
})(p5.parse(legal));
add('La version française fait foi.'); add('Langue du document'); add('Français seul'); add('Langue'); add('Avancement du chantier : ⟦⟧ %'); add('Page');
['Désignation', 'Qté', 'Unité', 'PU HT', 'Total HT', 'Total TTC', 'Client :', 'Adresse :', 'Adresse du chantier :', 'Objet :', 'Date : ⟦⟧', 'Valable jusqu’au ⟦⟧', "Valable jusqu'au ⟦⟧", 'DEVIS N° ⟦⟧', 'FACTURE N° ⟦⟧', 'Bon pour accord', 'Date et signature du client :'].forEach(add);
['+ Ajouter une prestation', '+ Ajouter un fournisseur', '+ Ajouter un avis', '🆕 Nouvelle', '👀 Vue', '📝 Devis en cours', '✖️ Classée', '⟦⟧ nouvelle', '⟦⟧ nouvelles'].forEach(add);
// Unités proposées d'origine (mots en minuscules, sinon écartés).
['arrivée', 'course', 'dossier', 'envoi', 'fenêtre', 'forfait', 'heure', 'jour', 'journée', 'mois', 'parure', 'passage', 'photo', 'pièce', 'séance', 'trajet', 'unité', 'voyage'].forEach((t) => S.add(t));
fs.writeFileSync('i18n-textes.json', JSON.stringify([...S]));
console.log(S.size, 'textes');
