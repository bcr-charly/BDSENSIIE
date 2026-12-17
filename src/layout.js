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
    <div class="pied-grille">
      <div>
        <div class="pied-marque">
          <img src="/assets/logo.png" alt="" width="56" height="55">
          <p class="pied-titre">BDS ENSIIE</p>
        </div>
        <p class="pied-texte">Le Bureau Des Sports de l'ENSIIE organise et promeut les activités sportives pour tous les étudiants de l'école.</p>
        <div class="pied-reseaux">
          <a href="https://www.instagram.com/bds_ensiie/" aria-label="Instagram du BDS ENSIIE" target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none"/></svg>
          </a>
          <a href="https://www.ensiie.fr/" aria-label="Site web de l'école" target="_blank" rel="noopener">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3z"/></svg>
          </a>
        </div>
      </div>
      <div>
        <p class="pied-sous-titre">Liens rapides</p>
        <ul class="pied-liste">${NAV.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join('')}</ul>
      </div>
      <div>
        <p class="pied-sous-titre">Informations</p>
        <ul class="pied-liste">
          <li><a href="/#apropos">À propos</a></li>
          <li><a href="/adhesion">Adhésion</a></li>
        </ul>
      </div>
      <div>
        <p class="pied-sous-titre">Contact</p>
        <address class="pied-liste pied-contact">
          <li>1 square de la Résistance<br>91025 Évry-Courcouronnes</li>
          <li><a href="mailto:info@ensiie.fr">info@ensiie.fr</a></li>
          <li><a href="tel:+33169367350">+33 (0)1 69 36 73 50</a></li>
        </address>
      </div>
    </div>
    <p class="pied-mention">© ${new Date().getFullYear()} BDS ENSIIE — Le Bureau Des Sports de l'ENSIIE organise et promeut les activités sportives pour tous les étudiants de l'école.</p>
  </div>
</footer>
<script src="/vendor/qrcode.min.js" defer></script>
<script src="/js/app.js" defer></script>
</body>
</html>`;
}

module.exports = { layout, esc, banniere };
