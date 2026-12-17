'use strict';

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

const NAV = [
  ['/', 'Accueil'],
  ['/sports', 'Sports'],
  ['/competitions', 'Compétitions'],
  ['/equipe', 'Équipe'],
  ['/actus', 'Actus'],
  ['/evenements', 'Événements'],
  ['/adhesion', 'Adhésion'],
];

function banniere(msg, erreur) {
  if (erreur) return `<div class="banniere banniere-erreur" role="alert">${esc(erreur)}</div>`;
  if (msg) return `<div class="banniere banniere-ok" role="status">${esc(msg)}</div>`;
  return '';
}

function layout({ titre, pageActive, compte, corps, msg, erreur, extraHead = '' }) {
  const nav = NAV.map(([href, label]) =>
    `<a href="${href}" class="${pageActive === href ? 'nav-lien actif' : 'nav-lien'}">${label}</a>`
  ).join('');

  const compteBloc = compte
    ? `<a class="btn btn-petit" href="/moncompte">Mon compte</a>
       <form method="post" action="/api/deconnexion" class="inline">
         <button class="btn btn-fantome btn-petit" type="submit">Déconnexion</button>
       </form>`
    : `<a class="btn btn-fantome btn-petit" href="/connexion">Connexion</a>
       <a class="btn btn-petit" href="/inscription">S'inscrire</a>`;

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titre)} — BDS ENSIIE</title>
<meta name="description" content="Bureau des sports de l'ENSIIE : sports, compétitions, événements, adhésion et inscriptions avec billet QR.">
<link rel="stylesheet" href="/css/style.css">
<link rel="icon" type="image/png" href="/assets/logo.png">
${extraHead}
</head>
<body>
<header class="entete">
  <div class="conteneur entete-interieur">
    <a class="marque" href="/" aria-label="BDS ENSIIE — Accueil">
      <img src="/assets/logo.png" alt="Logo du BDS ENSIIE" width="44" height="43">
      <span class="marque-texte">BDS<em>ENSIIE</em></span>
    </a>
    <button class="menu-bouton" id="menu-bouton" aria-label="Ouvrir le menu" aria-expanded="false">
      <span></span><span></span><span></span>
    </button>
    <nav class="nav" id="nav" aria-label="Navigation principale">${nav}</nav>
    <div class="entete-actions">${compteBloc}</div>
  </div>
</header>
<main id="contenu">
${banniere(msg, erreur)}
${corps}
</main>
<footer class="pied">
  <div class="conteneur pied-interieur">
    <div class="pied-marque">
      <img src="/assets/logo.png" alt="" width="56" height="55">
      <div>
        <p class="pied-titre">BDS ENSIIE</p>
        <p class="pied-texte">Le bureau des sports de l'ENSIIE — sports, compétitions, événements et vie étudiante.</p>
      </div>
    </div>
    <nav class="pied-nav" aria-label="Pied de page">${nav}</nav>
    <p class="pied-texte">ENSIIE — Évry-Courcouronnes · Contact : bds@ensiie.fr</p>
  </div>
</footer>
<script src="/vendor/qrcode.min.js" defer></script>
<script src="/js/app.js" defer></script>
</body>
</html>`;
}

module.exports = { layout, esc, banniere };
