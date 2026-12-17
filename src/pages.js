'use strict';

const { esc } = require('./layout');
const { statistiquesAffichees } = require('./content');

const PATTE = `<svg class="patte" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <ellipse cx="50" cy="68" rx="22" ry="18"/>
  <ellipse cx="24" cy="42" rx="10" ry="13"/>
  <ellipse cx="43" cy="28" rx="10" ry="13"/>
  <ellipse cx="62" cy="28" rx="10" ry="13"/>
  <ellipse cx="79" cy="43" rx="10" ry="13"/>
</svg>`;

function sectionTete(index, titre, lien) {
  return `<div class="section-tete">
  <span class="section-index" aria-hidden="true">${String(index).padStart(2, '0')}</span>
  <h2 class="section-titre">${esc(titre)}</h2>
  ${lien ? `<a class="section-lien" href="${esc(lien.href)}">${esc(lien.label)} <span aria-hidden="true">→</span></a>` : ''}
</div>`;
}

function carteActu(a) {
  const date = a.date ? `<time class="actu-date" datetime="${esc(a.date)}">${esc(a.date.split('-').reverse().join('/'))}</time>` : '';
  const image = a.image ? `<img class="actu-image" src="${esc(a.image)}" alt="" loading="lazy">` : '';
  const lien = a.lien ? `<a class="actu-lien" href="${esc(a.lien)}">S'inscrire <span aria-hidden="true">→</span></a>` : '';
  return `<article class="actu-carte">${image}
  <div class="actu-corps">${date}
    <h3 class="actu-titre">${esc(a.titre)}</h3>
    <p class="actu-texte">${esc(a.texte)}</p>${lien}
  </div>
</article>`;
}

function carteSport(s) {
  return `<article class="carte sport-carte">
  <a class="carte-image" href="/sport/${esc(s.slug)}" tabindex="-1" aria-hidden="true">
    <img src="/assets/${esc(s.image)}" alt="" loading="lazy">
  </a>
  <div class="carte-corps">
    <span class="etiquette">${esc(s.categorie)}</span>
    <h3 class="carte-titre">${esc(s.nom)}</h3>
    <a class="btn btn-fantome btn-petit" href="/sport/${esc(s.slug)}">Découvrir</a>
  </div>
</article>`;
}

function carteMembre(m) {
  const photo = m.photo && m.photo !== 'membre.svg'
    ? `<img src="/assets/${esc(m.photo)}" alt="Photo de ${esc(m.nom)}" loading="lazy">`
    : `<span class="membre-initiale" aria-hidden="true">${esc(m.nom.charAt(0))}</span>`;
  return `<article class="carte membre-carte">
  <div class="membre-photo">${photo}</div>
  <div class="carte-corps">
    <h3 class="carte-titre">${esc(m.nom)}</h3>
    <p class="membre-role">${esc(m.role)}</p>
  </div>
</article>`;
}

function carteCompetition(c) {
  const image = c.image ? `<img src="/assets/${esc(c.image)}" alt="" loading="lazy">` : '';
  const carte = `<article class="carte competition-carte">
  <div class="competition-image">${image}</div>
  <div class="carte-corps">
    <h3 class="carte-titre">${esc(c.nom)}</h3>
    ${c.periode ? `<span class="etiquette">${esc(c.periode)}</span>` : ''}
    <p class="carte-texte">${esc(c.description)}</p>
    ${c.lien ? `<span class="btn btn-fantome btn-petit competition-lien">Site officiel ↗</span>` : ''}
  </div>
</article>`;
  return c.lien
    ? `<a class="competition-carte-lien" href="${esc(c.lien)}" target="_blank" rel="noopener">${carte}</a>`
    : carte;
}

function carteEvenement(e, compte) {
  const image = e.image ? `<img class="carte-image-haute" src="${esc(e.image)}" alt="" loading="lazy">` : '';
  const prix = e.prix ? `<span class="etiquette etiquette-prix">${esc(e.prix)} €</span>` : '';
  const cta = compte
    ? `<a class="btn btn-petit" href="/inscrire?evenement=${esc(e.slug)}">S'inscrire</a>`
    : `<a class="btn btn-petit" href="/connexion?suite=${encodeURIComponent('/inscrire?evenement=' + e.slug)}">S'inscrire</a>`;
  return `<article class="carte evenement-carte">
  ${image}
  <div class="carte-corps">
    <div class="evenement-meta"><time>${esc(e.date)}</time>${prix}</div>
    <h3 class="carte-titre">${esc(e.nom)}</h3>
    <p class="carte-texte">${esc(e.description)}</p>
    ${cta}
  </div>
</article>`;
}

function accueil(contenu, compte) {
  const stats = statistiquesAffichees(contenu);
  const statsBloc = Object.entries({
    membres: 'Membres du bureau', sports: 'Sports proposés', seances: 'Séances / semaine', adherents: 'Adhérents',
  }).filter(([, ]) => true).map(([cle, label]) =>
    stats[cle] ? `<div class="stat"><span class="stat-nombre">${esc(stats[cle])}</span><span class="stat-label">${esc(label)}</span></div>` : ''
  ).join('');

  const actus = contenu.actus.slice(0, 3).map(carteActu).join('');
  const sports = contenu.sports.map(carteSport).join('');
  const competitions = contenu.competitions.map(carteCompetition).join('');
  const evenements = contenu.evenements.map(e => carteEvenement(e, compte)).join('');
  const bureau = contenu.equipe.filter(m => m.rang === 'bureau').map(carteMembre).join('');
  const equipe = contenu.equipe.filter(m => m.rang !== 'bureau').slice(0, 8).map(carteMembre).join('');
  const partenaires = contenu.partenaires.map(p => `<article class="carte partenaire-carte">
    <div class="carte-corps"><h3 class="carte-titre">${esc(p.nom)}</h3>
    <p class="carte-texte">${esc(p.offre)}</p>
    ${p.site ? `<a class="btn btn-fantome btn-petit" href="${esc(p.site)}" rel="noopener">Visiter le site</a>` : ''}
    </div></article>`).join('');
  const clubs = contenu.clubs.map(c => `<article class="carte club-carte">
    <div class="carte-corps"><h3 class="carte-titre">${esc(c.nom)}</h3><p class="carte-texte">${esc(c.description)}</p></div>
  </article>`).join('');

  return `
<section class="hero">
  <div class="conteneur hero-interieur">
    ${PATTE}
    <div class="hero-texte">
      <p class="hero-surtitre">Bureau des sports de l'ENSIIE</p>
      <h1 class="hero-titre">Le sport,<br>à fond la caisse.</h1>
      <p class="hero-slogan">${esc(contenu.site.slogan || '')}</p>
      <p class="hero-baseline">Entraînements, compétitions, sorties et événements : tout le sport étudiant de l'ENSIIE réuni au même endroit.</p>
      <div class="hero-actions">
        <a class="btn" href="/adhesion">Adhérer au BDS</a>
        <a class="btn btn-secondaire" href="/sports">Voir les sports</a>
      </div>
    </div>
    <div class="hero-logo"><img src="/assets/logo.png" alt="Logo du BDS ENSIIE"></div>
  </div>
</section>
<section class="bande-stats" aria-label="Chiffres clés">
  <div class="conteneur bande-stats-interieur">${statsBloc}</div>
</section>
<section class="section conteneur">
  ${sectionTete(1, 'Actualités', { href: '/actus', label: 'Toutes les actus' })}
  <div class="actus-grille">${actus}</div>
</section>
<section class="section conteneur">
  ${sectionTete(2, 'Nos sports', { href: '/sports', label: 'Tous les sports' })}
  <div class="grille-cartes">${sports}</div>
</section>
<section class="section conteneur">
  ${sectionTete(3, 'Compétitions', { href: '/competitions', label: 'Toutes les compétitions' })}
  <div class="grille-cartes">${competitions}</div>
</section>
${evenements ? `<section class="section conteneur">
  ${sectionTete(4, 'Événements à venir', { href: '/evenements', label: 'Tous les événements' })}
  <div class="grille-cartes">${evenements}</div>
</section>` : ''}
<section class="section conteneur">
  ${sectionTete(5, 'Le bureau', { href: '/equipe', label: 'Toute l’équipe' })}
  <div class="grille-cartes grille-membres">${bureau}</div>
  ${equipe ? `<div class="grille-cartes grille-membres">${equipe}</div>` : ''}
</section>
${partenaires ? `<section class="section conteneur">
  ${sectionTete(6, 'Nos partenaires')}
  <div class="grille-cartes">${partenaires}</div>
</section>` : ''}
${clubs ? `<section class="section conteneur">
  ${sectionTete(7, 'Les clubs soutenus')}
  <div class="grille-cartes">${clubs}</div>
</section>` : ''}
`;
}

function pageSports(contenu) {
  const cartes = contenu.sports.map(carteSport).join('');
  return `<section class="section conteneur page">
  ${sectionTete(1, 'Nos sports')}
  <p class="page-intro">Huit sports encadrés chaque semaine, ouverts à tous les niveaux — débutants comme confirmés.</p>
  <div class="grille-cartes">${cartes}</div>
</section>`;
}

function pageSport(contenu, sport) {
  const comps = (sport.competitions || []).map(c => `<li>${esc(c)}</li>`).join('');
  return `<section class="section conteneur page">
  <a class="retour" href="/sports">← Tous les sports</a>
  <div class="detail">
    <div class="detail-image"><img src="/assets/${esc(sport.photo || sport.image)}" alt="${esc(sport.nom)}"></div>
    <div class="detail-corps">
      <span class="etiquette">${esc(sport.categorie)}</span>
      <h1 class="page-titre">${esc(sport.nom)}</h1>
      <p class="page-texte">${esc(sport.presentation)}</p>
      <div class="detail-infos">
        <div><h2 class="detail-sous-titre">Horaires</h2><p>${esc(sport.horaires)}</p></div>
        ${sport.respo && sport.respo !== 'À définir' ? `<div><h2 class="detail-sous-titre">Responsable</h2><p>${esc(sport.respo)}</p></div>` : ''}
        ${comps ? `<div><h2 class="detail-sous-titre">Compétitions</h2><ul class="liste">${comps}</ul></div>` : ''}
      </div>
      ${sport.lieu ? `<a class="lieu-carte" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(sport.lieu + ', Évry-Courcouronnes')}&" target="_blank" rel="noopener" title="Ouvrir dans Google Maps">
        <span class="lieu-carte-icone" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>
        </span>
        <span class="lieu-carte-texte">
          <span class="detail-sous-titre">Lieu de rendez-vous</span>
          <span class="lieu-carte-nom">${esc(sport.lieu)}</span>
          <span class="lieu-carte-lien">Voir sur Google Maps ↗</span>
        </span>
      </a>` : ''}
    </div>
  </div>
</section>`;
}

function pageCompetitions(contenu) {
  const cartes = contenu.competitions.map(carteCompetition).join('');
  return `<section class="section conteneur page">
  ${sectionTete(1, 'Compétitions')}
  <p class="page-intro">Les tournois où le BDS de l'ENSIIE engage ses équipes, de la Coupe de l'X aux championnats FFSU.</p>
  <div class="grille-cartes">${cartes}</div>
</section>`;
}

function pageEquipe(contenu) {
  const bureau = contenu.equipe.filter(m => m.rang === 'bureau').map(carteMembre).join('');
  const autres = contenu.equipe.filter(m => m.rang !== 'bureau').map(carteMembre).join('');
  return `<section class="section conteneur page">
  ${sectionTete(1, 'L’équipe du BDS')}
  <p class="page-intro">Les étudiants bénévoles qui font tourner le bureau des sports toute l’année.</p>
  <h2 class="page-sous-titre">Le bureau</h2>
  <div class="grille-cartes grille-membres">${bureau}</div>
  <h2 class="page-sous-titre">Les chargés de mission</h2>
  <div class="grille-cartes grille-membres">${autres}</div>
</section>`;
}

function pageActus(contenu) {
  const actus = contenu.actus.map(carteActu).join('');
  return `<section class="section conteneur page">
  ${sectionTete(1, 'Actualités')}
  <div class="actus-grille">${actus}</div>
</section>`;
}

function pageEvenements(contenu, compte) {
  const evs = contenu.evenements.map(e => carteEvenement(e, compte)).join('');
  return `<section class="section conteneur page">
  ${sectionTete(1, 'Événements')}
  <p class="page-intro">Inscris-toi en deux clics : ton billet QR apparaîtra dans ton compte.</p>
  <div class="grille-cartes">${evs}</div>
</section>`;
}

function pageAdhesion(contenu, compte) {
  const a = contenu.adhesion;
  const avantages = (a.avantages || []).map(v => `<li>${esc(v)}</li>`).join('');
  const cta = compte
    ? `<form method="post" action="/api/adhesion"><button class="btn btn-grand" type="submit">Devenir adhérent</button></form>`
    : `<a class="btn btn-grand" href="/inscription?adhesion=1">Créer un compte et adhérer</a>`;
  return `<section class="section conteneur page">
  ${sectionTete(1, 'Adhésion')}
  <div class="adhesion">
    <div class="adhesion-carte">
      <p class="adhesion-montant">${esc(a.montant)}<span class="adhesion-par"> / an</span></p>
      <p class="adhesion-texte">${esc(a.description)}</p>
      ${cta}
    </div>
    <div class="adhesion-avantages">
      <h2 class="page-sous-titre">Ce que comprend l'adhésion</h2>
      <ul class="liste-coche">${avantages}</ul>
    </div>
  </div>
</section>`;
}

function formAuth({ titre, action, submit, erreur, champs, lienBas }) {
  return `<section class="section conteneur page-etroit">
  <div class="carte auth-carte">
    <h1 class="page-titre">${esc(titre)}</h1>
    ${erreur ? `<div class="banniere banniere-erreur" role="alert">${esc(erreur)}</div>` : ''}
    <form method="post" action="${esc(action)}" class="formulaire">
      ${champs}
      <button class="btn btn-grand" type="submit">${esc(submit)}</button>
    </form>
    ${lienBas || ''}
  </div>
</section>`;
}

function pageConnexion({ erreur, suite }) {
  return formAuth({
    titre: 'Connexion',
    action: '/api/connexion',
    submit: 'Se connecter',
    erreur,
    champs: `
      <input type="hidden" name="suite" value="${esc(suite || '')}">
      <div class="champ"><label for="mail">Adresse e-mail</label>
        <input id="mail" name="mail" type="email" required autocomplete="email" placeholder="prenom.nom@ensiie.fr"></div>
      <div class="champ"><label for="motdepasse">Mot de passe</label>
        <input id="motdepasse" name="motdepasse" type="password" required autocomplete="current-password"></div>`,
    lienBas: `<p class="auth-bas">Pas encore de compte ? <a href="/inscription${suite ? '?suite=' + encodeURIComponent(suite) : ''}">S'inscrire</a></p>`,
  });
}

function pageInscription({ erreur, evenement, adhesion, suite }) {
  const hidden = `${evenement ? `<input type="hidden" name="evenement" value="${esc(evenement)}">` : ''}
      ${adhesion ? `<input type="hidden" name="adhesion" value="1">` : ''}
      ${suite ? `<input type="hidden" name="suite" value="${esc(suite)}">` : ''}`;
  return formAuth({
    titre: "Créer un compte",
    action: '/api/inscription',
    submit: 'Créer mon compte',
    erreur,
    champs: `${hidden}
      <div class="champ"><label for="prenom">Prénom</label>
        <input id="prenom" name="prenom" type="text" required autocomplete="given-name"></div>
      <div class="champ"><label for="nom">Nom</label>
        <input id="nom" name="nom" type="text" required autocomplete="family-name"></div>
      <div class="champ"><label for="mail">Adresse e-mail</label>
        <input id="mail" name="mail" type="email" required autocomplete="email" placeholder="prenom.nom@ensiie.fr"></div>
      <div class="champ"><label for="motdepasse">Mot de passe</label>
        <input id="motdepasse" name="motdepasse" type="password" required minlength="8" autocomplete="new-password">
        <p class="champ-aide">8 caractères minimum.</p></div>`,
    lienBas: `<p class="auth-bas">Déjà un compte ? <a href="/connexion${suite ? '?suite=' + encodeURIComponent(suite) : ''}">Se connecter</a></p>`,
  });
}

function pageInscrire(contenu, evenement, compte) {
  const e = contenu.evenements.find(x => x.slug === evenement);
  if (!e) return null;
  return `<section class="section conteneur page-etroit">
  <div class="carte auth-carte">
    <span class="etiquette">Inscription</span>
    <h1 class="page-titre">${esc(e.nom)}</h1>
    <p class="page-texte">${esc(e.description)}</p>
    <p class="page-texte"><strong>Quand :</strong> ${esc(e.date)}</p>
    <form method="post" action="/inscrire">
      <input type="hidden" name="evenement" value="${esc(e.slug)}">
      <button class="btn btn-grand" type="submit">Confirmer mon inscription</button>
    </form>
    <p class="auth-bas">Connecté en tant que <strong>${esc(compte.prenom)} ${esc(compte.nom)}</strong> — <a href="/moncompte">voir mon compte</a></p>
  </div>
</section>`;
}

function pageMoncompte({ compte, billets, inscriptions, evenements, msg, erreur }) {
  const billetsHtml = billets.length
    ? billets.map(b => {
        const ev = b.type === 'evenement' ? evenements.find(e => e.slug === b.evenement) : null;
        const titre = b.type === 'adhesion' ? 'Billet adhérent' : `Billet — ${ev ? ev.nom : b.evenement}`;
        const badge = b.statut === 'utilise'
          ? '<span class="badge badge-utilise">Utilisé</span>'
          : '<span class="badge badge-valide">Valide</span>';
        return `<article class="billet" id="billet-${esc(b.id)}">
          <div class="billet-qr" data-qr="${esc(b.token)}" role="img" aria-label="QR code du billet ${esc(titre)}"></div>
          <div class="billet-corps">
            <h3 class="carte-titre">${esc(titre)}</h3>
            <p class="carte-texte">Présente ce QR code à l'entrée de l'événement.</p>
            ${badge}
          </div>
        </article>`;
      }).join('')
    : '<p class="page-texte">Aucun billet pour le moment — inscris-toi à un événement ou adhère au BDS.</p>';

  const inscr = inscriptions.length
    ? inscriptions.map(i => {
        const ev = evenements.find(e => e.slug === i.evenement);
        return `<li>${esc(ev ? ev.nom : i.evenement)} — ${esc(ev ? ev.date : '')}</li>`;
      }).join('')
    : '<li>Aucune inscription pour le moment.</li>';

  const adhesionOk = billets.some(b => b.type === 'adhesion' && b.statut === 'valide');

  return `<section class="section conteneur page">
  ${sectionTete(1, 'Mon compte')}
  <div class="compte-grille">
    <div class="carte compte-carte">
      <h2 class="page-sous-titre">Mon profil</h2>
      <form method="post" action="/api/moncompte/profil" class="formulaire">
        <div class="champ"><label for="prenom">Prénom</label>
          <input id="prenom" name="prenom" type="text" required value="${esc(compte.prenom)}"></div>
        <div class="champ"><label for="nom">Nom</label>
          <input id="nom" name="nom" type="text" required value="${esc(compte.nom)}"></div>
        <div class="champ"><label for="mail">Adresse e-mail</label>
          <input id="mail" name="mail" type="email" required value="${esc(compte.mail)}"></div>
        <button class="btn" type="submit">Enregistrer</button>
      </form>
      <h2 class="page-sous-titre">Mot de passe</h2>
      <form method="post" action="/api/moncompte/motdepasse" class="formulaire">
        <div class="champ"><label for="ancien">Mot de passe actuel</label>
          <input id="ancien" name="ancien" type="password" required autocomplete="current-password"></div>
        <div class="champ"><label for="nouveau">Nouveau mot de passe</label>
          <input id="nouveau" name="nouveau" type="password" required minlength="8" autocomplete="new-password"></div>
        <button class="btn btn-secondaire" type="submit">Changer le mot de passe</button>
      </form>
    </div>
    <div>
      <div class="carte compte-carte">
        <h2 class="page-sous-titre">Mes billets QR</h2>
        <div class="billets">${billetsHtml}</div>
        ${!adhesionOk ? `<form method="post" action="/api/adhesion"><button class="btn btn-secondaire" type="submit">Activer mon billet d'adhérent</button></form>` : ''}
      </div>
      <div class="carte compte-carte">
        <h2 class="page-sous-titre">Mes inscriptions</h2>
        <ul class="liste">${inscr}</ul>
      </div>
    </div>
  </div>
</section>`;
}

function pageScan() {
  return `<section class="section conteneur page">
  ${sectionTete(1, 'Contrôle des billets')}
  <p class="page-intro">Scanne le QR code d'un billet pour le valider à l'entrée. Réservé au bureau.</p>
  <div class="scan">
    <div class="scan-video-conteneur">
      <video id="scan-video" playsinline muted></video>
      <canvas id="scan-canvas" hidden></canvas>
      <p class="scan-aide" id="scan-aide">Démarrage de la caméra…</p>
    </div>
    <div class="scan-resultat" id="scan-resultat" aria-live="polite">
      <p class="page-texte">Aucun billet scanné.</p>
    </div>
  </div>
  <script src="/vendor/jsqr.min.js" defer></script>
</section>`;
}

function page404() {
  return `<section class="section conteneur page page-etroit">
  <div class="carte auth-carte">
    <h1 class="page-titre">404</h1>
    <p class="page-texte">Cette page n'existe pas.</p>
    <a class="btn" href="/">Retour à l'accueil</a>
  </div>
</section>`;
}

module.exports = {
  accueil, pageSports, pageSport, pageCompetitions, pageEquipe, pageActus,
  pageEvenements, pageAdhesion, pageConnexion, pageInscription, pageInscrire,
  pageMoncompte, pageScan, page404,
};
