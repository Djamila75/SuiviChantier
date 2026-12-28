/* Retour arrière, changement de métier et onglets de devis des métiers hors BTP. */
(function () {
  if (CR_TOKEN || RQ_TOKEN) return;
  const style = document.createElement('style');
  style.textContent = `
  #rbar{display:flex;justify-content:space-between;align-items:center;gap:8px;max-width:900px;margin:0 auto;padding:8px 14px 0}
  #rbar button{background:var(--sur);border:1px solid var(--bdr);border-radius:20px;padding:8px 14px;font:600 13px inherit;font-family:inherit;color:var(--txt);cursor:pointer;min-height:38px}
  #rbar #rb-met{margin-left:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:65%}
  .mtabs .stab{padding:10px 4px;font-size:12px}
  @media print{#rbar{display:none!important}}`;
  document.head.appendChild(style);
  const barre = document.createElement('div');
  barre.id = 'rbar';
  barre.innerHTML = '<button type="button" id="rb-ret">← Retour</button><button type="button" id="rb-met"></button>';
  document.querySelector('header').after(barre);
  const bRet = barre.querySelector('#rb-ret'), bMet = barre.querySelector('#rb-met');
  bMet.onclick = () => mtHome();

  // ── Historique : une entrée par écran visité ──
  const accueil = () => (mtOther() ? 'md' : 'list');
  const etat = () => ({
    p: curPg,
    t: curPg === 'devis' ? dvTabCur : '',
    c: curPg === 'detail' ? cId : '',
    d: curPg === 'detail' ? depCur : '',
    m: curPg === 'mdf' && mtCur ? mtCur.id : '',
  });
  const cle = (e) => [e.p, e.t, e.c, e.d, e.m].join('|');
  let n = 0, prevu = false, restaure = false;
  function habille() {
    bRet.style.visibility = n > 0 || curPg !== accueil() ? '' : 'hidden';
    bMet.textContent = '☰ Menu';
  }
  function noter() {
    prevu = false;
    if (restaure) return;
    const e = etat(), h = history.state;
    if (!h || !h.ct) history.replaceState({ ct: e, n: 0 }, '');
    else if (cle(h.ct) !== cle(e)) history.pushState({ ct: e, n: ++n }, '');
    habille();
  }
  const plusTard = () => { if (!prevu) { prevu = true; setTimeout(noter, 0); } };

  function affiche(e) {
    if (e.p === 'detail' && db.chantiers.some((c) => c.id === e.c)) { openC(e.c); if (e.d) swTab(e.d); }
    else if (e.p === 'devis' && !mtOther()) { nav('devis'); dvTab(e.t || 'new'); }
    else if (e.p === 'md') mtList();
    else if (e.p === 'mdf') { if (mtCur && mtCur.id === e.m) mtForm(); else if ((db.dm || []).some((d) => d.id === e.m)) mtOpen(e.m); else mtList(); }
    else if (e.p === 'mdq') mtDemandes();
    else if (e.p === 'mtg') mtTarifs();
    else if (e.p === 'mtr') mtRecherche();
    else if (e.p === 'metier') mtHome();
    else if (['fact', 'shop', 'grille', 'reg'].includes(e.p)) nav(e.p);
    else goHome();
  }
  window.addEventListener('popstate', (ev) => {
    const h = ev.state;
    // Une fenêtre ouverte : « retour » la ferme et l'écran reste en place.
    const ouvertes = document.querySelectorAll('.mbg.open');
    if (ouvertes.length) {
      ouvertes.forEach((m) => m.classList.remove('open'));
      history.pushState({ ct: etat(), n: ++n }, '');
      return;
    }
    if (!h || !h.ct) return;
    restaure = true; n = h.n;
    try { affiche(h.ct); } finally { setTimeout(() => { restaure = false; habille(); }, 0); }
  });
  bRet.onclick = () => { if (n > 0) history.back(); else goHome(); };

  // ── Métiers hors BTP : Nouveau devis, Mes devis, Demandes ──
  const page = document.createElement('div');
  page.className = 'page'; page.id = 'page-mdq';
  document.querySelector('main').appendChild(page);
  const carte = document.getElementById('rq-card');
  const maison = document.getElementById('dvt-req');
  function onglets() {
    const actif = { mdf: 'new', md: 'mes', mdq: 'req' }[curPg];
    if (!actif) return;
    const p = document.getElementById('page-' + curPg);
    p.querySelector(':scope > .mtabs')?.remove();
    const nb = (db.dm || []).filter((d) => d.metier === db.metier).length, nr = rqL.filter(rqTodo).length;
    const div = document.createElement('div');
    div.className = 'stabs mtabs';
    [['new', '✏️ Nouveau devis', mtNouveau], ['mes', '📁 Mes devis' + (nb ? ' (' + nb + ')' : ''), () => mtList()], ['req', '📥 Demandes' + (nr ? ' (' + nr + ')' : ''), () => mtDemandes()]]
      .forEach(([k, texte, action]) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'stab' + (k === actif ? ' on' : ''); b.textContent = texte;
        b.onclick = action; div.appendChild(b);
      });
    p.prepend(div);
  }
  // Un devis commencé et pas encore enregistré est repris tel quel.
  window.mtNouveau = () => {
    if (mtCur && mtCur.metier === db.metier && !(db.dm || []).some((d) => d.id === mtCur.id)) mtForm(); else mtNew();
  };
  window.mtDemandes = () => {
    page.appendChild(carte);
    mtPage('mdq');
    rqFetch();
  };

  const _show = showPg;
  showPg = function (id) {
    if (id === 'devis' && carte.parentElement !== maison) maison.appendChild(carte);
    _show(id); onglets(); plusTard();
  };
  const _dvTab = dvTab;
  dvTab = function (t) { if (mtOther() && t === 'req') return mtDemandes(); _dvTab(t); plusTard(); };
  const _sw = swTab;
  swTab = function (x) { _sw(x); plusTard(); };
  const _dep = depSel;
  depSel = function (x) { _dep(x); plusTard(); };
  const _count = rqCount;
  rqCount = function () { _count(); if (curPg === 'md' || curPg === 'mdf' || curPg === 'mdq') onglets(); };
  const _list = mtList;
  mtList = function () { _list(); rqPoll(); };

  // Une demande reçue devient un devis du métier, déjà rempli avec les coordonnées.
  const devisDe = (x) => x && (db.dm || []).find((d) => d.demandeId === x.id);
  const _chantier = rqChantier;
  rqChantier = async function (id) {
    if (!mtOther()) return _chantier(id);
    const x = rqL.find((r) => r.id === id);
    if (!x) return;
    if (devisDe(x)) return mtOpen(devisDe(x).id);
    mtNew();
    mtCur.demandeId = x.id;
    mtCur.client = x.nom || ''; mtCur.mail = x.mail || ''; mtCur.tel = x.tel || ''; mtCur.adresse = x.adresse || '';
    mtCur.demande = String(x.texte || '') + (x.delai ? '\nDélai souhaité : ' + x.delai : '') + (x.budget ? '\nBudget indicatif : ' + x.budget : '');
    mtCur.photos = (x.photos || []).slice(0, 4).map((p) => String(p).replace(/^data:[^,]*,/, ''));
    mtForm();
    x.statut = 'devis';
    if (!DEMO && SESS) { try { await rqRest('PATCH', 'dv_demandes?id=eq.' + encodeURIComponent(id), { statut: 'devis' }); } catch (e) { notif('❌ ' + e.message); } }
    rqCount();
  };
  const _render = rqRender;
  rqRender = function () {
    _render();
    if (!mtOther()) return;
    carte.querySelectorAll('button').forEach((b) => {
      if (b.textContent.includes('Créer le chantier')) {
        const x = rqL.find((r) => (b.getAttribute('onclick') || '').includes(r.id));
        b.textContent = devisDe(x) ? '📝 Ouvrir le devis' : '📝 Préparer le devis';
      }
    });
    carte.querySelectorAll('.dq-mut').forEach((d) => {
      if (d.textContent.startsWith('Envoyez-le')) d.textContent = 'Envoyez-le à vos clients : ils décrivent leur besoin, joignent des photos, et la demande arrive ici.';
    });
  };
  const _url = rqUrl, _msg = rqMsg;
  window.rqLienMetier = (t) => _url(t) + (mtOther() ? '&m=' + encodeURIComponent(db.metier) : '');
  rqMsg = function () {
    const m = _msg();
    return mtOther() ? m.replace('décrivez vos travaux', 'décrivez votre besoin').split(_url(rqLink.token)).join(rqLienMetier(rqLink.token)) : m;
  };

  // Un écran redessiné sur place (marge, ligne ajoutée, onglet) garde sa position au lieu de remonter en haut.
  let devisAffiche = null;
  const surPlace = (dessine, page, cle) => function (...a) {
    const y = window.scrollY, meme = curPg === page && (!cle || devisAffiche === cle());
    dessine.apply(this, a);
    if (cle) devisAffiche = cle();
    if (meme) window.scrollTo(0, y);
  };
  mtForm = surPlace(mtForm, 'mdf', () => mtCur && mtCur.id);
  mtTarifs = surPlace(mtTarifs, 'mtg');

  setTimeout(noter, 0);
})();
