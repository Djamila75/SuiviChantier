/* Devis événementiel : prix d'achat et marge visibles par le professionnel seul. */
(function () {
  if (CR_TOKEN || RQ_TOKEN) return;
  const METIER = 'Événementiel';
  const rond = (v) => Math.round(v * 100) / 100;
  const txt = (v) => (v ? String(rond(v)).replace('.', ',') : '');
  // Le prix client d'une ligne avec achat = prix d'achat + marge (en % ou en montant pour la ligne).
  function calcule(d, l) {
    const a = mtNum(l.achat);
    if (!a) return;
    const q = mtNum(l.qte) || 1;
    l.pu = txt(d.mode === 'ligne' ? a + mtNum(l.marge) / q : a * (1 + mtNum(d.pct) / 100));
  }
  function totaux(d) {
    let achats = 0, marge = 0, propres = 0;
    d.lignes.forEach((l) => {
      const q = mtNum(l.qte), vente = q * mtNum(l.pu), a = q * mtNum(l.achat);
      if (a) { achats += a; marge += vente - a; } else propres += vente;
    });
    return { achats, marge, propres };
  }
  const resume = (d) => {
    const e = document.getElementById('ev-res');
    if (!e) return;
    const T = totaux(d);
    e.innerHTML = `<div style="display:flex;justify-content:space-between"><span>Achats</span><b>${fmt(T.achats)}</b></div><div style="display:flex;justify-content:space-between"><span>Marge sur achats</span><b>${fmt(T.marge)}</b></div><div style="display:flex;justify-content:space-between"><span>Honoraires et autres lignes</span><b>${fmt(T.propres)}</b></div>`;
  };
  function carte(d) {
    if (d.pct == null) d.pct = '10';
    d.mode = d.mode || 'pct';
    const c = document.createElement('div');
    c.className = 'card'; c.id = 'ev-marge';
    c.innerHTML = `<div class="card-title">🔒 Ma marge (le client ne la voit pas)</div>
      <div class="stabs"><button type="button" class="stab ${d.mode === 'pct' ? 'on' : ''}" data-m="pct">Pourcentage</button><button type="button" class="stab ${d.mode === 'ligne' ? 'on' : ''}" data-m="ligne">Montant par ligne</button></div>
      ${d.mode === 'pct' ? `<div class="fg"><label>Marge sur tous les achats (%)</label><input id="ev-pct" inputmode="decimal" value="${esc(d.pct)}"></div>` : ''}
      <div class="dq-mut" style="margin-bottom:6px">Saisissez vos prix d’achat HT. Le prix client se calcule. Laissez vide pour vos honoraires.</div>
      ${d.lignes.map((l, k) => `<div style="display:grid;grid-template-columns:1fr 92px${d.mode === 'ligne' ? ' 92px' : ''};gap:6px;align-items:end;margin-bottom:6px"><span style="font-size:13px;align-self:center">${esc(l.nom || 'Ligne ' + (k + 1))}</span><label class="dq-mut" style="font-size:11px">Achat (unité)<input data-k="${k}" data-f="achat" inputmode="decimal" value="${esc(l.achat || '')}" style="width:100%;box-sizing:border-box"></label>${d.mode === 'ligne' ? `<label class="dq-mut" style="font-size:11px">Marge €<input data-k="${k}" data-f="marge" inputmode="decimal" value="${esc(l.marge || '')}" style="width:100%;box-sizing:border-box"></label>` : ''}</div>`).join('')}
      <div id="ev-res" style="font-size:13px;margin-top:8px"></div>`;
    const maj = () => {
      d.lignes.forEach((l, k) => {
        calcule(d, l);
        const champ = document.querySelectorAll('#page-mdf .mt-l')[k];
        const pu = champ && champ.querySelectorAll('.mt-l2 input')[1];
        if (pu) pu.value = l.pu;
      });
      mtCalc(); resume(d);
    };
    c.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { d.mode = b.dataset.m; d.lignes.forEach((l) => calcule(d, l)); mtForm(); }; });
    const pct = c.querySelector('#ev-pct');
    if (pct) pct.oninput = () => { d.pct = pct.value; maj(); };
    c.querySelectorAll('[data-k]').forEach((i) => { i.oninput = () => { d.lignes[+i.dataset.k][i.dataset.f] = i.value; maj(); }; });
    return c;
  }
  const _form = mtForm;
  mtForm = function () {
    const d = mtCur;
    if (d && d.metier === METIER) d.lignes.forEach((l) => calcule(d, l));
    _form();
    if (!d || d.metier !== METIER) return;
    const lignes = [...document.querySelectorAll('#page-mdf .card')].find((c) => c.querySelector('.mt-l') || (c.querySelector('.card-title') || {}).textContent === 'Articles et prix');
    if (lignes) lignes.after(carte(d));
    resume(d);
  };

  // ── Dossier reçu de TopBiz ──
  function lireDossier() {
    const m = location.hash.match(/^#evt=([A-Za-z0-9+/=]+)$/);
    if (!m) return null;
    try {
      const x = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))));
      return x && Array.isArray(x.L) ? x : null;
    } catch (e) { return null; }
  }
  const dossier = lireDossier();
  if (!dossier) return;
  const bandeau = document.createElement('div');
  bandeau.className = 'card';
  bandeau.style.cssText = 'position:fixed;left:12px;right:12px;bottom:92px;z-index:300;box-shadow:0 6px 24px rgba(0,0,0,.25);margin:0';
  bandeau.innerHTML = `<b>📥 Dossier « ${esc(String(dossier.n || ''))} »</b><div class="dq-mut" style="margin:4px 0 8px">Reçu de TopBiz. Attendez que vos données soient affichées, puis créez le devis.</div><button type="button" class="btn btn-p btn-sm" id="ev-oui">Créer le devis</button> <button type="button" class="btn btn-s btn-sm" id="ev-non">Ignorer</button>`;
  document.body.appendChild(bandeau);
  const fin = () => { bandeau.remove(); history.replaceState(history.state, '', location.pathname + location.search); };
  bandeau.querySelector('#ev-non').onclick = fin;
  bandeau.querySelector('#ev-oui').onclick = () => {
    const s = (v) => String(v == null ? '' : v).slice(0, 200);
    db.metier = METIER; sv(); mtApply(); mtNew();
    mtCur.client = s(dossier.c); mtCur.mail = s(dossier.m); mtCur.mode = 'pct'; mtCur.pct = '10';
    mtCur.vals['Date de l’événement'] = dossier.d ? new Date(dossier.d + 'T12:00:00').toLocaleDateString('fr-FR') : '';
    mtCur.vals.Lieu = s(dossier.l); mtCur.vals['Nombre d’invités'] = s(dossier.i);
    mtCur.details = s(dossier.t) + ' : ' + s(dossier.n);
    // Le nom du prestataire reste dans la carte « Ma marge », jamais dans le devis du client.
    mtCur.lignes = dossier.L.slice(0, 40).map((x) => ({ nom: s(x[0]), detail: '', qte: '1', pu: '', tva: 20, achat: txt(mtNum(x[2])), marge: '' }));
    mtCur.lignes.push({ nom: 'Organisation (honoraires)', detail: '', qte: '1', pu: '', tva: 20 });
    mtForm(); fin();
  };
})();
