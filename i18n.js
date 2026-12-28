/* Langues de ChantierTrack. Le français reste la langue d'origine ; rien ne change tant qu'on ne choisit pas une autre langue. */
(function () {
  const LANGUES = [['fr', '🇫🇷 Français'], ['en', '🇬🇧 English'], ['ar', '🇸🇦 العربية'], ['es', '🇪🇸 Español'], ['de', '🇩🇪 Deutsch'], ['pt', '🇧🇷 Português'], ['zh', '🇨🇳 中文'], ['tr', '🇹🇷 Türkçe']];
  const LOCALES = { fr: 'fr-FR', en: 'en-GB', ar: 'ar', es: 'es-ES', de: 'de-DE', pt: 'pt-BR', zh: 'zh-CN', tr: 'tr-TR' };
  const connue = (l) => LANGUES.some((x) => x[0] === l);
  const lire = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const langue = connue(lire('ct_lang', 'fr')) ? lire('ct_lang', 'fr') : 'fr';
  window.ctLocale = LOCALES[langue];

  let pret = null, textes = [], rang = new Map(), gabarits = [];
  const charger = () => pret || (pret = fetch('i18n-textes.json').then((r) => r.json()).then((L) => {
    textes = L; L.forEach((t, i) => rang.set(t, i));
    gabarits = L.map((t, i) => [t, i]).filter(([t]) => t.includes('⟦⟧') && t.replace(/⟦⟧/g, '').replace(/[^\p{L}]/gu, '').length >= 4)
      .sort((a, b) => b[0].replace(/⟦⟧/g, '').length - a[0].replace(/⟦⟧/g, '').length)
      .map(([t, i]) => [new RegExp('^' + t.split('⟦⟧').map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.*?)') + '$'), i]);
  }));
  // Reconnaît un texte de l'application (avec ses valeurs insérées) ; sinon rien : c'est une saisie, on n'y touche pas.
  function reconnaitre(texte) {
    const t = texte.replace(/\s+/g, ' ').trim();
    if (rang.has(t)) return { i: rang.get(t), valeurs: [] };
    if (t.length > 1500) return null;
    for (const [re, i] of gabarits) { const m = t.match(re); if (m) return { i, valeurs: m.slice(1) }; }
    return null;
  }

  const memoires = {};
  const memoire = (l) => memoires[l] || (memoires[l] = (() => { try { return JSON.parse(lire('ct_tr_' + l, '{}')); } catch (e) { return {}; } })());
  let echecs = 0;
  async function demander(l, lot) {
    try {
      const r = await fetch('/.netlify/functions/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: l, ids: lot }) });
      const d = await r.json();
      return r.ok && Array.isArray(d.textes) && d.textes.length === lot.length ? d.textes : null;
    } catch (e) { return null; }
  }
  // Petits lots, trois à la fois. Un lot refusé est recoupé en deux : un texte difficile ne bloque pas les autres.
  async function obtenir(l, indices) {
    const M = memoire(l), lots = [];
    let lot = [], taille = 0;
    [...new Set(indices)].filter((i) => M[textes[i]] === undefined).forEach((i) => {
      if (lot.length && (lot.length >= 15 || taille + textes[i].length > 1500)) { lots.push(lot); lot = []; taille = 0; }
      lot.push(i); taille += textes[i].length;
    });
    if (lot.length) lots.push(lot);
    echecs = 0;
    const ouvrier = async () => {
      while (lots.length && echecs < 8) {
        const x = lots.shift(), t = await demander(l, x);
        if (t) {
          x.forEach((i, k) => { if (typeof t[k] === 'string') M[textes[i]] = t[k]; });
          ecrire('ct_tr_' + l, JSON.stringify(M)); echecs = 0;
          continue;
        }
        echecs++;
        if (x.length > 1) lots.push(x.slice(0, x.length >> 1), x.slice(x.length >> 1));
      }
    };
    await Promise.all([ouvrier(), ouvrier(), ouvrier()]);
  }
  function rendre(l, r) {
    if (l === 'en' && textes[r.i] === 'passage') return 'visit';
    const M = memoire(l);
    let t = M[textes[r.i]];
    if (t === undefined) return null;
    // En anglais, « devis » s'écrit toujours « quote ».
    if (l === 'en' && /devis/i.test(textes[r.i])) t = t.replace(/\ban (estimate)/gi, 'a $1').replace(/\b([Ee])stimate(s?)\b/g, (x, e, s) => (e === 'E' ? 'Quote' : 'quote') + s);
    let k = 0;
    return t.replace(/⟦⟧/g, () => { const v = r.valeurs[k++] || ''; const interne = rang.get(v.trim()); return interne !== undefined && M[textes[interne]] !== undefined ? v.replace(v.trim(), () => M[textes[interne]]) : v; });
  }

  // ── Choix de la langue ──
  window.ctChoisirLangue = function () {
    const fond = document.createElement('div');
    fond.setAttribute('translate', 'no');
    fond.style.cssText = 'position:fixed;inset:0;z-index:90000;background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center';
    const feuille = document.createElement('div');
    feuille.dir = 'ltr';
    feuille.style.cssText = 'background:#fff;border-radius:18px 18px 0 0;width:100%;max-width:600px;padding:16px;display:grid;grid-template-columns:1fr 1fr;gap:8px';
    LANGUES.forEach(([code, nom]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = nom;
      b.style.cssText = 'min-height:46px;border-radius:10px;font-size:14px;font-weight:600;background:#fff;color:#1A1714;border:2px solid ' + (code === langue ? '#C8541E' : '#E5E0D8');
      b.onclick = () => { ecrire('ct_lang', code); location.reload(); };
      feuille.append(b);
    });
    fond.append(feuille);
    fond.onclick = (e) => { if (e.target === fond) fond.remove(); };
    document.body.append(fond);
  };

  // ── Devis et documents : français, avec au choix une seconde langue ──
  let original = '';
  const ajoutLigne = (el, t) => { const c = el.cloneNode(false); c.textContent = t; el.after(c); };
  async function bilingue(racine, l) {
    await charger();
    const trouves = [];
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const p = n.parentElement;
      // jamais les coordonnées de l'entreprise, les valeurs saisies pour le client ni les lignes du devis
      if (p.closest('table.p-t tbody tr:not(.p-lot)') || p.closest('.p-head > div:not(.p-box)') || (p.closest('.p-cl') && p.tagName !== 'STRONG')) continue;
      const r = reconnaitre(n.nodeValue); if (r) trouves.push([n, r]);
    }
    const extra = ['Page', 'Avancement du chantier : ⟦⟧ %'].map((t) => rang.get(t)).filter((i) => i !== undefined);
    await obtenir(l, trouves.map((x) => x[1].i).concat(extra));
    trouves.forEach(([n, r]) => {
      const t = rendre(l, r); const nu = (x) => x.replace(/[\s:：.]/g, '').toLowerCase();
      if (!t || nu(t) === nu(n.nodeValue)) return; // identique dans les deux langues : une seule fois
      const p = n.parentElement;
      if (p.closest('.p-sig')) n.after(document.createElement('br'), document.createTextNode(t));
      else if (p.matches('.p-h,.p-s,p.p-m,.p-box > div,.p-ti') && p.childNodes.length === 1) ajoutLigne(p, t);
      else n.nodeValue = n.nodeValue.replace(/(\s*:?\s*)$/, ' / ' + t.replace(/\s*[:：]$/, '') + '$1');
    });
  }
  window.ctDocMot = (fr) => { const l = window.ctDocLangue; const t = l && l !== 'fr' && memoire(l)[fr]; return t ? fr.replace(' : ⟦⟧ %', '') + ' / ' + t.replace(/\s*[:：]?\s*⟦⟧\s*%?/, '') : fr.replace(' : ⟦⟧ %', ''); };
  const clientDuDocument = () => { const s = [...document.querySelectorAll('#print-devis .p-cl strong')].find((x) => /^Client/.test(x.textContent)); return s && s.nextSibling ? s.nextSibling.textContent.trim() : ''; };
  window.ctDocument = async function (choix) {
    const racine = document.getElementById('print-devis'), apercu = document.getElementById('pdf-prev'), st = document.getElementById('pdf-st');
    let sel = document.getElementById('pdf-lang');
    if (!sel) {
      const boite = document.createElement('label');
      boite.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:13px;margin-top:8px';
      sel = document.createElement('select'); sel.id = 'pdf-lang'; sel.style.cssText = 'flex:1;min-height:38px';
      LANGUES.forEach(([c, n]) => { const o = document.createElement('option'); o.value = c; o.textContent = c === 'fr' ? 'Français seul' : 'Français + ' + n; sel.append(o); });
      sel.onchange = () => window.ctDocument(sel.value);
      boite.append(Object.assign(document.createElement('span'), { textContent: 'Langue du document' }), sel);
      apercu.before(boite);
    }
    if (choix === undefined) original = racine.innerHTML; else racine.innerHTML = original;
    const cle = 'ct_doc_' + clientDuDocument().toLowerCase();
    const l = choix !== undefined ? choix : lire(cle, 'fr');
    if (choix !== undefined) ecrire(cle, choix);
    sel.value = l; window.ctDocLangue = l;
    if (l !== 'fr') {
      st.textContent = '⏳';
      await bilingue(racine, l);
      st.textContent = echecs ? '⚠️ Traduction indisponible : document en français.' : '';
    }
    apercu.innerHTML = racine.innerHTML;
  };

  // ── Interface ──
  const poserBouton = () => {
    const zone = document.getElementById('hList');
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'ctLang'; b.textContent = '🌐'; b.setAttribute('aria-label', 'Langue'); b.setAttribute('translate', 'no');
    b.onclick = window.ctChoisirLangue;
    b.style.cssText = 'min-width:38px;min-height:34px;border-radius:20px;border:1px solid #D9D3C7;background:#fff;cursor:pointer;font-size:15px';
    if (zone) zone.parentElement.insertBefore(b, zone);
    else { b.style.cssText += ';position:fixed;top:10px;right:10px;z-index:50'; document.body.append(b); }
  };

  if (langue !== 'fr') {
    document.documentElement.lang = langue;
    if (langue === 'ar') document.documentElement.dir = 'rtl';
    // Dates écrites en toutes lettres dans la langue choisie (les dates en chiffres des documents restent françaises)
    const d0 = Date.prototype.toLocaleDateString;
    Date.prototype.toLocaleDateString = function (l, o) { return d0.call(this, l === 'fr-FR' && o && (o.weekday || o.month === 'long' || o.month === 'short') ? window.ctLocale : l, o); };
  }

  const EXCLUS = 'script,style,textarea,noscript,svg,[translate="no"],#print-devis,#pdf-prev,[contenteditable="true"]';
  const ATTRIBUTS = ['placeholder', 'aria-label', 'title'];
  const poses = new WeakMap();
  let enCours = false, encore = false, minuterie;
  function relever() {
    const liste = [];
    const voir = (noeud, cle, valeur, poser) => {
      const deja = poses.get(noeud); if (deja && deja[cle] === valeur) return;
      const t = valeur.trim().replace(/\s*·$/, ''); if (t.length < 2) return;
      const r = reconnaitre(t);
      if (!r) { // ligne composée « … · Démarré le … » : chaque morceau est reconnu à part
        const morceaux = t.split(' · ').map((x) => [x, reconnaitre(x)]).filter((x) => x[1]); if (t.indexOf(' · ') < 0 || !morceaux.length) return;
        liste.push(...morceaux.map(([x, rm], k) => ({ r: rm, poser: k ? () => {} : () => { let fin = valeur; morceaux.forEach(([y, ry]) => { const v = rendre(langue, ry); if (v !== null) fin = fin.replace(y, () => v); }); if (fin === valeur) return; const m = poses.get(noeud) || {}; m[cle] = fin; poses.set(noeud, m); poser(fin); } })));
        return;
      }
      liste.push({ r, poser: () => { const v = rendre(langue, r); if (v === null) return; const fin = valeur.replace(t, () => v); const m = poses.get(noeud) || {}; m[cle] = fin; poses.set(noeud, m); poser(fin); } });
    };
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const p = n.parentElement; if (!p || p.closest(EXCLUS)) continue;
      if (p.tagName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.textContent);
      voir(n, 't', n.nodeValue, (v) => { n.nodeValue = v; });
    }
    document.body.querySelectorAll('[placeholder],[aria-label],[title]').forEach((e) => {
      if (e.closest('[translate="no"],#print-devis,#pdf-prev')) return;
      ATTRIBUTS.forEach((a) => { if (e.hasAttribute(a)) voir(e, a, e.getAttribute(a), (v) => e.setAttribute(a, v)); });
    });
    return liste;
  }
  // Lignes proposées d'origine : montrées traduites tant qu'elles ne sont pas modifiées. La valeur enregistrée reste française.
  let defauts;
  function listeDefauts() {
    if (!defauts && typeof MT_P !== 'undefined') {
      defauts = new Set();
      Object.values(MT_P).forEach((m) => m[0].forEach((p) => p.forEach((x) => defauts.add(x))));
      Object.values(MT_T).forEach((m) => m[1].forEach((x) => defauts.add(x)));
    }
    return defauts || new Set();
  }
  const montrees = new WeakMap(); // case → { fr, vu }
  function releverCases(liste) {
    const D = listeDefauts();
    document.querySelectorAll('#page-mtg input, #page-mdf input').forEach((e) => {
      const deja = montrees.get(e); if ((deja && e.value === deja.vu) || e === document.activeElement) return;
      const fr = e.value; if (!D.has(fr)) return;
      const r = reconnaitre(fr); if (!r) return;
      liste.push({ r, poser: () => { const v = rendre(langue, r); if (v === null || e.value !== fr || e === document.activeElement) return; e.value = v; montrees.set(e, { fr, vu: v }); } });
    });
  }
  // Pendant la saisie, la case reprend son texte d'origine.
  document.addEventListener('focusin', (ev) => { const m = montrees.get(ev.target); if (m && ev.target.value === m.vu) { ev.target.value = m.fr; montrees.delete(ev.target); } });
  document.addEventListener('focusout', () => { if (langue !== 'fr') prevoir(); });
  async function traduire() {
    if (enCours) { encore = true; return; }
    enCours = true;
    const liste = relever();
    releverCases(liste);
    const faire = () => liste.forEach((x) => x.poser());
    faire(); // ce qui est déjà connu s'affiche tout de suite
    await obtenir(langue, liste.map((x) => x.r.i));
    faire();
    enCours = false;
    if (encore) { encore = false; prevoir(); }
  }
  const prevoir = () => { clearTimeout(minuterie); minuterie = setTimeout(traduire, 150); };

  async function legal() {
    const blocs = [...document.querySelectorAll('h1,h2,h3,p,li,td,th,nav')];
    const L = blocs.map((e) => [e, reconnaitre(e.innerHTML)]).filter((x) => x[1]);
    await obtenir(langue, L.map((x) => x[1].i).concat(rang.get('La version française fait foi.')));
    L.forEach(([e, r]) => { const v = rendre(langue, r); if (v !== null) e.innerHTML = v.replace(/<(script|iframe|img)[^>]*>|\son\w+="[^"]*"/gi, ''); });
    const n = document.createElement('div');
    n.style.cssText = 'border:2px solid #C8541E;border-radius:8px;padding:10px;margin:10px 0;font-weight:700';
    const t = memoire(langue)['La version française fait foi.'];
    n.textContent = 'La version française fait foi.' + (t ? ' · ' + t : '');
    document.body.prepend(n);
  }

  const demarrer = () => {
    poserBouton();
    if (langue === 'fr') return;
    charger().then(() => {
      if (!document.getElementById('hList')) return legal();
      new MutationObserver(prevoir).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTS });
      traduire();
    }).catch(() => {});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
