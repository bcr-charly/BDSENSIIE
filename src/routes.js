'use strict';

const { esc } = require('./layout');
const pages = require('./pages');
const sec = require('./security');
const { slugifier } = require('./content');

const MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function redir(res, url) {
  res.writeHead(303, { Location: url });
  res.end();
}

function html(res, code, contenu) {
  res.writeHead(code, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(contenu);
}

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

async function compteCourant(req, ctx) {
  const cookies = sec.lireCookies(req);
  const valeur = cookies[sec.NOM_COOKIE];
  if (!valeur) return null;
  const i = valeur.lastIndexOf('.');
  if (i < 0) return null;
  const id = valeur.slice(0, i);
  const sig = valeur.slice(i + 1);
  if (!sec.signatureValide(ctx.secret, id, sig)) return null;
  const session = await ctx.store.sessionParId(id);
  if (!session) return null;
  if (new Date(session.expire).getTime() < Date.now()) {
    await ctx.store.supprimerSession(id);
    return null;
  }
  return ctx.store.compteParId(session.compte_id);
}

function exigerCompte(req, res, ctx) {
  return compteCourant(req, ctx).then(compte => {
    if (!compte) {
      redir(res, '/connexion?suite=' + encodeURIComponent(req.url));
      return null;
    }
    return compte;
  });
}

function creerRoutes(ctx) {
  const { store, contenu } = ctx;
  const routes = [];
  const route = (method, pattern, handler) => routes.push({ method, pattern, handler });

  const wrap = (handler) => async (req, res, params) => {
    try {
      await handler(req, res, params);
    } catch (err) {
      console.error('[erreur]', req.method, req.url, err);
      if (!res.headersSent) html(res, 500, pages.page404());
    }
  };

  // ---------- Pages publiques ----------
  route('GET', '/', wrap(async (req, res) => {
    const compte = await compteCourant(req, ctx);
    html(res, 200, ctx.rendu('/', 'Accueil', pages.accueil(contenu, compte), req, compte));
  }));

  route('GET', '/sports', wrap(async (req, res) => {
    html(res, 200, ctx.rendu('/sports', 'Sports', pages.pageSports(contenu), req));
  }));

  route('GET', '/sport/:slug', wrap(async (req, res, { slug }) => {
    const sport = contenu.sports.find(s => s.slug === slug);
    if (!sport) return html(res, 404, ctx.rendu('', 'Introuvable', pages.page404(), req));
    html(res, 200, ctx.rendu('/sports', sport.nom, pages.pageSport(contenu, sport), req));
  }));

  route('GET', '/competitions', wrap(async (req, res) => {
    html(res, 200, ctx.rendu('/competitions', 'Compétitions', pages.pageCompetitions(contenu), req));
  }));

  route('GET', '/equipe', wrap(async (req, res) => {
    html(res, 200, ctx.rendu('/equipe', 'Équipe', pages.pageEquipe(contenu), req));
  }));

  route('GET', '/actus', wrap(async (req, res) => {
    html(res, 200, ctx.rendu('/actus', 'Actualités', pages.pageActus(contenu), req));
  }));

  route('GET', '/evenements', wrap(async (req, res) => {
    const compte = await compteCourant(req, ctx);
    html(res, 200, ctx.rendu('/evenements', 'Événements', pages.pageEvenements(contenu, compte), req, compte));
  }));

  route('GET', '/adhesion', wrap(async (req, res) => {
    const compte = await compteCourant(req, ctx);
    html(res, 200, ctx.rendu('/adhesion', 'Adhésion', pages.pageAdhesion(contenu, compte), req, compte));
  }));

  // ---------- Auth ----------
  route('GET', '/connexion', wrap(async (req, res) => {
    const q = req.query;
    html(res, 200, ctx.rendu('', 'Connexion', pages.pageConnexion({ erreur: q.erreur, suite: q.suite }), req));
  }));

  route('GET', '/inscription', wrap(async (req, res) => {
    const q = req.query;
    html(res, 200, ctx.rendu('', "Inscription", pages.pageInscription({
      erreur: q.erreur, evenement: q.evenement, adhesion: q.adhesion, suite: q.suite,
    }), req));
  }));

  route('POST', '/api/connexion', wrap(async (req, res) => {
    const { mail, motdepasse, suite } = req.body;
    const compte = await store.compteParMail(String(mail || '').trim().toLowerCase());
    if (!compte || !sec.verifierMotDePasse(String(motdepasse || ''), compte.mot_de_passe)) {
      return redir(res, '/connexion?erreur=' + encodeURIComponent('Adresse e-mail ou mot de passe incorrect.') + (suite ? '&suite=' + encodeURIComponent(suite) : ''));
    }
    const session = await store.creerSession(compte.id, sec.DUREE_SESSION_MS);
    const valeur = `${session.id}.${sec.signer(ctx.secret, session.id)}`;
    res.writeHead(303, {
      Location: suite && String(suite).startsWith('/') ? String(suite) : '/moncompte',
      'Set-Cookie': sec.cookieSession(valeur),
    });
    res.end();
  }));

  route('POST', '/api/inscription', wrap(async (req, res) => {
    const { prenom, nom, mail, motdepasse, evenement, adhesion, suite } = req.body;
    const mailNorm = String(mail || '').trim().toLowerCase();
    const err = (m) => redir(res, '/inscription?erreur=' + encodeURIComponent(m) +
      (evenement ? '&evenement=' + encodeURIComponent(evenement) : '') +
      (adhesion ? '&adhesion=1' : '') + (suite ? '&suite=' + encodeURIComponent(suite) : ''));
    if (!prenom?.trim() || !nom?.trim()) return err('Prénom et nom sont requis.');
    if (!MAIL_RE.test(mailNorm)) return err('Adresse e-mail invalide.');
    if (!motdepasse || String(motdepasse).length < 8) return err('Le mot de passe doit faire au moins 8 caractères.');
    if (await store.compteParMail(mailNorm)) return err('Un compte existe déjà avec cette adresse e-mail.');
    const compte = await store.creerCompte({
      mail: mailNorm,
      motDePasse: sec.hacherMotDePasse(String(motdepasse)),
      prenom: String(prenom).trim(),
      nom: String(nom).trim(),
    });
    if (adhesion) {
      await store.creerBillet({ compteId: compte.id, type: 'adhesion' });
    }
    const session = await store.creerSession(compte.id, sec.DUREE_SESSION_MS);
    const valeur = `${session.id}.${sec.signer(ctx.secret, session.id)}`;
    let cible = '/moncompte';
    if (evenement) cible = '/inscrire?evenement=' + encodeURIComponent(evenement);
    else if (suite && String(suite).startsWith('/')) cible = String(suite);
    res.writeHead(303, { Location: cible, 'Set-Cookie': sec.cookieSession(valeur) });
    res.end();
  }));

  route('POST', '/api/deconnexion', wrap(async (req, res) => {
    const cookies = sec.lireCookies(req);
    const valeur = cookies[sec.NOM_COOKIE];
    if (valeur) {
      const i = valeur.lastIndexOf('.');
      if (i > 0) await store.supprimerSession(valeur.slice(0, i));
    }
    res.writeHead(303, { Location: '/', 'Set-Cookie': sec.cookieEfface() });
    res.end();
  }));

  // ---------- Espace membre ----------
  route('GET', '/moncompte', wrap(async (req, res) => {
    const compte = await exigerCompte(req, res, ctx);
    if (!compte) return;
    const billets = await store.billetsDuCompte(compte.id);
    const inscriptions = await store.inscriptionsDuCompte(compte.id);
    html(res, 200, ctx.rendu('/moncompte', 'Mon compte', pages.pageMoncompte({
      compte, billets, inscriptions, evenements: contenu.evenements, msg: req.query.msg, erreur: req.query.erreur,
    }), req, compte));
  }));

  route('POST', '/api/moncompte/profil', wrap(async (req, res) => {
    const compte = await exigerCompte(req, res, ctx);
    if (!compte) return;
    const { prenom, nom, mail } = req.body;
    const mailNorm = String(mail || '').trim().toLowerCase();
    if (!prenom?.trim() || !nom?.trim()) return redir(res, '/moncompte?erreur=' + encodeURIComponent('Prénom et nom sont requis.'));
    if (!MAIL_RE.test(mailNorm)) return redir(res, '/moncompte?erreur=' + encodeURIComponent('Adresse e-mail invalide.'));
    const existant = await store.compteParMail(mailNorm);
    if (existant && existant.id !== compte.id) return redir(res, '/moncompte?erreur=' + encodeURIComponent('Cette adresse e-mail est déjà utilisée.'));
    await store.majCompte(compte.id, { prenom: String(prenom).trim(), nom: String(nom).trim(), mail: mailNorm });
    redir(res, '/moncompte?msg=' + encodeURIComponent('Profil mis à jour.'));
  }));

  route('POST', '/api/moncompte/motdepasse', wrap(async (req, res) => {
    const compte = await exigerCompte(req, res, ctx);
    if (!compte) return;
    const { ancien, nouveau } = req.body;
    if (!sec.verifierMotDePasse(String(ancien || ''), compte.mot_de_passe)) {
      return redir(res, '/moncompte?erreur=' + encodeURIComponent('Mot de passe actuel incorrect.'));
    }
    if (!nouveau || String(nouveau).length < 8) {
      return redir(res, '/moncompte?erreur=' + encodeURIComponent('Le nouveau mot de passe doit faire au moins 8 caractères.'));
    }
    await store.majCompte(compte.id, { mot_de_passe: sec.hacherMotDePasse(String(nouveau)) });
    redir(res, '/moncompte?msg=' + encodeURIComponent('Mot de passe changé.'));
  }));

  // ---------- Événements : inscription + billet QR ----------
  route('GET', '/inscrire', wrap(async (req, res) => {
    const compte = await exigerCompte(req, res, ctx);
    if (!compte) return;
    const ev = req.query.evenement;
    const corps = pages.pageInscrire(contenu, ev, compte);
    if (!corps) return html(res, 404, ctx.rendu('', 'Introuvable', pages.page404(), req, compte));
    html(res, 200, ctx.rendu('/evenements', 'Inscription', corps, req, compte));
  }));

  route('POST', '/inscrire', wrap(async (req, res) => {
    const compte = await exigerCompte(req, res, ctx);
    if (!compte) return;
    const slug = slugifier(String(req.body.evenement || ''));
    const existe = contenu.evenements.find(e => e.slug === slug);
    if (!existe) return html(res, 404, ctx.rendu('', 'Introuvable', pages.page404(), req, compte));
    const deja = await store.inscriptionExiste(compte.id, slug);
    if (!deja) {
      const billet = await store.creerBillet({ compteId: compte.id, type: 'evenement', evenement: slug });
      await store.creerInscription({ compteId: compte.id, evenement: slug, billetId: billet.id });
    }
    redir(res, '/moncompte?msg=' + encodeURIComponent('Inscription confirmée — ton billet QR est dans ton compte.'));
  }));

  route('POST', '/api/adhesion', wrap(async (req, res) => {
    const compte = await exigerCompte(req, res, ctx);
    if (!compte) return;
    const actif = await store.billetAdhesionActif(compte.id);
    if (!actif) {
      await store.creerBillet({ compteId: compte.id, type: 'adhesion' });
      await store.majCompte(compte.id, { adhesion_jusqua: new Date(new Date().getFullYear(), 7, 31) });
    }
    redir(res, '/moncompte?msg=' + encodeURIComponent('Billet d’adhérent activé.'));
  }));

  // ---------- Scan QR (admin) ----------
  route('GET', '/scan', wrap(async (req, res) => {
    const compte = await exigerCompte(req, res, ctx);
    if (!compte) return;
    if (compte.role !== 'admin') return html(res, 403, ctx.rendu('', 'Accès refusé', pages.page404(), req, compte));
    html(res, 200, ctx.rendu('/scan', 'Scan', pages.pageScan(), req, compte));
  }));

  route('POST', '/api/scan', wrap(async (req, res) => {
    const compte = await compteCourant(req, ctx);
    if (!compte) return json(res, 401, { ok: false, erreur: 'Connexion requise.' });
    if (compte.role !== 'admin') return json(res, 403, { ok: false, erreur: 'Réservé au bureau.' });
    let token = String((req.body && req.body.token) || '');
    const m = token.match(/\/billet\/([0-9a-f]{64})\b/i);
    if (m) token = m[1];
    if (!/^[0-9a-f]{64}$/i.test(token)) return json(res, 400, { ok: false, erreur: 'QR code illisible.' });
    const billet = await store.billetParToken(token.toLowerCase());
    if (!billet) return json(res, 404, { ok: false, erreur: 'Billet inconnu.' });
    const proprio = await store.compteParId(billet.compte_id);
    const ev = billet.type === 'evenement' ? contenu.evenements.find(e => e.slug === billet.evenement) : null;
    if (billet.statut === 'utilise') {
      return json(res, 200, { ok: false, deja: true, type: billet.type, evenement: ev ? ev.nom : billet.evenement, compte: proprio ? `${proprio.prenom} ${proprio.nom}` : '', utilise_le: billet.utilise_le });
    }
    await store.marquerBilletUtilise(billet.id);
    json(res, 200, { ok: true, type: billet.type, evenement: ev ? ev.nom : billet.evenement, compte: proprio ? `${proprio.prenom} ${proprio.nom}` : '' });
  }));

  route('GET', '/sante', wrap(async (req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('OK');
  }));

  return routes;
}

module.exports = { creerRoutes, compteCourant, redir, html, json };
