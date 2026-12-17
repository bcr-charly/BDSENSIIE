'use strict';

const fs = require('fs');
const path = require('path');

function slugifier(texte) {
  return String(texte)
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function chargerDepuis(dossier) {
  const lire = (nom) => JSON.parse(fs.readFileSync(path.join(dossier, nom + '.json'), 'utf8'));
  const sports = lire('sports').map(s => ({ ...s, slug: s.slug || slugifier(s.nom) }));
  const evenements = lire('evenements').map(e => ({ ...e, slug: e.slug || slugifier(e.nom) }));
  const contenu = {
    site: lire('site'),
    actus: lire('actus').slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    sports,
    competitions: lire('competitions'),
    equipe: lire('equipe'),
    evenements,
    adhesion: lire('adhesion'),
    clubs: lire('clubs'),
    partenaires: lire('partenaires'),
    statistiques: lire('statistiques'),
  };
  return contenu;
}

function statistiquesAffichees(contenu) {
  const s = contenu.statistiques || {};
  return {
    membres: s.membres || String(contenu.equipe.length),
    sports: s.sports || String(contenu.sports.length),
    seances: s.seances || '',
    adherents: s.adherents || '',
  };
}

module.exports = { chargerDepuis, slugifier, statistiquesAffichees };
